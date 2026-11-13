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

**Recuperación terminada el 12/11/2026 para los 37 canales.** El archivo `data/youtube_multiyear.json` contiene las 148 combinaciones de canal y año solicitadas. Se consultaron todos los IDs mediante vidIQ `channel_stats`, sin completar silenciosamente los años donde el proveedor no dispone de registros.

| Cobertura histórica | Anualidades |
|---|---:|
| Año completo | **112** |
| Parcial (canal más reciente o comienzo tardío del histórico) | **11** |
| Sin observaciones históricas | **25** |
| Pendientes o consultas rechazadas | **0** |
| **Total** | **148** |

- La relación entre fuentes y canales se realiza por **YouTube channel ID**. El histórico conserva la cobertura `complete`, `partial` o `unavailable` por año.
- `views`, `subscribers` y `uploads` representan el **cambio observado en el contador público del canal** entre el primer día y el último día de la serie anual, no la suma de vistas de vídeos publicados en ese año. Los contadores pueden descender por correcciones, eliminaciones o cambios de visibilidad. **No truncar los cambios negativos a cero.**
- Los períodos sin observaciones tienen valor `null`, nunca cero. Un año es `complete` si dispone de al menos 360 observaciones diarias, `partial` si existen menos y `unavailable` si no existe registro anual. El detalle de fechas inicial y final está incluido.
- Los valores `monthly[].viewsObservedDelta` se calculan entre el primero y el último contador de cada mes, por lo que **excluyen el incremento del primer día** y no suman exactamente al total anual. Son una serie de apoyo exploratorio, no una medición mensual precisa.
- El informe del creador y el panorama del mercado presentan cuatro años históricos, gráfico de barras por año y comparación interanual de 2025 frente a 2024 **únicamente cuando los dos años están completos**. Los 37 canales están consultados, pero no todos poseen cuatro años históricos; no extrapolar ni clasificar los años sin datos.
- El año **2026 continúa parcial** en los datos de vidIQ del dashboard. No comparar sus cifras con un año entero de 2025 como si fuera una tasa YoY. La futura comparación enero–octubre 2025 vs enero–octubre 2026 requiere alinear períodos y reconciliar los contadores diarios de vidIQ.
- Los primeros cinco lotes de recuperación permanecen en `data/youtube_history_batch_01.json` a `05.json` para conservar trazabilidad. Los canales restantes se actualizaron directamente en el consolidado. Los cambios de fuente deben indicar nueva fecha de corte y no sobrescribir datos históricos silenciosamente.

**Pruebas:** `node reports/tests.mjs` comprueba 37 identificadores, 148 combinaciones, 112 años completos, 11 parciales y 25 no disponibles, y verifica que no quedan consultas pendientes ni métricas inventadas.

## Comparador interanual de YouTube · enero–octubre 2025 frente a 2026

El módulo `/youtube-comparison.html` compara directamente enero a octubre de 2025 y 2026: visualizaciones, suscriptores netos y publicaciones netas, desglosados mes a mes, por creador y como agregado de **la misma cohorte**. La vista incluye curvas mensuales, KPI YoY, mayores crecimientos y retrocesos, rankings de los 37 canales y evolución histórica de 2022–2025. Es accesible desde la navegación principal y el apartado de evolución. Executive Intelligence Reports ES y EN incorporan las mismas cifras y enlaces al comparador.

**Fuente reconciliada:** `data/youtube_yoy_2025_2026.json`, generada a partir de 37 consultas históricas a vidIQ (`channel_stats`, fechas 2024-12-31–2025-10-31) y los cierres mensuales de 2026 de `datos_dashboard.json`. El dato de cada mes de 2025 es la resta del **último día del mes anterior** y el último día del mes actual, sin perder el primer día. El dato de 2026 procede del corte histórico ya almacenado. Noviembre de 2026 (parcial) se excluye totalmente.

**Cobertura y estadísticas en el corte 12/11/2026:** 37 canales en el directorio, **31 con los diez meses comparables** y seis con períodos incompletos. El agregado **654.880.085** vistas en enero–octubre de 2025 frente a **432.212.780** en enero–octubre de 2026 (**−34,0 %**) está calculado usando exactamente los mismos 31 canales en ambas fechas; no representa al conjunto de 37 y la cuota de YouTube es distinta de audiencia única. Los seis canales con base incompleta aparecen con «Cobertura insuficiente» y sin tasa inferida. En el informe individual de ReyDama, 2025 suma **9.943.549** vistas y 2026 **12.024.148** (**+20,9 %**).

