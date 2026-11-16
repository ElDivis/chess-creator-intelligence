# Etapa 7 · Radar de Oportunidades para Partnerships

## Objetivo
Herramienta de descubrimiento y priorización de revisión humana, no un generador de decisiones de contratación. Para los **36 creadores de YouTube** produce una ficha ejecutiva bilingüe con visitas ganadas, crecimiento de 7 y 30 días, estabilidad de tráfico, contenido reciente observado, fecha de las fuentes y una recomendación de seguimiento.

## Clasificaciones editoriales — no nueva nota opaca
Las señales se calculan con reglas transparentes y sirven para ordenar el trabajo:

| Señal | Requisitos mínimos | Orientación |
|---|---|---|
| Explorar colaboración | ≥500.000 vistas/30d, Creator Rating provisional con confianza media, progreso 30d ≥−10 %, progreso 7d ≥−25 % | Revisión humana de campaña |
| Validar engagement | ≥1 M visitas mensuales sin rating, o ≥500.000 sin rating y sin una señal de momentum preferente | Revisar muestra de vídeos e interacción |
| En aceleración | ≥100.000 visitas mensuales, progreso 30d ≥25 % y 7d ≥0 % | Observar oportunidad emergente |
| Alcance sostenido | ≥300.000 visitas mensuales, progreso 30d ≥−15 % y CV ≤0,20 entre tres semanas independientes | Comparar alcance estable y afinidad |
| En observación | Resto de perfiles con visitas medidas | Monitorizar |
| Revisar datos | Sin comparación válida de visitas de 30 días | Resolver fuente |

Los tipos NO son indicadores de ROI, disponibilidad, calidad editorial o seguridad de marca; requieren valoración humana antes de contactar o contratar.

## Datos y limitaciones
- Las visitas 7/30 días proceden de diferencias de contadores reales de canal entre fechas históricas, recuperadas de vidIQ y continuadas con YouTube Data API.
- Los scores 0–100 solo se muestran cuando el sistema de ratings los ha podido calcular con la cobertura requerida. Los provisionales se identifican como tales. No se convierte una ausencia en cero.
- Las interacciones (likes, comentarios) y la distribución de formatos corresponden a **contadores acumulados** de vídeos recientes observados. No equivalen a vistas ni reacciones ganadas en la ventana de 7/30 días. La categoría breve ≤180s es un proxy de Shorts.
- Las piezas de contenido se enlazan con su identificador YouTube y usan los títulos del inventario antiguo solo si coinciden los identificadores. Se etiquetan siempre como vistas acumuladas de una muestra.
- No se inventan causas de crecimiento. Una variación semanal fuerte **no prueba** que un solo vídeo viral la haya producido.

## Estabilidad versus picos
- **Tres semanas**: el coeficiente de variación (desviación estándar / media) de tres bloques no solapados de 7 días permite etiquetar el tráfico como estable (CV≤0,20), variable (0,20–0,45) o volátil (>0,45).
- Exige al menos 1.000 vistas en cada bloque. Es una señal de estabilidad observada, no el Consistency Rating verificado.
- **Tres meses**: tres bloques de 30 días exigen ~90 días de histórico. Con unos 75 días de vidIQ iniciales queda pendiente; no se extrapola la consistencia mensual.

## Interfaz
Página /partnerships-radar.html, bilingüe ES/EN. Filtros por creador, categoría, tipo de señal, período 7/30 días y orden por prioridad, visitas, progreso, Creator Rating o estabilidad semanal. Cada ficha presenta explicación ejecutiva determinista, fuentes fechadas, vídeos de la muestra, límites y siguiente acción.

Permite seleccionar de 3 a 5 creadores y abrirlos precargados en /campaign-shortlist.html?ids=..., con selección compartible en URL. No realiza contactos ni cambios en ningún servicio externo. El radar enlaza desde el panel principal, Creator Rankings y Campaign Shortlist.

## Publicación y privacidad
- El radar se reconstruye con construir_panel.py y se valida en GitHub Actions antes de publicar en Cloudflare Pages.
- Se publica solo información de rendimiento procedente de fuentes públicas; Instagram seguirá acumulando histórico sin estimaciones forzadas.
- El sitio Cloudflare Pages **es accesible por URL salvo configuración efectiva de Cloudflare Access**. noindex, Cache-Control: private y la mención «uso interno» NO constituyen autenticación. No incluir datos contractuales, contactos privados ni evaluaciones confidenciales en estas fichas sin proteger el sitio.

## Próximas mejoras
1. Incrementos reales por vídeo para identificar formatos con mejor rendimiento, en lugar de inferir a partir de vistas acumuladas.
2. Consistency Rating mensual cuando existan 90 días comparables.
3. Integración de Instagram cuando existan datos homogéneos de Reels y seguidores.
