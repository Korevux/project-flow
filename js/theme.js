/* Apariencia: se aplica antes de pintar para que no parpadee. Sin dependencias del resto de la app. */
(function () {
  'use strict';
  var KEY = 'projectflow.tema';
  var PF = (window.PF = window.PF || {});
  function get() {
    try { var v = localStorage.getItem(KEY); return v === 'crema' || v === 'carbon' ? v : 'auto'; } catch (e) { return 'auto'; }
  }
  function apply(v) {
    var root = document.documentElement;
    if (v === 'crema' || v === 'carbon') root.setAttribute('data-theme', v);
    else root.removeAttribute('data-theme');
  }
  PF.theme = {
    get: get,
    set: function (v) {
      try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* sin almacenamiento */ }
      apply(v);
    }
  };
  apply(get());
  try { if (localStorage.getItem('projectflow.densidad') === 'compacto') document.documentElement.setAttribute('data-compact', ''); } catch (e) { /* sin almacenamiento */ }
})();
