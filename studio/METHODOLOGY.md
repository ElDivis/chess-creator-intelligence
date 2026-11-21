# Divis Studio Intelligence

Panel personal de El Divis en /divis-studio.html, actualizado junto al dashboard diario.

## Datos públicos y comparabilidad

- YouTube: exclusivo del identificador del canal DivisTV. Instagram: exclusivo del handle eldivis. Históricos mensuales existentes, sin acceso a nuevas credenciales.
- Se muestran las publicaciones de los últimos 30 días observadas en el archivo, incluso cuando no hay una lectura en el último corte. Cada valor está fechado; falta de lectura no equivale a cero.
- Los hitos 1, 3 y 7 son **edades exactas por fecha de calendario**, no primeras 24/72/168 horas. Nada se interpola. El ratio usa al menos cinco publicaciones anteriores, del mismo canal, plataforma y formato, observadas a idéntica edad y antes del corte evaluado. Mediana mínima 200 vistas. Los ratios no implican causalidad.
- Los incrementos diarios requieren dos capturas en fechas consecutivas y contadores no decrecientes. El crecimiento semanal de comunidad requiere dos fechas separadas exactamente siete días; los suscriptores públicos de YouTube son redondeados.
- Las visualizaciones de publicaciones recientes son acumuladas, no tráfico causado exclusivamente por los últimos 30 días. La muestra de formatos y temas no equivale a audiencia única.
- Los temas se proponen por reglas sobre títulos. Los reels del archivo público no contienen títulos comparables, y no se infiere correspondencia a partir del día de publicación.

## Producción y contenido multiplataforma

La clasificación de Divis Studio es manual: asigna Divis Studio u Otra edición en cada fila, y un mismo grupo a las publicaciones de YouTube/Instagram que correspondan a la misma pieza. Se comparan medianas a edad 3 días por plataforma y formato; hacen falta cinco observaciones en cada grupo para interpretar diferencias descriptivas. No se atribuye causalidad a la edición.

Las etiquetas son locales al navegador, con importación/exportación JSON. Los grupos y etiquetas no se envían al servidor ni se añaden al repositorio. No contienen datos privados de Meta/TikTok. Se pueden exportar las filas públicas filtradas como CSV.

## Privacidad

El sitio está público. El HTML estático incluye exclusivamente contadores públicos, títulos, URLs y señales editoriales basadas en fuentes públicas. No incluye métricas autorizadas, tokens, información comercial o datos de otros titulares. La sección privada solicita lectura explícita de /api/meta/insights y /api/tiktok/analytics, las rutas protegidas existentes, mediante la sesión de administrador. No almacena respuestas privadas en localStorage, no exporta esos datos en CSV, y ofrece ocultarlos. Si las rutas no están disponibles o la sesión no está autorizada se informa sin intentar superar esos controles.

YouTube Analytics (CTR, retención, suscripciones atribuidas) requiere una conexión autorizada diferente: no se deduce de la API pública. TikTok se muestra a través de la lectura privada existente, no dentro del ranking público ni del comparador por edad. La unión multiplataforma se limita a publicaciones públicas emparejadas manualmente de YouTube e Instagram.

## Validación

python studio/test_studio.py
node --check studio/app.js
python construir_panel.py

La prueba verifica edades exactas, que no se incorporan capturas futuras en la línea base, que métricas privadas no se serializan, y que no se incluyen otros creadores. GitHub Actions valida y publica divis-studio.html y studio/app.js junto con el resto del panel.
