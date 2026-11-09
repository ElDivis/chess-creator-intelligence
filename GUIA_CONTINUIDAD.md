# Chess Creator Intelligence — guía de continuidad y traspaso

**Repositorio canónico:** https://github.com/ElDivis/chess-creator-intelligence  
**Dashboard publicado:** https://chess-creator-intelligence.pages.dev/  
**Propósito:** monitorización de la comunidad de creadores de ajedrez en español, **no limitada al programa de partners**, para el equipo de Partnerships.

## Qué incluye

- Clasificaciones de rendimiento de creadores y evolución histórica de 2026.
- Crecimiento de 7 y 30 días, relativo y absoluto.
- Ranking separado de **vídeos largos**, actualizado a diario desde YouTube Data API. Se consideran vídeos de más de tres minutos sin indicios de retransmisión en directo. La API pública no proporciona una clasificación absolutamente perfecta entre Shorts y vídeo convencional; por eso se usa este criterio conservador.
- Radar de vídeos virales y **Outlier Score**, análisis de temas y oportunidades de contenido, e inventario separado de Shorts/largos/directos: datos de **vidIQ del 9 de noviembre de 2026**, actualmente una **fotografía estática** salvo actualización manual.
- Selector **ES / EN**; se traducen etiquetas, encabezados y explicaciones. Nombres de canales y títulos de vídeos se mantienen en su idioma original.
- GitHub Actions como motor de actualizaciones y Cloudflare Pages como alojamiento web.

## Estructura del repositorio

| Archivo | Función |
| --- | --- |
| `dashboard_template.html` | Plantilla del dashboard, visualizaciones, filtros, lógica de UI y traducción ES/EN |
| `datos_dashboard.json` | Dataset histórico de vidIQ, creadores, outliers y temáticas |
| `actualizar_api.py` | Captura diaria de contadores públicos de canales vía YouTube API |
| `actualizar_largos.py` | Consulta diaria del inventario de vídeo largo (>180 s, sin directos) |
| `construir_panel.py` | Reconstruye el `index.html` a partir de los datos y plantillas |
| `.github/workflows/actualizacion-diaria.yml` | Programación diaria y despliegue |
| `data/api_rolling.json` | Historial de capturas acumuladas, con restauración desde artefactos de Actions |
| `index.html` | Archivo incluido en el control de versiones; el dashboard desplegado se regenera en cada ejecución |
| `CLOUDFLARE_ACCESO_PRIVADO.md` | Guía existente de control de acceso a la web |
| `README.md` | Instrucciones originales del repositorio |

**Importante:** las capturas más recientes de `data/api_rolling.json`, `data/api_longform.json` y el `index.html` generado se guardan como artefacto de GitHub Actions; el checkout del repositorio no tiene por qué contener su última versión. Conviene descargar también el artefacto exitoso más reciente de la acción *Actualización diaria de YouTube*.

## Operación diaria

1. GitHub Actions ejecuta la actualización cada mañana, con cron de las 08:17 en la zona `Europe/Madrid` según la configuración actual.
2. `actualizar_api.py` consulta la API de YouTube para los canales y produce cortes de sus estadísticas.
3. `actualizar_largos.py` examina publicaciones de los últimos 30 días y recopila vistas por vídeo largo.
4. `construir_panel.py` integra datos históricos y actuales con la plantilla.
5. El flujo publica los archivos web en **Cloudflare Pages** y conserva un artefacto de ejecución.

El histórico de datos de vidIQ y el radar de viralidad **no se recalculan automáticamente** por la API pública. Si la licencia de vidIQ caduca, siguen disponibles los datos de la fotografía guardada, pero no se actualizan sin una nueva fuente o extracción.

## Claves, servicios y permisos

- Para GitHub Actions se usa `YOUTUBE_API_KEY` como secreto de Actions.
- Cloudflare emplea `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` y la variable `CLOUDFLARE_PAGES_PROJECT`.
- **No se incluyen ni deben incluirse secretos, tokens, contraseñas o credenciales en ningún ZIP.** Los valores deben configurarse en GitHub Secrets / variables desde una cuenta autorizada.
- Si se transfiere el trabajo a otra cuenta, verificar los permisos de escritura y que el GitHub App o conector de ChatGPT esté autorizado sobre este repositorio.
- El sitio alojado en Cloudflare **es accesible por URL**, no debe considerarse privado hasta configurar y verificar controles de acceso.

## Cómo continuar el trabajo desde otro ChatGPT

Conectar la cuenta de GitHub que ya es colaboradora al conector GitHub de ChatGPT y utilizar este contexto inicial:

> Estoy trabajando en el repositorio privado `ElDivis/chess-creator-intelligence`, un dashboard ES/EN sobre los creadores hispanohablantes de ajedrez en YouTube. Examina primero `GUIA_CONTINUIDAD.md`, `dashboard_template.html`, `datos_dashboard.json` y el workflow diario. Mantén la separación metodológica entre recuentos de canal de YouTube API, inventarios de vídeos recientes y métricas vidIQ históricas. No cambies el proyecto publicado sin comprobar la integridad de los datos, la sintaxis del JavaScript y una ejecución correcta de GitHub Actions. Los títulos originales y los nombres de los creadores no deben traducirse.

## Copia de seguridad completa

- **Código y datos versionados (ZIP):** https://github.com/ElDivis/chess-creator-intelligence/archive/refs/heads/main.zip (requiere haber iniciado sesión en una cuenta con permiso de lectura).
- **Datos diarios y HTML desplegado:** https://github.com/ElDivis/chess-creator-intelligence/actions/workflows/actualizacion-diaria.yml — entrar en la última ejecución exitosa y descargar el artefacto `chess-creator-intelligence-actualizado`.
- Para exportar un ZIP único con fuentes y capturas recientes, usar la acción `Exportar proyecto ZIP`, si está instalada.

## Próximas mejoras sugeridas

- Completar traducciones de texto generado dinámicamente en la interfaz.
- Automatizar la renovación del radar de outliers solo si se habilita una fuente y una cuota adecuadas.
- Permitir otros mercados/idiomas como colecciones de canales sin replicar el código.
- Añadir controles de acceso real si el dashboard se usa para información empresarial.

**Este documento es una descripción técnica y operativa, no una copia de credenciales ni de datos privados de YouTube Studio.**
