/* Markdown, JSON e importación. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
  else root.PF.io = factory(root.PF.model);
})(this, function (m) {
  'use strict';
  const APP = 'project-flow';
  const VERSION = 1;

  /* Escapa lo que Markdown o un visor HTML podrían interpretar. */
  const esc = (v) => String(v).trim().replace(/[\\`*_[\]<>&]/g, '\\$&').replace(/^(\s*)([#+\-|=~:])/gm, '$1\\$2')
    .replace(/^(\s*\d+)([.)])/gm, '$1\\$2').replace(/\b(https?|ftp):\/\//gi, '$1\\://').replace(/\bwww\./gi, 'www\\.');
  const line = (v) => esc(String(v).replace(/\s+/g, ' '));
  const blocks = (out, source, fields, level) => fields.forEach(([key, label]) => {
    if (source[key].trim()) out.push('', `${'#'.repeat(level)} ${label}`, '', esc(source[key]));
  });

  function procedureToMarkdown(p) {
    const out = [`# Procedimiento: ${line(p.name)}`, '', `**Estado:** ${m.PROC_STATUS[p.status]} · **Versión:** ${p.version}`];
    if (p.status === 'propuesto') out.push('', '> Es una propuesta: todavía no se ha probado.');
    else out.push('', `Probado el ${p.testedAt || 'sin fecha'}: ${line(p.evidence)}`);
    if (p.status === 'aprobado') out.push('', `Aprobado por ${line(p.approvedBy)} el ${p.approvedAt || 'sin fecha'}.`);
    blocks(out, p, m.PROC_FIELDS.slice(0, 3), 2);
    const steps = p.steps.filter((s) => s.text.trim());
    if (steps.length) out.push('', '## Pasos', '', ...steps.map((s, i) => `${i + 1}. ${line(s.text)}`));
    blocks(out, p, m.PROC_FIELDS.slice(3), 2);
    return out.join('\n') + '\n';
  }

  function projectSummary(p, procedures = []) {
    const pr = m.progress(p);
    const out = [`# ${line(p.name)}`, '', `**Estado:** ${m.PROJECT_STATUS[p.status]} · **Avance:** ${pr.done} de ${pr.total} tareas (${pr.percent}%)`];
    blocks(out, p, m.PROJECT_FIELDS, 2);
    if (p.stages.length) out.push('', '## Fases');
    p.stages.forEach((s, i) => {
      out.push('', `### ${i + 1}. ${line(s.name) || 'Fase'} (${m.STAGE_STATUS[s.status]})`);
      [['Objetivo', s.goal], ['Descripción', s.description], ['Observaciones', s.notes]].forEach(([k, v]) => {
        if (v.trim()) out.push('', `**${k}:** ${esc(v)}`);
      });
      if (s.tasks.length) out.push('', ...s.tasks.map((t) => `- [${t.done ? 'x' : ' '}] ${line(t.text)} (prioridad ${m.PRIORITY[t.priority].toLowerCase()})`));
    });
    [['Decisiones', p.decisions, m.DECISION_FIELDS], ['Aprendizajes', p.learnings, m.LEARNING_FIELDS]].forEach(([title, items, fields]) => {
      if (!items.length) return;
      out.push('', `## ${title}`);
      items.forEach((item, i) => {
        out.push('', `### ${i + 1}. ${item.date || 'Sin fecha'}`);
        fields.forEach(([k, label]) => { if (item[k].trim()) out.push('', `**${label}:** ${esc(item[k])}`); });
      });
    });
    if (p.runs.length) {
      out.push('', '## Procedimientos aplicados');
      p.runs.forEach((r) => {
        const pr = m.runProgress(r);
        out.push('', `### ${line(r.name)} (versión ${r.version}, ${m.PROC_STATUS[r.status]}): ${pr.done} de ${pr.total} pasos`, '',
          ...r.steps.map((s) => `- [${s.done ? 'x' : ' '}] ${line(s.text)}`));
      });
    }
    const mine = procedures.filter((x) => x.projectId === p.id);
    if (mine.length) out.push('', '## Procedimientos', '', ...mine.map((x) => `- ${line(x.name)}: ${m.PROC_STATUS[x.status]}, versión ${x.version}`));
    return out.join('\n') + '\n';
  }

  /* Archivo SKILL.md para Claude Code a partir de un procedimiento. */
  function skillMarkdown(p) {
    const name = slug(p.name).slice(0, 64);
    const oneLine = (v) => String(v).replace(/\s+/g, ' ').trim();
    const when = oneLine(p.context).slice(0, 300);
    const description = oneLine(`${p.goal || p.name}.${when ? ` Úsalo cuando: ${when}` : ''}`).slice(0, 1000);
    const out = ['---', `name: ${name}`, `description: ${JSON.stringify(description)}`, '---', '', `# ${line(p.name)}`, '',
      `> Estado en Project Flow: ${m.PROC_STATUS[p.status]}, versión ${p.version}.${p.status === 'propuesto' ? ' Es una propuesta sin probar.' : ''}`];
    blocks(out, p, [['goal', 'Objetivo'], ['context', 'Cuándo usarlo'], ['prerequisites', 'Requisitos previos'], ['tools', 'Herramientas']], 2);
    const steps = p.steps.filter((s) => s.text.trim());
    out.push('', '## Pasos', '', ...steps.map((s, i) => `${i + 1}. ${line(s.text)}`));
    blocks(out, p, [['expected', 'Resultado esperado'], ['avoid', 'Errores que deben evitarse']], 2);
    return out.join('\n') + '\n';
  }

  const envelope = (type, data) => JSON.stringify({ app: APP, version: VERSION, type, exportedAt: m.now(), data }, null, 2);
  const projectFile = (p, procedures) => envelope('project', { projects: [p], procedures: procedures.filter((x) => x.projectId === p.id) });
  const backupFile = (db) => envelope('backup', { projects: db.projects, procedures: db.procedures });
  const procedureFile = (p) => envelope('procedure', { projects: [], procedures: [p] });

  const LIMITS = { items: 500, stages: 100, tasks: 500, records: 1000, steps: 100 };
  function tooBig(data) {
    const over = (a, max) => Array.isArray(a) && a.length > max;
    return over(data.projects, LIMITS.items) || over(data.procedures, LIMITS.items)
      || data.projects.some((p) => over(p.stages, LIMITS.stages) || over(p.decisions, LIMITS.records) || over(p.learnings, LIMITS.records) || over(p.runs, 100)
        || (Array.isArray(p.runs) && p.runs.some((r) => over(m.obj(r).steps, LIMITS.steps)))
        || (Array.isArray(p.stages) && p.stages.some((s) => over(m.obj(s).tasks, LIMITS.tasks))))
      || data.procedures.some((p) => over(p.steps, LIMITS.steps));
  }

  /* Valida antes de tocar nada. Devuelve lo que trae y cuántos ya existen. */
  function readImport(db, text) {
    let file;
    try { file = JSON.parse(text); } catch (e) { throw new Error('El archivo no es un JSON válido.'); }
    if (m.obj(file).app !== APP) throw new Error('El archivo no es de Project Flow.');
    if (file.version !== VERSION) throw new Error('El archivo es de una versión que esta aplicación no entiende.');
    const data = m.obj(file.data);
    const valid = Array.isArray(data.projects) && Array.isArray(data.procedures)
      && data.projects.every((p) => typeof m.obj(p).name === 'string' && Array.isArray(m.obj(p).stages))
      && data.procedures.every((p) => typeof m.obj(p).name === 'string' && Array.isArray(m.obj(p).steps));
    if (!valid || !(data.projects.length + data.procedures.length)) throw new Error('El archivo está incompleto o vacío.');
    if (tooBig(data)) throw new Error('El archivo trae demasiados elementos para esta aplicación.');
    const incoming = m.normalizeDb(data);
    const repeated = (key) => { const ids = new Set(db[key].map((y) => y.id)); return incoming[key].filter((x) => ids.has(x.id)).length; };
    return { incoming, repeated: repeated('projects') + repeated('procedures') };
  }

  /* replace=true sustituye los de igual id; si no, entran como copias. */
  function applyImport(db, incoming, replace) {
    const renamed = new Map();
    ['projects', 'procedures'].forEach((key) => {
      const index = new Map(db[key].map((x, i) => [x.id, i]));
      incoming[key].forEach((item) => {
        if (index.has(item.id)) {
          if (replace) { db[key][index.get(item.id)] = item; return; }
          const id = m.uid();
          if (key === 'projects') renamed.set(item.id, id);
          item.id = id;
        }
        if (key === 'procedures' && renamed.has(item.projectId)) item.projectId = renamed.get(item.projectId);
        index.set(item.id, db[key].push(item) - 1);
      });
    });
    return { projects: incoming.projects.length, procedures: incoming.procedures.length };
  }

  const slug = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'documento';

  return { skillMarkdown, procedureToMarkdown, projectSummary, projectFile, backupFile, procedureFile, readImport, applyImport, slug };
});
