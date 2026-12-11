/* Prueba en navegador real, sin red. Necesita Playwright:
   PLAYWRIGHT=/ruta/a/playwright node tests/e2e.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

(async () => {
  const url = process.env.BASE_URL || 'file://' + path.resolve(__dirname, '..', 'index.html');
  const shots = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'pf-'));
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
  if (!process.env.BASE_URL) await context.setOffline(true);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  let accept = true;
  page.on('dialog', (d) => (accept ? d.accept() : d.dismiss()));
  const ok = (t) => console.log('ok -', t);
  const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click();
  const tab = async (name) => { // espera a que se redibuje
    await page.locator('.tabs').getByRole('link', { name }).click();
    await page.locator('.tabs a[aria-current]', { hasText: name }).waitFor();
  };
  const nav = (name) => page.locator('.top nav').getByRole('link', { name }).click();
  const download = async (name) => {
    const [d] = await Promise.all([page.waitForEvent('download'), click(name)]);
    const file = path.join(shots, d.suggestedFilename());
    await d.saveAs(file);
    return file;
  };
  const read = (f) => fs.readFileSync(f, 'utf8');
  const noOverflow = async (label) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `desborde: ${label}`);

  await page.goto(url);
  await page.getByText('Aún no tienes proyectos').waitFor();
  assert.ok(await page.locator('#start-ai').isVisible());
  await click('Crear proyecto');
  assert.equal(await page.locator('.grid > li').count(), 0);
  ok('estado vacío y no se crea sin nombre');

  await page.fill('#new-name', 'Doble');
  await page.dblclick('button:has-text("Crear proyecto")');
  await page.waitForURL(/ficha$/);
  await page.goto(url + '#/');
  assert.equal(await page.locator('.grid > li').count(), 1);
  await page.getByRole('link', { name: 'Doble' }).click();
  await click('Borrar proyecto');
  await page.waitForURL(/#\/$/);
  await click('Crear proyecto');
  assert.equal(await page.getAttribute('#new-name', 'aria-invalid'), 'true');
  assert.match(await page.locator('#new-name-err').innerText(), /nombre/);
  ok('doble clic crea uno solo y el error de formulario se queda en pantalla');

  const evil = '<img src=x onerror=window.pwned=1> Agenda';
  await page.fill('#new-name', evil);
  await page.fill('#new-description', 'Una agenda');
  await page.fill('#new-goal', 'Citas sin olvidos');
  await page.selectOption('#new-status', 'activo');
  await click('Crear proyecto');
  await page.fill('#p-problem', 'Se olvidan citas');
  await page.reload();
  assert.equal(await page.inputValue('#p-problem'), 'Se olvidan citas');
  assert.equal(await page.inputValue('#p-name'), evil);
  assert.equal(await page.inputValue('#p-status'), 'activo');
  await page.fill('#p-name', 'Agenda');
  ok('crear, editar y persistir tras recargar');

  await tab('Fases');
  assert.equal(await page.locator('.stage').count(), 6);
  const first = page.locator('.stage').first();
  await first.getByPlaceholder('Nueva tarea').fill('Tarea urgente');
  await first.getByPlaceholder('Nueva tarea').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.placeholder), 'Nueva tarea');
  await first.locator('.task').last().locator('select').selectOption('alta');
  await first.locator('.task input[type=checkbox]').first().check();
  await first.locator('select').first().selectOption('curso');
  await first.locator('summary').click();
  await first.getByLabel('Observaciones').fill('Cuidado con el alcance');
  await click('Añadir fase');
  await page.keyboard.type('Soporte');
  await click('Subir fase 7', page.locator('.stage').last());
  accept = false;
  await click('Borrar fase 1', page.locator('.stage').first());
  assert.equal(await page.locator('.stage').count(), 7);
  accept = true;
  await click('Borrar fase 7', page.locator('.stage').last());
  assert.equal(await page.locator('.stage').count(), 6);
  await page.screenshot({ path: path.join(shots, 'fases.png') });
  await tab('Pendientes');
  assert.match(await page.locator('.task').first().innerText(), /Tarea urgente[\s\S]*Alta/);
  const before = await page.locator('.task').count();
  await page.locator('.task input').first().click();
  assert.equal(await page.locator('.task').count(), before - 1);
  ok('fases, tareas, prioridades, pendientes y confirmación de borrado');

  await tab('Decisiones');
  await click('Nueva decisión');
  await page.keyboard.type('Guardar en el navegador');
  await page.getByLabel('Motivo').fill('Sin servidor');
  await page.getByLabel('Alternativas consideradas').fill('Base de datos');
  await page.getByLabel('Consecuencias o implicaciones').fill('Hay que respaldar');
  await tab('Aprendizajes');
  await click('Nuevo aprendizaje');
  await page.keyboard.type('No guardaba');
  await page.getByLabel('Cómo se resolvió').fill('Guardar al salir');
  await page.getByLabel('Qué no funcionó').fill('Esperar demasiado');
  await click('Crear procedimiento');
  await page.getByText('Marca al menos un aprendizaje.').waitFor();
  await page.getByLabel('Incluir en un procedimiento').check();
  await page.fill('#proc-name', 'Guardado seguro');
  await click('Crear procedimiento');
  ok('decisiones y aprendizajes, y paso a procedimiento');

  const badge = page.locator('#proc-badge');
  assert.equal(await badge.innerText(), 'Propuesto · v1');
  await click('Marcar como probado');
  assert.equal(await badge.innerText(), 'Propuesto · v1');
  await page.fill('#evidence', 'Recargué y los datos seguían');
  await click('Marcar como probado');
  assert.equal(await badge.innerText(), 'Probado · v1');
  await page.fill('#reviewer', 'Revisora');
  await click('Aprobar tras revisión');
  assert.equal(await badge.innerText(), 'Revisado y aprobado · v1');
  await page.screenshot({ path: path.join(shots, 'procedimiento.png'), fullPage: true });
  const procMd = read(await download('Descargar Markdown'));
  assert.ok(procMd.includes('Guardar al salir') && procMd.includes('Aprobado por Revisora'));
  assert.ok(await page.locator('#pc-tools').isDisabled());
  accept = false;
  await click('Editar como nueva versión');
  assert.equal(await badge.innerText(), 'Revisado y aprobado · v1');
  accept = true;
  await click('Editar como nueva versión');
  await page.fill('#pc-tools', 'Navegador');
  assert.equal(await badge.innerText(), 'Propuesto · v2');
  assert.equal(await page.inputValue('#pc-tools'), 'Navegador');
  await click('Añadir paso');
  await page.keyboard.type('Comprobar');
  await click('Subir paso 2');
  assert.equal(await page.locator('.steps textarea').first().inputValue(), 'Comprobar');
  await click('Borrar paso 1');
  assert.equal(await page.locator('.steps li').count(), 1);
  ok('procedimiento: validación, versiones, pasos y Markdown');

  await page.selectOption('#use-project', { label: 'Agenda' });
  await click('Usar en este trabajo');
  await page.waitForURL(/procedimientos$/);
  await page.getByText('Sin empezar: 0 de 1 pasos').waitFor();
  await page.getByRole('checkbox').first().check();
  await page.getByText('Hecho: 1 de 1 pasos').waitFor();
  await page.reload();
  await page.getByText('Hecho: 1 de 1 pasos').waitFor();
  assert.ok((await page.locator('.next').innerText()).length > 0);
  accept = false;
  await page.getByRole('button', { name: /^Quitar «/ }).click();
  assert.equal(await page.getByRole('checkbox').count(), 1);
  accept = true;
  await page.getByRole('button', { name: /^Quitar «/ }).click();
  await page.getByText('Todavía no aplicaste ningún procedimiento').waitFor();
  await tab('Procedimientos');
  await page.selectOption('#run-proc', { index: 0 });
  await click('Empezar');
  await page.getByText('Sin empezar: 0 de 1 pasos').waitFor();
  ok('usar un procedimiento en un trabajo: marcar, recargar, cancelar y quitar');

  // Crear con IA: pedir, pegar la respuesta, revisar y guardar
  await nav('Crear con IA');
  await click('Crear la instrucción');
  await page.getByText('Cuéntame qué necesitas').first().waitFor();
  await page.fill('#wiz-need', 'Publicar mi landing sin errores');
  await page.fill('#wiz-steps', 'Construirla\nSubirla');
  await click('Crear la instrucción');
  assert.match(await page.inputValue('#wiz-prompt'), /Publicar mi landing[\s\S]*1\. Construirla[\s\S]*"tipo":"procedimiento"/);
  await click('Revisar respuesta');
  assert.match(await page.locator('#wiz-response-err').innerText(), /Pega primero/);
  await page.fill('#wiz-response', 'no es json');
  await click('Revisar respuesta');
  assert.match(await page.locator('#wiz-response-err').innerText(), /formato esperado/);
  const answer = JSON.stringify({ tipo: 'procedimiento', procedimiento: { nombre: 'Publicar una landing', objetivo: 'Salir en línea', contexto: 'Cuando la página esté lista', pasos: ['Construirla', 'Subirla', 'Probar el botón'], errores: 'Olvidar el dominio', estado: 'aprobado' } });
  await page.fill('#wiz-response', 'Aquí va:\n```json\n' + answer + '\n```');
  await click('Revisar respuesta');
  await page.getByText('Todo entra como propuesta').waitFor();
  await click('Guardar');
  await page.waitForURL(/procedimientos\/[\w-]+$/);
  assert.equal(await page.locator('#proc-badge').innerText(), 'Propuesto · v1');
  assert.equal(await page.inputValue('#pc-name'), 'Publicar una landing');
  assert.equal(await page.locator('.steps li').count(), 3);
  // skill
  const skill = read(await download('Descargar SKILL.md'));
  assert.match(skill, /^---\nname: publicar-una-landing\n/);
  assert.ok(skill.includes('sin probar') && skill.includes('3. Probar el botón'));
  // mejorar con IA conserva el id y baja a propuesto
  await click('Mejorar con IA');
  await page.waitForURL(/#\/crear$/);
  assert.equal(await page.locator('input[name=mode]:checked').getAttribute('value'), 'mejorar');
  await click('Crear la instrucción');
  assert.match(await page.inputValue('#wiz-prompt'), /Publicar una landing/);
  await page.fill('#wiz-response', JSON.stringify({ tipo: 'mejora', procedimiento: { nombre: 'Publicar una landing', pasos: ['Construirla', 'Subirla', 'Probar', 'Medir'] } }));
  await click('Revisar respuesta');
  await click('Guardar');
  await page.waitForURL(/procedimientos\/[\w-]+$/);
  await page.locator('#pc-name').waitFor();
  await page.locator('.steps li').nth(3).waitFor();
  assert.equal(await page.locator('.steps li').count(), 4);
  // sesión: decisiones y aprendizajes a un proyecto
  await nav('Crear con IA');
  await page.locator('input[name=mode][value=sesion]').check();
  await page.selectOption('#wiz-project', { label: 'Agenda' });
  await page.fill('#wiz-need', 'Hoy decidimos guardar en el navegador y aprendimos a respaldar.');
  await click('Crear la instrucción');
  await page.fill('#wiz-response', JSON.stringify({ tipo: 'sesion', decisiones: [{ decision: 'Guardar en el navegador', motivo: 'Es simple' }], aprendizajes: [{ problema: 'Se perdían datos', solucion: 'Respaldar' }] }));
  await click('Revisar respuesta');
  await page.getByText('1 decisiones').waitFor();
  await click('Guardar');
  await page.waitForURL(/decisiones$/);
  assert.equal(await page.getByLabel('Decisión tomada').first().inputValue(), 'Guardar en el navegador');
  ok('crear con IA: pedir, pegar, revisar y guardar; skill; mejorar; sesión');

  await nav('Instrucciones IA');
  await page.selectOption('#ai-project', { label: 'Agenda' });
  for (const type of await page.locator('#ai-type option').evaluateAll((o) => o.map((x) => x.value))) {
    await page.selectOption('#ai-type', type);
    assert.match(await page.inputValue('#prompt'), /# Agenda[\s\S]*Guardar en el navegador/);
  }
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await click('Copiar instrucción');
  await page.getByText('Copiado al portapapeles').waitFor();
  assert.ok(fs.statSync(await download('Descargar')).size > 200);
  await page.screenshot({ path: path.join(shots, 'ia.png') });
  ok('10 instrucciones para IA con contexto, copiar y descargar');

  await nav('Proyectos');
  await page.getByRole('link', { name: 'Agenda' }).click();
  await tab('Fases');
  await page.selectOption('#use-proc', { index: 1 });
  await click('Añadir como fase');
  assert.equal(await page.locator('.stage').count(), 7);
  await tab('Resumen');
  const summary = read(await download('Descargar resumen'));
  assert.ok(summary.includes('Procedimientos aplicados') && summary.includes('Sin servidor') && summary.includes('Cuidado con el alcance') && summary.includes('Guardado seguro'));
  const projectJson = await download('Exportar proyecto (JSON)');
  ok('procedimiento como fase, resumen y exportación del proyecto');

  await nav('Datos');
  const backup = await download('Descargar respaldo (JSON)');
  await page.setInputFiles('#import', projectJson);
  await page.getByText('Importado: 1 proyecto(s), 1 procedimiento(s)').waitFor();
  await page.getByText('Proyectos: 1 · Procedimientos: 2').waitFor();
  const junk = path.join(shots, 'malo.json');
  fs.writeFileSync(junk, '{nada');
  await page.setInputFiles('#import', junk);
  await page.getByText('El archivo no es un JSON válido.').waitFor();
  await click('Borrar todos los datos');
  await page.getByText('Proyectos: 0 · Procedimientos: 0').waitFor();
  await page.setInputFiles('#import', backup);
  await page.getByText('Proyectos: 1 · Procedimientos: 2').waitFor();
  await page.setInputFiles('#import', backup); // repetido: aceptar = reemplazar
  await page.getByText('Proyectos: 1 · Procedimientos: 2').waitFor();
  accept = false; // cancelar las dos preguntas = no importar
  await page.setInputFiles('#import', backup);
  await page.waitForTimeout(200);
  await page.getByText('Proyectos: 1 · Procedimientos: 2').waitFor();
  const answers = [false, true]; // no reemplazar, sí copiar
  page.removeAllListeners('dialog');
  page.on('dialog', (d) => (answers.length ? (answers.shift() ? d.accept() : d.dismiss()) : accept ? d.accept() : d.dismiss()));
  await page.setInputFiles('#import', backup);
  await page.getByText('Proyectos: 2 · Procedimientos: 4').waitFor();
  accept = true;
  ok('respaldo, borrado, recuperación, reemplazo o copia, y archivo dañado');

  await nav('Proyectos');
  await page.locator('body').click({ position: { x: 1, y: 300 } });
  await page.reload();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Saltar al contenido');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
  await page.focus('#new-name');
  await page.keyboard.type('Solo teclado');
  await page.keyboard.press('Enter');
  await page.waitForURL(/ficha$/);
  await page.locator('.tabs a').nth(1).focus();
  await page.keyboard.press('Enter');
  await page.locator('.stage input[type=checkbox]').first().focus();
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.checked), true);
  ok('navegación con teclado');

  // dos pestañas a la vez, cada una con un proyecto distinto
  await page.goto(url + '#/');
  const other = await context.newPage();
  await other.goto(url + '#/');
  await other.fill('#new-name', 'Desde la otra pestaña');
  await other.getByRole('button', { name: 'Crear proyecto', exact: true }).click();
  await other.fill('#p-problem', 'Cambio en B');
  await page.getByRole('link', { name: 'Agenda' }).first().click();
  await page.fill('#p-goal', 'Cambio en A');
  await page.waitForTimeout(900);
  await page.goto(url + '#/');
  const names = await page.locator('.grid h3 a').allInnerTexts();
  assert.ok(names.includes('Desde la otra pestaña') && names.includes('Agenda'), names.join());
  await page.getByRole('link', { name: 'Agenda' }).first().click();
  assert.equal(await page.inputValue('#p-goal'), 'Cambio en A');
  await other.close();
  ok('dos pestañas: no se pierde el trabajo de ninguna');

  // apariencia elegible
  await page.goto(url + '#/');
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.selectOption('#theme', 'crema');
  assert.equal(await bg(), 'rgb(242, 239, 230)');
  await page.reload();
  assert.equal(await page.inputValue('#theme'), 'crema');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'crema');
  await page.selectOption('#theme', 'carbon');
  assert.equal(await bg(), 'rgb(17, 17, 17)');
  await page.selectOption('#theme', 'auto');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), undefined);
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await bg(), 'rgb(242, 239, 230)');
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.equal(await bg(), 'rgb(17, 17, 17)');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.selectOption('#theme', 'crema');
  ok('apariencia crema, carbón y automática (sigue al sistema y se recuerda)');

  await page.goto(url);
  await page.screenshot({ path: path.join(shots, 'inicio.png') });
  for (const width of [1200, 360]) {
    await page.setViewportSize({ width, height: 800 });
    for (const hash of ['#/', '#/procedimientos', '#/ia', '#/datos']) {
      await page.goto(url + hash);
      await noOverflow(`${width} ${hash}`);
    }
    await page.goto(url + '#/procedimientos');
    await page.locator('.grid h3 a').first().click();
    await noOverflow(`${width} procedimiento`);
    if (width === 360) await page.screenshot({ path: path.join(shots, 'movil-procedimiento.png') });
    await page.goto(url);
    await page.getByRole('link', { name: 'Agenda' }).first().click();
    const base = page.url().replace(/\/[a-z]+$/, '');
    for (const t of ['ficha', 'fases', 'pendientes', 'procedimientos', 'decisiones', 'aprendizajes', 'resumen']) {
      await page.goto(`${base}/${t}`);
      await noOverflow(`${width} ${t}`);
      if (width === 360) await page.screenshot({ path: path.join(shots, `movil-${t}.png`) });
    }
  }
  ok('sin desborde en escritorio ni en móvil (360 px)');

  await click('Borrar proyecto');
  await page.waitForURL(/#\/$/);
  await page.goto(url + '#/p/no-existe/ficha');
  await page.getByText('Proyecto no encontrado').waitFor();
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('projectflow.v1', '{roto'));
  await page.reload();
  await page.getByText('Los datos guardados estaban dañados').waitFor();
  assert.ok(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('dañado') && localStorage[k] === '{roto')));
  await click('Ver un ejemplo');
  await page.waitForURL(/ficha$/);
  ok('borrar proyecto, ruta inexistente, datos dañados y ejemplo');

  await page.goto(url + '#/procedimientos');
  await page.locator('#guides-title').waitFor();
  assert.equal(await page.locator('.gcard').count(), 11);
  await click('Abrir la guía ' + await page.locator('.gcard h3').first().innerText());
  await page.locator('[role=dialog], dialog').first().waitFor();
  await page.locator('#g-target').selectOption('nuevo');
  await page.locator('#g-addstep').click();
  await page.waitForURL(/#\/procedimientos\/[\w-]+$/);
  assert.ok(await page.evaluate(() => JSON.stringify(PF.store.db.procedures).includes('Usar la guía «')));
  await page.goto(url + '#/procedimientos');
  await page.locator('#add-review').click();
  await page.getByText('Revisar mi app por dentro').first().waitFor();
  ok('guías de Francisco: 11 fichas, abrir una y añadir el procedimiento');

  await page.keyboard.press('Control+k');
  await page.locator('.pal input').fill('quiero guardar los datos en una base de datos');
  assert.match(await page.locator('.pal-item').first().innerText(), /Guía de Francisco/);
  await page.locator('.pal input').fill('zzqx vuelo');
  await page.locator('.pal-item', { hasText: 'Crear con IA' }).first().waitFor();
  await page.keyboard.press('Enter');
  await page.waitForURL(/#\/crear$/);
  assert.equal(await page.locator('#wiz-need').inputValue(), 'zzqx vuelo');
  ok('Ctrl K sugiere la guía y, sin coincidencias, ofrece Crear con IA con el texto');

  assert.equal(await page.evaluate(() => window.pwned), undefined);
  assert.deepEqual(errors, []);
  const origin = new URL(url).origin;
  assert.ok(requests.every((r) => /^(file|blob|data):/.test(r) || r.startsWith(origin)), 'hubo peticiones externas');
  ok('sin inyección de HTML, errores ni peticiones externas');
  console.log('Capturas en', shots);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
