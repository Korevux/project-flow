/* Datos y reglas, sin DOM: sirve en el navegador y en las pruebas de Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PF = Object.assign(root.PF || {}, { model: factory() });
})(this, function () {
  'use strict';
  const PROJECT_STATUS = { idea: 'Idea', activo: 'En marcha', pausa: 'En pausa', terminado: 'Terminado' };
  const STAGE_STATUS = { pendiente: 'Pendiente', curso: 'En curso', hecha: 'Completada' };
  const PRIORITY = { alta: 'Alta', media: 'Media', baja: 'Baja' };
  const PROC_STATUS = { propuesto: 'Propuesto', probado: 'Probado', aprobado: 'Revisado y aprobado' };

  /* [clave, etiqueta, ayuda] */
  const PROJECT_FIELDS = [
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

  const str = (v, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const list = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const oneOf = (v, options, fallback) => (Object.prototype.hasOwnProperty.call(options, v) ? v : fallback);
  /* Un id importado solo se acepta si es simple: acaba en atributos y en la URL. */
  const safeId = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : uid());
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  const texts = (raw, fields) => Object.fromEntries(fields.map(([k]) => [k, str(obj(raw)[k])]));

  const newTask = (raw) => ({ id: safeId(obj(raw).id), text: str(obj(raw).text, 500), priority: oneOf(obj(raw).priority, PRIORITY, 'media'), done: obj(raw).done === true });
  const newStage = (raw) => {
    const s = obj(raw);
    return {
      id: safeId(s.id), name: str(s.name, 120), goal: str(s.goal, 500), description: str(s.description),
      status: oneOf(s.status, STAGE_STATUS, 'pendiente'), notes: str(s.notes), tasks: list(s.tasks).map(newTask)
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
      stages: list(p.stages).map(newStage),
      decisions: list(p.decisions).map(newDecision),
      learnings: list(p.learnings).map(newLearning)
    };
  }

  function newProcedure(raw) {
    const r = obj(raw);
    const proc = {
      id: safeId(r.id),
      projectId: typeof r.projectId === 'string' && /^[\w-]{1,40}$/.test(r.projectId) ? r.projectId : '',
      name: str(r.name, 120).trim() || 'Procedimiento sin nombre',
      ...texts(r, PROC_FIELDS),
      steps: list(r.steps).map((s) => ({ id: safeId(obj(s).id), text: str(typeof s === 'string' ? s : obj(s).text, 2000) })),
      status: oneOf(r.status, PROC_STATUS, 'propuesto'),
      version: Number.isInteger(r.version) && r.version > 0 ? r.version : 1,
      testedAt: date(r.testedAt), evidence: str(r.evidence), approvedAt: date(r.approvedAt), approvedBy: str(r.approvedBy, 120),
      updatedAt: str(r.updatedAt, 30) || now()
    };
    /* Sin evidencia no hay «probado», venga de donde venga. */
    if (proc.status !== 'propuesto' && !proc.evidence.trim()) proc.status = 'propuesto';
    if (proc.status === 'aprobado' && !proc.approvedBy.trim()) proc.status = 'probado';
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
    if (!evidence.trim()) throw new Error('Describe cómo lo probaste y qué ocurrió.');
    if (!proc.steps.some((s) => s.text.trim())) throw new Error('Añade al menos un paso antes de marcarlo como probado.');
    Object.assign(proc, { status: 'probado', evidence: evidence.trim(), testedAt: today(), approvedAt: '', approvedBy: '' });
  }
  function approve(proc, reviewer) {
    if (proc.status !== 'probado') throw new Error('Solo se aprueba un procedimiento ya probado.');
    if (!reviewer.trim()) throw new Error('Indica quién lo revisó.');
    Object.assign(proc, { status: 'aprobado', approvedBy: reviewer.trim(), approvedAt: today() });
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

  function stageFromProcedure(proc) {
    return newStage({ name: proc.name, goal: proc.goal, notes: proc.avoid, tasks: proc.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.slice(0, 500) })) });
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
    const missing = PROJECT_FIELDS.find(([k]) => k !== 'scope' && !project[k].trim());
    if (missing) return { tab: 'ficha', text: `Completa «${missing[1]}»` };
    const first = pending(project)[0];
    if (first) return { tab: 'pendientes', text: `${first.stage.name || 'Fase'}: ${first.task.text}` };
    if (!allTasks(project).length) return { tab: 'fases', text: 'Añade una fase con su primera tarea' };
    if (!project.learnings.length) return { tab: 'aprendizajes', text: 'Registra qué aprendiste' };
    return { tab: 'resumen', text: 'Prepara el informe de cierre' };
  }

  const emptyDb = () => ({ version: 1, projects: [], procedures: [] });
  const normalizeDb = (raw) => ({ version: 1, projects: list(obj(raw).projects).map(newProject), procedures: list(obj(raw).procedures).map(newProcedure) });

  return {
    PROJECT_STATUS, STAGE_STATUS, PRIORITY, PROC_STATUS, PROJECT_FIELDS, DECISION_FIELDS, LEARNING_FIELDS, PROC_FIELDS, TEMPLATES,
    uid, now, today, obj, list, newTask, newStage, newDecision, newLearning, newProject, newProcedure, createProject,
    markTested, approve, newVersion, procedureFromLearnings, stageFromProcedure, progress, pending, nextStep, emptyDb, normalizeDb
  };
});
