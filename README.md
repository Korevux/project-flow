# Project Flow

Miniapp web gratuita para pasar de una idea desordenada a un proyecto organizado, documentado y repetible. Pensada para quien trabaja con Claude Code y otros asistentes de IA.

Sin cuentas, sin servidor, sin rastreadores y sin dependencias. Funciona sin conexión.

**Pruébala en línea:** https://project-flow.krvx.workers.dev

## Qué problema resuelve

Hay ideas, herramientas y conocimientos, pero cuesta organizar el trabajo, recordar por qué se decidió algo y reutilizar lo aprendido. Project Flow reúne eso en un solo recorrido.

## Cómo se usa

0. **Crear con IA** (el camino rápido): cuenta qué necesitas, copia la instrucción en Claude (o cualquier IA), pega su respuesta y guarda el procedimiento como «Propuesto».
1. **Crea un proyecto** (nombre, descripción, objetivo, estado) y elige las fases iniciales, o pulsa «Ver un ejemplo».
2. **Ficha:** aclara el problema, para quién es y el alcance.
3. **Fases:** ajusta las etapas, añade tareas y ponles prioridad. «Pendientes» las ordena.
4. **Decisiones** y **Aprendizajes:** anótalos cuando ocurren.
5. **Procedimientos:** marca aprendizajes y conviértelos en un procedimiento. Nace como *Propuesto*; pasa a *Probado* cuando escribes cómo lo probaste, y a *Revisado y aprobado* cuando alguien lo revisa. Para cambiarlo después se abre una versión nueva.
6. **Usar en un trabajo:** desde un procedimiento, aplícalo a un proyecto. Se crea una lista con sus pasos para ir marcando lo que ya hiciste, y guarda la versión usada. Se ve en la pestaña **Procedimientos** de cada proyecto.
7. **Skill de Claude Code:** cuando repitas un procedimiento, descárgalo como `SKILL.md` para que Claude lo aplique solo.
8. **Instrucciones IA:** diez tipos de texto listos para pegar en tu asistente, con el contexto del proyecto.
9. **Resumen:** descarga o copia todo el proyecto en Markdown.

**Con teclado:** `Ctrl K` (o `⌘ K`) abre la paleta para ir a cualquier sitio o abrir un proyecto escribiendo parte del nombre. `G` y luego `P`, `C`, `R`, `I` o `D` cambia de sección, `N` crea un proyecto, `Shift D` activa el modo compacto, `Shift S` el sonido de teclas y `?` muestra todos los atajos.

Los estados de validación son lo que tú declaras; la aplicación no ejecuta ni comprueba procedimientos.

## Ejecutar en tu equipo

Descarga la carpeta y abre `index.html` en un navegador actual. No hay nada que instalar.

Si prefieres un servidor local: `python3 -m http.server 8000` y entra en `http://localhost:8000`.

Los datos van unidos a la dirección: lo creado abriendo el archivo no aparece en `localhost` ni en la web publicada. Para moverlo, usa un respaldo.

## Instalarla como app

Abierta desde internet, Project Flow se puede instalar y usar sin conexión:
- **Android y ordenador (Chrome o Edge):** botón **Instalar app** de la cabecera.
- **iPhone y iPad:** en Safari, botón Compartir → **Añadir a pantalla de inicio**.

En **Datos → Proteger mis datos** puedes pedir al navegador que no los borre. Desde `file://` no se instala ni funciona sin conexión, pero la app sí abre.

## Respaldos

Tus datos viven en el `localStorage` del navegador, **sin cifrar**. Si borras los datos de navegación, usas modo privado o cambias de equipo, se pierden.

- **Datos → Descargar respaldo (JSON)** guarda todo. Hazlo a menudo.
- **Datos → Importar** lo recupera. Si algo ya existe, pregunta si reemplazarlo, copiarlo o no importar.
- Desde cada proyecto o procedimiento puedes exportarlo por separado.

## Personalizar

| Quiero cambiar | Dónde |
|---|---|
| Colores y tipografía | Variables al inicio de `styles.css` |
| Fases iniciales y campos | `js/model.js` (`TEMPLATES`, `*_FIELDS`) |
| Instrucciones para IA | `js/prompts.js` (`TYPES`) |
| Textos de las pantallas | `js/views-*.js` e `index.html` |

## Publicar tu copia en Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Korevux/project-flow)

El botón copia el repositorio a tu cuenta de GitHub y lo publica como un Worker de Cloudflare (solo archivos estáticos, sin código de servidor). Necesitas cuentas de GitHub y Cloudflare.

A mano, con Node instalado: `npx wrangler deploy`. Para un dominio propio, en el panel de Cloudflare: **Workers & Pages → project-flow → Settings → Domains & Routes → Add → Custom domain**.

## Publicar con GitHub Pages

1. Crea un repositorio público llamado `project-flow` y sube estos archivos a la rama `main`.
2. En el repositorio: **Settings → Pages → Build and deployment**.
3. En *Source* elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`, y guarda.
4. En un par de minutos estará en `https://TU-USUARIO.github.io/project-flow/`.

## Pruebas

```bash
node --test tests/model.test.js                      # lógica, sin dependencias (Node 20+)
PLAYWRIGHT=/ruta/a/playwright node tests/e2e.cjs     # navegador real (requiere Playwright y Chromium)
```

## Contribuir

1. Abre una *issue* contando el problema antes de un cambio grande.
2. Crea una rama, haz cambios pequeños y añade o ajusta pruebas.
3. Mantén las reglas: sin dependencias, sin peticiones externas y el texto del usuario nunca como HTML.
4. Envía un *pull request* explicando qué cambia y cómo lo probaste.

## Créditos

Las guías de la sección «Guías de Francisco» vienen de la serie *Tu app por dentro*, de **Francisco Velásquez**, compartida en la comunidad Imperio (Skool). Se usan con su permiso y cada guía enlaza a su capítulo. Los demás textos de esta aplicación son propios.

## Licencia

[MIT](LICENSE). Los fallos de seguridad se reportan según [SECURITY.md](SECURITY.md).