El gráfico histórico 2022–2025 no mezcla implícitamente cohortes cambiantes: en la vista de mercado únicamente agrega canales que disponen de **los cuatro años históricos completos y la comparación 2025–2026 válida**. Para los creadores individuales, muestra «—» cuando no hay un año registrado. El año 2026 se marca con asterisco como parcial (enero–octubre), no comparable en magnitud directa con un año natural completo.

**Riesgos y límites:**
- Los datos son cambios de **contadores públicos de canal**, no vistas de vídeos publicados en esos meses ni audiencia única.
- Eliminaciones y revisiones pueden reducir contadores de un mes. Los deltas negativos se mantienen y se marcan; no se atribuyen automáticamente a caída orgánica. Por ejemplo, la comparación porcentual de Tactiquero se deja vacía porque su base 2025 es negativa.
- El historial vidIQ 2026 está congelado al corte guardado (2026-11-06, octubre como último mes completo); las consultas 2025 se recuperaron en noviembre. Un cambio retroactivo de la fuente puede causar diferencias respecto a otros reportes; conservar el corte y revalidar antes de actualizar.
- Las cifras públicas de suscriptores se redondean y las publicaciones representan cambios netos del catálogo, que pueden ser negativos tras retiradas. No tratarlas como número exacto de nuevos suscriptores ni total bruto de publicaciones.
- No sumar vistas entre YouTube, Instagram y TikTok. El comparador y su información se entregan mediante el dashboard ya existente y no sustituyen a Cloudflare Access.

**Pruebas:** `node comparison/tests.mjs` comprueba los 37 canales, los 31 comparables, seis con datos incompletos, cierres exactos de 2025, el tratamiento de negativos, gráficos y tres indicadores. `node reports/tests.mjs` comprueba que ambos idiomas incorporan las mismas cifras YoY. GitHub Actions ejecuta ambas pruebas antes de publicar.

## Identidad visual unificada (12/11/2026)

Executive Intelligence Reports utiliza en pantalla la misma paleta oscura del dashboard Chess Creator Intelligence: fondo `#08111c`, superficies `#0b1724` y `#111f2e`, bordes `#233748`, texto `#eff8fb`, subtítulos `#8ca1b3` y turquesa `#53d7c0`. Inputs, tablas, KPI, análisis y gráficos usan estas variables bajo `@media screen`, por lo que no cambia el informe ni la lógica de datos ES/EN.

En `@media print` se conserva la versión **clara en A4**: papel blanco, tinta oscura y acentos verdes sobrios, legible en PDF e impresión física. No se alteran datos, traducciones, vínculos ni comportamiento del botón Guardar como PDF. El tema claro es intencionado **solo al imprimir**, no constituye una identidad de producto separada.

## Creator Comparison · análisis visual cara a cara (12/11/2026)

El nuevo módulo `/creator-compare.html` está enlazado desde el dashboard principal y desde cada ficha individual de Executive Intelligence Reports, tanto ES como EN. Permite seleccionar dos canales del mismo catálogo de **37 creadores de YouTube** y comparar en una sola pantalla sus KPI, una evolución mensual compartida, formatos, momentum relativo y señales para decisiones de Partnerships. Incluye control para intercambiar creadores, ventana de análisis, enlaces compartibles mediante URL, composición adaptable a móvil y salida PDF mediante impresión del navegador.

**Diseño:** paleta dark `#08111c`, turquesa `#53d7c0` para el creador A y azul `#83a9ff` para B. Las dos identidades se conservan en el gráfico de líneas y tarjetas comparativas. La matriz de escala (suscriptores, eje logarítmico) frente a variación de vistas YoY usa solo dos puntos y **no establece benchmarks inventados** de sector. No se asigna un ganador global ni un Partnership Fit Score subjetivo.

**Procedencia:** utiliza `datos_dashboard.json` (indicadores actuales y ventana 30 días de vidIQ) y `data/youtube_yoy_2025_2026.json` (meses enero–octubre de 2025 y 2026, más 2022–2025 anual). El generador `construir_panel.py` crea `creator-compare.html` con solo los campos públicos necesarios; los orígenes de Instagram/TikTok no se mezclan ni se presentan como equivalentes. El gráfico principal usa *los mismos diez meses de 2026* para A y B; al activar 30 días las tarjetas KPI utilizan esa ventana pero la curva mensual sigue etiquetada como serie 2026. El YoY individual solo se calcula si ambos años tienen los diez meses y la base anterior es positiva. Los años/meses ausentes quedan como **—** en lugar de cero.

