# Chess Creator Intelligence · Editorial Intelligence v2

## Qué incorpora

1. **Radar de vídeos enriquecido:** la captura diaria de YouTube archiva títulos, miniaturas, duración, etiquetas y contadores por vídeo en ES y EN por separado. El material anterior sin título sigue marcado como incompleto, sin inventar metadatos.
2. **Vídeos que aceleran:** compara incremento entre las capturas de hoy/ayer y ayer/anteayer. Se etiqueta aceleración medida con al menos 100 vistas en la última ventana y un aumento del ritmo ≥30 %. No confundir con las primeras 24 horas desde publicar.
3. **Convergencia temática ES + EN:** reconoce personas/eventos en títulos con reglas multilingües y frases comunes candidatas. Requiere al menos dos creadores distintos, vídeos de los últimos siete días y ratios medidos ≥1,5× frente a un histórico de edad y formato comparables. No suma vistas entre mercados. No demuestra causalidad.
4. **Analista trazable de Partnerships:** separa hechos con fechas y enlaces, hipótesis, datos no disponibles y próxima acción editorial. No afirma tres semanas de aceleración sin cuatro cortes independientes para tres bloques semanales.
5. **IA generativa opcional:** la API de OpenAI se ejecuta exclusivamente en GitHub Actions, nunca en el navegador. Usa salidas estructuradas y valida IDs de fuente; los fallos conservan las conclusiones deterministas. No envía información contractual, tokens o datos privados.
6. **Alertas y briefing diario:** tres prioridades, estado NUEVA SEÑAL frente a EN SEGUIMIENTO, copia de texto y feeds JSON/RSS por mercado. El RSS anuncia solamente nuevas señales, no repite las existentes.
7. **Interfaz renovada:** miniaturas, títulos de YouTube, filtros, CSV y evidencias enlazadas.

## URLs publicadas por mercado

| Mercado | Briefing | JSON | RSS |
| --- | --- | --- | --- |
| ES | /intelligence.html | /intelligence-feed.json | /intelligence-feed.xml |
| EN | /markets/en/intelligence.html | /markets/en/intelligence-feed.json | /markets/en/intelligence-feed.xml |

Los feeds incorporan solo datos públicos de YouTube, sin contratos ni insights privados.

## Activación opcional de la capa generativa

Requiere un proyecto y presupuesto de API independientes del plan de ChatGPT.

- Secreto GitHub Actions: OPENAI_API_KEY.
- Variable GitHub Actions: CCI_AI_ENABLED=true.
- Variable opcional: CCI_AI_MODEL (por defecto gpt-4.1-mini).

Por defecto no se efectúan llamadas de pago. Con autorización explícita, el flujo genera hasta tres enriquecimientos por mercado; valida las referencias a vídeos y publica una etiqueta de IA solo cuando la respuesta superó controles. No se publican claves.

## Reglas metodológicas

- Outlier Score: al menos cinco vídeos anteriores del mismo canal, formato y edad ±1 día; mediana de referencia ≥200 y cobertura de vídeos completa.
- Breakout ≥2,5×; rising ≥1,5×. La falta de evidencia nunca es cero.
- Aceleración semanal: se requieren cuatro endpoints con tres ventanas independientes de siete días; sin interpolación.
- Los temas se derivan de títulos; no se transcriben ni se ven los vídeos. Las frases repetidas son hipótesis, no tendencias verificadas.
- Las alertas nuevas deben distinguirse de señales continuadas respecto al corte anterior.
- CTR, retención, distribución geográfica, patrocinios, conversiones y afinidad de marca NO se deducen de visitas públicas.

## Validación

- python intelligence/test_intelligence.py
- python intelligence/test_editorial.py
- node --check intelligence/app.js
- node --check intelligence/v2.js
- python construir_panel.py
- python markets/build.py

GitHub Actions ejecuta estas pruebas antes de desplegar. Los nuevos metadatos empiezan a aparecer después de la primera captura completa con esta versión.

## Pendientes

Análisis de transcripciones/imágenes, modelización estadística más avanzada, validación humana de cada oportunidad, notificaciones directas por correo/push y medición causal mediante campañas reales.
