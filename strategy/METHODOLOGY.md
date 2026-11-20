# Strategy Lab 3.0 · Metodología y alcance

Esta versión crea seis vistas editoriales para **cada mercado por separado**: /strategy-lab.html (español) y /markets/en/strategy-lab.html (inglés). Solo utiliza estadísticas y metadatos públicos de YouTube, archivados por fecha. No se publican acuerdos, costes, contactos ni conversiones.

## 1. Creator Scout

Lista creadores **ya monitorizados**, con tamaño de canal, evolución de vistas y vídeos que superan su mediana. No busca ni da de alta cuentas externas automáticamente; eso requerirá incorporación verificada de ID y permisos de uso de las fuentes.

Los cambios en visitas se calculan entre capturas oficiales de canal con fechas cercanas a 7, 14 y 21 días antes del último corte, tolerando hasta 2 días hacia atrás en cada fecha base. «Tres semanas de aceleración» exige los cuatro cortes y tres incrementos positivos estrictamente crecientes. La aceleración semanal exige vista ganadas positivas y un incremento de ritmo ≥25 %. Una pieza viral aislada puede situar al creador en revisión, pero no prueba crecimiento consolidado.

## 2. Story Intelligence

Agrupación multilingüe **limitada y auditable** de títulos: eventos específicos Carlsen/Bibisara, normas de Faustino Oro, regreso de Paco Vallejo, apertura Jobava, ritmo 60+30 y categorías de ajedrez existentes. No incorpora transcripciones, reconocimiento semántico universal ni escucha o visión de vídeos.

Una historia con ≥2 creadores distintos y ratios medidos ≥1,5 respecto a vídeos anteriores comparables se marca como *coincidencia con vídeos destacados*. Con menor evidencia se presenta solamente como *coincidencia de titulares no verificada*. Las publicaciones son recientes (≤14 días) y se conservan enlaces a vídeos. El sistema no verifica que los hechos mencionados en los títulos sean ciertos ni demuestra causalidad.

## 3. Content Opportunity Engine

Sugiere **experimentos editoriales**, no estimaciones de demanda:
- Prueba entre mercados si ≥2 creadores del otro idioma han superado su mediana con la misma historia y no hay vídeos con esa evidencia en el mercado local.
- Seguimiento local si ≥2 creadores del mercado han superado la mediana con ese tema.
- Experimento de formato si ≥3 vídeos comparables de ≥2 creadores del otro mercado destacan y la muestra local de perfiles con buen histórico de ese formato es insuficiente.

Ausencia de observaciones ≠ oportunidad comercial validada. Antes de publicar, una persona debe verificar actualidad, enfoque editorial y adecuación.

## 4. Creator Scorecards

Ficha observacional: visitas ganadas en 7 días (si hay cortes), tamaño de canal, publicación larga/breve de 30 días, cantidad de outliers con baseline comparable, mediana de ratios si hay ≥3, y señales editoriales de Growth Intelligence. Discovery y Beginner Index **no miden** nuevas altas de Chess.com, iniciaciones, alcance incremental, afinidad comercial ni conversiones. Los inventarios parciales o con títulos insuficientes llevan avisos.

## 5. Predictive Radar experimental

La alerta temprana usa una heurística fija: ratio actual ≥1,5 o aceleración observada de vistas entre días. No publica una probabilidad de viralidad. El *backtest* recorre fechas históricas en orden; las características al día t solo leen capturas disponibles **hasta t**. Comprueba tres días después si la misma pieza alcanza un breakout medido ≥2,5×. Solo se evalúan vídeos con baseline válido en ambos extremos y se cuenta una vez cada vídeo.

Se exponen verdaderos/falsos positivos, precisión, recall, tasa base, falta de resultados y tamaño de muestra. El indicador de preparación solo pasa a «muestra retrospectiva» si reúne al menos **20 vídeos evaluables y 5 breakouts posteriores**. Incluso entonces **no es una validación prospectiva** ni existe probabilidad individual calibrada. Puede existir sesgo por desaparición de vídeos del archivo, censura de inventarios y selección del momento de captura; no usar como pronóstico de ROI.

## 6. Intelligence Lab

Audita cobertura de títulos, porcentaje de vídeos con comparación válida, inventarios parciales, número de días archivados, incidencias y preparación de la evaluación predictiva. La falta de datos se representa con valores nulos, nunca con cero ficticio.

## Puertas de calidad

- `python strategy/test_strategy.py`
- `node --check strategy/app.js`
- `python construir_panel.py && python markets/build.py`
- `test -s strategy-lab.html && test -s markets/en/strategy-lab.html`

GitHub Actions ejecuta los tests, monta ambos HTML y publica sus JS. En la web pública solo se muestran datos de fuentes públicas.

## Trabajo posterior

- Detectar canales fuera del roster con fuente verificable (p. ej., vidIQ para exploración y YouTube Data API para validar), revisión humana y registro de candidatos separado.
- Análisis semántico real de transcripciones (solo con licencia, acceso y disponibilidad del vídeo).
- Etiquetado humano de historias y validación temporal prospectiva en nuevas semanas, análisis de calibración y deriva.
- Experimentos reales con medición agregada y atribución autorizada para evaluar colaboración y captación.
