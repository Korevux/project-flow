/* Vistas de un proyecto. `app.change` guarda y redibuja; `app.touch` solo guarda. */
(function (PF) {
  'use strict';
  const { model, io, store, ui } = PF;
  const { el, button, field, select, bar, empty } = ui;
  const TABS = [['ficha', 'Ficha'], ['fases', 'Fases'], ['pendientes', 'Pendientes'], ['procedimientos', 'Procedimientos'], ['decisiones', 'Decisiones'], ['aprendizajes', 'Aprendizajes'], ['resumen', 'Resumen']];

  const set = (app, p, target, key) => (v) => { target[key] = v; app.touch(p); };
  /* Etiqueta de la guía de Francisco; al cambiarla se guarda en el paso o la tarea. */
  const gtag = (app, p, item) => PF.guideUI.tag(app, item, p, (v) => { item.guide = v; app.change(p); });

  function ficha(app, p) {
    return [el('div', { class: 'card' }, model.PROJECT_FIELDS.map(([key, label, hint]) =>
      field(label, p[key], set(app, p, p, key), { id: `p-${key}`, multiline: true, rows: 3, placeholder: hint })))];
  }

  function taskRow(app, p, s, t, i, k) {
    return el('li', { class: `task${t.done ? ' done' : ''}` },
      el('input', { type: 'checkbox', id: `c-${t.id}`, checked: t.done, 'aria-label': `Completada: ${t.text}`, onchange: (e) => { t.done = e.target.checked; app.change(p, `c-${t.id}`); } }),
      field(`Tarea ${k + 1} de la fase ${i + 1}`, t.text, set(app, p, t, 'text'), { id: `t-${t.id}`, hideLabel: true }),
      select(`Prioridad de la tarea ${k + 1} de la fase ${i + 1}`, t.priority, model.PRIORITY, (v) => { t.priority = v; app.change(p, `pr-${t.id}`); }, { id: `pr-${t.id}`, hideLabel: true }),
      button(`Borrar tarea: ${t.text}`, () => {
        if (!confirm(`¿Borrar la tarea «${t.text}»?`)) return;
        s.tasks.splice(s.tasks.indexOf(t), 1);
        app.change(p, `add-${s.id}`);
      }, { icon: 'trash', only: true }),
      gtag(app, p, t));
  }

  function stageCard(app, p, s, i) {
    let text = '';
    const addTask = (e) => {
      e.preventDefault();
      if (!text.trim()) { ui.invalid(document.getElementById(`add-${s.id}`), 'Escribe la tarea antes de añadirla.'); return; }
      s.tasks.push(model.newTask({ text: text.trim() }));
      app.change(p, `add-${s.id}`);
    };
    return el('section', { class: `card stage ${s.status}`, 'aria-label': `Fase ${i + 1}` },
      el('div', { class: 'row head' },
        el('span', { class: 'badge' }, String(i + 1)),
        field(`Nombre de la fase ${i + 1}`, s.name, set(app, p, s, 'name'), { id: `sn-${s.id}`, hideLabel: true, placeholder: 'Nombre de la fase', max: 120 }),
        select(`Estado de la fase ${i + 1}`, s.status, model.STAGE_STATUS, (v) => { s.status = v; app.change(p, `ss-${s.id}`); }, { id: `ss-${s.id}`, hideLabel: true }),
        button(`Subir fase ${i + 1}`, () => { ui.move(p.stages, i, -1); app.change(p, i - 1 === 0 ? `down-${s.id}` : `up-${s.id}`); }, { id: `up-${s.id}`, icon: 'up', only: true, disabled: i === 0 }),
        button(`Bajar fase ${i + 1}`, () => { ui.move(p.stages, i, 1); app.change(p, i + 1 === p.stages.length - 1 ? `up-${s.id}` : `down-${s.id}`); }, { id: `down-${s.id}`, icon: 'down', only: true, disabled: i === p.stages.length - 1 }),
        button(`Borrar fase ${i + 1}`, () => {
          if (!confirm(`¿Borrar la fase «${s.name || i + 1}» y sus ${s.tasks.length} tareas?`)) return;
          p.stages.splice(i, 1);
          app.change(p, 'add.stage');
        }, { icon: 'trash', only: true })),
      field('Objetivo', s.goal, set(app, p, s, 'goal'), { id: `sg-${s.id}`, placeholder: '¿Qué queda listo al terminar?' }),
      el('details', { open: Boolean(s.description || s.notes) }, el('summary', null, 'Descripción y observaciones'),
        field('Descripción', s.description, set(app, p, s, 'description'), { id: `sd-${s.id}`, multiline: true, rows: 2 }),
        field('Observaciones', s.notes, set(app, p, s, 'notes'), { id: `so-${s.id}`, multiline: true, rows: 2 })),
      el('ul', { class: 'tasks' }, s.tasks.map((t, k) => taskRow(app, p, s, t, i, k))),
      el('form', { class: 'row', onsubmit: addTask },
        field('Nueva tarea', '', (v) => { text = v; }, { id: `add-${s.id}`, hideLabel: true, placeholder: 'Nueva tarea' }),
        button('Añadir', null, { icon: 'plus' })));
  }

  function fases(app, p) {
    let chosen = '';
    const procs = Object.fromEntries([['', 'Elige un procedimiento…'], ...store.db.procedures.map((x) => [x.id, `${x.name} (${model.PROC_STATUS[x.status]})`])]);
    return [
      bar(model.progress(p)),
      ...(p.stages.length ? p.stages.map((s, i) => stageCard(app, p, s, i)) : [empty('Este proyecto aún no tiene fases. Añade la primera.')]),
      el('div', { class: 'actions' }, button('Añadir fase', () => {
        const stage = model.newStage({});
        p.stages.push(stage);
        app.change(p, `sn-${stage.id}`);
      }, { icon: 'plus', cls: 'primary', id: 'add.stage' })),
      store.db.procedures.length ? el('div', { class: 'card row' },
        select('Añadir un procedimiento como fase', '', procs, (v) => { chosen = v; }, { id: 'use-proc' }),
        button('Añadir como fase', () => {
          const proc = store.db.procedures.find((x) => x.id === chosen);
          if (!proc) { ui.toast('Elige un procedimiento'); return; }
          p.stages.push(model.stageFromProcedure(proc));
          app.change(p);
          ui.toast('Procedimiento añadido como fase');
        })) : null
    ];
  }

  function pendientes(app, p) {
    const items = model.pending(p);
    return [bar(model.progress(p)), items.length
      ? el('ul', { class: 'tasks card' }, items.map(({ stage, task }) => el('li', { class: 'task' },
        el('input', { type: 'checkbox', id: `c-${task.id}`, 'aria-label': `Completada: ${task.text}`, onchange: () => { task.done = true; app.change(p); ui.toast('Tarea completada'); } }),
        el('label', { for: `c-${task.id}`, class: 'grow' }, task.text, el('small', null, stage.name || 'Fase sin nombre')),
        el('span', { class: `tag ${task.priority}` }, model.PRIORITY[task.priority]),
        gtag(app, p, task))))
      : empty('No hay tareas pendientes.')];
  }

  function procedimientosTab(app, p) {
    const procs = Object.fromEntries(store.db.procedures.map((x) => [x.id, `${x.name} (${model.PROC_STATUS[x.status]})`]));
    let chosen = store.db.procedures[0] ? store.db.procedures[0].id : '';
    const start = store.db.procedures.length
      ? el('div', { class: 'card row' },
        select('Aplicar un procedimiento a este trabajo', chosen, procs, (v) => { chosen = v; }, { id: 'run-proc' }),
        button('Empezar', () => {
          try {
            const run = model.createRun(store.db.procedures.find((x) => x.id === chosen));
            p.runs.push(run);
            app.change(p, `c-${run.steps[0].id}`);
          } catch (err) { ui.toast(err.message); }
        }, { icon: 'plus', cls: 'primary' }))
      : empty('Aún no tienes procedimientos. Créalos desde los aprendizajes o en «Procedimientos».',
        el('a', { href: '#/procedimientos' }, 'Ir a Procedimientos'));
    const runCard = (run) => {
      const pr = model.runProgress(run);
      return el('section', { class: 'card', 'aria-label': run.name },
        el('div', { class: 'row' },
          el('h2', null, run.name),
          el('span', { class: `tag ${run.status}` }, `v${run.version} · ${model.PROC_STATUS[run.status]}`),
          button(`Quitar «${run.name}» de este trabajo`, () => {
            if (!confirm(`¿Quitar «${run.name}» de este trabajo? Se pierde lo que marcaste.`)) return;
            p.runs.splice(p.runs.indexOf(run), 1);
            app.change(p);
          }, { icon: 'trash', only: true })),
        run.status === 'propuesto' ? el('p', { class: 'muted' }, 'Este procedimiento todavía no está probado: tómalo como una propuesta.') : null,
        el('p', { class: 'muted' }, `${pr.state}: ${pr.done} de ${pr.total} pasos`),
        el('ul', { class: 'tasks' }, run.steps.map((s, i) => el('li', { class: `task${s.done ? ' done' : ''}` },
          el('input', { type: 'checkbox', id: `c-${s.id}`, checked: s.done, onchange: (e) => { s.done = e.target.checked; app.change(p, `c-${s.id}`); } }),
          el('label', { for: `c-${s.id}`, class: 'grow' }, `${i + 1}. ${s.text}`),
          gtag(app, p, s)))));
    };
    return [start, ...(p.runs.length ? p.runs.map(runCard) : [empty('Todavía no aplicaste ningún procedimiento a este trabajo.')])];
  }

  function records(app, p, opts) {
    const { items, fields, make, label, addText, emptyText, extra } = opts;
    return [
      el('div', { class: 'actions' }, button(addText, () => {
        const item = make({ date: model.today() });
        items.unshift(item);
        app.change(p, `${fields[0][0]}-${item.id}`);
      }, { icon: 'plus', cls: 'primary' })),
      ...(items.length ? items.map((item) => el('section', { class: 'card', 'aria-label': label },
        el('div', { class: 'row' },
          extra ? extra(item) : el('h2', null, label),
          field('Fecha', item.date, set(app, p, item, 'date'), { id: `d-${item.id}`, type: 'date', hideLabel: true }),
          button(`Borrar ${label.toLowerCase()}`, () => {
            if (!confirm(`¿Borrar este registro (${label.toLowerCase()})?`)) return;
            items.splice(items.indexOf(item), 1);
            app.change(p);
          }, { icon: 'trash', only: true })),
        fields.map(([key, text]) => field(text, item[key], set(app, p, item, key), { id: `${key}-${item.id}`, multiline: true, rows: 2 }))))
        : [empty(emptyText)])
    ];
  }

  const decisiones = (app, p) => records(app, p, {
    items: p.decisions, fields: model.DECISION_FIELDS, make: model.newDecision, label: 'Decisión',
    addText: 'Nueva decisión', emptyText: 'Sin decisiones registradas. Anota por qué elegiste algo antes de olvidarlo.'
  });

  function aprendizajes(app, p) {
    const marked = new Set();
    let name = '';
    const nodes = records(app, p, {
      items: p.learnings, fields: model.LEARNING_FIELDS, make: model.newLearning, label: 'Aprendizaje',
      addText: 'Nuevo aprendizaje', emptyText: 'Aún no hay aprendizajes. Registra el próximo problema que resuelvas.',
      extra: (item) => el('label', { class: 'check grow' }, el('input', {
        type: 'checkbox', onchange: (e) => { if (e.target.checked) marked.add(item.id); else marked.delete(item.id); }
      }), 'Incluir en un procedimiento')
    });
    if (p.learnings.length) {
      nodes.push(el('form', {
        class: 'card', onsubmit: (e) => {
          e.preventDefault();
          try { app.addProcedure(model.procedureFromLearnings(p, [...marked], name || `Procedimiento de ${p.name}`)); }
          catch (err) { ui.toast(err.message); }
        }
      },
        el('h2', null, 'Convertir en procedimiento'),
        el('p', { class: 'muted' }, 'Marca arriba los aprendizajes. Se creará como «Propuesto» para que lo revises y lo pruebes.'),
        field('Nombre del procedimiento', '', (v) => { name = v; }, { id: 'proc-name', max: 120 }),
        button('Crear procedimiento', null, { cls: 'primary' })));
    }
    return nodes;
  }

  function resumen(app, p) {
    const md = io.projectSummary(p, store.db.procedures);
    return [el('div', { class: 'card' },
      el('h2', null, 'Llevarte el proyecto'),
      el('div', { class: 'actions' },
        button('Descargar resumen', () => ui.download(`${io.slug(p.name)}.md`, md), { icon: 'download', cls: 'primary' }),
        button('Copiar resumen', () => ui.copy(md), { icon: 'copy' }),
        button('Exportar proyecto (JSON)', () => ui.download(`${io.slug(p.name)}.json`, io.projectFile(p, store.db.procedures), 'application/json'), { icon: 'download' }))),
      el('pre', { tabindex: '0', class: 'card' }, md)];
  }

  function project(app, p, tab) {
    const views = { ficha, fases, pendientes, procedimientos: procedimientosTab, decisiones, aprendizajes, resumen };
    const current = Object.prototype.hasOwnProperty.call(views, tab) ? tab : 'ficha';
    const next = model.nextStep(p);
    const names = Object.fromEntries(store.db.projects.map((x) => [x.id, x.name]));
    return [
      el('h1', { class: 'sr' }, p.name),
      el('p', { class: 'kicker' }, ui.chip(p), `Línea ${ui.line(p).n} · ${model.PROJECT_STATUS[p.status]}`),
      select('Cambiar de proyecto', p.id, names, (id) => { location.hash = `#/p/${id}/${current}`; }, { id: 'switch' }),
      el('div', { class: 'row title' },
        field('Nombre del proyecto', p.name, set(app, p, p, 'name'), { id: 'p-name', hideLabel: true, max: 120 }),
        select('Estado del proyecto', p.status, model.PROJECT_STATUS, (v) => { p.status = v; app.change(p, 'p-status'); }, { id: 'p-status', hideLabel: true }),
        button('Borrar proyecto', () => app.removeProject(p), { icon: 'trash', only: true, cls: 'danger' })),
      p.stages.length ? ui.metro(p, (s) => {
        const go = () => { const f = document.getElementById(`sn-${s.id}`); if (f) { f.focus({ preventScroll: true }); f.closest('.stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
        if (current === 'fases') go(); else { location.hash = `#/p/${p.id}/fases`; setTimeout(go, 80); }
      }) : null,
      el('p', { class: 'next' }, el('strong', null, 'Siguiente paso: '), el('a', { id: 'next-step', href: `#/p/${p.id}/${next.tab}` }, next.text)),
      el('nav', { class: 'tabs', 'aria-label': 'Secciones del proyecto' }, TABS.map(([id, label]) =>
        el('a', { href: `#/p/${p.id}/${id}`, 'aria-current': id === current ? 'page' : false }, label))),
      ...views[current](app, p)
    ];
  }

  PF.views = { project };
})(window.PF);
