# Activar TikTok Sandbox OAuth (preparado, NO activado)
El usuario de prueba en TikTok es `el_divis`. Su Sandbox ya tiene Login Kit, `user.info.basic`, `user.info.stats` y `video.list`, y la URI `https://chess-creator-intelligence.pages.dev/api/tiktok/callback`.

## Por qué GitHub Secrets no basta
Los secretos `TIKTOK_CLIENT_KEY` y `TIKTOK_CLIENT_SECRET` creados en GitHub Actions **no se transmiten automáticamente a Cloudflare Pages Functions**. El backend usa los enlaces de Cloudflare `env`; deben configurarse por separado en el proyecto Pages.

## Preparación en Cloudflare, antes de activar el Worker
En Cloudflare → Workers & Pages → **chess-creator-intelligence** → Settings → Variables and Secrets (Production):
- `TIKTOK_CLIENT_KEY`: Client Key **del Sandbox**.
- `TIKTOK_CLIENT_SECRET`: Client Secret **del Sandbox** (tipo Secret).
- `TIKTOK_ADMIN_KEY`: clave aleatoria exclusiva para proteger el panel de prueba (tipo Secret). **No reutilizar** Client Secret.
- `TIKTOK_ENCRYPTION_KEY`: 32 bytes aleatorios codificados en Base64 (tipo Secret), para cifrar tokens antes de guardarlos.

Generar ambas claves con Python localmente (nunca pegarlas en chats, repositorio ni logs):
```powershell
python -c "import secrets,base64; print('TIKTOK_ADMIN_KEY =',secrets.token_urlsafe(32)); print('TIKTOK_ENCRYPTION_KEY =',base64.b64encode(secrets.token_bytes(32)).decode())"
```

Crear un namespace de **Workers KV**, por ejemplo `chess-tiktok-sandbox`, y vincularlo al proyecto Pages como **KV namespace binding** con el nombre exacto `TIKTOK_STORE` en Production. El Worker guarda en KV una copia *cifrada AES-GCM* de los tokens. KV es adecuado para una prueba con un usuario, pero no para refrescos simultáneos con múltiples sesiones: necesitaríamos D1 o Durable Objects para producción multiusuario.

## Despliegue protegido
El flujo diario copia `tiktok/worker.js` a `site/_worker.js` y `tiktok/connect.html` a `site/tiktok-connect.html` **solo cuando la variable de GitHub Actions** `TIKTOK_OAUTH_ENABLED` sea exactamente `true`. La variable vive en GitHub → Settings → Secrets and variables → Actions → **Variables** (no Secrets).

Antes de activarla, verificar variables y KV de Cloudflare. Al fusionar el PR sin ese flag, los despliegues siguen siendo puramente estáticos. Con el flag activado, ejecutar **Actions → Actualización diaria → Run workflow** y comprobar los logs de Cloudflare. La función avanzada conserva el panel y archivos legales mediante `env.ASSETS.fetch(request)`; si falla, desactivar la variable para el siguiente despliegue.

## Prueba
1. Abrir `https://chess-creator-intelligence.pages.dev/api/tiktok/health`: `configured: true` y `storage: true`.
2. Abrir `https://chess-creator-intelligence.pages.dev/tiktok-connect.html`.
3. Escribir `TIKTOK_ADMIN_KEY` (no Client Secret) y pulsar **Conectar TikTok**. La pantalla redirige a Login Kit.
4. Autorizar con la cuenta Target User `el_divis`. TikTok vuelve al callback y redirige a la página de prueba.
5. Introducir otra vez la clave de administración (no se guarda en el navegador), pulsar **Comprobar vídeos** y confirmar datos reales. No mostrar ni compartir la respuesta íntegra si contiene identificadores personales.

El endpoint `GET /api/tiktok/preview` devuelve solo los primeros 20 vídeos públicos de esa cuenta; no se incorpora automáticamente al ranking principal, ni equivale a visualizaciones ganadas en los últimos 30 días. La siguiente fase será el colector y snapshots diarios.

## Consideraciones de seguridad
- No hay endpoint público para leer tokens; los endpoints de inicio y consulta exigen `TIKTOK_ADMIN_KEY`.
- Cada inicio de OAuth genera un state aleatorio, con cookie HttpOnly, Secure y SameSite=Lax de 10 minutos.
- El callback intercambia códigos solo en servidor y cifra los tokens antes de guardar.
- Para pasar a producción multiusuario se necesitan controles de acceso por usuario, revocación, retención/borrado, política de consentimiento y rotación de refresh tokens con exclusión mutua.
- La web principal sigue siendo **pública** hasta que se configure Cloudflare Access. No usar la página de prueba como sustituto del control de acceso del sitio.
