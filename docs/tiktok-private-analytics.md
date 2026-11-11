# TikTok Intelligence — Sandbox privado

## Entregado
- `tiktok/worker.js`: OAuth/Login Kit existente; paginación de TikTok Display API (20 vídeos por página, hasta 25 páginas = 500 vídeos por captura); estadísticas de perfil; tokens cifrados AES-GCM; renovación; snapshots de fecha UTC en Workers KV `TIKTOK_STORE`.
- `tiktok/analytics.html`: interfaz de análisis de acceso por clave de administrador, estado de captura, audiencia, ranking por vistas/engagement/outlier, filtros por antigüedad y crecimiento medido.
- `tiktok/tests.mjs`: prueba offline de OAuth, almacenamiento cifrado, paginación, captura y analítica sin datos de TikTok reales.
- `/.github/workflows/actualizacion-diaria.yml`: comprobación de sintaxis y pruebas Node antes de desplegar; intento de captura diaria de TikTok independiente de YouTube/Instagram; despliegue del panel privado.
- Enlace al análisis de TikTok en la navegación del panel principal.

## Primer uso / despliegue
1. Ya están configurados los cuatro Cloudflare Secrets (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_ADMIN_KEY`, `TIKTOK_ENCRYPTION_KEY`) y el binding KV `TIKTOK_STORE`. **No cambiar `TIKTOK_ENCRYPTION_KEY` después de capturar tokens**, o ya no se podrán descifrar.
2. GitHub Actions debe tener la variable `TIKTOK_OAUTH_ENABLED=true`.
3. Tras fusionar la rama, ejecutar workflow `Actualización diaria de YouTube, Instagram y Twitch` en `main`; si termina en verde, abrir `https://chess-creator-intelligence.pages.dev/tiktok-analytics.html`.
4. Introducir `TIKTOK_ADMIN_KEY` y pulsar **Actualizar captura ahora**. Esta clave se usa solo en solicitudes a Cloudflare y no se guarda en el navegador.
5. Para capturas automáticas diarias, crear también el secret **`TIKTOK_ADMIN_KEY` en GitHub → Settings → Secrets and variables → Actions → Secrets**, con el **mismo valor que en Cloudflare**. Este secreto es distinto de Client Secret. No pegar en issues ni chats. En la primera ejecución tras fusionar, la captura automática puede fallar (404), ya que el Worker anterior aún no incluye `/api/tiktok/collect`; la captura manual después del despliegue sí estará disponible. La siguiente ejecución programada recogerá el histórico.

## Metodología y límites
- Los contadores de vistas, likes, comentarios y compartidos son **totales acumulados** en el instante de la captura.
- Ventanas de 7, 30 y 90 días: diferencias de vistas *solo para vídeos presentes en ambas capturas verificadas*. Baseline de fecha objetivo con tolerancia retrospectiva de 2 días. Sin baseline comparable se muestra **—** (null), nunca cero inventado.
- Crecimiento de seguidores puede ser negativo; crecimiento de vistas negativo se muestra como **no comparable** porque podría deberse a correcciones de la plataforma.
- Engagement Rate = (likes + comentarios + compartidos)/vistas × 100, con tres métricas disponibles.
- Outlier Score = vistas totales del vídeo / mediana de vistas totales de los vídeos recuperados en la captura actual. La edad del vídeo puede sesgar el resultado; no comparar este outlier con plataformas diferentes.
- La paginación comienza en los vídeos más recientes y sigue el cursor de TikTok hasta su final o 25 páginas (500 vídeos); si quedan vídeos, el estado se marca `partial`. `has_more` no garantiza completitud del histórico. La API solo devuelve los vídeos de la cuenta autorizada.
- Una captura parcial con menos vídeos que una captura anterior más completa *del mismo día* no reemplaza esa captura previa.
- TikTok Sandbox: solo cuenta `el_divis`; la conexión de otras cuentas requiere su autorización explícita y desarrollo multiusuario adicional. No utilizar datos de este Sandbox para rankings competitivos públicos ni afirmar que se ha obtenido acceso a creadores sin consentimiento.
- Las capturas y los datos autorizados se guardan en **Cloudflare KV**, no se incrustan en `index.html`, GitHub ni los artefactos públicos. La página HTML es visible en internet, pero `GET /api/tiktok/analytics` y `POST /api/tiktok/collect` responden 401 sin `TIKTOK_ADMIN_KEY`. El sitio principal sigue siendo público y conviene ponerlo bajo Cloudflare Access antes de compartirlo con empleados.

## Desconectar y eliminar datos
En `tiktok-analytics.html`, **Desconectar y borrar datos** solicita confirmación y hace `POST /api/tiktok/disconnect`:
- Revoca el token de TikTok mediante `/v2/oauth/revoke/`.
- Borra los tokens cifrados y las capturas del Sandbox de KV.
- Si la revocación remota falla, no borra datos locales: muestra error para reintentar o revocar desde TikTok.
- Para reconectar después, volver al Login Kit y otorgar autorización.

## Seguridad / mantenimiento
- Los endpoints de datos exigen `TIKTOK_ADMIN_KEY`, comparada mediante función de tiempo constante para cadenas de igual longitud.
- Ningún access_token/refresh_token se devuelve en la API de análisis ni se incrusta en HTML.
- GitHub Actions solo recibe la **clave de administración** para invocar `/collect`; **no** necesita TikTok Client Secret ni Encryption Key para el collector.
- Workers KV es eventual-consistent y no tiene transacciones: para producción con varios usuarios, sustituir el modelo de token único por D1/Durable Objects y bloquear renovaciones concurrentes.
- Si TikTok rechaza una página, el estado se marca `partial` cuando ya hay páginas válidas; si no hay páginas válidas, devuelve error sin sobreescribir el historial.
- Auditar cuotas y políticas de retención antes de pasar a Production. La aplicación sigue en Sandbox.
- La URL de verificación de TikTok y páginas legales se mantienen igual.
- El botón «Comprobar vídeos» inicial sigue disponible en `tiktok-connect.html` para verificar rápidamente la autorización.

## Diagnóstico
- `GET /api/tiktok/health` indica disponibilidad básica del Worker.
- `GET /api/tiktok/analytics` con Authorization Bearer del administrador devuelve analytics y snapshots sintéticos **solo si existen capturas reales**.
- `POST /api/tiktok/collect` con autorización extrae y guarda la captura actual; limita peticiones mediante MAX_PAGES.
- El resumen del workflow avisa si falta `TIKTOK_ADMIN_KEY` en GitHub o falla la API, sin detener las otras fuentes.

## Integración en página principal y sesiones persistentes
- La sección TikTok de dashboard_template.html muestra las métricas oficiales de Sandbox tras autenticación y un directorio público de creadores. Ni las capturas ni los tokens se incrustan en el HTML público.
- POST /api/tiktok/session admite la clave administrativa una vez y establece una cookie HMAC firmada, HttpOnly, Secure, SameSite=Strict, Path=/api/tiktok y con caducidad de 14 días. Cambiar TIKTOK_ADMIN_KEY invalida la sesión.
- GET /api/tiktok/session consulta el estado; POST /api/tiktok/logout borra la cookie. Los endpoints privados también aceptan la cookie firmada; la actualización de GitHub sigue utilizando Bearer.
- Las operaciones POST con cookie exigen Origin idéntico al del sitio para impedir solicitudes cross-site.
- Los enlaces a @el_divis, @rey.enigma y @davidestiubarte son perfiles identificados; los demás son candidatos con enlaces de búsqueda y estado explícito por verificar, sin datos inventados.
- TikTok solo dispone de los datos autorizados por el_divis. No existe acceso a estadísticas de terceros sin autorización, ni se ha completado app review para producción.
- La web principal sigue siendo pública: para un equipo corporativo se recomienda configurar Cloudflare Access y sustituir la clave compartida por inicio de sesión individual.
