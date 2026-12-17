# Creator Intelligence · Sideqik y Partnerships

Este módulo local prepara la agenda, las fichas, las tendencias, las listas de campaña y los informes individuales. Es independiente del ranking oficial y de sus procesos diarios. No hay un servidor, una base de datos remota ni envíos a terceros. Los datos del programa, las decisiones sobre perfiles y las notas de contacto pertenecen al archivo privado de trabajo.

## Uso

Desde la raíz del proyecto, con Python 3.10+ y Node.js 22+ para las pruebas, ejecuta

```sh
node sideqik/test.cjs
python3 sideqik/build.py --output "$HOME/Creator_Intelligence_nuevo.html"
```

La primera compilación sin archivo anterior arranca sin meses ni exclusiones. En Chrome o Edge reciente, carga los Excel de Campaign Dashboard desde «Añadir Excel» y pulsa «Guardar copia». Guarda los originales aparte. Las pestañas funcionan dentro del archivo descargado. Un visor previo puede desactivar los scripts.

Para conservar los meses, la selección, las listas y el seguimiento, recompila desde la última copia de trabajo.

```sh
python3 sideqik/build.py --source "$HOME/Creator_Intelligence_anterior.html" --output "$HOME/Creator_Intelligence_actualizado.html"
```

El proceso lee los datos de la copia sin ejecutar sus scripts, usa el código de esta carpeta y actualiza las referencias disponibles en el repositorio. Usa nombres distintos para origen y destino. Los nuevos meses pueden incorporarse desde el panel sin recompilar. Recompila para aprovechar cruces o contadores nuevos de los archivos oficiales. Las decisiones viajan en la copia privada. El código solo aporta la lógica.

## Actualización de fin de mes

1. Abre la última copia, importa el Excel de un mes completo y revisa el resultado. Una copia idéntica se omite. Una descarga distinta del mismo mes requiere confirmar la sustitución. Hay controles sobre fechas, columnas, repeticiones e importes del detalle por perfil.
2. En «Selección» comprueba nuevas cuentas, nombres repetidos y nombres sin indicios. El filtro por nombre exacto de Sideqik se aplica a todos los meses. Reincorporar un perfil conserva el historial.
3. En «Cruce de cuentas» revisa las asignaciones de mercado. Un cambio manual se aplica por nombre y se incluye en la siguiente copia. Las categorías proceden de las etiquetas del programa, de coincidencias de vídeos por ID o de cuentas de Instagram. No describen el país de los espectadores.
4. Filtra por mercado, plataforma y creador. Las listas de campaña agrupan un mes, un mercado, un objetivo, una plataforma y un tema. El CSV contiene la parte seleccionada que sigue visible con los filtros y la búsqueda actuales. El estado de la agenda se guarda por mes y perfil.
5. Descarga los informes individuales o el lote ZIP. Extrae el lote antes de abrir el índice interno. Revisa las cuentas compartidas, los enlaces y el idioma. Comparte únicamente la ficha individual que corresponda. Cada informe es un HTML estático que se puede imprimir a PDF.
6. Usa «Guardar copia» para conservar los cambios y abre ese archivo la próxima vez. La sesión del navegador es temporal. Los CSV sirven para trabajar con el equipo y no pueden restaurar una sesión.

## Cómo se calculan los resultados

- **Cobertura.** El alcance «Perfil completo» conserva todas las temáticas de los perfiles incluidos. El filtro de ajedrez requiere una categoría Chess exclusiva en directos y una categoría o términos específicos en los demás registros. La clasificación en varios idiomas es exploratoria. Los textos se recortan y las descripciones promocionales pueden producir falsos positivos. Una ausencia de señal no equivale a una exclusión.
- **Vídeos.** Se usa el contador acumulado al extraer cada publicación. Los resultados anuales conservan el máximo por plataforma, cuenta y enlace. Una publicación distribuida en varias plataformas cuenta por separado. Los formatos cortos de YouTube se aproximan mediante la duración. Una emisión y su grabación pueden corresponder al mismo contenido.
- **Tendencias.** Comparación por cuota de vídeos en cuentas comunes de meses consecutivos. Un tema por pieza según la primera regla aplicable. La concentración indica cuánto aporta el creador más activo en la muestra comparable. No mide la demanda del público. Los destacados requieren diez vídeos medidos y al menos cinco veces la mediana de la misma cuenta, red y formato en el mes.
- **Agenda.** Propone cuatro contactos por día de lunes a viernes sin ajustar festivos. Usa primero vídeos destacados y después cambios de mediana del 30 % o más con al menos cinco ejemplos actuales y tres previos, emisores regulares y otras pruebas. Para ChessTV se requieren tres directos con espectadores medios. Las pruebas propuestas a siete días requieren nuevas mediciones.
- **Campañas.** Se ordena un mercado a la vez. Se elige la mejor combinación elegible de cuenta y formato por creador. Las opciones usan mediana de vistas, mediana de interacciones por mil vistas con un mínimo de cien vistas por vídeo, mediana de espectadores medios por directo o mejora de la mediana de vistas entre meses. Las comparaciones carecen de ajuste por exposición, costes, conversiones y audiencia solapada.
- **Mercados y fechas.** Los grupos OT y ALL permiten inventario y fichas individuales. No producen una clasificación conjunta para campañas o tendencias. Las variaciones oficiales de los contadores de canal se presentan con su propia fecha y se mantienen separadas de Sideqik.

