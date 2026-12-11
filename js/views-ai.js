/* «Crear con IA»: pedir, pegar la respuesta, revisar y guardar. Todo entra como propuesta. */
(function (PF) {
  'use strict';
  const { model, ai, store, ui } = PF;
  const { el, button, field, select } = ui;

  const NEED = {
    crear: ['¿Qué necesitas lograr?', 'Ej.: publicar una landing en Cloudflare sin errores'],
    mejorar: ['¿Qué quieres cambiar? (opcional)', 'Ej.: que sea más corto y avise de los errores comunes'],
    sesion: ['Cuenta qué hiciste', 'Pega aquí el resumen de tu sesión con Claude o tus notas'],
    tareas: ['¿Qué buscas? (opcional)', 'Ej.: lo mínimo para tener una primera versión']
  };

  function inputs(app, w) {
    const procs = Object.fromEntries([['', 'Elige un procedimiento…'], ...store.db.procedures.map((x) => [x.id, x.name])]);
    const projects = Object.fromEntries([['', mode(w) === 'crear' ? 'Ninguno' : 'Elige un proyecto…'], ...store.db.projects.map((x) => [x.id, x.name])]);
    const [label, hint] = NEED[w.mode];
    const set = (key) => (v) => { w[key] = v; };
    return el('div', null,
      w.mode === 'mejorar' ? select('Procedimiento a mejorar', w.procId, procs, set('procId'), { id: 'wiz-proc' }) : null,
      w.mode !== 'mejorar' ? select(w.mode === 'crear' ? 'Proyecto relacionado (opcional)' : 'Proyecto', w.projectId, projects, set('projectId'), { id: 'wiz-project' }) : null,
      field(label, w.need, set('need'), { id: 'wiz-need', multiline: true, rows: w.mode === 'sesion' ? 8 : 4, placeholder: hint }),
      w.mode === 'crear' ? field('Tus propios pasos (opcional, uno por línea)', w.steps, set('steps'), { id: 'wiz-steps', multiline: true, rows: 5, placeholder: 'Si ya sabes cómo lo haces, escríbelo aunque esté desordenado.' }) : null);
  }
  const mode = (w) => w.mode;

  function lines(w) {
    return w.steps.split('\n').map((x) => x.trim()).filter(Boolean).map((x, i) => `${i + 1}. ${x}`).join('\n');
  }

  function prompt(app, w) {
    const project = store.db.projects.find((x) => x.id === w.projectId);
    const procedure = store.db.procedures.find((x) => x.id === w.procId);
    if (w.mode === 'mejorar' && !procedure) throw new Error('Elige el procedimiento que quieres mejorar.');
    if ((w.mode === 'sesion' || w.mode === 'tareas') && !project) throw new Error('Elige un proyecto.');
    if ((w.mode === 'crear' || w.mode === 'sesion') && !w.need.trim()) throw new Error('Cuéntame qué necesitas.');
    return ai.build(w.mode, { need: w.need, steps: lines(w), project, procedure });
  }

  function summary(w) {
    const r = w.result;
    const list = (items) => el('ul', null, items.map((x) => el('li', null, x)));
    if (r.type === 'procedimiento' || r.type === 'mejora') {
      return [el('h3', null, r.procedure.name), el('p', { class: 'muted' }, r.procedure.goal), el('ol', null, r.procedure.steps.map((s) => el('li', null, s.text)))];
    }
    if (r.type === 'sesion') {
      return [r.decisions.length ? el('div', null, el('h3', null, `${r.decisions.length} decisiones`), list(r.decisions.map((d) => d.choice))) : null,
        r.learnings.length ? el('div', null, el('h3', null, `${r.learnings.length} aprendizajes`), list(r.learnings.map((l) => l.problem || l.worked))) : null,
        r.procedure ? el('div', null, el('h3', null, `Borrador de procedimiento: ${r.procedure.name}`), el('p', { class: 'muted' }, `${r.procedure.steps.length} pasos`)) : null];
    }
    return r.stages.map((s) => el('div', null, el('h3', null, s.name || 'Fase'), list(s.tasks.map((t) => t.text))));
  }

  function save(app, w) {
    const r = w.result;
    const project = store.db.projects.find((x) => x.id === w.projectId);
    if (r.type === 'procedimiento') {
      r.procedure.projectId = project ? project.id : '';
      w.result = null; w.response = '';
      app.addProcedure(r.procedure);
    } else if (r.type === 'mejora') {
      const proc = store.db.procedures.find((x) => x.id === w.procId);
      if (!proc) throw new Error('Elige el procedimiento que quieres mejorar.');
      if (proc.status !== 'propuesto' && !confirm(`«${proc.name}» está ${model.PROC_STATUS[proc.status].toLowerCase()}. Se creará la versión ${proc.version + 1} como «Propuesto» y habrá que probarla de nuevo. ¿Continuar?`)) return;
      if (proc.status !== 'propuesto') model.newVersion(proc);
      const n = r.procedure;
      Object.assign(proc, { name: n.name, goal: n.goal, context: n.context, prerequisites: n.prerequisites, tools: n.tools, expected: n.expected, avoid: n.avoid, steps: n.steps });
      w.result = null; w.response = '';
      app.change(proc);
      location.hash = `#/procedimientos/${proc.id}`;
    } else {
      if (!project) throw new Error('Elige un proyecto.');
      if (r.type === 'sesion') {
        project.decisions.unshift(...r.decisions);
        project.learnings.unshift(...r.learnings);
        if (r.procedure) { r.procedure.projectId = project.id; store.db.procedures.push(r.procedure); store.touched(r.procedure); }
      } else project.stages.push(...r.stages);
      w.result = null; w.response = '';
      app.change(project);
      location.hash = `#/p/${project.id}/${r.type === 'sesion' ? (r.decisions.length ? 'decisiones' : 'aprendizajes') : 'fases'}`;
    }
  }

  function wizard(app) {
    const w = app.wiz;
    const modes = el('fieldset', { class: 'modes' }, el('legend', null, '¿Qué quieres hacer?'),
      Object.entries(ai.MODES).map(([id, label]) => el('label', { class: `mode${w.mode === id ? ' on' : ''}` },
        el('input', { type: 'radio', name: 'mode', value: id, checked: w.mode === id, onchange: () => { w.mode = id; w.prompt = ''; w.result = null; app.refresh(); } }), label)));
    const out = [
      el('h1', null, 'Crear con IA'),
      el('p', { class: 'lead' }, 'Tú dices qué necesitas, la IA lo arma y aquí lo revisas y lo guardas. Funciona con Claude o cualquier otra IA: no se conecta a ninguna.'),
      modes,
      el('div', { class: 'card' }, el('h2', null, '1. Cuéntale qué necesitas'), inputs(app, w),
        button('Crear la instrucción', () => {
          try { w.prompt = prompt(app, w); w.result = null; app.refresh('wiz-copy'); } catch (err) { ui.toast(err.message); }
        }, { cls: 'primary', id: 'wiz-make' }))
    ];
    if (w.prompt) {
      out.push(el('div', { class: 'card' }, el('h2', null, '2. Pégala en tu IA'),
        el('p', { class: 'muted' }, 'Copia esta instrucción, pégala en Claude y espera su respuesta.'),
        el('textarea', { id: 'wiz-prompt', rows: 10, readonly: true, 'aria-label': 'Instrucción para la IA', value: w.prompt }),
        el('div', { class: 'actions' }, button('Copiar instrucción', () => ui.copy(w.prompt), { icon: 'copy', cls: 'primary', id: 'wiz-copy' }),
          button('Descargar', () => ui.download('instruccion-ia.md', w.prompt), { icon: 'download' }))));
      out.push(el('div', { class: 'card' }, el('h2', null, '3. Pega su respuesta'),
        field('Respuesta de la IA', w.response, (v) => { w.response = v; }, { id: 'wiz-response', multiline: true, rows: 8, placeholder: 'Pega aquí todo lo que te contestó.' }),
        button('Revisar respuesta', () => {
          try { w.result = ai.parse(w.response); app.refresh('wiz-result'); }
          catch (err) { w.result = null; ui.invalid(document.getElementById('wiz-response'), err.message); }
        }, { cls: 'primary', id: 'wiz-review' })));
    }
    if (w.result) {
      out.push(el('div', { class: 'card', id: 'wiz-result', tabindex: '-1' }, el('h2', null, '4. Revisa y guarda'),
        el('p', { class: 'muted' }, 'Esto es lo que se va a guardar. Todo entra como propuesta: podrás cambiarlo y probarlo.'),
        ...summary(w).filter(Boolean),
        el('div', { class: 'actions' }, button('Guardar', () => { try { save(app, w); } catch (err) { ui.toast(err.message); } }, { cls: 'primary', id: 'wiz-save' }),
          button('Descartar', () => { w.result = null; app.refresh(); }))));
    }
    return out;
  }

  PF.views.wizard = wizard;
})(window.PF);