**Formatos:** se muestran únicamente publicaciones de la ventana reciente de vidIQ (`formatFresh`); el recuento de publicaciones y sus vistas acumuladas por piezas no se confunden con vistas ganadas en la ventana. Se conserva el indicador `partial` cuando la API limita el inventario. El valor de `uploads` mensual es cambio neto de catálogo, no una cifra certificada de vídeos nuevos.

**Comparación estratégica:** las tarjetas de conclusiones se derivan de fórmulas deterministas sobre alcance enero–octubre, cambio interanual y vistas ganadas 30 días. La sección de recomendaciones añade una advertencia sobre objetivos de campaña, coste y adecuación editorial; no infiere afinidad de audiencias, ROI o engagement sin datos. Nombres, handles y enlaces se escapan antes de inyectarlos en HTML. PDF por CSS de impresión claro A4; no se almacenan elecciones ni comentarios privados en el navegador.

**Calidad:** `node compare/tests.mjs` valida selección de 37 perfiles, estado sin historial, gráficos de líneas, matriz, alternancia de ventanas, intercambio y salida PDF. El workflow diario comprueba este módulo y publica `creator-compare.html` con `compare/compare.js` en Cloudflare, junto a las demás páginas.

## Avatares oficiales de YouTube en Creator Comparison (13/11/2026)

Se utiliza el avatar de cada canal devuelto por **YouTube Data API v3** `channels.list(part=statistics,snippet)`, dentro de la captura diaria existente en `actualizar_api.py`. No se requiere una segunda petición a YouTube ni un token nuevo. El campo público `avatarUrl` se añade a cada canal en `data/api_rolling.json` y se recupera automáticamente de la captura más reciente disponible que contenga la imagen.

El generador `construir_panel.py` cruza los avatares únicamente por **ID de canal**, no por nombres similares; filtra enlaces HTTPS a los dominios oficiales de imágenes de YouTube/Google (`ggpht.com`, `googleusercontent.com`, `ytimg.com` y subdominios). Los 37 perfiles se mantienen disponibles aunque alguna foto no exista. Si no hay URL válida, la foto falla o YouTube no la sirve, Creator Comparison conserva las iniciales. En pantalla los retratos se presentan circulares, con borde turquesa para A y azul para B, y usan CSS de impresión también en PDF.

**Activación:** la siguiente ejecución satisfactoria de la actualización diaria con `YOUTUBE_API_KEY` y despliegue a Cloudflare publicará automáticamente las imágenes para todos los canales que las devuelva YouTube. Hasta entonces los perfiles cuyos snapshots previos carezcan de `avatarUrl` continúan con iniciales. Las imágenes se solicitan al dominio oficial de YouTube desde el navegador; la aplicación no copia archivos ni incorpora imágenes de fuentes no verificadas.

**Pruebas:** `node compare/tests.mjs` verifica que API y generador incorporan el campo, que una URL oficial se dibuja, una URL no confiable se rechaza, que el error de carga restablece las iniciales, y que el intercambio de perfiles y PDF siguen funcionando. No cambian ninguna métrica histórica ni los gráficos.

## Etapa 1 · ordenar y contextualizar (13/11/2026)

### Navegación única y comparadores

La navegación principal se organiza en **Mercado, Creadores, Contenido, Plataformas e Informes**, con acceso destacado a **Creator Comparison**. Las 16 opciones anteriormente presentadas en una sola fila, incluida la etiqueta «Formatos» duplicada, quedan agrupadas en cinco menús desplegables. El menú móvil es accesible mediante botón con `aria-expanded` y permite cierre con Escape. La traducción ES/EN de las nuevas opciones respeta el selector global.

El duelo `/creator-compare.html` es la ruta **principal** para comparar creadores. La visualización histórica de `/youtube-comparison.html` se mantiene como análisis secundario del mercado y se enlaza desde la navegación. El comparador integrado en la portada se etiqueta «Vista rápida», con enlace explícito a Creator Comparison, para evitar tres entradas que parezcan igualmente completas.

### Benchmark transparente: mediana y percentiles

