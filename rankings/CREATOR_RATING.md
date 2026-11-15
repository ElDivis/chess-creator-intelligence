# Creator Rating 4.0 — nota editorial reproducible 0–100

Este modelo complementa Creator Impact Rankings, pero **no utiliza percentiles, número de seguidores ni el tamaño de la audiencia** para calcular su rating. El objetivo es valorar rendimiento, especialmente *progreso real*. Las notas no son predicciones de ventas ni de ROI.

## Fórmula (pesos editoriales)
- **Progreso 35 %**: compara las vistas ganadas en la ventana actual y la ventana anterior del mismo tamaño. Penaliza retrocesos y premia aceleración. Denominador anterior con suelo de 1.000 para estabilizar porcentajes.
- **Visibilidad 30 %**: escala logarítmica basada en vistas ganadas de las piezas observadas y ponderadas. En YouTube largos >180s ×3 y breves ≤180s ×1; en Instagram Reels ×1. Se convierte a una escala de 30 días para hacer comparables ventanas de 7 y 30 días.
- **Interacción 25 %**: (likes ganados + 3×comentarios ganados), con la misma ponderación por formato en numerador y denominador, sobre vistas comparables. Escala editorial 0–12 %.
- **Regularidad 10 %**: publicaciones observadas en el período, ajustadas a 30 días y con un ligero control de estabilidad frente al período anterior; no sustituye a las métricas de rendimiento.
- Cada componente puntúa entre 0 y 100; el resultado es 0,35×progreso + 0,30×visibilidad + 0,25×interacción + 0,10×regularidad.

Las escalas y anclajes están implementados explícitamente en `creator_rating.rubric`; son criterios editoriales sujetos a revisión, no valores estadísticamente validados.

## Evidencia obligatoria
- Exige **tres capturas** que delimiten dos ventanas consecutivas y comparables de 7 o 30 días (tolerancia histórica de hasta dos días).
- YouTube: para medir progreso se usan diferencias entre contadores oficiales del canal. Para valorar formatos e interacción se emplean **solo vídeos observados** en `data/youtube_video_history`. El conjunto debe representar al menos el 30 % del crecimiento del contador oficial; el score nunca se extrapola al tráfico no observado.
- Instagram: crecimiento, engagement y publicaciones proceden de los **Reels observados en capturas oficiales**, con cobertura completa declarada; no se etiqueta como alcance total del perfil.
- Se exige un mínimo de 1.000 vistas, 80 % de cobertura de interacción y ausencia de catálogo parcial. Si falta información se muestra **Sin nota fiable**, nunca 0.
- El sistema distingue **rating** y **confianza**. Confianza alta: al menos 95 % de cobertura de interacciones y, en YouTube, una muestra representativa del 65 % o más del crecimiento del canal. Si supera mínimos pero no esos umbrales, confianza media. La confianza no resta puntos a la nota.
- El corte y los tres períodos quedan vinculados al resultado. El cambio de rating exige otra evaluación separada al menos una ventana completa; no se comparan días casi idénticos con períodos solapados.

## Global
- **Global = 50 % rating YouTube + 50 % rating Instagram**, solo con ratings verificados de ambas plataformas y fechas finales alineadas por un máximo de un día.
- Los perfiles no identificados en ambas plataformas permanecen sin nota global. Se muestran los ratings individuales y el estado de cada fuente.
- TikTok no entra en la fórmula por su cobertura insuficiente de creadores, aunque exista integración parcial en otras secciones. No se rellena con cifras estimadas.
- Los componentes globales son promedios editoriales de las dimensiones ya normalizadas; **no** se suman reproducciones absolutas de distintas plataformas.

## Presentación
En `/creator-rankings.html`, el modo **Creator Rating 0–100** es la vista principal, con tarjetas individuales, desglose por dimensión, progreso y confianza, más un gráfico histórico cuando hay puntos comparables. El modo anterior de rankings por métricas sigue disponible.

**Advertencia**: los nuevos archivos de vídeo comenzaron a acumularse en noviembre de 2026; por tanto el rating inicial puede aparecer como pendiente. El histórico necesario para un rating de 7 días abarca ~14 días, y para uno de 30 días ~60 días, sin contar el tiempo adicional para comparar notas anteriores.

## Validación
CI comprueba los umbrales y los casos de ausencia de datos, la diferencia entre muestras de vídeo y contador completo, el requisito de ratings separados en Global, la integración visual ES/EN y el pipeline Cloudflare. No se persisten credenciales.
