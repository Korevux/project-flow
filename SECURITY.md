# Seguridad

## Cómo protege tus datos

- No hay servidor ni analítica. La política de contenido (CSP) bloquea las conexiones salientes.
- El texto que escribes o importas se muestra como texto, nunca como HTML.
- Los archivos importados se validan y no se sobrescribe nada sin confirmación.

## Límites

- `localStorage` no está cifrado: cualquiera con acceso a tu navegador puede leerlo.
- En GitHub Pages, otras páginas del mismo `usuario.github.io` comparten ese almacenamiento.
- GitHub Pages registra las visitas como cualquier alojamiento web.
- No guardes contraseñas, claves ni datos personales en los proyectos, y revisa lo que copias en un asistente de IA.

## Reportar un fallo

Usa **Security → Report a vulnerability** en el repositorio (actívalo en *Settings → Code security*). No publiques los detalles en una *issue* pública.
