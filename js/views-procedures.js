/* Constructor de procedimientos. */
(function (PF) {
  'use strict';
  const { model, io, store, ui } = PF;
  const { el, button, field, select, empty } = ui;
  const badge = (p) => el('span', { class: `tag ${p.status}`, id: 'proc-badge' }, `${model.PROC_STATUS[p.status]} · v${p.version}`);

  function procedureList(app) {
    const card = (p) => {
      const origin = store.db.projects.find((x) => x.id === p.projectId);
      return el('li', { class: 'card' }, badge(p), el('h3', null, el('a', { href: `#/procedimientos/${p.id}` }, p.name)),
        el('p', { class: 'muted' }, p.goal || 'Sin objetivo todavía.'),
        origin ? el('p', { class: 'muted' }, `Origen: ${origin.name}`) : null);
    };
    const groups = Object.entries(model.PROC_STATUS).map(([status, label]) => {
      const items = store.db.procedures.filter((p) => p.status === status);
      return items.length ? [el('h2', null, `${label} (${items.length})`), el('ul', { class: 'grid' }, items.map(card))] : null;
    });
    return [
      el('h1', null, 'Procedimientos'),
      el('p', { class: 'lead' }, 'Lo que sabes hacer, escrito para repetirlo. Empieza como propuesta; pasa a probado solo cuando anotas cómo lo probaste.'),
      el('div', { class: 'actions' },
        el('a', { class: 'btn primary', href: '#/crear' }, 'Crear con IA'),
        button('Nuevo procedimiento (a mano)', () => app.addProcedure(model.newProcedure({ name: 'Nuevo procedimiento' })), { icon: 'plus' })),
      ...(store.db.procedures.length ? [...groups.flat().filter(Boolean), PF.guideUI.section(app)]
        : [empty('Todavía no hay procedimientos. Créalo aquí o desde los aprendizajes de un proyecto.'), PF.guideUI.section(app)])
    ];
  }

  function skillCard(app, p) {
    const uses = store.db.projects.reduce((n, x) => n + x.runs.filter((r) => r.procedureId === p.id).length, 0);
    const file = io.skillMarkdown(p);
    return el('div', { class: 'card', id: 'skill-card' }, el('h2', null, 'Llevarlo a Claude Code como skill'),
      el('p', { class: uses >= 2 ? '' : 'muted' }, uses >= 2
        ? `Lo has usado en ${uses} trabajos: es buen candidato a skill, así Claude lo aplica solo.`
        : `Usado en ${uses} ${uses === 1 ? 'trabajo' : 'trabajos'}. Cuando lo repitas, conviene convertirlo en skill.`),
      p.status === 'propuesto' ? el('p', { class: 'muted' }, 'Todavía es una propuesta: pruébalo antes de convertirlo en skill.') : null,
      el('p', { class: 'muted' }, `Guarda el archivo en .claude/skills/${io.slug(p.name).slice(0, 64)}/SKILL.md de tu proyecto, o en ~/.claude/skills/ para usarlo en todos.`),
      el('div', { class: 'actions' },
        button('Descargar SKILL.md', () => ui.download('SKILL.md', file), { icon: 'download' }),
        button('Copiar', () => ui.copy(file), { icon: 'copy' }),
        button('Mejorar con IA', () => { app.wiz.mode = 'mejorar'; app.wiz.procId = p.id; app.wiz.prompt = ''; app.wiz.result = null; location.hash = '#/crear'; })));
  }

  function useInJob(app, p) {
    const jobs = store.db.projects;
    let target = jobs[0] ? jobs[0].id : '';
    return el('div', { class: 'card' }, el('h2', null, 'Usar en un trabajo'),
      el('p', { class: 'muted' }, 'Crea una lista con estos pasos dentro de un proyecto, para ir marcando lo que ya hiciste. Guarda la versión que usaste.'),
      jobs.length ? el('div', { class: 'row' },
        select('Trabajo (proyecto)', target, Object.fromEntries(jobs.map((x) => [x.id, x.name])), (v) => { target = v; }, { id: 'use-project' }),
        button('Usar en este trabajo', () => {
          const job = jobs.find((x) => x.id === target);
          try {
            job.runs.push(model.createRun(p));
            app.change(job);
            location.hash = `#/p/${job.id}/procedimientos`;
          } catch (err) { ui.toast(err.message); }
        }, { cls: 'primary' }))
        : el('p', null, 'Primero crea un proyecto: ', el('a', { href: '#/' }, 'ir a Proyectos')));
  }

  function procedure(app, p) {
    const locked = p.status !== 'propuesto';
    const edit = (target, key) => (v) => { target[key] = v; app.touch(p); };
    const content = (...children) => el('fieldset', { disabled: locked }, children);
    const area = ([key, label]) => field(label, p[key], edit(p, key), { id: `pc-${key}`, multiline: true, rows: 3 });
    const restructure = (focus) => app.change(p, focus);
    let evidence = '';
    let reviewer = '';
    const act = (fn, message) => (e) => {
      e.preventDefault();
      try { fn(); app.change(p); ui.toast(message); } catch (err) { ui.toast(err.message); }
    };
    const validation = {
      propuesto: () => el('form', { onsubmit: act(() => model.markTested(p, evidence), 'Marcado como probado') },
        field('¿Cómo lo probaste y qué ocurrió?', '', (v) => { evidence = v; }, { id: 'evidence', multiline: true }),
        button('Marcar como probado', null)),
      probado: () => el('form', { onsubmit: act(() => model.approve(p, reviewer), 'Procedimiento aprobado') },
        el('p', null, `Probado el ${p.testedAt}: ${p.evidence}`),
        field('Revisado por', '', (v) => { reviewer = v; }, { id: 'reviewer', max: 120 }),
        button('Aprobar tras revisión', null)),
      aprobado: () => el('div', null, el('p', null, `Probado el ${p.testedAt}: ${p.evidence}`), el('p', null, `Aprobado por ${p.approvedBy} el ${p.approvedAt}.`))
    };
    return [
      el('h1', { class: 'sr' }, `Procedimiento: ${p.name}`),
      el('p', null, el('a', { href: '#/procedimientos' }, '← Todos los procedimientos')),
      el('div', { class: 'row title' }, content(field('Nombre del procedimiento', p.name, edit(p, 'name'), { id: 'pc-name', hideLabel: true, max: 120 })), badge(p)),
      locked ? el('div', { class: 'next row' },
        el('p', { class: 'grow' }, 'Esta versión está validada y protegida contra cambios.'),
        button('Editar como nueva versión', () => {
          if (!confirm(`Se creará la versión ${p.version + 1} como «Propuesto» y habrá que probarla de nuevo. ¿Continuar?`)) return;
          model.newVersion(p);
          app.change(p, 'pc-name');
        })) : null,
      content(el('div', { class: 'card' }, model.PROC_FIELDS.slice(0, 3).map(area))),
      content(el('div', { class: 'card' }, el('h2', null, 'Pasos ordenados'),
        el('ol', { class: 'steps' }, p.steps.map((s, i) => el('li', { class: 'row' },
          el('div', { class: 'grow' },
            field(`Paso ${i + 1}`, s.text, edit(s, 'text'), { id: `st-${s.id}`, multiline: true, rows: 2, hideLabel: true, max: 2000 }),
            PF.guideUI.chooser(s, i, (v) => { s.guide = v; restructure(`sg-${s.id}`); })),
          button(`Subir paso ${i + 1}`, () => { ui.move(p.steps, i, -1); restructure(i - 1 === 0 ? `down-${s.id}` : `up-${s.id}`); }, { id: `up-${s.id}`, icon: 'up', only: true, disabled: i === 0 }),
          button(`Bajar paso ${i + 1}`, () => { ui.move(p.steps, i, 1); restructure(i + 1 === p.steps.length - 1 ? `up-${s.id}` : `down-${s.id}`); }, { id: `down-${s.id}`, icon: 'down', only: true, disabled: i === p.steps.length - 1 }),
          button(`Borrar paso ${i + 1}`, () => {
            if (!confirm(`¿Borrar el paso ${i + 1}?`)) return;
            p.steps.splice(i, 1);
            restructure();
          }, { icon: 'trash', only: true })))),
        p.steps.length ? null : empty('Sin pasos todavía.'),
        button('Añadir paso', () => { const id = model.uid(); p.steps.push({ id, text: '', guide: '' }); restructure(`st-${id}`); }, { icon: 'plus' }))),
      content(el('div', { class: 'card' }, model.PROC_FIELDS.slice(3).map(area))),
      useInJob(app, p),
      skillCard(app, p),
      el('div', { class: 'card', id: 'validation' }, el('h2', null, 'Validación'),
        el('p', { class: 'muted' }, 'Marcar «probado» o «aprobado» es una declaración tuya: la aplicación no ejecuta nada.'),
        validation[p.status]()),
      el('div', { class: 'actions' },
        button('Descargar Markdown', () => ui.download(`${io.slug(p.name)}-v${p.version}.md`, io.procedureToMarkdown(p)), { icon: 'download', cls: 'primary' }),
        button('Copiar', () => ui.copy(io.procedureToMarkdown(p)), { icon: 'copy' }),
        button('Exportar (JSON)', () => ui.download(`${io.slug(p.name)}.json`, io.procedureFile(p), 'application/json'), { icon: 'download' }),
        button('Borrar procedimiento', () => app.removeProcedure(p), { icon: 'trash', cls: 'danger' }))
    ];
  }

  Object.assign(PF.views, { procedureList, procedure });
})(window.PF);
