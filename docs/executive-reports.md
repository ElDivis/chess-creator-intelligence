# Executive Intelligence Reports · Chess Creator Intelligence

## Propósito
Preparar en minutos una ficha de creador para Partnerships o un panorama de mercado para directivos, con trazabilidad y recomendaciones. Acceso desde la pestaña «Informes ejecutivos» del dashboard, o directamente en `/reports.html`.

## Cómo usar
1. Abrir «Informes ejecutivos».
2. Elegir «Perfil de creador» o «Panorama del mercado».
3. Seleccionar el creador y horizonte: 7 días, 30 días o 2026 acumulado.
4. Añadir, si procede, contexto cualitativo propio, claramente identificado como comentario del analista.
5. Pulsar «Generar informe» para actualizar los indicadores y conclusiones.
6. Pulsar «Guardar como PDF / Imprimir» y seleccionar «Guardar como PDF» en el diálogo del navegador. El informe no se publica ni se envía automáticamente.
7. Utilizar «Copiar resumen ejecutivo» para un mensaje interno breve.

## Reglas editoriales y de fiabilidad
- **Fuente y fecha junto a cada cifra.** YouTube/vidIQ aporta históricos mensuales y diferencias de 7/30 días, con corte indicado. Las capturas de YouTube Data API se muestran solo si existe una base real comparable.
- **No mezclar métricas heterogéneas.** Seguidores de TikTok/Instagram/YouTube no se suman; visualizaciones de un vídeo y vistas ganadas en 30 días no son equivalentes.
- **Variación no es causalidad.** La interpretación sobre formatos y aceleración es una hipótesis operativa, nunca una conclusión experimental.
- **Sin asociación de identidad por similitud.** Instagram usa una pequeña lista explícita de correspondencia validada; TikTok solo se muestra con datos autorizados para `el_divis`. Twitch se omite de las fichas individuales hasta normalizar identificadores.
- **Sin datos sintéticos.** Ante datos o baselines ausentes, se presenta «No disponible» y una nota; nunca se sustituye por estimaciones.
- **Conservar la procedencia.** Las vistas mensuales vidIQ y las cifras diarias de API se contextualizan por separado, con fechas de corte.
- **Identificar muestra parcial.** Los límites de vídeos recientes por formato y las capturas incompletas se muestran explícitamente.
- **Recomendaciones revisables.** El comentario del analista es una capa separada de los hechos.

## Seguridad y distribución
- Los datos usados para los informes de YouTube e Instagram ya están en el HTML público del dashboard; **esta herramienta no sustituye Cloudflare Access**. Configurar Cloudflare Access (SSO con cuentas individuales del equipo) antes de utilizarla para datos sensibles corporativos.
- Los datos del Sandbox de TikTok se consultan exclusivamente al API privado mediante la cookie de sesión existente. Nunca se insertan en el HTML generado estático ni en GitHub.
- El PDF se guarda localmente con el flujo de impresión del navegador. Quien lo comparta asume el control del documento: evitar distribución externa y revisar autorización y alcance de cada fuente.
- El texto escrito por el analista se escapa antes de mostrarse. No se almacena en el servidor.

## Cobertura inicial, límites y siguientes fases
V1 implementa **perfil de creador** y **panorama YouTube con cobertura multiplataforma marcada**. La agregación completa de Instagram/TikTok/Twitch por creador requiere identificación verificada, más días de histórico, consentimiento para datos de TikTok y normalización de fuente Twitch.

V2 recomendada: comparación 2–5 creadores; seguimiento recurrente por colaborador; informes por país, idioma y formato; índices de crecimiento normalizado por tamaño, ventanas con datos comparables; gráficos de evolución 7/30/90 días; aprobación editorial y biblioteca de informes fechados con acceso corporativo por roles.

## Pruebas
`node reports/tests.mjs` valida sustitución de datos de la plantilla, renderizado con registros reales del repositorio, panorama de mercado, limitaciones metodológicas, escapado de texto y botón de exportación. El workflow diario ejecuta la prueba antes de publicar.

## Dependencias
Sin paquetes nuevos. `construir_panel.py` crea `reports.html` con las mismas fuentes y fechas que el panel; GitHub Actions lo despliega junto a `reports/report.js`.

## Reydama: muestra provisional TikTok 2025–2026 (11/11/2026)

Se transcribieron **120 tarjetas visibles** de siete capturas proporcionadas por el usuario. El usuario confirma que el vídeo **fijado de 1,4 millones** es de **2020**, por lo que se excluye expresamente de cualquier análisis correspondiente a 2025–2026. Se conservan sus datos en `excludedVideos` solo para trazabilidad.

**Muestra válida provisional (119 publicaciones de 2025–2026, según el usuario):**
- Suma de visualizaciones **acumuladas** al 11/11/2026: **≈283.903**. No son visualizaciones ganadas durante el año ni una suma de audiencia única.
- Mediana: **584** visualizaciones; 88 vídeos por debajo de 1.000; **4 vídeos** con al menos 10.000.
- Top cinco: **78.600; 69.500; 25.100; 12.400; 8.476**.
- Primer vídeo de la muestra: **27,7 %** del total. Los tres mayores: **61,0 %**. Existe concentración, pero no es legítimo calcularla incluyendo el viral de 2020.
- El usuario atribuye todos los demás vídeos a 2025 y 2026, pero las capturas **no permiten fechar individualmente cada publicación**: no producir comparación 2025 vs 2026 ni curva cronológica hasta disponer de fechas.
- Datos `provisional_manual`, no datos de TikTok Display API. Los contadores con unidades K/M son aproximados y pueden haber variado después de las capturas.

