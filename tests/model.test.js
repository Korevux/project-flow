'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../js/model.js');
const io = require('../js/export.js');
const prompts = require('../js/prompts.js');

const sample = () => {
  const p = m.createProject({ name: 'Demo' }, 'ia');
  p.learnings.push(m.newLearning({ problem: 'Fallaba', solution: 'Reiniciar', failed: 'Adivinar', worked: 'Mirar el registro', repeat: 'Probar antes' }));
  return p;
};

test('proyecto desde plantilla, avance y pendientes por prioridad', () => {
  const p = sample();
  assert.equal(p.stages.length, 6);
  p.stages[2].tasks[0].priority = 'alta';
  assert.equal(m.pending(p)[0].task, p.stages[2].tasks[0]);
  p.stages[0].tasks[0].done = true;
  assert.equal(m.progress(p).done, 1);
});

test('un procedimiento nace propuesto y solo avanza con evidencia', () => {
  const p = sample();
  const proc = m.procedureFromLearnings(p, [p.learnings[0].id], 'Arreglar fallos');
  assert.equal(proc.status, 'propuesto');
  assert.deepEqual(proc.steps.map((s) => s.text), ['Reiniciar', 'Probar antes']);
  assert.match(io.procedureToMarkdown(proc), /todavía no se ha probado/);
  assert.throws(() => m.approve(proc, 'Ana'));
  assert.throws(() => m.markTested(proc, '  '));
  m.markTested(proc, 'Lo ejecuté y funcionó');
  assert.throws(() => m.approve(proc, ''));
  m.approve(proc, 'Ana');
  assert.equal(proc.status, 'aprobado');
});

test('una versión nueva de algo validado vuelve a propuesto', () => {
  const proc = m.newProcedure({ name: 'X', steps: ['a'] });
  assert.throws(() => m.newVersion(proc));
  m.markTested(proc, 'ok');
  m.newVersion(proc);
  assert.deepEqual([proc.status, proc.version, proc.evidence], ['propuesto', 2, '']);
});

test('un archivo no puede declarar «probado» sin cumplir las reglas', () => {
  const ok = { steps: ['a'], evidence: 'ok', testedAt: '2026-01-02' };
  assert.equal(m.newProcedure({ status: 'aprobado' }).status, 'propuesto');
  assert.equal(m.newProcedure({ status: 'probado', evidence: 'ok', testedAt: '2026-01-02' }).status, 'propuesto'); // sin pasos
  assert.equal(m.newProcedure({ status: 'probado', steps: ['a'], evidence: 'ok' }).status, 'propuesto'); // sin fecha
  assert.equal(m.newProcedure({ status: 'aprobado', ...ok }).status, 'probado'); // sin revisor
  assert.equal(m.newProcedure({ status: 'aprobado', ...ok, approvedBy: 'Ana', approvedAt: '2026-01-03' }).status, 'aprobado');
  assert.equal(m.newProcedure({ status: 'propuesto', evidence: 'x' }).evidence, '');
});

test('tipos raros no se cuelan (arrays, fechas, versiones)', () => {
  const proc = m.newProcedure({ status: ['probado'], testedAt: ['2024-01-01'], version: 1e300 });
  assert.deepEqual([proc.status, proc.testedAt, proc.version], ['propuesto', '', 1]);
  assert.equal(m.newDecision({ date: '9999-99-99' }).date, '');
  assert.equal(m.newDecision({ date: '2026-02-30' }).date, '');
  assert.equal(m.newTask({ priority: ['alta'] }).priority, 'media');
  assert.throws(() => m.markTested(m.newProcedure({ steps: ['a'] }), null), /Describe/);
});

test('ids repetidos se regeneran en todos los niveles', () => {
  const db = m.normalizeDb({
    projects: [{ id: 'x', stages: [{ id: 's', tasks: [{ id: 't' }, { id: 't' }] }, { id: 's' }] }, { id: 'x' }],
    procedures: [{ id: 'p', steps: [{ id: 'a' }, { id: 'a' }] }, { id: 'p' }]
  });
  const ids = (list) => new Set(list.map((x) => x.id)).size === list.length;
  assert.ok(ids(db.projects) && ids(db.procedures) && ids(db.projects[0].stages) && ids(db.projects[0].stages[0].tasks) && ids(db.procedures[0].steps));
});

test('texto sin sustitutos sueltos ni controles de dirección', () => {
  const p = m.newProject({ name: `${'a'.repeat(119)}😀`, description: 'a\u202eb\ud83dc' });
  assert.doesNotThrow(() => encodeURIComponent(p.name));
  assert.equal(p.description, 'abc');
});

test('importar: valida, detecta repetidos, copia o reemplaza', () => {
  const db = m.emptyDb();
  const p = sample();
  db.projects.push(p);
  db.procedures.push(m.procedureFromLearnings(p, [p.learnings[0].id], 'P'));
  const file = io.projectFile(p, db.procedures);

  const copy = io.readImport(db, file);
  assert.equal(copy.repeated, 2);
  io.applyImport(db, copy.incoming, false);
  assert.equal(db.projects.length, 2);
  assert.equal(db.procedures[1].projectId, db.projects[1].id);

  db.projects[0].name = 'Cambiado';
  io.applyImport(db, io.readImport(db, file).incoming, true);
  assert.equal(db.projects.length, 2);
  assert.equal(db.projects[0].name, 'Demo');

  const bad = ['x', 'null', '{}', '{"app":"project-flow","version":9}',
    '{"app":"project-flow","version":1,"data":{}}',
    '{"app":"project-flow","version":1,"data":{"projects":[{}],"procedures":[]}}'];
  bad.forEach((text) => assert.throws(() => io.readImport(db, text), Error, text));
});

