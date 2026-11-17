# Chess Creator Intelligence · plan de evolución

## Objetivo
Pasar de las estadísticas públicas a oportunidades verificables para Partnerships y, cuando exista autorización, al aprendizaje de resultados comerciales reales.

## Fase 1 — Radar diario de vídeos | IMPLEMENTADA, v1
El motor de intelligence/engine.py compara cada vídeo con al menos cinco vídeos ANTERIORES del mismo creador, formato y edad aproximada (±1 día). Se exige mediana superior a 200 vistas e inventario completo. Las diferencias 24/48/72h proceden de capturas fechadas. No hay estimaciones para datos ausentes, ni se atribuye causalidad a temas o Shorts.

Pendiente: acumular histórico y asegurar representatividad por cohortes y edades de publicación; recuperar títulos/temas con ID real.

## Fase 2 — Partnerships Briefing | IMPLEMENTADA, v1 determinista
Las páginas /intelligence.html y /markets/en/intelligence.html generan oportunidades, alertas de calidad y CSV de evidencia. Son reglas transparentes, no predicciones de conversiones ni un LLM conversacional. Un agente generativo exigiría claves/autorización, control de privacidad, presupuestos y revisión humana.

## Fase 3 — Campaign Learning | BETA LOCAL, sin persistencia
Las páginas /campaign-learning.html y su equivalente EN permiten importar en el navegador un CSV con los campos market, creator_id, platform, campaign_id, date, objective, spend_eur, views, clicks y registrations.
Se agrupa por mercado, creador, plataforma y objetivo. Se requieren 3 campañas comparables para calcular mediana de CPM/CPC/CPA y 5 para mostrar rango intercuartílico (25.º–75.º percentil). No se mezclan métricas ni se fabrican conversiones. Los rangos por presupuesto son escenarios retrospectivos, NO predicciones de ROI.

Los datos comerciales importados se procesan en memoria del navegador: sin envío, servidor, almacenamiento persistente ni URLs compartidas. Se borran al recargar. Antes de un uso corporativo persistente: Cloudflare Access, roles, base de datos restringida, consentimiento y auditoría.

## Fase 4 — Mercados autogestionables | BASE OPERATIVA, no editor autenticado
markets/registry.json declara mercados activos ES/EN y su aislamiento. markets/registry.py valida el registro y permite preparar un roster de borrador sin tocar código de negocio:

    python markets/registry.py validate
    python markets/registry.py draft --code fr --name "Français" --language fr --input roster-fr.json

El borrador nunca se publica automáticamente ni obtiene datos inventados. Los IDs deben validarse de manera independiente con YouTube y el nuevo mercado debe superar auditoría de fuentes, construcción e idioma antes de activarse.

Pendiente: editor autenticado, onboarding real de fuentes por mercado, builder genérico, histórico persistente y aprobaciones. La preparación de un roster no equivale a un mercado publicado.

## Controles transversales
- Cobertura de datos, revisiones negativas y muestras mínimas, con pruebas ES/EN.
- Sin publicación de datos privados hasta Cloudflare Access; noindex no es protección.
- Las acciones comerciales necesitan medición atribuible y autorización.
- Versionar y auditar cambios de puntuación.
- Evitar que un crecimiento orgánico se confunda con ROI de campañas.
