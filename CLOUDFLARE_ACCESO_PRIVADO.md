# Publicación privada en Cloudflare Pages + Access

GitHub Actions recopila los datos de YouTube y guarda el HTML como artefacto privado. Los nuevos despliegues requieren que `CLOUDFLARE_ACCESS_VERIFIED` sea `true` y que `CLOUDFLARE_PAGES_PROJECT` tenga un valor. Para un proyecto ya publicado, aplicar Cloudflare Access a los dominios existentes antes de compartir el enlace.

## 1. Crear cuenta y proyecto

1. Entrar en https://dash.cloudflare.com/ y crear una cuenta Cloudflare.
2. En **Workers & Pages** crear un proyecto **Pages**, preferiblemente con **Direct Upload**. No subir aún `index.html`, ni conectar GitHub para publicación automática: el panel es interno y el endpoint `*.pages.dev` es público hasta protegerlo.
3. Anotar el nombre exacto del proyecto, por ejemplo `chess-creators-privado`, y su dominio de producción `nombre.pages.dev`. **No enviar aquí tokens ni contraseñas.**

## 2. Proteger la URL principal y las de cada despliegue

1. Configurar **Cloudflare Zero Trust → Access → Applications**.
2. Crear una aplicación **Self-hosted** que cubra expresamente el dominio de PRODUCCIÓN `nombre.pages.dev` (sin comodín delante). Configurar una política **Allow** limitada a direcciones concretas de personas autorizadas. Para compañeros de Chess.com, añadir sus direcciones una por una; no permitir automáticamente todo el dominio si no está autorizado.
3. Configurar un método de identificación (por ejemplo, email OTP) y comprobar que entra un usuario autorizado y que un usuario no autorizado queda bloqueado. La página podrá responder con un 404 hasta el primer despliegue; verificar la exigencia de autenticación y revisar la política.
4. Proteger **también** las subdirecciones de previews (`*.nombre.pages.dev`) mediante la política Access de previews. Cloudflare advierte que la protección de previews no protege el dominio principal. Si se añade un dominio propio, protegerlo por separado.
5. Una configuración `noindex` **no es** control de acceso: nunca sustituye Access. No generar enlaces públicos hasta verificar todo lo anterior.

Documentación: https://developers.cloudflare.com/pages/platform/known-issues/ y https://developers.cloudflare.com/pages/configuration/preview-deployments/

## 3. Preparar acceso técnico sin compartir claves

1. En Cloudflare, crear un **API Token de alcance mínimo**, con permiso Account → Cloudflare Pages → Edit, para la cuenta que aloja el proyecto. Evitar la Global API Key.
2. Obtener el **Account ID** desde Cloudflare.
3. En GitHub https://github.com/ElDivis/chess-creator-intelligence/settings/secrets/actions crear:
   - `CLOUDFLARE_ACCOUNT_ID`: identificador de cuenta;
   - `CLOUDFLARE_API_TOKEN`: token de API.
4. En GitHub, en **Settings → Secrets and variables → Actions → Variables**, crear:
   - `CLOUDFLARE_PAGES_PROJECT`: nombre exacto del proyecto.
   - `CLOUDFLARE_ACCESS_VERIFIED`: **no** crear todavía.

## 4. Activación deliberada tras comprobar Access

1. Confirmar que el dominio `nombre.pages.dev` y los previews están protegidos y probados.
2. Solo entonces crear la variable de repositorio `CLOUDFLARE_ACCESS_VERIFIED` con valor `true`.
3. Entrar en **Actions → Actualización diaria de YouTube → Run workflow**.
4. Verificar la salida `Publicar en Cloudflare Pages solo tras verificar acceso` y comprobar un acceso autorizado y otro no autorizado a la URL final.
5. A partir de entonces, los siguientes informes diarios se desplegarán de forma automática.

## Recuperación y seguridad

- Para **detener inmediatamente despliegues futuros**, poner `CLOUDFLARE_ACCESS_VERIFIED=false` (esto no elimina contenido ya publicado).
- Para impedir acceso a una web ya publicada, deshabilitar el proyecto en Cloudflare o restringir la aplicación Access; no basta con detener GitHub Actions.
- Mantener el repositorio GitHub privado. Los archivos HTML incluyen datos del informe: la protección Access es fundamental.
- El informe se exporta a `site/index.html` y `site/_headers`; no se exportan los secretos de la API.
- Los datos procedentes de YouTube deben tratarse según sus condiciones de almacenamiento y actualización. Las capturas de la API se conservan con un límite de 30 días.

Documentación de despliegue: https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/
