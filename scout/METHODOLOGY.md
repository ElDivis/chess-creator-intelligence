# External English Creator Scout + multilingual Semantic Stories

## Qué se ha construido

**Nueva cohorte externa, separada del ranking principal:** `scout/en_candidates.json` contiene 27 perfiles de ajedrez en inglés detectados en una búsqueda de canales de vidIQ realizada el **20 de noviembre de 2026**. La búsqueda usó clasificación de idioma inglés y actividad; la selección no se ha convertido automáticamente en un acuerdo, una recomendación o una puntuación de Partnerships.

Ningún candidato entra en `markets/en/roster.json` ni altera Creator Rating, comparaciones de mercado o reportes oficiales. Si un canal pasa al roster, el motor de externos lo excluye para no contar dos veces.

### Fuentes y fiabilidad

| Fuente | Qué demuestra | Qué NO demuestra |
| --- | --- | --- |
| vidIQ channel search 20/11/2026 | Identificador, nombre, etiqueta de idioma, tamaños y variación % de los últimos 30 días según el proveedor | Verificación independiente del idioma, propiedad de los vídeos, audiencia única o crecimiento medido por YouTube |
| YouTube Data API `channels.list` | Que el ID UC... existe y los contadores públicos `views`, `subs`, `videoCount` observados en esa fecha | Disponibilidad comercial, geografía de la audiencia, su lengua, originalidad, impresiones o CTR |
| YouTube uploads + videos API | Títulos, duración, fecha y métricas acumuladas de **hasta cinco vídeos recientes por canal** | Histórico completo de vídeos, datos de primeras 24 h, verificación semántica de que el título es cierto |
| Archivo diario `scout/data/en_history/YYYY-MM.json` | Variaciones de **siete días** cuando existen dos capturas oficiales de YouTube comparables | Crecimiento 7d durante la primera semana o tendencias de 30 días sin suficientes capturas |

El sistema muestra **sin mezclar** la señal provisional de crecimiento porcentual del proveedor vidIQ y el crecimiento absoluto medido a siete días por la API oficial. Un canal verificado por ID sigue siendo un *candidato editorial pendiente* y puede ser una cuenta de clips, un agregador o contenido que no corresponde a un creador apto para colaborar.

Por prudencia, no generamos automáticamente una lista de creadores con `search.list` de YouTube cada día (operación cara en cuota y con frecuentes falsos positivos); se pueden añadir nuevas tandas tras comprobar la fuente y el ID. El programa sí actualiza cada día los candidatos actualmente registrados.

### Ejecución

`scout/collect_en.py` usa la clave `YOUTUBE_API_KEY` **exclusivamente en GitHub Actions**. Consulta los IDs en una petición `channels.list` por lote, las listas de subidas de hasta cinco vídeos y `videos.list` agrupadas en lotes de 50. Un error de API no publica como cero los vídeos o cuentas ausentes ni envía la clave al navegador.

La nueva etapa del workflow captura los candidatos antes de generar las páginas, y versiona `scout/data/en_history/`. Las páginas leen los datos archivados y enseñan advertencias de obsolescencia.

### Semantic Stories: análisis semántico explicable ES/EN

`scout/semantic.py` transforma títulos de los vídeos **públicos** de ambas cohortes y de la muestra externa inglesa en conceptos multilingües de:

- **Entidades:** Magnus Carlsen, Bibisara Assaubayeva, Faustino Oro, Gukesh, Hikaru, Caruana, Firouzja, Paco Vallejo, etc.
- **Acontecimientos:** ausencia, norma GM, polémica, regreso, entrevista, explicación, final y otros contextos.
- **Temas:** Jobava, Londres, Chess960, Total Chess, Candidatos, 60+30 y Mundial.

Solo agrupa como **evento** cuando se comparten entidad y tipo de suceso; un titular «Carlsen gana» y otro «Carlsen no aparece» comparten protagonista pero no incidente. La categoría por protagonista se conserva separada y se rotula «misma persona, no necesariamente misma noticia».

Ejemplo: «Bibisara esperando a Magnus» y «Carlsen no aparece» comparten `magnus-carlsen + absence`. No se crean ratios virales para canales nuevos sin historial comparable. Los vídeos del roster principal conservan su Outlier Score verificado si existe.

Esto es **normalización semántica auditable basada en conceptos y sinónimos bilingües**, no un modelo neural con embeddings ni análisis del vídeo o su transcripción. Puede sufrir falsos positivos por ambigüedad: los grupos son pistas de revisión editorial, no constatación de la actualidad. Solo muestra grupos con al menos dos canales diferentes, con fuentes enlazadas, fechas y niveles explícitos de evidencia.

### Interfaz

- `/markets/en/strategy-lab.html#external-scout`: nuevos candidatos fuera del roster, filtro por tamaño y verificación, contadores públicos, variaciones provisional vs oficial y vídeos.
- `/markets/en/strategy-lab.html#semantic-stories`: historias ES/EN, incluye los nuevos candidatos verificados y distingue hechos medidos de coincidencias de títulos.
- `/strategy-lab.html#semantic-stories`: mismos grupos multilingües con mercado español independiente; no se añaden los candidatos ingleses a sus rankings.

## Pasos pendientes

1. Acumular al menos siete días de capturas oficiales de la cohorte externa para comparar el crecimiento.
2. Revisar manualmente los canales más prometedores para comprobar originalidad, contenido, localización, relevancia y encaje con campañas.
3. Extender la prospección externa con nuevas búsquedas de vidIQ (el plugin de vidIQ no se ejecuta desde GitHub Actions) o con una búsqueda automática de YouTube controlando coste de cuota y revisión de calidad.
4. Para una comprensión semántica más amplia que la taxonomía, incorporar embeddings/transcripciones solo con datos accesibles, licencia y API autorizada, y evaluar falsos positivos antes de automatizar recomendaciones.
5. Nunca incluir contratos, contactos o notas privadas en Cloudflare Pages mientras sea público.

## Tests

- `python scout/test_scout.py`
- `python strategy/test_strategy.py`
- `python intelligence/test_editorial.py`
- `node --check scout/app.js`
- Builds completos ES/EN en el workflow PR.

## Similarity Discovery v2 (sin coste de embeddings)

`scout/similarity.py` añade detección **automática** de relaciones entre títulos que aún no aparecen en el diccionario de protagonistas. Canoniza un conjunto pequeño de conceptos bilingües (por ejemplo, *error grave* y *blunder*; *dama* y *queen*), calcula pesos IDF por término y compara los títulos de creadores **distintos** publicados en un intervalo de 10 días. El algoritmo exige coincidencia de al menos dos términos informativos, contexto temático y una puntuación coseno suficientemente alta; para temas nuevos exige tres conceptos compartidos con anclaje editorial.

Las coincidencias se muestran con el estado `similar_title_candidate` y **no son hechos verificados, equivalencia semántica universal, noticias confirmadas, predicción de viralidad ni interpretación del vídeo**. Se excluyen las parejas con resultados claramente opuestos, vídeos del mismo creador y agrupaciones ya documentadas por un mismo evento conocido; no se usa encadenamiento transitivo. Pueden existir falsos positivos/negativos y se limita el número de propuestas.

El cálculo es local, determinista y no consume una API externa ni incorpora material privado. En el futuro, una capa de embeddings verdaderos podrá aumentar la cobertura cuando haya una API y presupuesto autorizados, junto con evaluación humana sobre pares etiquetados.