El módulo de Creator Comparison incorpora `Benchmark de mercado` con dos modos:
- **Mercado general:** los 36 creadores independientes de YouTube del directorio, excluyendo expresamente **Chess.com ES** (referencia corporativa), incluso cuando este se selecciona como objeto de comparación.
- **Tamaño similar:** los mismos creadores independientes ordenados por suscriptores actuales se reparten en **tres terciles de igual número de canales** (pequeños, medianos y grandes, 12 por segmento en el corte actual). Es una clasificación relativa dentro del directorio, no un umbral internacional ni un segmento de audiencia estimado. Dos creadores de grupos diferentes tienen referencias distintas.

Las métricas mostradas son vistas ganadas últimos 30 días, variación interanual entre enero–octubre de 2025 y 2026, y suscriptores netos últimos 30 días. Cada celda muestra el valor registrado, **mediana de la muestra válida**, posición percentil y tamaño real de muestra `n`. No se computa ningún índice subjetivo ni una nota global.

- El percentil es empírico: `P = 100 × (valores inferiores + 0,5 × empates) / n`. Por eso el máximo de una muestra pequeña no es necesariamente P100.
- Con `n < 5` no se dibuja percentil. Los datos faltantes, la cobertura interanual incompleta y las tasas con base 2025 nula o negativa **no se rellenan con cero**.
- Cada métrica dispone de su propia muestra válida y del `n` correspondiente. Las diferencias por ajustes retroactivos de contadores pueden afectar a percentiles o medianas.
- El modo `bench=market|size` se guarda en la URL compartible junto con los dos IDs de canal y el período.
- Los 36 canales son una **muestra interna de seguimiento**, no una estimación estadística del universo de todos los canales hispanos. Un percentil refleja exclusivamente la posición respecto a esa muestra.

### Executive Pulse: cinco señales semanales con fechas reales

En la parte superior del dashboard se añade un radar compacto de **cinco señales**: más vistas, captación de suscriptores, comparativa de ritmos de reproducción (cuando la fuente permite dos ventanas comparables), o publicaciones netas/mediana si no existe una ventana de 30 días, y cobertura de la muestra.

**Jerarquía de fuentes:** usa preferentemente las capturas persistentes de **YouTube Data API v3** de `data/youtube_trends.json` cuando al menos el 75 % de los 36 canales independientes presenta un cambio de vistas no negativo y verificable para el mismo intervalo base–cierre. La serie diaria admite una fecha base hasta dos días anterior al objetivo de siete días, lo que se explica en metodología. Cuando aún no existe un histórico suficiente (en la revisión había cuatro días, 10–13 nov), se utiliza la última ventana semanal disponible en **vidIQ `datos_dashboard.json`**, etiquetada con fecha de corte **09/11/2026** (02–09 noviembre). No se mezclan los datos oficiales de siete días con una media mensual antigua de vidIQ.

El indicador de ritmo `R=(vistas de ventana / días efectivos de ventana) / (vistas 30 días / días efectivos 30 días)` requiere ambas ventanas del **mismo proveedor** con un mínimo de 100.000 vistas en 30 días y 10.000 vistas en la ventana corta y al menos cinco canales elegibles. La ventana de siete días está incluida en los 30 días; es un indicador descriptivo de velocidad relativa, no una tasa causal ni una previsión. Si falta historial de 30 días de YouTube API, se presentan publicaciones netas de catálogo y mediana de vistas por canal en lugar de inventar velocidad reciente. Si la última fecha de corte tiene más de siete días, el radar se identifica como **histórico**.

Se excluye Chess.com ES de la muestra competitiva. Los datos públicos de suscriptores pueden estar redondeados, el cambio neto del número de vídeos no equivale a publicaciones brutas, y las vistas ganadas del conjunto de canales no son espectadores únicos. El radar se recalcula en el navegador desde el dataset publicado; la fecha y cobertura se explicitan en pantalla. Se evita usar expresiones como «esta semana» sin un corte realmente reciente.

### Pruebas

`node stage1/tests.mjs` verifica agrupación, ES/EN, acceso móvil, origen y cobertura de las cinco señales, preferencia por API verificada y fallback fechado a vidIQ. `node compare/tests.mjs` valida mediana, percentiles, exclusión de Chess.com ES, terciles y huecos de datos. GitHub Actions ejecuta ambos antes del despliegue.
