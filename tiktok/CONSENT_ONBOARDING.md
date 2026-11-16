# TikTok: invitaciones de creadores y acceso autorizado

## Flujo de consentimiento
1. El administrador inicia sesión en el panel y abre /tiktok-creators.html.
2. Genera una invitación de un solo uso válida durante 72 horas.
3. El creador recibe el enlace /tiktok-join.html?invite=..., lee los permisos solicitados y abre la autorización oficial de TikTok.
4. La confirmación OAuth valida el estado, la invitación y los scopes, y guarda su token cifrado en Cloudflare KV. No reemplaza el token de @el_divis.
5. El administrador puede ver esa cuenta en el listado privado, iniciar su captura y consultar su histórico. La actualización automática puede capturar hasta cinco creadores adicionales por ejecución, rotando para cubrir a todos.

## Seguridad y datos
- Los enlaces de invitación son aleatorios y no se almacenan en claro: solo se guarda un hash SHA-256. El estado OAuth es de un solo uso y caduca en 10 minutos.
- Los tokens se cifran con AES-GCM y se almacenan por hash estable de open_id. Cada creador tiene sus propias claves de snapshots, cursores de backfill y métricas.
- Los endpoints de administración, analítica y captura requieren la clave de administración o una sesión HttpOnly con origen válido. La página de consentimiento pública solo puede iniciar el OAuth si recibe una invitación válida.
- El inventario de vídeos se recupera de manera incremental, respetando límites de TikTok, y sus contadores históricos distinguen métricas frescas de obsoletas.
- El administrador puede revocar el acceso y borrar todos los snapshots de una cuenta desde la consola; el creador también puede revocar permisos desde TikTok y solicitar eliminación de sus datos al responsable indicado en /privacy.html.
- Las estadísticas de creadores autorizados NO se publican automáticamente en el dashboard ni se mezclan con los datos del propietario; se revisará la autorización y cobertura antes de una incorporación al ranking.

## Limitaciones
La Display API de TikTok requiere que cada creador autorice voluntariamente el acceso. En Sandbox únicamente las cuentas de prueba habilitadas por TikTok pueden completar el OAuth; el código no puede conceder permisos de producción ni acceder a cuentas ajenas sin consentimiento.

La actualización diaria limita a cinco cuentas adicionales, con rotación, para evitar sobrecargar TikTok y Cloudflare. Una conexión recién autorizada puede tener días de histórico insuficientes para Trend, Consistency o Creator Rating.

## Referencias oficiales
- https://developers.tiktok.com/docs/en/display-api-get-started
- https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list
