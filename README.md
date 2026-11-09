# Chess Creator Intelligence

Dashboard privado para seguimiento de creadores de ajedrez en español. El histórico de 2026 procede de vidIQ y se mantiene diferenciado de los contadores actuales de YouTube Data API v3.

La automatización diaria se ejecuta en GitHub Actions y entrega `index.html` y `data/api_rolling.json` como artefacto privado descargable.

**Activación:** En Settings → Secrets and variables → Actions, guardar `YOUTUBE_API_KEY`, después ejecutar Actions → Actualización diaria de YouTube → Run workflow.

No publicar el repositorio, su clave ni sus datos de uso interno.