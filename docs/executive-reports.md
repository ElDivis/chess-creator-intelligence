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

## Reydama: muestra provisional TikTok observada (11/11/2026)

Se han transcrito los contadores de visualizaciones de **120 tarjetas visibles** en las **siete capturas** facilitadas del perfil público @reydamayt. Los valores se conservan por orden visual de captura en `data/tiktok_reydama_manual.json`, con referencia al nombre de imagen, sin subir las imágenes originales al repositorio. Estado: `provisional_manual` (no API, no métricas oficiales de terceros).

- Visualizaciones acumuladas de la muestra: **aprox. 1.683.903** (los valores 1,4M, 78,6K, 69,5K, 25,1K y 12,4K se han convertido a números redondeados).
- Mediana: **592,5** visualizaciones por vídeo; 88 vídeos con menos de 1.000; cinco vídeos con al menos 10.000.
- El primer vídeo fijado muestra alrededor de **1.400.000** visualizaciones, aprox. **83,1 %** del total. Los tres mayores acumulan **91,9 %** del total de la muestra.
- **NO son visualizaciones ganadas en 2025 o 2026**: las capturas no aportan fechas de publicación para cada tarjeta, y la cabecera incluye publicaciones fijadas. No calcular crecimiento, series anuales, audiencia única, alcance o engagement real desde estas imágenes.
- La transcripción es una estimación editorial revisable y separada de TikTok Display API, de la API de YouTube y de las capturas de Meta. No debe incorporarse a rankings automáticos como si fueran datos comparables.
- La muestra se incorpora únicamente al informe individual de Reydama (si el usuario solicita uno); los datos no son un historial temporal y no deben presentarse como crecimiento o proyección.
