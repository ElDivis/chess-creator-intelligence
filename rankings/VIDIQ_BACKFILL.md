# Ranking YouTube: backfill vidIQ 2026-11-15

## Datos efectivamente recuperados
- **36 creadores independientes**, una llamada `vidiq_channel_stats` a cada canal (5 créditos por llamada; coste orientativo total 180 créditos), del 2026-09-01 al 2026-11-15. Se excluye Chess.com ES, que es benchmark corporativo.
- Los seis archivos `data/vidiq_backfill/2026-11-15-part-01..06.json` preservan las **series completas por día** con vistas, suscriptores y número público de vídeos, el identificador, el título y el rango de la consulta.
- Los datos más recientes pueden tener fecha 14 o 15 de noviembre. A partir de este backfill, `data/youtube_history` (capturas oficiales diarias) continúa el histórico, prevaleciendo en fechas solapadas. Se presentan fechas de corte por canal.
- Las cifras de **vistas ganadas**, **progreso relativo** entre períodos 7/30 días, **suscriptores netos** y cambios de contador de publicaciones se derivan de diferencias entre contadores de canal de fechas concretas (se admite hasta 2 días de tolerancia para un corte de base).
- Si hay una disminución del contador total de visualizaciones se marca **anomalía**, no crecimiento negativo.
- Los perfiles activos se muestran siempre. Los que no alcanzan cobertura para una puntuación aparecen con sus visitas y crecimiento (si la comparación es válida) y rating **—**, nunca inventamos engagement.

## Nota Creator provisional (no verificada)
- Se reutiliza el modelo editorial 40 % visibilidad, 35 % engagement, 15 % progreso, 10 % regularidad.
- **Progreso (real)**: vistas ganadas en período actual frente al período anterior, basado en vidIQ y API de YouTube.
- **Visibilidad (parcialmente inferida)**: las vistas reales ganadas en el canal se multiplican por un **factor de formato estimado**: `1 + 2 × fracción de visualizaciones de largos entre vídeos recientes observados`. Equivale a ×3 si toda la muestra es vídeo largo, ×1 si toda es breve. No demuestra que el tráfico completo del canal tenga el mismo mix; es una hipótesis provisional.
- **Engagement (proxy, NO período ganado)**: a partir de vistas, likes y comentarios **acumulados** en los vídeos publicados en los últimos 30 días que el recolector observa. El rate es `Σ factor_formato × (likes + 3×comentarios) / Σ factor_formato × vistas`. No se presenta como likes ganados en 7/30 días. Se exige al menos 3.000 puntos de vistas ponderadas de muestra válida.
- **Captación (real pero redondeada)**: suscriptores netos ganados entre los cortes, divididos por vistas reales ganadas del canal. En YouTube el contador público de suscriptores puede estar redondeado. La correlación entre visitas y nuevos suscriptores no es una atribución causal.
- **Regularidad**: diferencias del número público de vídeos entre fechas; los cambios negativos del catálogo se marcan y no se les imputa cero para poder calcular la nota.
- **Auditoría de calidad (16/11/2026):** solo se muestra una nota si existen al menos **3 vídeos con interacciones**, **10.000 vistas ponderadas de muestra**, **75 % de completitud de interacciones por vistas** y una relación entre vistas acumuladas de publicaciones observadas y vistas mensuales ganadas del canal de al menos **15 %**. Esta última relación es una **heurística de tamaño de muestra, NO mide cobertura real del tráfico mensual**. Un canal sin muestra suficiente sigue apareciendo con su visibilidad real y progreso, pero **sin nota**, no con un cero. Véase [auditoría de los 36 canales](AUDITORIA_CREATOR_2026-11-16.md).
- **Multiplicador ×3 de largos:** se mantiene para calcular engagement de vídeos observados; al extrapolar su mix al tráfico completo del canal se reduce según la fuerza de la muestra (ratio de muestra y completitud). Se publican puntuaciones de sensibilidad **×1, ×2, ×3 y ×4** para cada nota disponible.
- **Visibilidad editorial revisada:** 1 millón de puntos/mes equivale a 82/100, 5 millones a 94 y 15 millones a 100; evita que varios grandes canales alcancen un 100 demasiado pronto.
- **Redondeo de suscriptores:** se incorpora un rango indicativo para mostrar la incertidumbre de la captación neta derivada de contadores públicos redondeados (no es un intervalo estadístico de confianza).
- **Confianza**: las notas siguen siendo **provisionales**. Solo hay confianza baja o media; se publica cada dimensión, su aportación y el motivo preciso de ausencia de nota. Nunca se etiquetan como totalmente verificadas.
- Las notas de Creator Rating 5.0 estrictamente verificadas siguen su metodología original sin cambios. Las notas temporales de vidIQ **no sobrescriben** sus métricas o series.

## Experiencia de usuario
La página `/creator-rankings.html` de YouTube muestra una tabla disponible inmediatamente para los creadores activos.
1. **Visitas reales** (default), orden por visualizaciones ganadas, separando los períodos 7/30 días.
2. **Creator estimado /100**, orden por valoración provisional cuando existe muestra suficiente.
3. **Progreso / Trend**, orden por cambio porcentual real (no significa que hayamos reconstruido un Trend Rating completo).

En cada fila se ve fecha, vistas ganadas, período anterior, crecimiento, suscriptores netos y nota provisional, con advertencia explícita cuando falta cobertura. Las series estrictamente verificadas aparecen en la sección inferior cuando existan.

La selección de Instagram y Global **no cambia**: sus ratings seguirán esperando capturas comparables, sin imputar cifras de YouTube a otras plataformas.

## Restricciones y seguimiento
- No se reproducen retrospectivamente likes/comentarios no accesibles, no se infieren datos faltantes de una plantilla arbitraria.
- No se automatiza una nueva consulta de vidIQ de 5 créditos por canal cada día sin autorización expresa. Las capturas gratuitas de YouTube Data API, programadas diariamente en el repositorio, actualizan las ventanas después del backfill.
- El backfill está versionado en GitHub; las pruebas comprueban los canales activos, anomalías de contadores, 7/30 días, la procedencia de la muestra y el despliegue.

## Actualización 2027-01-02
Se han consultado por ID los 46 creadores de los dos mercados activos (35 ES, 11 EN), entre 2025-10-31 y 2027-01-02. Se reutilizan además dos benchmarks de Chess.com consultados el mismo día. 20.190 observaciones de los 48 canales (incluidos benchmarks). Los cierres de noviembre y diciembre de 2026 existen para todos los creadores. El panel ES y la comparativa interanual pasan a 12 meses naturales; los cierres de 2025 ya guardados se conservan hasta octubre y se incorporan noviembre y diciembre. No se imputa cero a fechas faltantes, ni se reconstruyen interacciones o formatos mensuales. Las capturas oficiales prevalecen en fechas solapadas en el motor provisional. Los inventarios de vídeos y formatos conservan sus cortes, separados de los contadores de canal.
