# Chess Creator Intelligence — ventana corporativa GNS

La aplicación principal permanece fuera de GNS. Este directorio genera un snapshot de datos públicos y fechados que GNS puede alojar sin consultar la web ni usar APIs externas desde su HTML.

## Flujo diario ya implementado

El workflow .github/workflows/actualizacion-diaria.yml ejecuta el exportador después de construir_panel.py y markets/build.py, valida su JSON y añade corporate_gns/snapshot.json al artefacto privado chess-creator-intelligence-actualizado. El exportador no consulta Internet, no usa IA cada día, y no cambia el dashboard original.

## Instalación en Social Toolbox / GNS

El HTML estático autónomo dashboard.html está incluido en el paquete de despliegue entregado al responsable. Solo usa window.gns.get(...) y window.gns.openUrl(...), sin fetch, forms, bibliotecas externas ni imágenes remotas.

Interfaz (instalación única): teams.partnerships.dashboards.chess-creator-intelligence

Datos (actualización diaria): teams.partnerships.data.chess-creator-intelligence

El administrador de GNS debe instalar el HTML una vez y configurar un publicador autenticado que escriba el snapshot validado al finalizar el workflow. La autenticación y el método de escritura deben validarse con GNS, no deducirse. Proteger todas las credenciales en GitHub Actions Secrets.

**IMPORTANTE: el JSON sí se genera diariamente como artefacto privado, pero el envío automático hasta GNS NO está activo hasta que GNS habilite y compruebe su cuenta de servicio. No anunciar a compañeros que GNS se actualiza solo antes de una prueba de extremo a extremo.**

## Contrato de datos

- schema=1, generatedAt;
- markets.es y markets.en: asOf (vídeos), channelAsOf (canales), creators, signals, topics, quality;
- creators[].growth: ventanas de 7 y 30 días con fuente y fecha, manteniendo null cuando falte cobertura;
- no se mezclan cohortes ES/EN ni se incluye el benchmark corporativo como creador.

## Seguridad

La exportación utiliza una lista cerrada: datos de canales y vídeos públicos de YouTube, enlaces y tendencias editoriales. Excluye tokens, contactos, contratos, precios, presupuestos, Insights privados de Instagram/TikTok y conversiones de Chess.com.

Las señales de viralidad no indican causalidad, brand fit o ROI.

## Verificación

Ejecutar después de generar las fuentes:
python corporate_gns/build_snapshot.py --root . --out corporate_gns/snapshot.json

Comprobar tamaño del JSON, fecha de observación, almacenamiento del valor GNS y permisos antes de activar la publicación.

## Publicación GNS con firma HMAC-SHA256 (24/11/2026)

El workflow independiente `.github/workflows/publicar-gns.yml` se activa automáticamente cuando termina correctamente la actualización diaria, y también permite `workflow_dispatch`.

**GitHub Actions Secrets requeridos**:
- `GNS_CCI_WEBHOOK_URL`: URL HTTPS del receptor de snapshots (NO la URL de la app).
- `GNS_CCI_WEBHOOK_SECRET`: secreto HMAC compartido con GNS.

El workflow descarga el artefacto privado, valida `corporate_gns/snapshot.json`, calcula la firma HMAC-SHA256 sobre los **mismos bytes** que envía por POST, y adjunta las cabeceras `X-CCI-Signature: sha256=<hex>`, `X-CCI-Event: snapshot` y `X-CCI-Delivery: <run-id>-<attempt>`. No se envía autorización Bearer y no se imprimen secretos ni firmas. El receptor debe confirmar HTTP 200. No se declara publicación completada hasta que aparezca el registro de éxito en GitHub Actions.
