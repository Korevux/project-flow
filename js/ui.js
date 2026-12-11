/* Piezas de interfaz. El texto del usuario entra siempre como texto, nunca como HTML. */
(function (PF) {
  'use strict';
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    const { value, ...rest } = props || {};
    Object.entries(rest).forEach(([k, v]) => {
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'style') { // por CSSOM: la política de seguridad bloquea el atributo style
        v.split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) node.style.setProperty(d.slice(0, i).trim(), d.slice(i + 1).trim()); });
      }
      else if (v === true) node.setAttribute(k, '');
      else if (v !== false && v != null) node.setAttribute(k, v);
    });
    node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    if (value !== undefined) node.value = value; // después de añadir <option>
    return node;
  }

  const PATHS = {
    plus: 'M12 5v14M5 12h14', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', up: 'M12 19V5M6 11l6-6 6 6',
    down: 'M12 5v14M6 13l6 6 6-6', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
    check: 'M5 13l4 4 10-10', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    rows: 'M4 6h16M4 12h16M4 18h16'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    Object.entries({ viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true', class: 'icon' }).forEach(([k, v]) => svg.setAttribute(k, v));
    path.setAttribute('d', PATHS[name]);
    svg.append(path);
    return svg;
  }

  /* opts: icon, cls, only (solo icono, label pasa a aria-label), y atributos extra. */
  function button(label, onclick, opts = {}) {
    const { icon: name, cls = '', only, ...extra } = opts;
    return el('button', { type: onclick ? 'button' : 'submit', class: `btn ${cls}${only ? ' only' : ''}`.trim(), 'aria-label': only ? label : false, title: only ? label : false, ...(onclick ? { onclick } : {}), ...extra },
      name ? icon(name) : null, only ? null : label);
  }

  function wrap(id, label, control, hidden) {
    return el('div', { class: 'field' }, el('label', { for: id, class: hidden ? 'sr' : '' }, label), control);
  }
  /* Campo con etiqueta; onChange recibe el valor mientras se escribe. */
  function field(label, value, onChange, opts = {}) {
    const id = opts.id || `f-${PF.model.uid()}`;
    const input = el(opts.multiline ? 'textarea' : 'input', {
      id, value, rows: opts.multiline ? opts.rows || 3 : false, type: opts.multiline ? false : opts.type || 'text',
      placeholder: opts.placeholder || false, maxlength: opts.max || (opts.multiline ? 20000 : 500),
      oninput: (e) => onChange(e.target.value)
    });
    return wrap(id, label, input, opts.hideLabel);
  }
  function select(label, value, options, onChange, opts = {}) {
    const id = opts.id || `f-${PF.model.uid()}`;
    const control = el('select', { id, value, onchange: (e) => onChange(e.target.value) },
      Object.entries(options).map(([k, v]) => el('option', { value: k }, v)));
    return wrap(id, label, control, opts.hideLabel);
  }

  let timer;
  function toast(message) {
    const box = document.getElementById('toast');
    box.textContent = '';
    setTimeout(() => { box.textContent = message; }, 50); // así un aviso repetido también se anuncia
    box.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => box.classList.remove('show'), 4000);
  }

  function download(filename, text, type = 'text/markdown') {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const a = el('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Descargado: ${filename}`);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Copiado al portapapeles'); return; } catch (e) { /* sigue */ }
    const area = el('textarea', { value: text, class: 'sr' });
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    toast(ok ? 'Copiado al portapapeles' : 'No se pudo copiar. Usa la descarga.');
  }

  /* Error que se queda en pantalla, unido al campo para los lectores de pantalla. */
  function invalid(input, message) {
    const id = `${input.id}-err`;
    let note = document.getElementById(id);
    if (!note) {
      note = el('p', { id, role: 'alert', class: 'error' });
      input.insertAdjacentElement('afterend', note);
      input.addEventListener('input', () => { note.remove(); input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }, { once: true });
    }
    note.textContent = message;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
    input.focus();
  }

  const empty = (text, action) => el('div', { class: 'empty' }, el('p', null, text), action || null);
  const bar = (p) => el('div', { class: 'progress' },
    el('progress', { max: 100, value: p.percent, 'aria-label': 'Avance' }),
    el('span', null, `${p.done}/${p.total} tareas · ${p.percent}%`));
  const move = (list, i, delta) => {
    const j = i + delta;
    if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
  };

  /* Estilo metro: cada proyecto es una línea con su número y su color. */
  const COLORS = ['#f26a1b', '#1d6fd8', '#14915a', '#d6246e', '#7a3fc4', '#c98a00', '#0a8a8a', '#c0392b'];
  function line(p) {
    const i = Math.max(0, PF.store.db.projects.indexOf(p));
    return { n: i + 1, color: COLORS[i % COLORS.length] };
  }
  const chip = (p) => {
    const l = line(p);
    return el('span', { class: 'line', style: `--lc:${l.color}`, 'aria-hidden': 'true' }, String(l.n));
  };
  /* Dónde va el tren: estaciones hechas más la parte hecha de la fase en curso. */
  function position(p) {
    const n = p.stages.length;
    if (!n) return { at: -1, pct: 0 };
    let at = p.stages.findIndex((s) => s.status === 'curso');
    if (at < 0) at = p.stages.findIndex((s) => s.status !== 'hecha');
    if (at < 0) return { at: n, pct: 100 };
    const t = p.stages[at].tasks;
    const part = p.stages[at].status === 'curso' && t.length ? t.filter((x) => x.done).length / t.length : 0;
    return { at, pct: n === 1 ? part * 100 : ((at + part) / (n - 1)) * 100 };
  }
  const seen = new Map(); // el tren sale de donde estaba la última vez
  /* Mapa de la línea. onStation recibe la fase al pulsar su estación. */
  function metro(p, onStation, small) {
    const { at, pct } = position(p);
    const from = seen.has(p.id) ? seen.get(p.id) : 0;
    seen.set(p.id, pct);
    const label = (s, i) => (i < at || s.status === 'hecha' ? 'Hecha' : i === at ? 'Estás aquí' : i === at + 1 ? 'Próxima' : '');
    return el('div', { class: `metro${small ? ' small' : ''}`, style: `--lc:${line(p).color};--n:${p.stages.length}` },
      el('div', { class: 'rail', 'aria-hidden': 'true' }, el('i', { style: `--from:${from}%;--to:${Math.min(pct, 100)}%` }, el('b', { class: 'train' }))),
      el('ol', { 'aria-label': `Línea de ${p.name}` }, p.stages.map((s, i) => {
        const state = i < at || s.status === 'hecha' ? 'done' : i === at ? 'here' : 'later';
        const text = label(s, i);
        const body = [el('span', { class: 'dot', 'aria-hidden': 'true' }), el('span', { class: 'name' }, s.name || `Fase ${i + 1}`), small || !text ? null : el('em', null, text)];
        return el('li', { class: `st ${state}` }, onStation
          ? el('button', { type: 'button', 'aria-label': `${s.name || `Fase ${i + 1}`}: ${text || 'pendiente'}`, onclick: () => onStation(s) }, body)
          : body);
      })));
  }

  PF.ui = { el, icon, button, field, select, invalid, toast, download, copy, empty, bar, move, line, chip, metro };
})(window.PF);
