# Creator Impact Rankings — metodología

Esta etapa ofrece rankings para YouTube, Instagram y Global, con ventanas de 7/30 días y tres indicadores: alcance, engagement e impacto.

## Procedencia
- YouTube canal: vistas ganadas por diferencia de capturas oficiales de contadores completos en data/youtube_trends.json. No distingue formatos.
- YouTube vídeos: el recolector de vídeos largos ahora guarda vistas, likes y comentarios de publicaciones de los últimos 30 días, en data/youtube_video_history/YYYY-MM.json. Los vídeos antiguos pueden quedar fuera. Es una MUESTRA; no representa todo el tráfico del canal.
- La API pública de YouTube NO clasifica todos los Shorts de forma fiable. Vídeos >180 s no directos = largos; vídeos <=180 s = breves, proxy de Short (no clasificación confirmada). Los directos quedan fuera.
- Instagram: capturas reales y comparables de Reels desde data/instagram_history/YYYY-MM.json. Cuentas sin captura reciente o muestras incompletas no reciben score.
- Un vídeo nuevo publicado después del día base puede contarse desde cero. Un vídeo antiguo que falta en la captura base se omite; nunca se le imputa cero.
- Las fechas base deben cubrir 7/30 días, admitiendo una tolerancia de dos días hacia atrás. Sin base no hay score.

## Fórmula provisional
1. Visibilidad ponderada observada YouTube: (3 x vistas ganadas de largos observados) + (1 x vistas ganadas de breves observados).
2. Engagement: suma de factor_formato x (likes ganados + 3 x comentarios ganados), dividida entre las vistas ponderadas con interacciones válidas.
3. Engagement estabilizado: (interacciones ponderadas + 5000 x tasa agregada de muestra válida) / (vistas comparables + 5000).
4. Se calculan percentiles empíricos de visibilidad y engagement estabilizado entre canales válidos del mismo proveedor, ventana y clase de formato.
5. Impact Score = 75 % percentil de visibilidad + 25 % percentil de engagement. Exige al menos cinco perfiles comparables, mil vistas ponderadas, cobertura de interacciones >=80 % y catálogo no truncado. Son pesos estratégicos editoriales, NO una predicción de ventas.
6. Global = media al 50 % de los scores normalizados de las dos plataformas, solo si ambos existen en la misma ventana. No se suman reproducciones de YouTube e Instagram ni se imputa cero.
7. Suscriptores o seguidores no participan en el score.

## Estados de inicio
- Durante los primeros 7 y 30 días de archivo de vídeos no hay dos capturas comparables. Se muestra pendiente de histórico, sin simular scores.
- La vista exploratoria de YouTube puede utilizar un corte histórico vidIQ de vistas ganadas de canal, identificado expresamente por fecha.
- En Instagram la vista exploratoria puede mostrar las vistas acumuladas hasta la captura de Reels publicados en la ventana. NO equivale a vistas ganadas durante esa ventana y no entra en el score.
- Se puede desactivar la vista exploratoria y ver solamente ventanas verificadas.

## Calidad y seguridad
No se exportan tokens ni credenciales. Los datos públicos y datos fuente se etiquetan por fecha; las ausencias no se rellenan. La publicación es accesible por URL salvo que se configure Cloudflare Access (noindex no es autenticación). El workflow ejecuta pruebas antes del deploy y versiona data/youtube_video_history.

## Mejoras futuras
Mayor cobertura del inventario antiguo, identificación fiable de Shorts, datos de engagement ampliados con autorización y prueba de sensibilidad de pesos 2:1/3:1/4:1.
