/* Rutas, guardado y acciones. */
(function (PF) {
  'use strict';
  const { model, io, store, ui, views } = PF;
  const main = document.getElementById('main');
  let timer = null;
  let rendered = false;
  let creating = false; // evita crear dos veces con un doble clic

  function warn(text) {
    const box = document.getElementById('warning');
    box.textContent = text;
    box.hidden = !text;
  }

  function persist() {
    clearTimeout(timer);
    timer = null;
    if (store.save()) { if (!store.problem) warn(''); return true; }
    warn(store.problem || 'No se pudo guardar (¿almacenamiento lleno o bloqueado?). Descarga un respaldo en «Datos».');
    return false;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(persist, 300); };

  const route = () => location.hash.replace(/^#\/?/, '').split('/');
  const missing = (what) => [ui.el('h1', null, `${what} no encontrado`), ui.el('a', { href: '#/' }, 'Volver al inicio')];

  function screen(section, id, tab) {
    if (section === 'p') {
      const p = store.db.projects.find((x) => x.id === id);
      return p ? views.project(app, p, tab) : missing('Proyecto');
    }
    if (section === 'procedimientos') {
      if (!id) return views.procedureList(app);
      const p = store.db.procedures.find((x) => x.id === id);
      return p ? views.procedure(app, p) : missing('Procedimiento');
    }
    if (section === 'crear') return views.wizard(app);
    if (section === 'ia') return views.ai(app);
    if (section === 'datos') return views.data(app);
    return views.home(app);
  }

  function render(focusId) {
    const [section, id, tab] = route();
    const keep = focusId || document.activeElement.id;
    const y = window.scrollY;
    creating = false;
    main.replaceChildren(...screen(section, id, tab).filter(Boolean));
    const title = main.querySelector('h1')?.textContent || main.querySelector('#p-name, #pc-name')?.value;
    document.title = title ? `${title} · Project Flow` : 'Project Flow';
    const nav = section === 'p' ? '' : section || '';
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, y);
    const target = keep && document.getElementById(keep);
    if (target) target.focus();
    else if (rendered && document.activeElement === document.body) main.focus({ preventScroll: true });
    rendered = true; // al abrir, el foco se queda al principio de la página
  }

  const app = {
    ai: { type: 'analizar', project: '' },
    wiz: { mode: 'crear', need: '', steps: '', procId: '', projectId: '', prompt: '', response: '', result: null },
    refresh(focusId) { render(focusId); },
    /* Guarda con una pequeña espera, sin redibujar para no perder el cursor. */
    touch(p) {
      p.updatedAt = model.now();
      store.touched(p);
      later();
      const link = document.getElementById('next-step');
      if (link) {
        const next = model.nextStep(p);
        link.textContent = next.text;
        link.href = `#/p/${p.id}/${next.tab}`;
      }
    },
    change(p, focusId) {
      p.updatedAt = model.now();
      store.touched(p);
      persist();
      render(focusId);
    },
    addProject(p) {
      if (creating) return;
      creating = true;
      store.db.projects.push(p);
      store.touched(p);
      persist();
      location.hash = `#/p/${p.id}/ficha`;
    },
    addExample() {
      const p = model.createProject({
        name: 'Ejemplo: recordatorios para una barbería', status: 'activo',
        description: 'Algo para que la gente no olvide su cita.',
        goal: 'El aviso sale el día anterior sin hacerlo a mano.'
      }, 'ia');
      p.problem = 'Varias citas se pierden cada semana.';
      p.audience = 'Una barbería con una sola silla.';
      p.stages[0].status = 'hecha';
      p.stages[0].tasks.forEach((t) => { t.done = true; });
      p.stages[1].status = 'curso';
      p.decisions.push(model.newDecision({ date: model.today(), choice: 'Avisar por mensaje al teléfono', why: 'Los clientes no revisan el correo', alternatives: 'Correo; llamada' }));
      p.learnings.push(model.newLearning({ date: model.today(), problem: 'El alcance era demasiado grande', solution: 'Hablar con la persona usuaria antes de construir', worked: 'Una charla de 15 minutos', failed: 'Suponer lo que necesitaba' }));
      app.addProject(p);
    },
    removeProject(p) {
      if (!confirm(`¿Borrar «${p.name}» con sus fases, decisiones y aprendizajes? Sus procedimientos se conservan. No se puede deshacer.`)) return;
      store.db.projects = store.db.projects.filter((x) => x !== p);
      store.removed('projects', p.id);
      persist();
      location.hash = '#/';
    },
    addProcedure(p) {
      if (creating) return;
      creating = true;
      store.db.procedures.push(p);
      store.touched(p);
      persist();
      location.hash = `#/procedimientos/${p.id}`;
    },
    addGuideStep(procId, text, guideId) {
      const step = { id: model.uid(), text, guide: guideId };
      if (!procId) { this.addProcedure(model.newProcedure({ name: 'Procedimiento con guías', steps: [step] })); return; }
      const proc = store.db.procedures.find((x) => x.id === procId);
      if (!proc) return;
      proc.steps.push(step);
      store.touched(proc);
      persist();
      location.hash = `#/procedimientos/${proc.id}`;
    },
    removeProcedure(p) {
      if (!confirm(`¿Borrar el procedimiento «${p.name}»? No se puede deshacer.`)) return;
      store.db.procedures = store.db.procedures.filter((x) => x !== p);
      store.removed('procedures', p.id);
      persist();
      location.hash = '#/procedimientos';
    },
    async importFile(input) {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 5 * 1024 * 1024) throw new Error('El archivo pesa más de 5 MB.');
        const { incoming, repeated } = io.readImport(store.db, await file.text());
        const replace = repeated > 0 && confirm(`${repeated} elemento(s) del archivo ya existen.\n\nAceptar: REEMPLAZAR los actuales por los del archivo.\nCancelar: no reemplazar.`);
        if (repeated > 0 && !replace && !confirm('¿Importarlos como copias, sin tocar los actuales?\n\nCancelar: no importar nada.')) {
          input.value = '';
          return;
        }
        const added = io.applyImport(store.db, incoming, replace);
        store.touchAll();
        if (persist()) ui.toast(`Importado: ${added.projects} proyecto(s), ${added.procedures} procedimiento(s)`);
        render();
      } catch (e) { ui.toast(e.message); }
      input.value = '';
    },
    wipe() {
      if (!confirm('¿Borrar TODOS los proyectos y procedimientos de este navegador? Descarga antes un respaldo.')) return;
      store.reset();
      store.locked = false;
      if (persist()) ui.toast('Datos borrados');
      render();
    }
  };

  window.addEventListener('hashchange', () => {
    if (timer) persist();
    render();
    window.scrollTo(0, 0);
  });
  document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  window.addEventListener('pagehide', () => { if (timer) persist(); });
  /* Otra pestaña guardó: se mezcla con lo tuyo, elemento por elemento. */
  window.addEventListener('storage', (e) => {
    if (e.key !== store.KEY && e.key !== null) return;
    if (!store.sync()) return;
    if (store.conflict) { store.conflict = false; ui.toast('Otra pestaña cambió lo mismo que tú: se guardó tu versión.'); }
    if (timer) persist();
    warn(store.problem);
    render();
  });

  const themeSelect = document.getElementById('theme');
  themeSelect.value = PF.theme.get();
  themeSelect.addEventListener('change', (e) => PF.theme.set(e.target.value));

  PF.app = app; // para abrir guías desde la paleta
  store.load();
  warn(store.problem);
  render();
})(window.PF);
