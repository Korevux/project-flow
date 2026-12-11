/* Guías «Tu app por dentro», de Francisco Velásquez (comunidad Imperio, Skool). Usadas con su permiso.
   Sus textos no se reescriben: solo se rellena el contexto. Sin DOM: sirve en el navegador y en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PF = Object.assign(root.PF || {}, { guides: factory() });
})(this, function () {
  'use strict';
  const AUTHOR = 'Francisco Velásquez';
  const SERIES = 'Tu app por dentro';
  const BASE = 'https://www.skool.com/imperio/';
  const NONE = 'ninguna';

  const INTRO = {
    id: 'antes', num: 0, emoji: '🧭', title: 'Antes de empezar', concept: 'dale contexto',
    summary: 'Le cuenta a la IA a qué te dedicas y para qué es la app, para que responda sobre tu negocio y no en abstracto.',
    url: '', keywords: [],
    prompt: 'Te voy a hacer preguntas sobre cómo funciona una app por dentro. No soy del área informática: explícame con analogías cotidianas y sin jerga; si usas un término técnico, explícalo en una línea. Mi negocio es [a qué te dedicas] y la app sirve para [qué hace o qué quieres que haga]. La usan [quiénes: clientes, tu equipo, ambos]. Si te falta información para responder bien, pregúntame antes de suponer. Usa siempre datos ficticios en los ejemplos.'
  };

  /* Palabras clave sin tildes y en minúscula: [palabra, peso]. 2 = muy concreta, 1 = normal, 0.5 = débil por sí sola. */
  const g = (num, id, emoji, title, concept, slug, summary, keywords, prompt) =>
    ({ id, num, emoji, title, concept, summary, url: BASE + slug, keywords, prompt });

  const GUIDES = [
    g(1, 'sala', '🍽️', 'La sala y la cocina', 'frontend y backend', 'tu-app-cap1-la-sala-y-la-cocina',
      'Separa lo que ve el cliente de lo que revisa la cocina antes de confirmar algo.',
      [['frontend', 2], ['backend', 2], ['pantalla', 1], ['interfaz', 1], ['formulario', 1], ['boton', 0.5], ['confirmar', 0.5], ['confirmacion', 0.5]],
      'Explícame mi app como un restaurante. Haz dos listas: qué puede ver y pedir el cliente en la sala (pantallas y botones) y qué tiene que revisar la cocina antes de confirmar algo. Después dime en qué pantalla podría aparecer un "confirmado" sin que la cocina haya guardado nada, y cómo lo comprobaría yo.'),
    g(2, 'biblioteca', '📚', 'La biblioteca', 'base de datos y CRUD', 'tu-app-cap2',
      'Qué fichas guarda tu negocio, qué dato lleva cada una y quién puede tocarlas.',
      [['base de datos', 2], ['crud', 2], ['supabase', 2], ['tabla', 1], ['guardar datos', 2], ['almacenar', 1], ['registro', 0.5], ['guardar', 0.5], ['navegador', 0.5], ['datos', 0.5]],
      'Imagina que la información de mi negocio es una biblioteca. Con datos ficticios, dime qué fichas necesito (clientes, productos, pedidos u otras), qué dato lleva cada una y qué código distingue cada ficha de las demás. Para cada ficha, dime quién de mi equipo debería poder crear, leer, editar y borrar.'),
    g(3, 'mesero', '🧑‍🍳', 'El mesero', 'API', 'tu-app-cap3-el-mesero',
      'Lee la documentación de una herramienta como la carta de un restaurante.',
      [['api', 2], ['endpoint', 2], ['integracion', 1], ['documentacion', 1], ['conectar', 0.5], ['integrar', 0.5]],
      'Te voy a pegar la documentación de una herramienta que quiero conectar con mi negocio. Explícamela como la carta de un restaurante: qué puedo pedir, qué datos tengo que entregar en cada pedido, qué respuesta vuelve y qué pasa cuando lo que pido no se puede. Al final, dime qué tarea que hoy hago a mano podría llevar este mesero. [pega aquí la documentación]'),
    g(4, 'pulsera', '🎟️', 'La pulsera del evento', 'accesos y JWT', 'tu-app-cap4-la-pulsera',
      'Quién puede cruzar cada puerta de tu app y qué acciones piden una pulsera especial.',
      [['login', 2], ['jwt', 2], ['iniciar sesion', 2], ['autenticacion', 2], ['permiso', 1], ['rol', 1], ['roles', 1], ['acceso', 1], ['contrasena', 1], ['usuario', 0.5]],
      'Explícame los accesos de mi app como las pulseras de un evento. Arma una tabla con cada tipo de persona (cliente, vendedor, administrador u otros que correspondan a mi negocio), las puertas que puede cruzar y las que no. Señala qué acciones delicadas, como borrar pedidos o cambiar precios, deberían pedir una pulsera especial, y cuánto debería durar cada pulsera antes de vencer.'),
    g(5, 'aforo', '🚪', 'El aforo', 'rate limiting', 'tu-app-cap4-el-aforo',
      'Qué hacer cuando otro sistema te dice «espera, demasiadas solicitudes».',
      [['demasiadas solicitudes', 2], ['429', 2], ['rate limit', 2], ['automatizacion masiva', 2], ['envio masivo', 2], ['reintentar', 1], ['reintento', 1], ['limite', 1], ['masivo', 1]],
      'Tengo una automatización que le pide cosas a otro sistema: [describe qué hace]. Si ese sistema me dice "espera, demasiadas solicitudes", ayúdame a definir las reglas de la puerta: cuánto esperamos antes de reintentar, cuántas veces lo intentamos, qué hacemos con lo que no alcanzó a entrar y a quién avisamos si no se pudo. Escríbelo como instrucciones simples que yo pueda revisar.'),
    g(6, 'despertador', '⏰', 'El despertador', 'cron y tareas programadas', 'tu-app-cap6-el-despertador',
      'Las tareas que se repiten solas: cuándo suenan y cómo sabes si un día no sonaron.',
      [['cron', 2], ['cada dia', 2], ['cada semana', 2], ['cada mes', 2], ['dia anterior', 2], ['dia antes', 2], ['tarea programada', 2], ['recordatorio', 1], ['programado', 1], ['programada', 1], ['diario', 1], ['semanal', 1], ['mensual', 1], ['programar', 0.5], ['automatico', 0.5]],
      /* Cambio autorizado por Keila (2026-12-11): «hora de Santiago» → «mi hora local», para que sirva en cualquier país. */
      'Ayúdame a diseñar el despertador de mi negocio. Pregúntame qué tareas repito cada semana y, para cada una, arma una ficha con: qué hace, cuándo suena (día y mi hora local), quién recibe el resultado y cómo nos daremos cuenta si un día no se hizo. Empieza por la que más tiempo me ahorraría.'),
    g(7, 'deshacer', '↩️', 'El botón deshacer', 'Git y versiones', 'tu-app-cap-7-el-boton-deshacer',
      'Guardar una foto de lo que funciona antes de pedirle cambios a tu IA.',
      [['git', 2], ['commit', 2], ['volver atras', 2], ['deshacer', 2], ['cambiar codigo', 2], ['cambiar el codigo', 2], ['guardar una version', 2], ['repositorio', 1], ['version', 1], ['respaldo', 1]],
      'Antes de tocar nada: primero guardemos una foto (commit) de la versión que funciona hoy, con una nota que diga qué contiene. Después explícame qué vas a cambiar, en qué archivos, y cómo volveríamos a esa foto si algo sale mal. Avísame también si el cambio hace algo que no se deshace volviendo atrás en el código, como enviar correos o borrar datos.'),
    g(8, 'timbre', '🔔', 'El timbre', 'webhooks', 'tu-app-cap8-el-timbre',
      'Los avisos que llegan de otros sistemas: qué hacer con cada uno y cómo no anotarlo dos veces.',
      [['webhook', 2], ['pago aprobado', 2], ['notificacion entrante', 2], ['aviso entrante', 2], ['formulario nuevo', 2], ['mercado pago', 2], ['stripe', 1], ['pago', 1], ['cobro', 1]],
      'Describe el timbre de mi negocio: qué novedades de otros sistemas me conviene recibir como aviso (un formulario nuevo, un pago aprobado, un mensaje), qué hacemos cuando suena cada uno, cómo comprobamos que el aviso viene de quien dice venir y qué hacemos si el mismo aviso llega dos veces, para no anotar el pedido repetido.'),
    g(9, 'meson', '☕', 'El mesón', 'caché', 'tu-app-cap9-el-meson',
      'Qué puedes dejar preparado y qué hay que revisar justo antes de confirmar.',
      [['cache', 2], ['cargar rapido', 2], ['catalogo', 1], ['precio', 1], ['stock', 1], ['inventario', 1], ['disponibilidad', 1], ['lento', 1], ['lentitud', 1]],
      'Imagina que mi catálogo es un mesón de cafetería. Con ejemplos ficticios, separa lo que puedo dejar preparado a mano (porque casi no cambia) de lo que hay que revisar en la despensa justo antes de confirmar un pedido, como precios, stock o disponibilidad. Para lo que dejamos en el mesón, dime cada cuánto habría que renovarlo.'),
    g(10, 'comanda', '🧾', 'La comanda', 'JSON', 'tu-app-cap10-la-comanda',
      'Un pedido escrito en JSON y leído en voz alta, dato por dato.',
      [['json', 2], ['formato de datos', 2], ['estructura de datos', 2], ['pedido', 1], ['campo', 1]],
      'Escribe en JSON la comanda de un pedido ficticio de mi negocio y léemela en voz alta como lo haría un mesero: nombre del dato y su valor. Después dime qué revisaría la cocina antes de aceptarla y qué preguntaría si faltara un dato. No inventes campos que no te pedí; si crees que falta uno, pregúntame.')
  ];

  const ALL = [INTRO, ...GUIDES];
  const byId = (id) => ALL.find((x) => x.id === id) || null;
  const MIN_SCORE = 1;

  /* Minúsculas, sin tildes y solo letras y números, con espacios en los extremos para comparar palabras enteras. */
  const norm = (text) => ` ${String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const has = (t, kw) => t.includes(` ${kw} `) || t.includes(` ${kw}s `) || t.includes(` ${kw}es `);

  /* La guía de un paso. Si nadie llega al mínimo o hay empate arriba, no sugiere nada: mejor callar que sugerir mal. */
  function match(text) {
    const t = norm(text);
    const scored = GUIDES.map((guide) => ({ guide, score: guide.keywords.reduce((sum, [kw, w]) => sum + (has(t, kw) ? w : 0), 0) }))
      .sort((a, b) => b.score - a.score);
    const [first, second] = scored;
    if (first.score < MIN_SCORE || first.score === second.score) return null;
    return first.guide;
  }

  /* Un campo guardado: id conocido, «ninguna» o vacío (= sugerencia automática). Lo demás se ignora. */
  const clean = (v) => (v === NONE || (typeof v === 'string' && GUIDES.some((x) => x.id === v)) ? v : '');

  /* La guía que corresponde a un paso: la elegida por la persona gana a la sugerencia. */
  function forStep(step) {
    const chosen = clean(step && step.guide);
    if (chosen === NONE) return null;
    if (chosen) return byId(chosen);
    return match(step && step.text);
  }

  const one = (v, max = 300) => {
    const s = String(v || '').replace(/\s+/g, ' ').trim().replace(/[.;:,\s]+$/, '');
    return s.length > max ? `${s.slice(0, max - 1).trim()}…` : s;
  };
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const fill = (value, hole) => (value ? lower(value) : `[completa: ${hole}]`);

  /* «Antes de empezar» con los datos del proyecto. Lo que falta queda visible como [completa: …]. */
  function contextPrompt(project) {
    const p = project || {};
    return INTRO.prompt
      .replace('[a qué te dedicas]', fill(one(p.business), 'a qué te dedicas'))
      .replace('[qué hace o qué quieres que haga]', fill(one(p.description) || one(p.goal), 'qué hace o qué quieres que haga'))
      .replace('[quiénes: clientes, tu equipo, ambos]', fill(one(p.audience), 'quiénes: clientes, tu equipo, ambos'));
  }

  /* La instrucción completa: primero el contexto y después el prompt del capítulo. El crédito va en la ficha. */
  function build(guideId, project) {
    const guide = byId(guideId);
    if (!guide) throw new Error('Esa guía no existe.');
    const context = contextPrompt(project);
    if (guide === INTRO) return context;
    return `${context}\n\n${guide.prompt}`;
  }

  /* Regla de oro: datos que no deberían ir a un chat. Devuelve qué encontró, sin repetir el dato. */
  const RULES = [
    ['correo', 'un correo', (s) => /[\w.+-]+@[\w-]+\.[\w.-]+/.test(s)],
    ['telefono', 'un teléfono', (s) => (s.match(/\+?\d[\d\s().-]{7,}\d/g) || []).some((m) => {
      const digits = m.replace(/\D/g, '').length;
      return digits >= 9 && digits <= 15;
    })],
    ['clave', 'una clave o contraseña', (s) =>
      /\b(?:sk|pk|rk)[-_][\w-]{10,}/.test(s) || /\b(?:ghp|gho|ghs|github_pat)_\w{20,}/.test(s) || /\bxox[abp]-[\w-]{10,}/.test(s) ||
      /\bAKIA[0-9A-Z]{16}\b/.test(s) || /\beyJ[\w-]{10,}\.[\w-]{10,}/.test(s) ||
      /(?:contraseña|password|passwd|clave|token)\s*[:=]\s*\S{4,}/i.test(s) ||
      s.replace(/https?:\/\/\S+/g, ' ').split(/[^\w+/=-]+/).some((w) => w.length >= 32 && /[a-z]/.test(w) && /[A-Z]/.test(w) && /\d/.test(w))]
  ];
  function goldRule(text) {
    const s = String(text || '');
    return RULES.filter(([, , test]) => test(s)).map(([type, label]) => ({ type, label }));
  }
  const GOLD_RULE = 'No pegues datos reales de clientes, contraseñas ni claves de acceso en el chat. Para aprender, los datos inventados sirven igual.';

  /* Procedimiento listo para añadir: un paso por capítulo, cada uno con su guía. Nace «Propuesto». */
  const REVIEW = {
    name: 'Revisar mi app por dentro',
    goal: 'Entender cómo funciona tu app por dentro, capítulo a capítulo, y saber qué conviene revisar.',
    context: `Basado en la serie «${SERIES}», de ${AUTHOR} (comunidad Imperio, Skool). Cada paso tiene su guía: pulsa la etiqueta para copiar la instrucción con los datos de tu proyecto.`,
    prerequisites: 'La ficha del proyecto completa (a qué te dedicas, descripción y para quién es) y una IA a mano. Empieza por la guía «Antes de empezar».',
    tools: 'Claude u otra IA de chat.',
    expected: 'Un mapa simple de tu app y una lista de lo que conviene revisar o cambiar.',
    avoid: 'No pegar datos reales de clientes, contraseñas ni claves de acceso en el chat: los datos inventados sirven igual.',
    steps: [
      ['Separar lo que ve el cliente de lo que revisa la cocina', 'sala'],
      ['Hacer la lista de fichas de mi negocio y quién puede tocarlas', 'biblioteca'],
      ['Entender la documentación de una herramienta que quiero conectar', 'mesero'],
      ['Decidir quién puede entrar a cada parte de la app', 'pulsera'],
      ['Definir qué hacer cuando otro sistema me pide esperar', 'aforo'],
      ['Anotar las tareas que se repiten y cuándo deben hacerse', 'despertador'],
      ['Guardar una versión antes de pedir cambios a la IA', 'deshacer'],
      ['Decidir qué avisos de otros sistemas quiero recibir', 'timbre'],
      ['Separar lo que puede quedar preparado de lo que se revisa al momento', 'meson'],
      ['Leer un pedido escrito en JSON, dato por dato', 'comanda']
    ].map(([text, guide]) => ({ text, guide }))
  };

  return { AUTHOR, SERIES, NONE, INTRO, GUIDES, ALL, GOLD_RULE, REVIEW, byId, match, clean, forStep, contextPrompt, build, goldRule };
});
