/* Guías de Francisco Velásquez en los pasos: etiqueta, ficha con la instrucción y aviso de la regla de oro. */
(function (PF) {
  'use strict';
  const { guides, ui } = PF;
  const { el, button } = ui;

  let box = null;
  let back = null;
  function close() {
    if (!box) return;
    box.remove();
    box = null;
    if (back && document.contains(back)) back.focus();
  }

  /* El foco no sale de la ficha; Esc la cierra. Las teclas no llegan a los atajos de la app. */
  function keys(e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...box.querySelectorAll('button:not([disabled]), a[href], select, summary, [tabindex="0"]')];
    const i = items.indexOf(document.activeElement);
    const j = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i === items.length - 1 ? 0 : i + 1);
    e.preventDefault();
    items[j].focus();
  }

  const options = (step) => {
    const auto = guides.match(step.text);
    return Object.fromEntries([
      ['', `Automática${auto ? `: ${auto.title}` : ' (ninguna encaja)'}`],
      ...guides.GUIDES.map((x) => [x.id, `${x.num}. ${x.title}`]),
      [guides.NONE, 'Ninguna']
    ]);
  };

  /* Ficha de una guía. opts.step + opts.onChoose permiten cambiarla para ese paso. */
  function open(app, guideId, project, opts = {}) {
    close();
    const guide = guides.byId(guideId);
    if (!guide) return;
    back = document.activeElement;
    const text = guides.build(guide.id, project);
    const holes = text.includes('[completa:');
    const warn = el('div', { class: 'gold', role: 'alert', hidden: true });

    const doCopy = () => {
      const found = guides.goldRule(text);
      if (!found.length) { ui.copy(text); return; }
      warn.hidden = false;
      warn.replaceChildren(
        el('p', null, el('strong', null, 'Regla de oro. '), `Parece que hay ${found.map((x) => x.label).join(', ')}. ${guides.GOLD_RULE}`),
        el('div', { class: 'actions' },
          button('Copiar igual', () => { ui.copy(text); warn.hidden = true; }, { id: 'g-copy-anyway' }),
          project ? el('a', { class: 'btn', href: `#/p/${project.id}/ficha`, onclick: close }, 'Revisar la ficha') : null));
      document.getElementById('g-copy-anyway').focus();
    };

    const saveAnswer = () => {
      Object.assign(app.wiz, {
        mode: 'sesion', projectId: project.id, prompt: '', response: '', result: null,
        need: `Respuesta de mi IA a la guía «${guide.title}», de ${guides.AUTHOR}:\n\n`
      });
      close();
      location.hash = '#/crear';
    };

    let target = '';
    const addTo = app && !opts.step ? el('div', { class: 'row gadd' },
      ui.select('Añadir como paso a', '', { '': 'Elige un procedimiento…', nuevo: 'Un procedimiento nuevo', ...Object.fromEntries(PF.store.db.procedures.map((x) => [x.id, x.name || 'Sin nombre'])) },
        (v) => { target = v; }, { id: 'g-target' }),
      button('Añadir como paso', () => {
        if (!target) { document.getElementById('g-target').focus(); return; }
        const id = target === 'nuevo' ? '' : target;
        close();
        app.addGuideStep(id, `Usar la guía «${guide.title}»: ${guide.summary}`, guide.id);
      }, { id: 'g-addstep' })) : null;

    const chooser = opts.onChoose ? el('div', { class: 'field' },
      el('label', { for: 'g-choose' }, 'Guía de este paso'),
      el('select', { id: 'g-choose', value: guides.clean(opts.step.guide), onchange: (e) => { const v = e.target.value; close(); opts.onChoose(v); } },
        Object.entries(options(opts.step)).map(([k, v]) => el('option', { value: k }, v)))) : null;

    box = el('div', { class: 'pal-back', onmousedown: (e) => { if (e.target === e.currentTarget) close(); }, onkeydown: keys },
      el('div', { class: 'pal guide', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', 'aria-describedby': 'g-summary' },
        el('p', { class: 'g-kicker' }, guide.num ? `Capítulo ${guide.num} · ${guide.concept}` : guide.concept),
        el('h2', { id: 'g-title' }, guide.title),
        el('p', { id: 'g-summary' }, guide.summary),
        holes ? el('p', { class: 'g-note' }, 'Te faltan datos de tu proyecto; la IA te entenderá mejor si los completas. ',
          project ? el('a', { href: `#/p/${project.id}/ficha`, onclick: close }, 'Completar la ficha') : 'Elige un proyecto o rellena los huecos al pegar.') : null,
        el('details', { open: true }, el('summary', null, 'La instrucción que se copia'), el('pre', { tabindex: '0' }, text)),
        warn,
        el('div', { class: 'actions' },
          button('Copiar instrucción', doCopy, { id: 'g-copy', icon: 'copy', cls: 'primary' }),
          guide.url ? el('a', { class: 'btn', href: guide.url, target: '_blank', rel: 'noopener noreferrer' }, 'Leer el capítulo ↗') : null,
          project ? button('Guardar lo que respondió', saveAnswer, { id: 'g-save' }) : null),
        addTo,
        chooser,
        el('div', { class: 'g-foot' },
          el('span', null, `Guía de ${guides.AUTHOR}, serie «${guides.SERIES}».`),
          button('Cerrar', close, { id: 'g-close' }))));
    document.body.append(box);
    document.getElementById('g-copy').focus();
  }

  /* Etiqueta junto a un paso o tarea. Sin guía (o con «ninguna») no se muestra nada. */
  function tag(app, step, project, onChoose) {
    const guide = guides.forStep(step);
    if (!guide) return null;
    const chosen = guides.clean(step.guide) !== '';
    return el('span', { class: 'gline' }, el('button', {
      type: 'button', class: 'gtag', title: chosen ? 'Guía elegida para este paso' : 'Guía sugerida por las palabras del paso',
      'aria-label': `Guía ${chosen ? 'elegida' : 'sugerida'}: ${guide.title}, de ${guides.AUTHOR}`,
      onclick: () => open(app, guide.id, project, { step, onChoose })
    }, guide.title, el('small', null, ` · ${guides.AUTHOR}`)));
  }

  /* Selector para el editor de procedimientos: la persona fija la guía de cada paso. */
  function chooser(step, i, onChange) {
    const id = `sg-${step.id}`;
    const guide = guides.forStep(step);
    return el('div', { class: 'gpick' },
      el('label', { for: id }, `Guía del paso ${i + 1}`),
      el('select', { id, value: guides.clean(step.guide), onchange: (e) => onChange(e.target.value) },
        Object.entries(options(step)).map(([k, v]) => el('option', { value: k }, v))),
      guide ? button('Ver guía', () => open(null, guide.id, null), { cls: 'gview', id: `gv-${step.id}`, 'aria-label': `Ver la guía ${guide.title}` }) : null);
  }

  /* Proyecto activo según la ruta (#/p/<id>/…), para rellenar el contexto desde la paleta. */
  const current = () => {
    const m = location.hash.match(/^#\/p\/([\w-]+)/);
    return m ? PF.store.db.projects.find((x) => x.id === m[1]) || null : null;
  };
  const addReview = (app) => app.addProcedure(PF.model.newProcedure({ ...guides.REVIEW, status: 'propuesto' }));

  /* Sección «Guías de Francisco» en Procedimientos: las 11 fichas y el procedimiento de ejemplo. */
  let chosenProject = '';
  function section(app) {
    const projects = PF.store.db.projects;
    if (!projects.some((x) => x.id === chosenProject)) chosenProject = projects[0] ? projects[0].id : '';
    const project = () => projects.find((x) => x.id === chosenProject) || null;
    return el('section', { class: 'guides', 'aria-labelledby': 'guides-title' },
      el('h2', { id: 'guides-title', class: 'guides-h' }, `Guías de ${guides.AUTHOR}`),
      el('p', { class: 'muted' }, `Estas guías ayudan a tus pasos: se ofrecen solas cuando un paso las necesita (mira la etiqueta junto al paso) y también al buscar con Ctrl K. La serie «${guides.SERIES}» explica una app por dentro con analogías del día a día; cada guía trae una instrucción para tu IA que se completa con los datos de tu proyecto.`),
      projects.length ? el('div', { class: 'row guides-bar' },
        ui.select('Rellenar con los datos de', chosenProject, Object.fromEntries(projects.map((x) => [x.id, x.name])), (v) => { chosenProject = v; }, { id: 'guides-project' })) : el('p', { class: 'muted' }, 'Crea un proyecto para que las guías se rellenen con tus datos.'),
      el('ul', { class: 'glist' }, guides.ALL.map((x) => el('li', { class: `card gcard${x.num ? '' : ' gfeat'}` },
        el('p', { class: 'g-kicker' }, x.num ? `Capítulo ${x.num} · ${x.concept}` : `Empieza aquí · ${x.concept}`),
        el('h3', null, x.title),
        el('p', { class: 'muted' }, x.summary),
        button('Abrir guía', () => open(app, x.id, project()), { id: `guide-${x.id}`, 'aria-label': `Abrir la guía ${x.title}` })))),
      el('div', { class: 'card gready' },
        el('h3', null, `Procedimiento listo: ${guides.REVIEW.name}`),
        el('p', { class: 'muted' }, 'Un procedimiento ya armado que reúne las guías. Se guarda como «Propuesto».'),
        button('Añadir a mis procedimientos', () => addReview(app), { icon: 'plus', id: 'add-review' })));
  }

  /* Comandos para la paleta Ctrl K. */
  /* Sugerencia al buscar en Ctrl K: la guía que encaja con lo que se quiere hacer. */
  const suggest = (q) => {
    const x = guides.match(q);
    return x ? [['Sugerida', `Guía de ${guides.AUTHOR}: ${x.title}`, '', () => open(PF.app, x.id, current())]] : [];
  };

  const commands = () => [
    ...guides.ALL.map((x) => [`Guías de ${guides.AUTHOR}`, `Guía: ${x.title}`, '', () => open(PF.app, x.id, current())]),
    [`Guías de ${guides.AUTHOR}`, `Añadir procedimiento: ${guides.REVIEW.name}`, '', () => addReview(PF.app)]
  ];

  PF.guideUI = { open, close, tag, chooser, section, commands, suggest };
})(window.PF);
