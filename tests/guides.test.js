'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../js/guides.js');
const m = require('../js/model.js');

const id = (text) => (g.match(text) || {}).id || null;

test('hay 10 capítulos con enlace a Skool y el texto de Francisco', () => {
  assert.equal(g.GUIDES.length, 10);
  g.GUIDES.forEach((x, i) => {
    assert.equal(x.num, i + 1);
    assert.match(x.url, /^https:\/\/www\.skool\.com\/imperio\/tu-app-/);
    assert.ok(x.prompt.length > 100 && x.keywords.length >= 4);
  });
  assert.equal(new Set(g.GUIDES.map((x) => x.id)).size, 10);
  assert.equal(g.AUTHOR, 'Francisco Velásquez');
});

test('el capítulo 6 usa «mi hora local» en vez de «hora de Santiago»', () => {
  const p = g.byId('despertador').prompt;
  assert.match(p, /día y mi hora local/);
  assert.doesNotMatch(p, /Santiago/);
});

test('sugiere la guía correcta en pasos reales', () => {
  assert.equal(id('Aviso el día anterior'), 'despertador');
  assert.equal(id('Guardar en el navegador'), 'biblioteca');
  assert.equal(id('Conectar los pagos'), 'timbre');
  assert.equal(id('Recibir el webhook de pago aprobado'), 'timbre');
  assert.equal(id('Crear el login y los roles de usuario'), 'pulsera');
  assert.equal(id('Preparar el repositorio con git'), 'deshacer');
  assert.equal(id('Guardar una versión antes de cambiar el código'), 'deshacer');
  assert.equal(id('Conectar la API de WhatsApp'), 'mesero');
  assert.equal(id('Definir las tablas de la base de datos'), 'biblioteca');
  assert.equal(id('El catálogo carga lento'), 'meson');
  assert.equal(id('Revisar los precios y el stock'), 'meson');
  assert.equal(id('Escribir el pedido en JSON'), 'comanda');
  assert.equal(id('Reintentar si responde 429'), 'aforo');
  assert.equal(id('Diseñar las pantallas y el formulario'), 'sala');
  assert.equal(id('Enviar el resumen cada semana'), 'despertador');
});

test('calla con pasos neutros o dudosos', () => {
  ['Completar la ficha del proyecto', 'Validar la idea con una persona', 'Escribir el README', 'Construir una función a la vez',
    'Revisar y aprobar el plan', 'Probar en el móvil', 'Conectar', 'Guardar', '', 'Llamar a Ana']
    .forEach((t) => assert.equal(id(t), null, t));
});

test('la elección de la persona gana a la sugerencia', () => {
  assert.equal(g.forStep({ text: 'Conectar los pagos' }).id, 'timbre');
  assert.equal(g.forStep({ text: 'Conectar los pagos', guide: 'mesero' }).id, 'mesero');
  assert.equal(g.forStep({ text: 'Conectar los pagos', guide: g.NONE }), null);
  assert.equal(g.forStep({ text: 'Conectar los pagos', guide: 'inventada' }).id, 'timbre');
});

