/* Persistencia en localStorage. Nunca pisa datos que no supo leer ni lo que otra pestaña guardó. */
(function (PF) {
  'use strict';
  const KEY = 'projectflow.v1';
  const { model } = PF;
  const KINDS = ['projects', 'procedures'];
  const mark = () => ({ projects: new Set(), procedures: new Set() });
  let dirty = mark(); // elementos que esta pestaña cambió y aún no guardó
  let removed = mark(); // elementos que esta pestaña borró
  let loadedRaw = null; // lo último que se leyó o escribió
  let wholesale = false; // borrado total pendiente
  const store = { KEY, db: model.emptyDb(), problem: '', locked: false, conflict: false };

  const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return undefined; } };
  const kindOf = (obj) => KINDS.find((k) => store.db[k].includes(obj));

  store.touched = (obj) => { const k = kindOf(obj); if (k) { dirty[k].add(obj.id); removed[k].delete(obj.id); } };
  store.removed = (kind, id) => { removed[kind].add(id); dirty[kind].delete(id); };
  store.touchAll = () => KINDS.forEach((k) => store.db[k].forEach((x) => dirty[k].add(x.id)));
  store.reset = () => { store.db = model.emptyDb(); dirty = mark(); removed = mark(); wholesale = true; };

  store.load = function () {
    store.problem = '';
    store.locked = false;
    dirty = mark(); removed = mark(); wholesale = false;
    const raw = read();
    if (raw === undefined) {
      store.problem = 'Este navegador no permite guardar datos. Descarga tu trabajo antes de cerrar.';
      return;
    }
    loadedRaw = raw;
    if (raw === null) { store.db = model.emptyDb(); return; }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.projects)) throw new Error('forma');
      if (parsed.version !== 1) {
        store.db = model.emptyDb();
        store.locked = true;
        store.problem = 'Los datos guardados son de una versión más nueva de Project Flow. No se tocarán: actualiza la aplicación.';
        return;
      }
      store.db = model.normalizeDb(parsed);
    } catch (e) {
      store.db = model.emptyDb();
      try {
        Object.keys(localStorage).filter((k) => k.startsWith(`${KEY}.dañado.`)).forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(`${KEY}.dañado.${Date.now()}`, raw);
        store.problem = 'Los datos guardados estaban dañados. Se apartó una copia y se empezó de cero.';
      } catch (e2) {
        store.locked = true;
        store.problem = 'Los datos guardados están dañados y no se pudo copiarlos: no se guardará nada encima.';
      }
    }
  };

  /* Si otra pestaña guardó, se mezcla elemento por elemento: lo que yo cambié gana, lo demás se toma de lo guardado. */
  store.sync = function () {
    const raw = read();
    if (raw === undefined || raw === loadedRaw || store.locked) return false;
    loadedRaw = raw;
    let other;
    try { other = raw === null ? model.emptyDb() : model.normalizeDb(JSON.parse(raw)); } catch (e) { return false; }
    KINDS.forEach((k) => {
      const mine = new Map(store.db[k].map((x) => [x.id, x]));
      const theirs = new Set(other[k].map((x) => x.id));
      const out = other[k].filter((x) => !removed[k].has(x.id)).map((x) => {
        if (!dirty[k].has(x.id) || !mine.has(x.id)) return x;
        if (JSON.stringify(x) !== JSON.stringify(mine.get(x.id))) store.conflict = true;
        return mine.get(x.id);
      });
      store.db[k].forEach((x) => { if (dirty[k].has(x.id) && !theirs.has(x.id)) out.push(x); });
      store.db[k] = out;
    });
    return true;
  };

  store.save = function () {
    if (store.locked) return false;
    try {
      if (!wholesale) store.sync();
      const text = JSON.stringify(store.db);
      localStorage.setItem(KEY, text);
      loadedRaw = text;
      dirty = mark(); removed = mark(); wholesale = false;
      return true;
    } catch (e) { return false; }
  };

  PF.store = store;
})(window.PF);
