/* Paleta de comandos (Ctrl+K), atajos de teclado, modo compacto y luz que sigue al puntero. */
(function (PF) {
  'use strict';
  const { el, icon } = PF.ui;
  const DENSITY = 'projectflow.densidad';
  const mac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
  const MOD = mac ? '⌘' : 'Ctrl';

  /* Modo compacto: menos aire para quien trabaja con mucha información. */
  const compact = {
    get: () => { try { return localStorage.getItem(DENSITY) === 'compacto'; } catch (e) { return false; } },
    set(on) {
      try { if (on) localStorage.setItem(DENSITY, 'compacto'); else localStorage.removeItem(DENSITY); } catch (e) { /* sin almacenamiento */ }
      document.documentElement.toggleAttribute('data-compact', on);
      const b = document.getElementById('density');
      if (b) b.setAttribute('aria-pressed', String(on));
    },
    toggle() { compact.set(!compact.get()); PF.ui.toast(compact.get() ? 'Modo compacto activado' : 'Modo cómodo activado'); }
  };
  compact.set(compact.get());

  const go = (hash) => () => { location.hash = hash; };
  const newProject = () => { location.hash = '#/'; setTimeout(() => document.getElementById('new-name')?.focus(), 60); };
  const setTheme = (v, name) => () => {
    PF.theme.set(v);
    document.getElementById('theme').value = v;
    PF.ui.toast(`Apariencia: ${name}`);
  };

  /* Cada comando: [grupo, texto, atajo, acción]. Proyectos y procedimientos se leen al abrir. */
  function commands() {
    const db = PF.store.db;
    return [
      ['Ir a', 'Proyectos', 'G P', go('#/')],
      ['Ir a', 'Crear con IA', 'G C', go('#/crear')],
      ['Ir a', 'Procedimientos', 'G R', go('#/procedimientos')],
      ['Ir a', 'Instrucciones IA', 'G I', go('#/ia')],
      ['Ir a', 'Datos y respaldo', 'G D', go('#/datos')],
      ['Acciones', 'Nuevo proyecto', 'N', newProject],
      ['Acciones', 'Alternar modo compacto', '⇧ D', compact.toggle],
      ['Acciones', 'Apariencia: automática', '', setTheme('auto', 'automática')],
      ['Acciones', 'Apariencia: carbón (oscuro)', '', setTheme('carbon', 'carbón')],
      ['Acciones', 'Apariencia: crema (claro)', '', setTheme('crema', 'crema')],
      ['Acciones', 'Sonido de teclas: activar o apagar', '⇧ S', sound.toggle],
      ['Acciones', 'Ver atajos de teclado', '?', () => setTimeout(help, 0)],
      ...db.projects.map((p) => ['Proyectos', p.name || 'Sin nombre', '', go(`#/p/${p.id}/ficha`)]),
      ...db.procedures.map((p) => ['Procedimientos', p.name || 'Sin nombre', '', go(`#/procedimientos/${p.id}`)]),
      ...PF.guideUI.commands()
    ];
  }

  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  /* Coincidencia en orden («nupr» encuentra «Nuevo proyecto»); premia letras seguidas. */
  function score(text, query) {
    if (!query) return 1;
    const t = plain(text);
    let at = 0;
    let points = 0;
    let last = -2;
    for (const ch of plain(query).replace(/\s+/g, '')) {
      const i = t.indexOf(ch, at);
      if (i < 0) return 0;
      points += i === last + 1 ? 3 : 1;
      last = i;
      at = i + 1;
    }
    return points + (t.startsWith(plain(query)) ? 10 : 0);
  }

  let dialog = null;
  let back = null;
  function close() {
    if (!dialog) return;
    dialog.remove();
    dialog = null;
    if (back && document.contains(back)) back.focus();
  }

  function open() {
    if (dialog) return;
    back = document.activeElement;
    const all = commands();
    let shown = all;
    let active = 0;
    const list = el('ul', { id: 'pal-list', role: 'listbox', class: 'pal-list', 'aria-label': 'Comandos' });
    const input = el('input', {
      id: 'pal-input', type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false',
      'aria-expanded': 'true', 'aria-controls': 'pal-list', 'aria-autocomplete': 'list',
      placeholder: 'Escribe un comando o busca un proyecto…', 'aria-label': 'Buscar comando'
    });
    const run = (c) => { close(); c[3](); };
    const paint = () => {
      const items = [];
      let group = '';
      shown.forEach((c, i) => {
        if (c[0] !== group) { group = c[0]; items.push(el('li', { class: 'pal-group', role: 'presentation' }, group)); }
        items.push(el('li', {
          id: `pal-${i}`, role: 'option', class: 'pal-item', 'aria-selected': String(i === active),
          onmousemove: () => { if (active !== i) { active = i; mark(); } }, onclick: () => run(c)
        }, el('span', null, c[1]), c[2] ? el('kbd', null, c[2]) : null));
      });
      if (!shown.length) items.push(el('li', { class: 'pal-none', role: 'presentation' }, 'Nada coincide. Prueba con otra palabra.'));
      list.replaceChildren(...items);
      mark();
    };
    const mark = () => {
      list.querySelectorAll('[role=option]').forEach((o) => o.setAttribute('aria-selected', String(o.id === `pal-${active}`)));
      const cur = document.getElementById(`pal-${active}`);
      if (cur) { input.setAttribute('aria-activedescendant', cur.id); cur.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    };
    input.addEventListener('input', () => {
      const q = input.value.trim();
      const found = q ? all.map((c) => [c, score(c[1], q)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0]) : all;
      const extra = q.length >= 3 ? PF.guideUI.suggest(q) : [];
      if (q.length >= 3 && !found.length) extra.push(['Crear', `Crear con IA: «${q.length > 60 ? `${q.slice(0, 59)}…` : q}»`, '', () => { Object.assign(PF.app.wiz, { mode: 'crear', need: q, prompt: '', response: '', result: null }); location.hash = '#/crear'; }]);
      shown = q ? [...extra, ...found] : all;
      active = 0;
      paint();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (shown.length) { active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; mark(); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (shown[active]) run(shown[active]);
      } else if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') e.preventDefault(); // el foco se queda en la paleta
    });
    dialog = el('div', { class: 'pal-back', onmousedown: (e) => { if (e.target === e.currentTarget) close(); } },
      el('div', { class: 'pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paleta de comandos' },
        el('div', { class: 'pal-search' }, icon('search'), input, el('kbd', null, 'Esc')),
        list,
        el('div', { class: 'pal-foot' }, el('span', null, el('kbd', null, '↑'), el('kbd', null, '↓'), ' moverse'), el('span', null, el('kbd', null, '↵'), ' abrir'), el('span', null, el('kbd', null, '?'), ' atajos'))));
    document.body.append(dialog);
    paint();
    input.focus();
  }

  function help() {
    if (dialog) return;
    back = document.activeElement;
    const rows = [[`${MOD} K`, 'Abrir la paleta de comandos'], ['/', 'Abrir la paleta de comandos'], ['G luego P · C · R · I · D', 'Ir a Proyectos, Crear, Procedimientos, Instrucciones o Datos'], ['N', 'Nuevo proyecto'], ['⇧ D', 'Modo compacto'], ['⇧ S', 'Sonido de teclas'], ['?', 'Esta ayuda'], ['Esc', 'Cerrar']];
    const ok = el('button', { type: 'button', class: 'btn primary', onclick: close }, 'Entendido');
    dialog = el('div', { class: 'pal-back', onmousedown: (e) => { if (e.target === e.currentTarget) close(); }, onkeydown: (e) => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); if (e.key === 'Escape') close(); } } },
      el('div', { class: 'pal help', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'help-title' },
        el('h2', { id: 'help-title' }, 'Atajos de teclado'),
        el('dl', null, rows.map(([k, v]) => [el('dt', null, k.split(' ').map((x) => (x === 'luego' || x === '·' ? ` ${x} ` : el('kbd', null, x)))), el('dd', null, v)])),
        el('div', { class: 'actions' }, ok)));
    document.body.append(dialog);
    ok.focus();
  }

  /* Atajos de una tecla: solo fuera de campos de texto, para no estorbar al escribir. */
  const typing = (t) => t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName);
  const JUMP = { p: '#/', c: '#/crear', r: '#/procedimientos', i: '#/ia', d: '#/datos' };
  let pending = 0;
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dialog) close(); else open(); return; }
    if (dialog || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (pending && Date.now() - pending < 1200 && JUMP[e.key.toLowerCase()]) { e.preventDefault(); pending = 0; location.hash = JUMP[e.key.toLowerCase()]; return; }
    pending = 0;
    if (e.key === '/') { e.preventDefault(); open(); } else if (e.key === '?') { e.preventDefault(); help(); } else if (e.key === 'D' && e.shiftKey) { e.preventDefault(); compact.toggle(); } else if (e.key === 'S' && e.shiftKey) { e.preventDefault(); sound.toggle(); } else if (e.key === 'g') pending = Date.now();
    else if (e.key === 'n') { e.preventDefault(); newProject(); }
  });

  /* Efectos: onda al pulsar una tecla, chispas al marcar una parada y sonido de tecla (opcional). */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SOUND = 'projectflow.sonido';
  const sound = {
    on: (() => { try { return localStorage.getItem(SOUND) === 'si'; } catch (e) { return false; } })(),
    ctx: null,
    toggle() {
      sound.on = !sound.on;
      try { if (sound.on) localStorage.setItem(SOUND, 'si'); else localStorage.removeItem(SOUND); } catch (e) { /* sin almacenamiento */ }
      PF.ui.toast(sound.on ? 'Sonido de teclas activado' : 'Sonido de teclas apagado');
      if (sound.on) click(1);
    }
  };
  /* Clic mecánico corto: ruido filtrado, sin archivos de audio. */
  function click(level) {
    if (!sound.on) return;
    try {
      const ctx = sound.ctx || (sound.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const len = Math.floor(ctx.sampleRate * 0.03);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      filter.type = 'bandpass';
      filter.frequency.value = 1800 + level * 900;
      gain.gain.value = 0.35;
      src.buffer = buf;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch (e) { /* sin audio */ }
  }
  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest?.('.btn, .st button, .mode');
    if (!t || t.disabled) return;
    click(t.classList.contains('primary') ? 0 : 1);
    if (still.matches) return;
    const r = t.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const rip = el('span', { class: 'rip', 'aria-hidden': 'true' });
    [['--s', `${size}px`], ['left', `${e.clientX - r.left - size / 2}px`], ['top', `${e.clientY - r.top - size / 2}px`]].forEach(([k, v]) => rip.style.setProperty(k, v));
    t.append(rip);
    setTimeout(() => rip.remove(), 600);
  }, { passive: true });
  /* En fase de captura: la app redibuja al marcar, así que medimos antes. */
  document.addEventListener('change', (e) => {
    const box = e.target;
    if (box.type !== 'checkbox' || !box.checked) return;
    click(2);
    if (still.matches) return;
    const r = box.getBoundingClientRect();
    const color = getComputedStyle(box).getPropertyValue('--lc').trim() || '#f26a1b';
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 26;
      const sp = el('span', { class: 'spark', 'aria-hidden': 'true' });
      [['left', `${r.left + r.width / 2}px`], ['top', `${r.top + r.height / 2}px`], ['--dx', `${Math.cos(a) * dist}px`], ['--dy', `${Math.sin(a) * dist}px`], ['--c', i % 3 ? color : 'currentColor']]
        .forEach(([k, v]) => sp.style.setProperty(k, v));
      document.body.append(sp);
      setTimeout(() => sp.remove(), 700);
    }
  }, true);

  const kbd = document.getElementById('open-palette');
  if (kbd) {
    kbd.querySelector('kbd').textContent = `${MOD} K`;
    kbd.addEventListener('click', open);
  }
  document.getElementById('density')?.addEventListener('click', compact.toggle);

  PF.palette = { open, close, help, compact };
})(window.PF);
