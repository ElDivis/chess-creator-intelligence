# TikTok — diseño de integración (pendiente de aprobación)

## Objetivo
Integrar TikTok en Chess Creator Intelligence respetando el consentimiento de cada creador, sin suplantar el histórico de YouTube/Meta ni inventar métricas.

## Requisitos oficiales
- Crear una aplicación **Web** en https://developers.tiktok.com/.
- Añadir **Login Kit** y **Display API**.
- Solicitar `user.info.basic`, `video.list`, y opcionalmente `user.info.stats` para seguidores.
- Completar app review, URL de términos, URL de privacidad, verificación de dominio y demostración de autorización, si el portal lo exige.
- Registrar un redirect URI **HTTPS, fijo y real** que reciba el callback de OAuth. No utilizar localhost HTTP para Login Kit Web.
- La API estándar solo permite consultar vídeos de usuarios que autoricen expresamente la app. La Research API no está disponible para un dashboard comercial.

## Arquitectura propuesta
1. **Backend OAuth** en una ruta HTTPS protegida del proyecto (Cloudflare Worker, por ejemplo): inicio de sesión TikTok, `state` aleatorio, callback, intercambio de `code`, renovación y revocación.
2. Credenciales **solo servidor**: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`. Por cada usuario autorizado guardar de forma cifrada `open_id`, scopes, expiraciones, `access_token` y **refresh_token rotado**. No guardarlos en JSON/versionados, páginas estáticas, logs ni artifacts.
3. **Collector** por usuario autorizado: `/v2/user/info/` y `/v2/video/list/` con `max_count=20`, cursor, corte por fecha (30 días, ampliable), gestión de fallos y cuotas. Solicitar `id,create_time,title,video_description,share_url,view_count,like_count,comment_count,share_count,duration` cuando esté permitido.
4. Guardar una **captura con fecha UTC** y estados `fresh/partial/stale` por cuenta. Al expirar o revocarse la autorización, no atribuir datos antiguos a la captura actual.
5. **Dashboard** TikTok con ranking de vídeos publicados en la ventana (vistas acumuladas, engagement y outlier frente a la mediana del propio creador), y evolución diaria **solo con dos capturas reales**. No llamar a las vistas acumuladas "vistas ganadas en 30 días".
6. **Degradación segura**: sin aplicación aprobada o sin usuarios autorizados, enseñar "pendiente de conexión", no mostrar cifras ficticias.

## Limitaciones y producto
- Para un ranking competitivo amplio de personas que NO autoricen, estudiar proveedores legítimos de datos públicos y sus licencias. No usar scraping no autorizado como sustituto silencioso.
- La integración de datos está prevista para un equipo interno de Partnerships, pero una autorización del usuario requiere información transparente sobre el tratamiento de datos y la posibilidad de revocarla.
- TikTok exige app review y posiblemente un vídeo de demostración. Los scopes se piden explícitamente. Solicitar solo lectura; no permisos de publicación.

## Próximo paso humano
Registrar la aplicación Web en TikTok for Developers y aportar **solo** su estado de aprobación, productos visibles y dominio/control de URL. No compartir `client_secret`, tokens, códigos OAuth ni claves en el chat.

## Documentación consultada (2026-11-11)
- https://developers.tiktok.com/docs/en/display-api-get-started
- https://developers.tiktok.com/docs/en/login-kit-web
- https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list
- https://developers.tiktok.com/docs/en/tiktok-api-scopes
- https://developers.tiktok.com/docs/en/app-review-guidelines
- https://developers.tiktok.com/docs/en/oauth-user-access-token-management
