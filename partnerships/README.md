# Partnerships · Sideqik

La ruta /partnerships/ es de consulta. Los enlaces del menú Informes llevan al formulario común del equipo. Las cuentas públicas y sus actualizaciones diarias permanecen independientes de esta edición mensual.

## Idioma

Se puede abrir directamente [en inglés](/partnerships/?lang=en) o [en español](/partnerships/?lang=es). El enlace tiene prioridad sobre la preferencia del dispositivo. Sin preferencia, se usa español para navegadores en español e inglés para los demás. Elegir ES o EN en la interfaz guarda únicamente el código de idioma en `cci.partnerships.language` si el navegador lo permite. El mercado, el mes y la plataforma son independientes del idioma. La sesión y los datos privados se descartan al recargar.

Se mantienen los títulos originales de las publicaciones, los nombres y los identificadores. Las descargas de informes y los borradores admiten elegir otro idioma. El CSV usa comas en inglés y punto y coma en español.

## Edición mensual

1. En la copia local de trabajo de Sideqik v8, incorpora el Excel del mes, confirma la selección y guarda la nueva copia local. Conserva los originales fuera del repositorio.
2. En un equipo de confianza con Node 22 o posterior, ejecuta desde la raíz del proyecto el comando de abajo. La clave local es un archivo de una sola línea con cinco grupos de cinco caracteres alfanuméricos aleatorios separados por guiones. Los alias opcionales forman un diccionario JSON por nombre exacto de Sideqik con los campos name e instagram. El archivo de alias tampoco se añade a Git.
3. Comprueba los recuentos, revisa los cambios en sealed y confirma solo el manifiesto y los fragmentos binarios cifrados vigentes. Retira los fragmentos sobrantes si disminuye el número de partes. Los Excel, las claves, los alias y los HTML de trabajo nunca deben entrar en Git, Pages o artefactos de CI.
4. La publicación del proyecto compone el Worker, verifica el rechazo en producción e instala únicamente el contenido cifrado cuyo hash coincide con la versión publicada. La última comprobación lee el valor de KV de nuevo y coteja su SHA-256. Una instalación pendiente puede tardar un minuto en propagarse.

```sh
node partnerships/pack.cjs ~/privado/edicion.html ~/privado/clave.txt sealed ~/privado/alias.json
node partnerships/tests.mjs
node partnerships/bundle.cjs
```

La clave se genera con un generador criptográfico. Para rotarla, vuelve a preparar la edición con una nueva clave y despliega. Distribuye la clave por un canal privado. Una rotación afecta al nuevo acceso, sin revocar descargas anteriores ni copias abiertas. El repositorio privado conserva el historial de ediciones cifradas. KV usa claves independientes por hash para permitir una vuelta a la versión anterior. Los datos históricos siguen sujetos a la política de retención del equipo.

## Separación de datos

El empaquetador valida los totales del archivo, aplica la selección v8 al histórico y conserva el título abreviado, los enlaces, las métricas y el tema de cada publicación elegible. No se incluyen los contactos, decisiones, borradores ni notas internas de la copia de trabajo. Se calculan las tendencias sobre cuentas comunes de dos meses consecutivos y se mantienen separadas las vistas y las horas vistas.

La interfaz es estática y no contiene publicaciones. El navegador deriva dos valores con PBKDF2-SHA256. El Worker comprueba la huella de la prueba de acceso antes de consultar el objeto cifrado en KV. La otra mitad se usa localmente para descifrar AES-GCM. La ruta de instalación solo admite al publicador existente, el origen de producción y el hash de esa edición. El formulario no guarda sesión ni envía claves por URL. Las descargas HTML, ZIP y CSV se generan en el navegador y están en claro. La contraseña compartida da el mismo acceso a todas las personas que la conocen.

Las pruebas de integración usan datos ficticios. El despliegue no copia esta carpeta completa. La lista explícita de archivos públicos está en bundle.cjs.

La edición puede incluir un suplemento opcional en `sealed/editorial.json`. Contiene la huella SHA-256 de la edición en `edition` y el suplemento cifrado en base64 en `sealed`. El contenido original es un objeto con el mes y las filas de nombre exacto de Sideqik, propuesta en español y propuesta en inglés. Se comprime en gzip y se cifra con la misma clave de contenido AES-GCM, un vector aleatorio nuevo de 12 bytes y el contexto `CCI/partnerships/editorial/1`. El Worker solo lo devuelve al validar la prueba de acceso si la huella coincide. Al preparar la siguiente edición se puede retirar ese archivo. Sin suplemento se usan las ideas del modelo de informes. Los filtros por red conservan sus propuestas específicas.

## Panel del equipo

En `/partnerships/personal/` una clave individual abre el panel diario, el seguimiento personal y las campañas. El historial de acciones se guarda cifrado. La contraseña común queda limitada a los informes y la demostración. Las notas privadas están deshabilitadas en el espacio personal.

El panel individual lee la edición de Sideqik en el navegador y la combina con las capturas públicas que corresponden al mercado. El suplemento puede contener asociaciones de mercado, nombre e identificador de YouTube comprobado mediante vídeos. Instagram usa el usuario exacto o un alias confirmado. Los cruces ambiguos se dejan para revisión. El agente de descubrimiento rota entre PT, FR, DE, IT, PL, TR e IN y mantiene hasta 35 días de muestras de candidatos sin verificar. La fecha mostrada permite distinguir la cobertura mensual de las observaciones recientes.

La ruta `/partnerships/team/` ofrece acciones, CRM, campañas e impacto con controles individuales. Consulta la [configuración y las pruebas](team/README.md). La clave de los informes históricos no permite acceder al CRM.

La ruta `/partnerships/demo/` permite ensayar el flujo con la contraseña de informes y nombres ficticios. El Worker comprueba la prueba de acceso y devuelve solo el ejemplo. Esta ruta no descarga Sideqik, no crea una sesión corporativa ni tiene conexión con el CRM o Slack. Todos los cambios desaparecen al salir o recargar. Usa ES para probar la gestión y EN para ver el modo de lectura.

## Meses históricos

La carga de un mes adicional se puede hacer desde el panel personal. Para incorporar varios meses sin rotar la edición, se puede instalar un lote cifrado mediante el mismo protocolo de las actualizaciones mensuales. El lote se prepara fuera del repositorio a partir de los registros filtrados por el empaquetador. Cada mes se cifra por separado con `sealUpdate`, la clave de contenido de la edición vigente, su identificador y el mes en formato AAAA-MM. Cada operación usa un vector aleatorio nuevo. Los bloques cifrados se concatenan en el orden de `layout` y se dividen en partes de 510000 bytes. Solo el último fragmento puede ser más corto.

El archivo opcional `sealed/history.json` registra la versión 1, la edición de origen, la huella SHA-256 del lote, su tamaño, el número de partes y las parejas de mes y longitud en bytes. Los fragmentos se llaman `sealed/history-000.bin` y siguientes. La compilación comprueba la edición, las longitudes y la huella del lote. La publicación exige el mismo acceso que la edición base y verifica cada objeto en el almacenamiento. Los informes y el panel personal conservan la edición original y las asignaciones manuales de mercado. Si un mes ya existe, se conserva primero el de la base y después el cargado desde el panel personal. El lote solo completa los meses ausentes.

Antes de rotar la edición, incorpora a la copia de trabajo los meses del lote y las actualizaciones del panel personal. Retira el lote al incluirlo en la nueva base. Para deshacer una ampliación, vuelve a desplegar la revisión anterior. Ningún libro, contraseña o informe sin cifrar debe aparecer en el repositorio ni en el sitio estático.
