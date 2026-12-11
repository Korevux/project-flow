/* Inicio, instrucciones para IA y datos. */
(function (PF) {
  'use strict';
  const { model, io, prompts, store, ui } = PF;
  const { el, button, field, select, bar, empty } = ui;

  function home(app) {
    const data = { name: '', description: '', goal: '', status: 'idea' };
    let template = model.TEMPLATES[0].id;
    const set = (key) => (v) => { data[key] = v; };
    const form = el('form', {
      class: 'card', onsubmit: (e) => {
        e.preventDefault();
        if (!data.name.trim()) { ui.invalid(document.getElementById('new-name'), 'Ponle un nombre al proyecto.'); return; }
        app.addProject(model.createProject(data, template));
      }
    },
      el('h2', null, 'Nuevo proyecto'),
      field('Nombre', '', set('name'), { id: 'new-name', placeholder: 'Ej.: Agenda para mi barbería', max: 120 }),
      field('Descripción', '', set('description'), { id: 'new-description', multiline: true, rows: 2, placeholder: 'La idea, aunque esté desordenada.' }),
      field('Objetivo', '', set('goal'), { id: 'new-goal', placeholder: '¿Cómo sabrás que quedó listo?' }),
      el('div', { class: 'row' },
        select('Estado', data.status, model.PROJECT_STATUS, set('status'), { id: 'new-status' }),
        select('Fases iniciales', template, Object.fromEntries(model.TEMPLATES.map((t) => [t.id, t.name])), (v) => { template = v; }, { id: 'new-template' })),
      button('Crear proyecto', null, { icon: 'plus', cls: 'primary' }));

    const projects = [...store.db.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return [
      el('h1', null, 'De la idea al método'),
      el('p', { class: 'lead' }, 'Ordena tu idea, avanza por fases, anota decisiones y convierte lo aprendido en procedimientos que puedas repetir. Sin cuenta ni servidor.'),
      el('div', { class: 'card hero' },
        el('h2', null, 'Que la IA te arme los procedimientos'),
        el('ol', { class: 'flow' },
          el('li', null, el('strong', null, 'Cuéntale qué necesitas'), ' (y tus pasos, si ya los tienes).'),
          el('li', null, el('strong', null, 'Pega su respuesta aquí'), ': queda guardada como procedimiento «Propuesto».'),
          el('li', null, el('strong', null, 'Úsalo en tus trabajos'), ' y marca cada paso. Si lo repites mucho, conviértelo en skill.')),
        el('a', { class: 'btn primary', href: '#/crear', id: 'start-ai' }, 'Crear con IA')),
      el('h2', null, 'Tus proyectos'),
      projects.length
        ? el('ul', { class: 'grid' }, projects.map((p) => el('li', { class: 'card proj', style: `--lc:${ui.line(p).color}` },
          el('div', { class: 'row' }, ui.chip(p), el('span', { class: `tag ${p.status}` }, model.PROJECT_STATUS[p.status])),
          el('h3', null, el('a', { href: `#/p/${p.id}` }, p.name)),
          p.stages.length ? ui.metro(p, null, true) : null,
          bar(model.progress(p)),
          el('p', { class: 'muted' }, `Sigue: ${model.nextStep(p).text}`))))
        : empty('Aún no tienes proyectos. Crea el primero abajo o mira un ejemplo.', button('Ver un ejemplo', () => app.addExample())),
      form
    ];
  }

  function ai(app) {
    const choice = app.ai;
    if (!store.db.projects.some((p) => p.id === choice.project)) choice.project = '';
    const names = Object.fromEntries([['', 'Sin proyecto'], ...store.db.projects.map((p) => [p.id, p.name])]);
    const output = el('textarea', { id: 'prompt', rows: 18, spellcheck: 'false' });
    const refresh = () => { output.value = prompts.build(choice.type, store.db.projects.find((p) => p.id === choice.project), store.db.procedures); };
    refresh();
    return [
      el('h1', null, 'Instrucciones para IA'),
      el('p', { class: 'lead' }, 'Genera un texto para pegar en Claude Code u otro asistente. Aquí no se envía nada: tú decides qué copiar. Revisa que no lleve datos privados.'),
      el('div', { class: 'card' },
        el('div', { class: 'row' },
          select('¿Qué necesitas?', choice.type, Object.fromEntries(prompts.TYPES.map(([id, title]) => [id, title])), (v) => { choice.type = v; refresh(); }, { id: 'ai-type' }),
          select('Proyecto', choice.project, names, (v) => { choice.project = v; refresh(); }, { id: 'ai-project' })),
        el('div', { class: 'field' }, el('label', { for: 'prompt' }, 'Instrucción (puedes editarla)'), output),
        el('div', { class: 'actions' },
          button('Copiar instrucción', () => ui.copy(output.value), { icon: 'copy', cls: 'primary' }),
          button('Descargar', () => ui.download(`instruccion-${choice.type}.md`, output.value), { icon: 'download' })))
    ];
  }

  function installCard() {
    const pwa = PF.pwa;
    const note = el('p', { class: 'muted', id: 'persist-status' }, 'Comprobando…');
    pwa.persistStatus().then((t) => { note.textContent = t; });
    const how = pwa.standalone() ? el('p', null, 'Ya estás usando Project Flow como app.')
      : pwa.canInstall() ? button('Instalar Project Flow', () => pwa.install(), { cls: 'primary', icon: 'download' })
        : pwa.isIOS() ? el('p', null, 'En iPhone o iPad: pulsa el botón Compartir de Safari y elige «Añadir a pantalla de inicio».')
          : el('p', null, 'Busca «Instalar app» o «Añadir a pantalla de inicio» en el menú de tu navegador.');
    return el('div', { class: 'card' }, el('h2', null, 'Instalar y proteger tus datos'),
      el('p', { class: 'muted' }, 'Instalada se abre como una app, con su icono, y funciona sin conexión.'),
      how, note,
      button('Proteger mis datos', async () => {
        const ok = await pwa.protect();
        note.textContent = await pwa.persistStatus();
        ui.toast(ok ? 'Datos protegidos' : 'El navegador no lo concedió: instala la app o usa la copia de seguridad.');
      }));
  }

  function data(app) {
    return [
      el('h1', null, 'Tus datos'),
      el('p', { class: 'lead' }, 'Se guardan solo en este navegador. No hay servidor, cuentas ni rastreadores. Si borras los datos del navegador sin un respaldo, perderás tus proyectos.'),
      el('div', { class: 'card' }, el('h2', null, 'Respaldo completo'),
        el('p', { class: 'muted' }, `Proyectos: ${store.db.projects.length} · Procedimientos: ${store.db.procedures.length}`),
        button('Descargar respaldo (JSON)', () => ui.download(`project-flow-${model.today()}.json`, io.backupFile(store.db), 'application/json'), { icon: 'download', cls: 'primary' })),
      installCard(),
      el('div', { class: 'card' }, el('h2', null, 'Importar'),
        el('label', { for: 'import' }, 'Archivo JSON de Project Flow (respaldo, proyecto o procedimiento)'),
        el('input', { type: 'file', id: 'import', accept: '.json,application/json', onchange: (e) => app.importFile(e.target) })),
      el('div', { class: 'card' }, el('h2', null, 'Borrar todo'),
        button('Borrar todos los datos', () => app.wipe(), { icon: 'trash', cls: 'danger' }))
    ];
  }

  Object.assign(PF.views, { home, ai, data });
})(window.PF);
