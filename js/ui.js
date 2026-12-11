/* Piezas de interfaz. El texto del usuario entra siempre como texto, nunca como HTML. */
(function (PF) {
  'use strict';
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    const { value, ...rest } = props || {};
    Object.entries(rest).forEach(([k, v]) => {
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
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
    check: 'M5 13l4 4 10-10'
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

  PF.ui = { el, icon, button, field, select, invalid, toast, download, copy, empty, bar, move };
})(window.PF);
