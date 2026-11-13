# Campaign Intelligence 2.1 — metodología y uso

## Propósito
Esta evolución de Campaign Shortlist añade tres vistas dentro de la misma URL:
1. **Shortlist:** filtro, cesta y métricas verificables de 3–5 creadores.
2. **Deep Comparison:** tarjetas, curva comparativa enero–octubre de 2026 y desglose de publicaciones por formato.
3. **Campaign Report:** selección y resumen contextual por objetivo comercial, notas humanas, presupuesto opcional y exportación A4 mediante imprimir/guardar PDF.

## Datos y límites
- `v30` y `subs30` son cambios de contadores obtenidos del último corte vidIQ guardado (`growthAsOf`). No se presentan como datos en directo.
- El interanual usa enero–octubre de 2025 y 2026 completos, con 2025 positivo. Los canales sin serie completa no se interpolan.
- El índice histórico base 100 usa las visualizaciones de enero de 2026 como denominador; se omiten los canales con enero no positivo.
- La comparativa por Shorts, largos y directos usa `formatFresh`, cuyo período de publicación y fecha de captura se muestran por canal. Sus vistas son acumuladas desde la publicación, no ganadas durante 30 días. La media por publicación se oculta en muestras parciales; no debe confundirse con mediana.
- Los percentiles empíricos exigen n≥5 y excluyen la referencia corporativa. La cohorte por tamaño se deriva de terciles de suscriptores.
- El objetivo de campaña describe qué debería investigar Partnerships. No genera un score ni atribuye conversiones, tarifas, demografía o afinidad editorial inexistentes.
- El presupuesto total solo es una entrada manual y no implica ofertas ni CPM calculados.

## Publicación
`construir_panel.py` incorpora los datos públicos normalizados en `campaign-shortlist.html`. GitHub Actions publica la misma página y `shortlist/shortlist.js` en Cloudflare Pages. La rama de PR se valida de forma aislada; un merge a `main` inicia el flujo habitual de producción.

## Pendientes para futuras fases
Medianas reales por vídeo a partir de un inventario completo, datos de audiencia autorizados, tarifas verificadas y recomendaciones comerciales fundamentadas tras validación humana.