## Integración y privacidad

El compilador lee las carpetas data y markets/en/data del proyecto. Usa youtube_video_history por ID exacto, youtube_trends por canal e instagram_trends por usuario. El último corte disponible puede ser posterior al mes analizado. Ante canales con dos mercados incompatibles o vídeos con dos canales distintos detiene la actualización. Si no existen archivos oficiales conserva las referencias de la copia anterior.

El directorio admite en Git únicamente los archivos fuente enumerados en .gitignore. Mantén fuera del árbol de trabajo todos los Excel y los resultados, incluso los ZIP y los HTML autogenerados. No subas la copia privada a Pages, a una vista previa del sitio ni a un artefacto de CI. El despliegue opcional solo admite el panel vacío que genera web.py.

Las pruebas usan datos sintéticos, comprueban la separación de mercados, las exclusiones reversibles, el empaquetado y la restauración de la sesión, la estructura del ZIP y el cálculo de las medianas.

## Selección por actividad y rendimiento

En «Selección» se puede activar o desactivar el recorte sobre los últimos tres meses consecutivos disponibles. Se aplica al histórico y se recalcula al importar otro mes. La revisión manual del perfil o de una cuenta específica tiene prioridad y se conserva al guardar la copia. Los datos se mantienen íntegros. «Automático» retira la excepción manual. Las exclusiones temáticas previas son independientes.

El cálculo usa el perfil completo antes del filtro de ajedrez. La importación lee Reach en Influencers y lo guarda por fila en la propiedad mensual reach. Si la copia anterior carece de ese campo se omite la prueba de tamaño hasta disponer de una observación positiva. Se usa el último valor positivo del trimestre y, si coinciden varias filas de un perfil, el máximo del mes. Es una señal de tamaño, no una cifra de seguidores únicos. Los meses sin observaciones pueden reflejar falta de cobertura de la fuente.

Los umbrales de actividad, resultados, alcance y crecimiento se describen dentro del panel. Para las cuentas secundarias se usa el nombre de perfil, la red y el usuario en minúsculas. Se protege el historial destacado de una cuenta secundaria con actividad reciente. Los códigos de revisión, las métricas y las preferencias de la copia de trabajo son datos privados locales. El cálculo es independiente de los rankings oficiales del repositorio.

## Integración opcional con Pages

En una carpeta de publicación nueva con la copia de `markets/switch.js`, ejecuta desde la raíz del proyecto

```sh
node sideqik/test.cjs
python3 sideqik/test_web.py
python3 sideqik/web.py site
```

El último comando modifica el selector de mercado en la carpeta de publicación y genera dos accesos, `/sideqik/es/` y `/sideqik/en/`. El mercado inicial es el de la página de origen. La interfaz sigue en español. Ambos abren una sesión vacía en un marco aislado sin acceso al origen ni a la red desde el código del panel. Los enlaces elegidos por el usuario abren otras pestañas. El generador de la web carece deliberadamente de entrada para datos y no lee archivos de canales. No copies el directorio de desarrollo al sitio.

El paso de publicación requiere que las variables `CLOUDFLARE_ACCESS_VERIFIED` y `SIDEQIK_LOCAL_ENABLED` valgan `true`. Las variables por sí solas no autentican a nadie. Verifica primero en Cloudflare que el dominio principal, sus alias y las vistas previas limitan el acceso al equipo autorizado. Comprueba en una sesión privada sin autenticar que no se entregan los documentos y en una sesión autorizada que se puede entrar. Repite las pruebas de navegación y descarga con una copia sintética antes de usar datos del equipo. Para retirar los accesos, desactiva la segunda variable y vuelve a generar el sitio en una carpeta limpia.

Usa «Abrir copia privada» con tu último HTML de confianza antes de añadir otro Excel. El lector extrae el bloque comprimido de datos y verifica los recuentos y las vistas por perfil. Conserva los cruces existentes de la copia. Para refrescar los cruces usa el compilador local. El panel no sincroniza las decisiones entre personas. Al terminar guarda la copia nueva, ábrela y confirma el mes y la selección antes de archivar la anterior. La copia contiene datos sin cifrar. Guárdala en un espacio privado.

El filtro de títulos reconoce ahora finales de torres y peones, estudios de Réti, referencias a la composición de Saavedra, el ataque Trompowsky y otros términos técnicos en español. Las exclusiones por cuenta y perfil siguen teniendo prioridad. La clasificación sigue siendo aproximada.
