# Meta: cobertura ampliada e Insights propios

## Información pública
Recogemos Reels y, desde esta versión, fotos, carruseles y vídeos de feed no-Reel de 16 cuentas profesionales con Business Discovery. Los conjuntos se guardan por separado. Para Reels se conservan vistas, likes, comentarios y fecha; para fotos/carruseles se guardan likes/comentarios y se marca la ausencia de vistas como dato no disponible, no como cero. El histórico mensual incluye ambas colecciones. El exportador genera un CSV de posts separado del de Reels.

Las estadísticas de cuentas ajenas NO incluyen reach, guardados, compartidos, demografía ni Stories privadas, porque Business Discovery no autoriza su lectura.

## Insights privados del propietario
La ruta de propietario de @eldivis ha producido Graph error 36104 en ejecuciones anteriores. Esto significa que la autorización actual no garantiza acceso a sus estadísticas privadas. Se ha preparado un recolector que consulta alcance, vistas, cuentas involucradas, interacciones, guardados y compartidos cuando Meta lo permite. También intenta guardados, compartidos y vistas de hasta 30 publicaciones propias.

Cada métrica registra disponibilidad o falta de permiso; jamás se convierte una denegación en cero. La API existente conserva su fallback de Business Discovery para no perder el histórico de Reels.

Los valores privados se envían a un endpoint autenticado, se cifran mediante AES-GCM en Cloudflare KV y se consultan exclusivamente con una sesión de administrador desde la página Meta Insights. No se publican en el panel ni en los archivos históricos de Reels. Los JSON temporales del flujo se borran después de transmitirlos.

## Autorización pendiente, si Meta sigue rechazando
La conexión de Facebook Login debe disponer del propietario Instagram vinculado y los permisos de Insights vigentes. Alternativamente, puede configurarse un token de Instagram Login mediante el secreto de GitHub META_OWN_IG_TOKEN y la variable META_OWN_IG_USER_ID si esa vía ha sido aprobada. Nunca hay que pegar tokens en el chat.

No se puede eludir una restricción de Meta simplemente modificando el código. La recopilación pública continuará aunque los Insights del propietario no estén autorizados.

## Operativa diaria
1. Consultar fuentes Meta y separar Reels de posts del feed.
2. Guardar capturas mensuales verificables por cuenta y tipo de publicación.
3. Exportar CSV de ambos formatos y mantener intactos los rankings de Reels.
4. Tras desplegar Cloudflare, enviar los Insights propios al espacio privado cifrado si están disponibles y se ha habilitado el acceso seguro.

Los datos estancados se marcan como obsoletos; la falta de permiso no se transforma en visitas o seguidores.
