# Creator Ratings 5.0 — Creator, Trend y Consistency

Estas tres notas editoriales son **tres preguntas distintas**: valor actual, impulso y capacidad de mantener resultados. Todas son de 0 a 100; sus escalas están fijadas en `creator_rating.py` y se aplican a todos los canales con los mismos criterios.

## Creator Rating — valor actual

- **Visibilidad 40 %**: vistas ganadas de piezas observadas, normalizadas a 30 días mediante escala logarítmica. **La escala YouTube se prolonga hasta 1.000 millones de vistas mensuales ponderadas** y no se satura en 15 millones; Instagram conserva su calibración separada para Reels. En YouTube vídeo largo (>3 minutos) ×3 y breve (≤3 minutos, proxy de Short) ×1; Instagram Reels ×1. El tráfico completo del canal YouTube se consulta para contraste y progreso, no se extrapola como si fuese desglosado por formatos.
- **Engagement 35 %**: dentro de esta dimensión, el **70 %** procede de interacciones ponderadas por vista y el **30 %** procede de captación relativa de comunidad. Sobre la nota total es aproximadamente **24,5 puntos** por likes/comentarios y **10,5 puntos** por suscriptores/seguidores.
  - Interacciones: `(likes ganados + 3 × comentarios ganados) / vistas ganadas comparables`, ponderando de la misma forma largos y breves en YouTube (3:1). Anclajes editoriales: 1 %→20/100; 2 %→35; 4 %→55; 8 %→85; 12 %→100.
  - Captación: **variación neta de suscriptores YouTube / vistas ganadas en el canal** o **variación neta de seguidores Instagram / reproducciones ganadas de Reels observados**. Ejemplo: +200 suscriptores / 100.000 vistas = 0,2 %. Escala editorial: 0 %→0; 0,05 %→25; 0,15 %→50; 0,30 %→75; 0,60 %→100. Si el balance es negativo, la puntuación de captación es 0 y el balance negativo sigue visible.
  - **Importante:** esto NO demuestra que esas visitas hayan causado los nuevos seguidores, ni equivale a conversiones de campañas. YouTube muestra contadores públicos de suscriptores redondeados, especialmente problemático para muestras pequeñas. Se indica como *proxy de captación*.
- **Progreso 15 %**: crecimiento o descenso de visitas ganadas en dos ventanas consecutivas del mismo tamaño (7/30 días). No depende del total de seguidores.
- **Regularidad 10 %**: número de publicaciones observadas normalizado a 30 días y estabilidad frente a la ventana anterior.

Fórmula total: **0,40 × Visibilidad + 0,35 × Engagement + 0,15 × Progreso + 0,10 × Regularidad**.

## Trend Rating — impulso actual

**0,40 × Progreso relativo + 0,20 × crecimiento absoluto + 0,20 × cambio de engagement + 0,15 × Visibilidad + 0,05 × Regularidad**.

- Progreso: la misma escala de variación real de vistas entre dos ventanas no solapadas.
- Crecimiento absoluto: diferencia entre las vistas ganadas de los dos períodos, normalizada a 30 días. La escala es logarítmica, común entre mercados del mismo tipo y sin premio por suscriptores acumulados.
- Cambio de engagement: diferencia en puntos porcentuales entre la tasa ponderada de interacción actual y la anterior. Anclajes: −3 pp→0, −1→25, 0→50, +1→75, +3 pp→100.
- No confundir Trend alto con liderazgo absoluto de vistas: está diseñado para descubrir creadores emergentes.
- Si falta el engagement de la ventana anterior, **Trend no recibe nota**, aunque Creator Rating sí pueda calcularse.

## Partnerships Impact — potencial observado de YouTube

**0,50 × Alcance ponderado + 0,25 × Momentum + 0,15 × Reacciones + 0,10 × presencia de contenido largo reciente**.

- Calculado con **contadores fechados de visitas de canal**, aceleración relativa y absoluta, y las interacciones *acumuladas* en una muestra de vídeos recientes. El multiplicador de largo ×3 se atenúa cuando esa muestra no representa bien el tráfico.
- **Momentum = 60 % aceleración relativa + 40 % aceleración absoluta** (métrica exclusivamente de tráfico). Se calcula para ventanas de 7, 30 y **90 días** solo cuando hay dos períodos comparables. Los 90 días **no incluyen un rating de engagement retrospectivo**: no se inventan esas métricas.
- El indicador lleva la misma cautela **provisional** que Creator Rating cuando usa interacciones de muestras. La ausencia de muestra se expresa como «sin nota», no cero.
- Es un ranking de *potencial observable*, no una valoración de idoneidad comercial: **no mide ROI, audiencia geográfica, precios, brand fit, disponibilidad ni engagement real de campaña**.

## Consistency Rating — rendimiento sostenido

**0,75 × Estabilidad + 0,25 × Regularidad**.

- Se calcula el coeficiente de variación (desviación estándar / media) de las **vistas ganadas en tres ventanas consecutivas y no solapadas**; cuanta menor volatilidad, mayor estabilidad.
- La escala editorial asigna 100 con volatilidad 0; 90 en CV=0,15; 70 en CV=0,30; 45 en CV=0,50; 0 en CV≥1.
- Se exige un mínimo de **1.000 vistas en cada una de las tres ventanas** y capturas válidas. El consumo escaso no obtiene una excelente nota solo por repetirse.
- Este indicador no es un certificado de retorno comercial. No evalúa el contenido, la demografía ni la idoneidad de la marca.

## Datos, cobertura y precauciones

- YouTube: vistas y suscriptores del canal tomados de `data/youtube_history`, vídeos y sus interacciones de `data/youtube_video_history`.
- Instagram: contadores de seguidores y Reels con sus likes/comentarios de `data/instagram_history`.
- No se atribuyen vistas de piezas antiguas que faltan en una captura base; las piezas nuevas pueden contar desde su publicación.
- Creator requiere dos períodos comparables, Trend también necesita interacción previa completa y Consistency exige tres períodos independientes.
- Se exigen al menos 1.000 vistas, inventarios no truncados, cobertura de interacción ≥80 % y, para YouTube, una muestra por vídeo que cubra al menos el 30 % de las vistas ganadas del canal.
- Las puntuaciones se muestran como **ausentes (—)** cuando faltan datos; los controles no transforman ausencias en 0. La **confianza de los datos** alta/media se muestra separada de las notas.
- **Global**: media 50:50 del rating de YouTube e Instagram cuando ambos tienen nota en la misma ventana y corte final alineado (±1 día). Lo mismo se exige por separado para Trend y Consistency. TikTok sigue sin incorporarse hasta tener suficiente cobertura homologable.
- El usuario puede alternar los tres rankings y el histórico real en `/creator-rankings.html`; se conserva la vista anterior de rankings por métricas.
- Se recogen y guardan datos diariamente mediante GitHub Actions; la persistencia depende del buen funcionamiento del flujo y de las API. No implica captura de absolutamente todos los vídeos de cada plataforma.

## Evaluación posterior

Revisar el comportamiento de los tres ratings con series reales completas y evaluar sensibilidad de pesos/editoriales. Son **puntuaciones operativas de Partnerships, no medidas científicas ni predicciones de ROI**.
