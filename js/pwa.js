/* App instalable: registro del service worker, aviso de versión nueva, instalar, sin conexión y almacenamiento protegido. */
(function (PF) {
  'use strict';
  const { el, button, toast } = PF.ui;
  const VERSION = '1.3.0';
  let installEvent = null;
  let askedUpdate = false;

  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function showUpdate(worker) {
    if (document.getElementById('update')) return;
    const bar = el('div', { id: 'update', class: 'warning update', role: 'status' },
      'Hay una versión nueva de Project Flow. ',
      button('Actualizar', () => { askedUpdate = true; worker.postMessage('actualizar'); }, { cls: 'primary' }));
    document.body.prepend(bar);
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (askedUpdate) location.reload(); });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const watch = (worker) => worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => { if (reg.installing) watch(reg.installing); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => { /* sin service worker la app sigue funcionando */ });
  }

  const installButton = document.getElementById('install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e;
    installButton.hidden = false;
  });
  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    installEvent = null;
    installButton.hidden = true;
  };
  installButton.addEventListener('click', install);
  window.addEventListener('appinstalled', () => { installButton.hidden = true; toast('Project Flow quedó instalada'); });

  const status = document.getElementById('status');
  const showOnline = () => {
    status.textContent = navigator.onLine ? `Versión ${VERSION}` : `Versión ${VERSION} · Sin conexión: todo sigue funcionando`;
  };
  window.addEventListener('online', () => { showOnline(); toast('Conexión recuperada'); });
  window.addEventListener('offline', () => { showOnline(); toast('Sin conexión: todo sigue funcionando'); });
  showOnline();

  async function persistStatus() {
    if (!navigator.storage || !navigator.storage.persisted) return 'Este navegador no permite pedir protección del almacenamiento.';
    return (await navigator.storage.persisted())
      ? 'Protegido: el navegador no borrará tus datos para liberar espacio.'
      : 'Sin proteger: el navegador podría borrar los datos si falta espacio o pasan muchos días sin abrirla.';
  }
  async function protect() {
    if (!navigator.storage || !navigator.storage.persist) return false;
    return navigator.storage.persist();
  }

  PF.pwa = { VERSION, standalone, isIOS, canInstall: () => Boolean(installEvent), install, persistStatus, protect };
})(window.PF);