test('el contexto usa los datos del proyecto y deja huecos visibles', () => {
  const full = g.contextPrompt({ business: 'Barbería en Valparaíso.', description: 'Reservar turnos por WhatsApp', audience: 'Mis clientes' });
  assert.match(full, /Mi negocio es barbería en Valparaíso y la app sirve para reservar turnos por WhatsApp\. La usan mis clientes\./);
  assert.doesNotMatch(full, /\[/);
  const empty = g.contextPrompt({});
  assert.match(empty, /\[completa: a qué te dedicas\]/);
  assert.match(empty, /\[completa: qué hace o qué quieres que haga\]/);
  assert.match(empty, /\[completa: quiénes: clientes, tu equipo, ambos\]/);
  assert.match(g.contextPrompt({ goal: 'Llenar la agenda' }), /sirve para llenar la agenda/);
  assert.match(g.contextPrompt({ business: 'x'.repeat(900) }), /…/);
});

test('la instrucción empieza por el contexto y sigue con el capítulo', () => {
  const p = { business: 'Barbería', description: 'Turnos', audience: 'Clientes' };
  const out = g.build('timbre', p);
  assert.ok(out.startsWith('Te voy a hacer preguntas'));
  assert.ok(out.endsWith(g.byId('timbre').prompt));
  assert.equal(g.build('antes', p), g.contextPrompt(p));
  assert.throws(() => g.build('nada', p));
});

test('regla de oro: avisa con datos sensibles', () => {
  const types = (t) => g.goldRule(t).map((x) => x.type);
  assert.deepEqual(types('Escríbele a ana.perez@correo.cl'), ['correo']);
  assert.deepEqual(types('Llama al +56 9 1234 5678'), ['telefono']);
  assert.deepEqual(types('Mi clave es sk-ant-api03-abcdefghijklmnop'), ['clave']);
  assert.deepEqual(types('ghp_abcdefghijklmnopqrstuvwxyz0123'), ['clave']);
  assert.deepEqual(types('contraseña: Perro2024'), ['clave']);
  assert.deepEqual(types('token aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dE3fG5'), ['clave']);
});

test('regla de oro: no da falsos avisos con texto normal', () => {
  const normal = [
    g.build('despertador', { business: 'Barbería', description: 'Turnos', audience: 'Clientes' }),
    'Reunión el 2026-12-11 a las 10:30', 'Cuesta $15.000 y quedan 3 unidades', 'Pedido 1234',
    'https://www.skool.com/imperio/tu-app-cap1-la-sala-y-la-cocina', 'commit 41da811a0bbad1df00d8e69ba74d9b3480bce000',
    'No pegues contraseñas ni claves en el chat'
  ];
  normal.forEach((t) => assert.deepEqual(g.goldRule(t), [], t));
});

test('modelo: campo «A qué te dedicas» y guía en pasos, tareas y trabajos', () => {
  assert.equal(m.PROJECT_FIELDS[0][0], 'business');
  const p = m.newProject({ name: 'X', business: 'Barbería' });
  assert.equal(p.business, 'Barbería');
  assert.equal(m.newProject({}).business, '');
  const proc = m.newProcedure({ name: 'P', steps: [{ text: 'a', guide: 'timbre' }, { text: 'b', guide: 'ninguna' }, { text: 'c', guide: '<x>' }, 'd'] });
  assert.deepEqual(proc.steps.map((s) => s.guide), ['timbre', 'ninguna', '', '']);
  const run = m.createRun(proc);
  assert.deepEqual(run.steps.map((s) => s.guide), ['timbre', 'ninguna', '', '']);
  const stage = m.stageFromProcedure(proc);
  assert.deepEqual(stage.tasks.map((t) => t.guide), ['timbre', 'ninguna', '', '']);
  assert.equal(m.newTask({ text: 't', guide: 'meson' }).guide, 'meson');
  assert.equal(m.newTask({ text: 't', guide: 42 }).guide, '');
});

test('respaldos antiguos e importados abren igual', () => {
  const db = m.normalizeDb({
    projects: [{ name: 'Viejo', stages: [{ name: 'F', tasks: [{ text: 't' }] }], runs: [{ name: 'R', steps: [{ text: 's', guide: 'bomba' }] }] }],
    procedures: [{ name: 'P', steps: ['uno', { text: 'dos', guide: 'comanda' }] }]
  });
  assert.equal(db.projects[0].business, '');
  assert.equal(db.projects[0].stages[0].tasks[0].guide, '');
  assert.equal(db.projects[0].runs[0].steps[0].guide, '');
  assert.deepEqual(db.procedures[0].steps.map((s) => s.guide), ['', 'comanda']);
});

test('«A qué te dedicas» no bloquea el siguiente paso', () => {
  const p = m.createProject({ name: 'X', description: 'd', problem: 'p', audience: 'a', goal: 'g' }, 'ia');
  assert.equal(m.nextStep(p).tab, 'pendientes');
});

test('«Revisar mi app por dentro»: 10 pasos, cada uno con su guía, y nace propuesto', () => {
  const proc = m.newProcedure({ ...g.REVIEW, status: 'aprobado' });
  assert.equal(proc.status, 'propuesto');
  assert.deepEqual(proc.steps.map((s) => s.guide), g.GUIDES.map((x) => x.id));
  proc.steps.forEach((s) => assert.equal(g.forStep(s).id, s.guide));
});
