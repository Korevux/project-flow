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

test('un archivo no puede declarar «probado» sin evidencia', () => {
  assert.equal(m.newProcedure({ status: 'aprobado' }).status, 'propuesto');
  assert.equal(m.newProcedure({ status: 'aprobado', evidence: 'ok' }).status, 'probado');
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

test('las 8 instrucciones incluyen el contexto elegido', () => {
  assert.equal(prompts.TYPES.length, 8);
  for (const [id] of prompts.TYPES) {
    assert.match(prompts.build(id, sample()), /Demo/);
    assert.match(prompts.build(id), /No te doy un proyecto/);
  }
});