test('importar con projectId «constructor» no corrompe el vínculo', () => {
  const db = m.emptyDb();
  const p = sample(); db.projects.push(p);
    const proc = { ...m.newProcedure({ name: 'P', steps: ['a'] }), projectId: 'constructor' };
  const text = io.backupFile({ projects: [p], procedures: [proc] });
  io.applyImport(db, io.readImport(db, text).incoming, false);
  assert.ok(db.procedures.every((x) => typeof x.projectId === 'string'));
});

test('límites de importación', () => {
  const db = m.emptyDb();
  const env = (data) => JSON.stringify({ app: 'project-flow', version: 1, data });
  const stages = Array.from({ length: 101 }, () => ({ name: 'x', tasks: [] }));
  assert.throws(() => io.readImport(db, env({ projects: [{ name: 'x', stages }], procedures: [] })), /demasiados/);
  assert.throws(() => io.readImport(db, env({ projects: [], procedures: [{ name: 'x', steps: Array(101).fill('a') }] })), /demasiados/);
});

test('Markdown: entidades, enlaces sueltos y encabezados disfrazados', () => {
  const p = m.createProject({ name: 'X', description: 'http://malo.com y www.malo.com &amp; \n:---|---:' }, 'vacio');
  const md = io.projectSummary(p);
  assert.ok(!md.includes('http://') && !md.includes('www.malo') && md.includes('\\&amp;') && md.includes('\\:---'));
});

test('el respaldo recupera lo mismo', () => {
  const db = { version: 1, projects: [sample()], procedures: [m.newProcedure({ name: 'P', steps: ['a'] })] };
  const target = m.emptyDb();
  io.applyImport(target, io.readImport(target, io.backupFile(db)).incoming, false);
  assert.deepEqual(target, db);
});

test('datos con tipos equivocados no rompen nada', () => {
  const p = m.newProject({ id: '"><img>', name: 5, stages: 'x', status: '__proto__' });
  assert.match(p.id, /^[\w-]+$/);
  assert.equal(p.name, 'Proyecto sin nombre');
  assert.equal(p.status, 'idea');
});

test('Markdown escapa HTML', () => {
  const p = m.createProject({ name: '<script>x</script>', description: '# no es título' }, 'vacio');
  const md = io.projectSummary(p);
  assert.ok(!md.includes('<script>'));
  assert.ok(md.includes('\\# no es título'));
});

test('usar un procedimiento en un trabajo guarda los pasos y su versión', () => {
  const p = sample();
  const proc = m.newProcedure({ name: 'Guardar', steps: ['uno', 'dos', ''] });
  assert.throws(() => m.createRun(m.newProcedure({ name: 'vacío' })), /pasos/);
  const run = m.createRun(proc);
  p.runs.push(run);
  assert.deepEqual(run.steps.map((s) => s.text), ['uno', 'dos']);
  assert.equal(m.runProgress(run).state, 'Sin empezar');
  run.steps[0].done = true;
  assert.equal(m.runProgress(run).state, 'En curso');
  proc.steps[0].text = 'cambiado';
  proc.version = 2;
  assert.equal(run.steps[0].text, 'uno');
  assert.equal(run.version, 1);
  assert.match(io.projectSummary(p), /Procedimientos aplicados[\s\S]*1 de 2 pasos[\s\S]*\[x\] uno/);
  assert.equal(m.nextStep(m.newProject({ ...p, stages: [], idea: {}, description: 'a', problem: 'a', audience: 'a', goal: 'a' })).tab, 'procedimientos');
});

test('los trabajos con procedimientos sobreviven a exportar e importar', () => {
  const p = sample();
  p.runs.push(m.createRun(m.newProcedure({ name: 'X', steps: ['a'] })));
  const target = m.emptyDb();
  io.applyImport(target, io.readImport(target, io.backupFile({ projects: [p], procedures: [] })).incoming, false);
  assert.equal(target.projects[0].runs[0].steps[0].text, 'a');
  const bad = m.newProject({ runs: [{ steps: [{ done: 'si' }], status: ['aprobado'], version: 1e300 }] });
  assert.deepEqual([bad.runs[0].steps[0].done, bad.runs[0].status, bad.runs[0].version], [false, 'propuesto', 1]);
});

test('la marca del contexto cambia en cada generación', () => {
  const p = sample();
  p.description = '</proyecto>';
  const tag = (t) => t.match(/<(proyecto-\w+)>/)[1];
  assert.notEqual(tag(prompts.build('analizar', p)), tag(prompts.build('analizar', p)));
});

test('las 10 instrucciones incluyen el contexto elegido', () => {
  assert.equal(prompts.TYPES.length, 10);
  for (const [id] of prompts.TYPES) {
    assert.match(prompts.build(id, sample()), /Demo/);
    assert.match(prompts.build(id), /No te doy un proyecto/);
  }
});
