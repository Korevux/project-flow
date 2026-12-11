/* Markdown, JSON e importación. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
  else root.PF.io = factory(root.PF.model);
})(this, function (m) {
  'use strict';
  const APP = 'project-flow';
  const VERSION = 1;

  /* Escapa lo que Markdown o un visor HTML podrían interpretar. */
  const esc = (v) => String(v).trim().replace(/[\\`*_[\]<>]/g, '\\$&').replace(/^(\s*)([#+\-|=~])/gm, '$1\\$2')
    .replace(/^(\s*\d+)([.)])/gm, '$1\\$2');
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
    const mine = procedures.filter((x) => x.projectId === p.id);
    if (mine.length) out.push('', '## Procedimientos', '', ...mine.map((x) => `- ${line(x.name)}: ${m.PROC_STATUS[x.status]}, versión ${x.version}`));
    return out.join('\n') + '\n';
  }

  const envelope = (type, data) => JSON.stringify({ app: APP, version: VERSION, type, exportedAt: m.now(), data }, null, 2);
  const projectFile = (p, procedures) => envelope('project', { projects: [p], procedures: procedures.filter((x) => x.projectId === p.id) });
  const backupFile = (db) => envelope('backup', { projects: db.projects, procedures: db.procedures });
  const procedureFile = (p) => envelope('procedure', { projects: [], procedures: [p] });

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
    const incoming = m.normalizeDb(data);
    const repeated = (key) => incoming[key].filter((x) => db[key].some((y) => y.id === x.id)).length;
    return { incoming, repeated: repeated('projects') + repeated('procedures') };
  }

  /* replace=true sustituye los de igual id; si no, entran como copias. */
  function applyImport(db, incoming, replace) {
    const renamed = {};
    ['projects', 'procedures'].forEach((key) => incoming[key].forEach((item) => {
      const at = db[key].findIndex((x) => x.id === item.id);
      if (at >= 0 && replace) { db[key][at] = item; return; }
      if (at >= 0) {
        const id = m.uid();
        if (key === 'projects') renamed[item.id] = id;
        item.id = id;
      }
      if (key === 'procedures' && renamed[item.projectId]) item.projectId = renamed[item.projectId];
      db[key].push(item);
    }));
    return { projects: incoming.projects.length, procedures: incoming.procedures.length };
  }

  const slug = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'documento';

  return { procedureToMarkdown, projectSummary, projectFile, backupFile, procedureFile, readImport, applyImport, slug };
});
