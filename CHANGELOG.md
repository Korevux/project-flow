# Cambios

## 1.5.1 — 2026-12-11

- **Ctrl K sugiere la guía:** al escribir lo que quieres hacer aparece arriba la guía de Francisco que encaja; si nada coincide, ofrece «Crear con IA» con tu texto.
- Guías rediseñadas: «Empieza aquí» destacada, capítulos en lista, sección visible aunque no tengas procedimientos y sin emojis.
- **Añadir una guía como paso** de un procedimiento (o de uno nuevo) desde su ficha.
- La ficha muestra la instrucción abierta y un aviso de datos faltantes en lenguaje llano.

## 1.5.0 — 2026-12-11

- **Guías de Francisco Velásquez** (serie «Tu app por dentro», comunidad Imperio), usadas con su permiso: sección con 11 fichas en Procedimientos, etiqueta y ficha en pasos y tareas, y aviso de la regla de oro.
- Cada guía trae una instrucción para tu IA que se rellena con los datos de tu proyecto.
- Procedimiento de ejemplo «Revisar mi app por dentro» y comandos de las guías en `Ctrl K`.

## 1.4.0 — 2026-12-11

- **Diseño de herramienta profesional:** **estilo metro**: cada proyecto es una línea de color, cada fase una estación y el tren avanza con tus tareas; las tareas son paradas que se encienden al marcarlas.
- **Paleta de comandos** con `Ctrl K` (o `⌘ K`) y `/`: ir a cualquier sección, abrir un proyecto o procedimiento escribiendo parte del nombre, cambiar la apariencia.
- **Atajos de teclado:** `G` y luego `P`, `C`, `R`, `I` o `D` para moverse; `N` nuevo proyecto; `⇧ D` modo compacto; `?` muestra todos.
- **Modo compacto** para ver más información a la vez. Se recuerda en cada dispositivo.
- Botones como teclas que se hunden, onda al pulsar, chispas al marcar una tarea y sonido de tecla opcional (`⇧ S`). Respeta «reducir movimiento».

## 1.3.0 — 2026-12-11

- **Crear con IA:** cuentas qué necesitas (y tus pasos), la app te da la instrucción, pegas la respuesta de la IA, la revisas y se guarda como procedimiento «Propuesto». Funciona con Claude o cualquier otra IA, sin claves.
- Mejorar un procedimiento con IA, sacar decisiones y aprendizajes de lo que hiciste y sugerir fases y tareas.
- **Exportar como skill de Claude Code** (`SKILL.md`), con aviso de cuántas veces lo has usado.
- Pantalla de inicio rehecha en torno a ese camino.

## 1.2.0 — 2026-12-11

- **App instalable (PWA):** se instala en el móvil o en el ordenador, con su icono, y se abre sin conexión después de la primera visita.
- Aviso de «versión nueva» con botón para actualizar.
- Botón «Instalar app» y, en Datos, instrucciones para iPhone y iPad.
- «Proteger mis datos»: pide al navegador que no los borre para liberar espacio.
- Indicador de versión y de falta de conexión en el pie.

## 1.1.1 — 2026-12-11

- **Apariencia elegible:** crema (claro), carbón (oscuro) o automática, según el sistema. Se recuerda en cada dispositivo.
- Compatibilidad: ya no se rompe en iPhone o iPad con iOS anterior a 16.4.

## 1.1.0 — 2026-12-11

- **Usar en un trabajo:** aplica un procedimiento a un proyecto y marca los pasos que ya hiciste. Guarda la versión usada y se incluye en el resumen y en las instrucciones para IA.
- Guía «¿Cómo empiezo?» en la pantalla de inicio.
- Dos instrucciones nuevas para IA: guardar una versión antes de cambiar algo y explicar el proyecto sin jerga.

## 1.0.1 — 2026-12-11

Revisión de seguridad y calidad.

- Varias pestañas abiertas: los cambios se mezclan por elemento y se avisa si chocan.
- Un archivo importado ya no puede declarar un procedimiento como probado o aprobado sin cumplir las reglas.
- El doble clic ya no crea el proyecto dos veces.
- La importación valida tipos, fechas e ids repetidos, y tiene límites de tamaño.
- Cabeceras de seguridad en Cloudflare, incluida la protección contra incrustación.
- Accesibilidad: títulos de pantalla, nombres únicos en los controles, bordes visibles, errores que se quedan en pantalla y foco estable.

## 1.0.0 — 2026-12-11

Primera versión.

- Proyectos con ficha, estado y avance.
- Fases editables, tareas con prioridad y vista de pendientes.
- Registro de decisiones y de aprendizajes.
- Procedimientos con pasos, versiones y estados propuesto, probado y aprobado.
- Generador de ocho tipos de instrucciones para asistentes de IA.
- Respaldo e importación JSON; resúmenes y procedimientos en Markdown.
- Funciona sin conexión y se adapta a móvil.
- Configuración para publicar en Cloudflare Workers.
