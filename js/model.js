/* Datos y reglas, sin DOM: sirve en el navegador y en las pruebas de Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./guides.js'));
  else root.PF = Object.assign(root.PF || {}, { model: factory(root.PF.guides) });
})(this, function (guides) {
  'use strict';
  const PROJECT_STATUS = { idea: 'Idea', activo: 'En marcha', pausa: 'En pausa', terminado: 'Terminado' };
  const STAGE_STATUS = { pendiente: 'Pendiente', curso: 'En curso', hecha: 'Completada' };
  const PRIORITY = { alta: 'Alta', media: 'Media', baja: 'Baja' };
  const PROC_STATUS = { propuesto: 'Propuesto', probado: 'Probado', aprobado: 'Revisado y aprobado' };

  /* [clave, etiqueta, ayuda] */
  const PROJECT_FIELDS = [
    ['business', 'A qué te dedicas', 'Tu negocio u oficio, en pocas palabras. Las guías de IA lo usan como contexto.'],
    ['description', 'Descripción', 'La idea tal como la tienes, aunque esté desordenada.'],
    ['problem', 'Problema que resuelve', 'Qué pasa hoy que quieres cambiar.'],
    ['audience', 'Para quién es', 'Una persona o un grupo concreto.'],
    ['goal', 'Objetivo', 'El resultado que podrás comprobar cuando esté listo.'],
    ['scope', 'Alcance de la primera versión', 'Qué incluye y qué queda fuera por ahora.']
  ];
  const DECISION_FIELDS = [
    ['choice', 'Decisión tomada'], ['why', 'Motivo'],
    ['alternatives', 'Alternativas consideradas'], ['consequences', 'Consecuencias o implicaciones']
  ];
  const LEARNING_FIELDS = [
    ['problem', 'Problema encontrado'], ['solution', 'Cómo se resolvió'], ['worked', 'Qué funcionó'],
    ['failed', 'Qué no funcionó'], ['repeat', 'Qué repetir en futuros proyectos']
  ];
  const PROC_FIELDS = [
    ['goal', 'Objetivo'], ['context', 'Contexto'], ['prerequisites', 'Requisitos previos'],
    ['tools', 'Herramientas utilizadas'], ['expected', 'Resultado esperado'], ['avoid', 'Errores que deben evitarse']
  ];

  const stage = (name, goal, tasks) => ({ name, goal, tasks });
  const TEMPLATES = [
    {
      id: 'ia', name: 'Proyecto con IA (6 fases)',
      stages: [
        stage('Definir', 'Saber qué se construye y para quién', ['Completar la ficha del proyecto', 'Validar la idea con una persona']),
        stage('Planificar', 'Tener un plan antes de pedir código', ['Pedir al asistente un plan por fases', 'Revisar y aprobar el plan']),
        stage('Construir', 'Una primera versión que funcione', ['Preparar el repositorio con git', 'Construir una función a la vez']),
        stage('Probar', 'Comprobar que hace lo prometido', ['Probar el recorrido principal', 'Probar en el móvil', 'Revisar que no haya claves en el código']),
        stage('Publicar', 'Ponerlo en manos de alguien', ['Escribir el README', 'Publicar y pedir comentarios']),
        stage('Cerrar', 'Convertir lo vivido en método', ['Registrar aprendizajes', 'Crear un procedimiento'])
      ]
    },
    {
      id: 'web', name: 'Página de presentación (3 fases)',
      stages: [
        stage('Mensaje', 'Decir una sola cosa con claridad', ['Escribir título y subtítulo', 'Definir la acción principal']),
        stage('Diseño', 'Una página legible', ['Construir la página', 'Revisar en el móvil']),
        stage('Publicación', 'Disponible para otras personas', ['Publicar', 'Probar el botón principal'])
      ]
    },
    { id: 'vacio', name: 'En blanco (sin fases)', stages: [] }
  ];

  let counter = 0;
  const uid = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 7);
  const now = () => new Date().toISOString();
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  /* Texto limpio: sin controles de dirección, sin sustitutos sueltos y sin cortar un emoji por la mitad. */
  const str = (v, max = 20000) => {
    if (typeof v !== 'string') return '';
    let s = v.slice(0, max).replace(/[\u202a-\u202e\u2066-\u2069\u0000]/g, '');
    s = s.replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, (c) => (c.length === 2 ? c : ''));
    return s;
  };
  const list = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const oneOf = (v, options, fallback) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(options, v) ? v : fallback);
  /* Un id importado solo se acepta si es simple: acaba en atributos y en la URL. */
  const safeId = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : uid());
  const date = (v) => {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return '';
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : '';
  };
  /* Dos elementos nunca comparten id: el segundo recibe uno nuevo. */
  const dedupe = (items) => {
    const seen = new Set();
    items.forEach((item) => { if (seen.has(item.id)) item.id = uid(); seen.add(item.id); });
    return items;
  };
  const texts = (raw, fields) => Object.fromEntries(fields.map(([k]) => [k, str(obj(raw)[k])]));

  /* Guía de un paso o tarea: id conocido, «ninguna» o vacío (= sugerencia automática). */
  const guide = (v) => guides.clean(v);
  const newTask = (raw) => ({ id: safeId(obj(raw).id), text: str(obj(raw).text, 500), priority: oneOf(obj(raw).priority, PRIORITY, 'media'), done: obj(raw).done === true, guide: guide(obj(raw).guide) });
  const newStage = (raw) => {
    const s = obj(raw);
    return {
      id: safeId(s.id), name: str(s.name, 120), goal: str(s.goal, 500), description: str(s.description),
      status: oneOf(s.status, STAGE_STATUS, 'pendiente'), notes: str(s.notes), tasks: dedupe(list(s.tasks).map(newTask))
    };
  };
  const idOrEmpty = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : '');
  const version = (v) => (Number.isSafeInteger(v) && v > 0 && v < 1e6 ? v : 1);
  /* Una aplicación de un procedimiento a un trabajo: guarda los pasos tal como eran. */
  const newRun = (raw) => {
    const r = obj(raw);
    return {
      id: safeId(r.id), procedureId: idOrEmpty(r.procedureId), name: str(r.name, 120).trim() || 'Procedimiento',
      version: version(r.version), status: oneOf(r.status, PROC_STATUS, 'propuesto'), startedAt: date(r.startedAt),
      steps: dedupe(list(r.steps).map((s) => ({ id: safeId(obj(s).id), text: str(obj(s).text, 2000), done: obj(s).done === true, guide: guide(obj(s).guide) })))
    };
  };
  const newDecision = (raw) => ({ id: safeId(obj(raw).id), date: date(obj(raw).date), ...texts(raw, DECISION_FIELDS) });
  const newLearning = (raw) => ({ id: safeId(obj(raw).id), date: date(obj(raw).date), ...texts(raw, LEARNING_FIELDS) });

  function newProject(raw) {
    const p = obj(raw);
    return {
      id: safeId(p.id),
      name: str(p.name, 120).trim() || 'Proyecto sin nombre',
      status: oneOf(p.status, PROJECT_STATUS, 'idea'),
      createdAt: str(p.createdAt, 30) || now(),
      updatedAt: str(p.updatedAt, 30) || now(),
      ...texts(p, PROJECT_FIELDS),
      stages: dedupe(list(p.stages).map(newStage)),
      decisions: dedupe(list(p.decisions).map(newDecision)),
      learnings: dedupe(list(p.learnings).map(newLearning)),
      runs: dedupe(list(p.runs).map(newRun))
    };
  }

  function newProcedure(raw) {
    const r = obj(raw);
    const proc = {
      id: safeId(r.id),
      projectId: idOrEmpty(r.projectId),
      name: str(r.name, 120).trim() || 'Procedimiento sin nombre',
      ...texts(r, PROC_FIELDS),
      steps: dedupe(list(r.steps).map((s) => ({ id: safeId(obj(s).id), text: str(typeof s === 'string' ? s : obj(s).text, 2000), guide: guide(obj(s).guide) }))),
      status: oneOf(r.status, PROC_STATUS, 'propuesto'),
      version: version(r.version),
      testedAt: date(r.testedAt), evidence: str(r.evidence), approvedAt: date(r.approvedAt), approvedBy: str(r.approvedBy, 120),
      updatedAt: str(r.updatedAt, 30) || now()
    };
    /* Las mismas reglas que markTested y approve, venga de donde venga el dato. */
    if (proc.status !== 'propuesto' && (!proc.evidence.trim() || !proc.testedAt || !proc.steps.some((s) => s.text.trim()))) proc.status = 'propuesto';
    if (proc.status === 'aprobado' && (!proc.approvedBy.trim() || !proc.approvedAt)) proc.status = 'probado';
    if (proc.status === 'propuesto') Object.assign(proc, { evidence: '', testedAt: '', approvedAt: '', approvedBy: '' });
    if (proc.status === 'probado') Object.assign(proc, { approvedAt: '', approvedBy: '' });
    return proc;
  }

  function createProject(data, templateId) {
    const template = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
    return newProject({
      ...data,
      stages: template.stages.map((s) => ({ ...s, tasks: s.tasks.map((text) => ({ text })) }))
    });
  }

  /* Estado de validación: solo avanza con evidencia escrita por la persona. */
  function markTested(proc, evidence) {
    if (typeof evidence !== 'string' || !evidence.trim()) throw new Error('Describe cómo lo probaste y qué ocurrió.');
    if (!proc.steps.some((s) => s.text.trim())) throw new Error('Añade al menos un paso antes de marcarlo como probado.');
    Object.assign(proc, { status: 'probado', evidence: str(evidence).trim(), testedAt: today(), approvedAt: '', approvedBy: '' });
  }
  function approve(proc, reviewer) {
    if (proc.status !== 'probado') throw new Error('Solo se aprueba un procedimiento ya probado.');
    if (typeof reviewer !== 'string' || !reviewer.trim()) throw new Error('Indica quién lo revisó.');
    Object.assign(proc, { status: 'aprobado', approvedBy: str(reviewer, 120).trim(), approvedAt: today() });
  }
  /* Para cambiar algo validado se abre una versión nueva, que vuelve a estar sin probar. */
  function newVersion(proc) {
    if (proc.status === 'propuesto') throw new Error('Esta versión todavía se puede editar.');
    Object.assign(proc, { status: 'propuesto', version: proc.version + 1, testedAt: '', evidence: '', approvedAt: '', approvedBy: '', updatedAt: now() });
  }

  const join = (items) => items.filter((x) => x.trim()).map((x) => `• ${x.trim()}`).join('\n');
  function procedureFromLearnings(project, ids, name) {
    const chosen = project.learnings.filter((l) => ids.includes(l.id));
    if (!chosen.length) throw new Error('Marca al menos un aprendizaje.');
    const steps = chosen.flatMap((l) => [l.solution, l.repeat]).filter((x) => x.trim()).map((text) => ({ text: text.trim() }));
    return newProcedure({
      name, projectId: project.id, status: 'propuesto', steps,
      goal: `Repetir lo que funcionó en «${project.name}».`,
      context: join(chosen.map((l) => l.problem)),
      avoid: join(chosen.map((l) => l.failed)),
      expected: join(chosen.map((l) => l.worked))
    });
  }

  function createRun(proc) {
    const steps = proc.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text, guide: s.guide }));
    if (!steps.length) throw new Error('Este procedimiento aún no tiene pasos.');
    return newRun({ procedureId: proc.id, name: proc.name, version: proc.version, status: proc.status, startedAt: today(), steps });
  }
  function runProgress(run) {
    const total = run.steps.length;
    const done = run.steps.filter((s) => s.done).length;
    return { done, total, state: done === 0 ? 'Sin empezar' : done === total ? 'Hecho' : 'En curso' };
  }

  function stageFromProcedure(proc) {
    return newStage({ name: proc.name, goal: proc.goal, notes: proc.avoid, tasks: proc.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.slice(0, 500), guide: s.guide })) });
  }

  const allTasks = (project) => project.stages.flatMap((s) => s.tasks);
  function progress(project) {
    const tasks = allTasks(project);
    const done = tasks.filter((t) => t.done).length;
    return { done, total: tasks.length, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }
  const ORDER = { alta: 0, media: 1, baja: 2 };
  function pending(project) {
    return project.stages.flatMap((s) => s.tasks.filter((t) => !t.done && t.text.trim()).map((task) => ({ stage: s, task })))
      .sort((a, b) => ORDER[a.task.priority] - ORDER[b.task.priority]);
  }
  function nextStep(project) {
    /* «A qué te dedicas» y el alcance son opcionales: no bloquean el siguiente paso. */
    const missing = PROJECT_FIELDS.find(([k]) => k !== 'scope' && k !== 'business' && !project[k].trim());
    if (missing) return { tab: 'ficha', text: `Completa «${missing[1]}»` };
    const first = pending(project)[0];
    if (first) return { tab: 'pendientes', text: `${first.stage.name || 'Fase'}: ${first.task.text}` };
    const run = project.runs.find((r) => r.steps.some((s) => !s.done));
    if (run) return { tab: 'procedimientos', text: `${run.name}: ${run.steps.find((s) => !s.done).text}` };
    if (!allTasks(project).length) return { tab: 'fases', text: 'Añade una fase con su primera tarea' };
    if (!project.learnings.length) return { tab: 'aprendizajes', text: 'Registra qué aprendiste' };
    return { tab: 'resumen', text: 'Prepara el informe de cierre' };
  }

  const emptyDb = () => ({ version: 1, projects: [], procedures: [] });
  const normalizeDb = (raw) => ({
    version: 1,
    projects: dedupe(list(obj(raw).projects).map(newProject)),
    procedures: dedupe(list(obj(raw).procedures).map(newProcedure))
  });

  return {
    PROJECT_STATUS, STAGE_STATUS, PRIORITY, PROC_STATUS, PROJECT_FIELDS, DECISION_FIELDS, LEARNING_FIELDS, PROC_FIELDS, TEMPLATES,
    uid, now, today, obj, list, newTask, newStage, newDecision, newLearning, newProject, newProcedure, createProject,
    markTested, approve, newVersion, createRun, runProgress, procedureFromLearnings, stageFromProcedure, progress, pending, nextStep, emptyDb, normalizeDb
  };
});