El archivo `data/tiktok_reydama_manual.json` mantiene los 120 valores originales por página y la referencia del vídeo de 2020 excluido; `counts` contiene solo las 119 publicaciones elegibles. Los informes nunca deben atribuir las 1,4 millones de visualizaciones al período 2025–2026.

## Reydama: muestra manual Instagram Reels 2026 (11/11/2026)

El usuario ha aportado 16 capturas de la pestaña pública de Reels de @reydamaoficial e identifica las publicaciones como 2026. Se transcriben **124 contadores visibles**, 15 capturas de 8 tarjetas y una de 4. Las capturas e IDs de Reel no han sido cotejados individualmente con Meta; la serie se etiqueta `provisional_manual` y NO se presenta como API oficial.

- **≈1.572.275 visualizaciones acumuladas** en las tarjetas de la muestra, con redondeos en las etiquetas abreviadas K.
- **Mediana: 4.211** visualizaciones y **media: ≈12.680** por Reel; 23 Reels tienen al menos 10.000 vistas y 7 al menos 50.000.
- Los cinco contadores mayores visibles: **354.000; 174.000; 113.000; 71.600; 71.000**. Los tres mayores aportan ≈40,8 % de la suma de la muestra.
- Estas son **visualizaciones totales que mostraba la interfaz a fecha de captura**, no vistas ganadas durante 2026 ni crecimiento neto de audiencia. No se asignan fechas individuales ni se deduplica por ID ante la ausencia de URLs. La afirmación de pertenencia a 2026 procede del usuario.
- No sumar con YouTube ni TikTok, ni comparar sus vistas como unidades equivalentes. El contenido se incluye únicamente en el informe individual, como un complemento manual provisional a los datos de la API de Meta.

Valores y procedencia por captura en `data/instagram_reydama_manual_2026.json`. No se almacenan las imágenes ni se fabrican ratios de engagement, audiencia única o crecimiento cronológico.

## Interfaz bilingüe · Español / English (noviembre de 2026)

El selector **Idioma del informe / Report language** de `/reports.html` permite generar la misma ficha y el mismo panorama en español o inglés, sin duplicar cifras ni alterar las fuentes. Al cambiar de idioma se conservan en la URL el tipo de informe, el creador y el período seleccionado. El comentario editorial no se guarda ni se transfiere por la URL, por privacidad: seleccionar el idioma antes de redactarlo.

Se traducen íntegramente la navegación del generador, los KPI, los comentarios editoriales automáticos, las recomendaciones, las notas metodológicas, las excepciones sobre muestras manuales de ReyDama y los mensajes de exportación. En inglés se usa el formato numérico `en-US`, sin convertir las magnitudes ni asumir equivalencia entre proveedores. Los nombres propios, handles y nombres comerciales permanecen intactos.

El constructor sirve **un único conjunto de datos** para ambas versiones de informe; únicamente cambian `reports/report.js` y `reports/report.en.js`, que se sirven juntos. Un informe de TikTok autorizado se sigue obteniendo bajo la misma sesión privada y nunca se serializa en el HTML público. Los PDFs heredan el idioma seleccionado.

## Histórico plurianual de YouTube (2022–2025)

El archivo `data/youtube_multiyear.json` conserva datos históricos de `vidIQ channel_stats`, consultados por canal y año civil. Se une al catálogo por **YouTube channel ID**, nunca por similitud de nombres. El generador de informes en español e inglés presenta un gráfico y tabla por creador, y compara 2024 frente a 2025 únicamente para canales con dos años completos.

**Cobertura de la primera recuperación (12/11/2026):** 37 canales registrados; 19 canales con consultas iniciadas; 18 sin consultar al agotarse el saldo de créditos vidIQ. De las 148 combinaciones canal-año solicitadas, se registraron **55 años completos**, **6 parciales**, **5 sin datos**, **10 consultas fallidas por falta de créditos** y **72 pendientes de consulta**. Estas categorías son explícitas y nunca se transforman en ceros ni se extrapolan.

- `views`, `subscribers` y `uploads` son las **variaciones de los contadores públicos** que devuelve vidIQ para el año solicitado, no el rendimiento de vídeos subidos durante ese año. Las revisiones y eliminaciones pueden producir deltas negativos; conservarlos y señalarlos, no truncarlos a cero.
- `monthly[].viewsObservedDelta` se calcula como el último contador disponible menos el primero de cada mes. El primer día del mes queda fuera de la diferencia; **estos valores no deben sumarse para reconstruir el total anual ni presentarse como estadísticas mensuales exactas**. Su uso está reservado a exploración provisional hasta mejorar el cálculo usando el cierre del mes anterior.
- Un año es `complete` si la serie consultada contiene al menos 360 días; `partial` si tiene menos; `unavailable` si la API no devuelve observaciones; `failed` para consultas rechazadas y `pending_credits` para años aún no consultados. Un resultado vacío no implica cero audiencia.
- Los datos de 2026 continúan procediendo del archivo vidIQ del panel con cierre en noviembre parcial. **No comparar 2026 parcial con 2025 completo en tasas de crecimiento interanual**. Para una comparación YoY correcta habrá que alinear los mismos días de ambos años con una base fechada y verificable.
- El ranking histórico de mercado solo incluye canales con datos comparables de 2024 y 2025. Los canales ausentes no se clasifican como perdedores.

**Para continuar:** consultar exclusivamente entradas `pending_credits` y `failed` cuando se repongan los créditos vidIQ, por lotes pequeños, actualizar las observaciones en `data/youtube_multiyear.json`, validar las coberturas y reconstruir el informe mediante el workflow habitual. Las consultas ya registradas se conservan para evitar consumir créditos de nuevo. Los cinco archivos `data/youtube_history_batch_01.json` a `05.json` documentan las primeras tandas. No hay una automatización que pueda consultar vidIQ sin nuevos créditos/autorización.
