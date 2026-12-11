/* Persistencia en localStorage. Nunca pisa datos que no supo leer. */
(function (PF) {
  'use strict';
  const KEY = 'projectflow.v1';
  const { model } = PF;
  const store = { KEY, db: model.emptyDb(), problem: '', locked: false };

  store.load = function () {
    let raw;
    store.problem = '';
    store.locked = false;
    try { raw = localStorage.getItem(KEY); } catch (e) {
      store.problem = 'Este navegador no permite guardar datos. Descarga tu trabajo antes de cerrar.';
      return;
    }
    if (raw === null) { store.db = model.emptyDb(); return; }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.projects)) throw new Error('forma');
      store.db = model.normalizeDb(parsed);
    } catch (e) {
      store.db = model.emptyDb();
      try {
        localStorage.setItem(`${KEY}.dañado.${Date.now()}`, raw);
        store.problem = 'Los datos guardados estaban dañados. Se apartó una copia y se empezó de cero.';
      } catch (e2) {
        store.locked = true;
        store.problem = 'Los datos guardados están dañados y no se pudo copiarlos: no se guardará nada encima.';
      }
    }
  };

  store.save = function () {
    if (store.locked) return false;
    try { localStorage.setItem(KEY, JSON.stringify(store.db)); return true; } catch (e) { return false; }
  };

  PF.store = store;
})(window.PF);
