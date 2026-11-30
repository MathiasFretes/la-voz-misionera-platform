# Paquete institucional de culto sin conexión — versión 1

Implementación candidata de fase 1, sin despliegue. Este contrato envuelve los elementos de **Service 0.1**; no modifica ese formato ni el protocolo Remote. Service administra el contenido y los permisos; Worship Web prepara y lee la copia local. La exportación Service 0.1 sigue disponible para el flujo existente de Presenter.

## Anexos y permisos

La migración `013_offline_service_annexes.sql` agrega anexos dentro de una iglesia, membresías de anexo y la asignación explícita de un culto a un anexo. No interpreta `branchId` musical como anexo ni asigna automáticamente los planes históricos.

Un usuario necesita una iglesia activa, membresía activa de iglesia con lectura de planificación y membresía activa del anexo. Los administradores globales conservan acceso a la información institucional de los anexos activos. Las tablas son privadas, sin lectura/escritura directa por `lvm_user`, `lvm_anon` o `lvm_api`; las funciones verifican los permisos en PostgreSQL.

La restricción también alcanza a los cultos asignados cuando se consultan o modifican mediante las rutas anteriores de planificación y de intercambio musical. Los planes históricos **sin asignación** conservan su visibilidad anterior por iglesia, pero no pueden descargarse como paquete de anexo hasta recibir una asignación. El material personal y los diarios privados no se consultan para construir el paquete.

La administración global gestiona anexos y membresías en Service. En el editor del culto asigna el anexo, declara autoría propia, autorización o dominio público verificado y registra los créditos. Las escrituras usan revisiones esperadas, bloqueo por iglesia y auditoría; un conflicto conserva el formulario para su resolución.

## Contenido y referencias

El paquete incluye la revisión persistida del culto: orden, canciones con tono/acordes/secciones, bosquejos `SERMON`, lecturas `SCRIPTURE` y anuncios. No incorpora automáticamente una propuesta musical aún no aplicada ni un borrador pendiente de sincronización.

Los capítulos completos o lecturas complementarias se adjuntan en Service con `reference`, `version`, `text` y `source`. Se usa exclusivamente texto propio o autorizado. No se obtiene contenido de terceros por scraping ni se presupone que una versión bíblica permite descargarla.

Para declarar una lectura obligatoria en un bosquejo se escribe `[[biblia:Juan 3]]` o `[[bible:John 3]]`. La referencia debe coincidir con una lectura del culto o un adjunto; si falta, la API rechaza preparar el paquete. Este reconocimiento es **estructurado**: no pretende interpretar todas las citas escritas en lenguaje libre. Los adjuntos idénticos no se descargan dos veces.

Los capítulos complementarios son material de consulta. La exportación para Presenter conserva únicamente el orden original Service 0.1; no agrega automáticamente diapositivas con esos adjuntos.

## API

Con una sesión web válida y `X-LVM-Account` igual al usuario autenticado:

- `GET /api/churches/:churchId/annexes/:annexId/services/:serviceId/offline`: manifiesto.
- `GET /api/churches/:churchId/annexes/:annexId/services/:serviceId/offline/:sha256`: recurso de ese culto y anexo.

Cada petición vuelve a comprobar los permisos. La respuesta es `no-store`; no se introduce la API en la caché del service worker. Un hash conocido no concede acceso. Los códigos incluyen `401` sin sesión, `403` por cuenta/anexo/permisos, `409` para recursos de una revisión que cambió, `400` para material inválido y `413` si se excede el presupuesto.

El manifiesto contiene:

- `version: 1`, `scope: {userId, churchId, annexId, serviceId}` y nombres institucionales de iglesia/anexo.
- `serviceRevision`, `assignmentRevision`, `annexRevision` y declaración `rights: {kind, credit}`.
- Metadatos `service` de Service 0.1 sin `items`.
- `resources` en orden, con `id`, `kind`, `sha256` y `bytes`; los adjuntos tienen clase `READING` y contenido `SCRIPTURE`.
- `totalBytes` y `sha256` del propio manifiesto, excluyendo ese último campo.

Los hashes son SHA-256 de JSON canónico: claves de objetos ordenadas, orden de arrays conservado y codificación UTF-8. El recurso es el elemento completo de Service 0.1. Los hashes detectan cambios/corrupción; no son credenciales ni un mecanismo de DRM.

## Descarga y recuperación

El índice local usa la tupla completa de cuenta, iglesia, anexo y culto. No comparte la clave de los diarios musicales. Hay una copia completa activa y una preparación parcial separada.

Se verifican el manifiesto y cada recurso antes de guardarlos. Una actualización reutiliza recursos iguales de una copia verificada del mismo alcance; una preparación interrumpida puede reanudarse tras reiniciar el navegador. Antes de promoverla se comprueba otra vez el manifiesto del servidor. La promoción usa una transacción de IndexedDB y una generación de preparación que impide a una operación anterior reemplazar la de otra pestaña.

Cancelar, perder la conexión, recibir un recurso corrupto, agotar la cuota o detectar otra revisión no reemplaza el paquete completo anterior. Los límites son 16 MiB de contenido por paquete, 50 registros por cuenta y 128 MiB para la base local de paquetes, contando las preparaciones. La interfaz muestra fecha, revisión, progreso y tamaño; no anuncia guardado si falla la persistencia.

La copia offline representa la última autorización comprobada. Sin red no se puede conocer una revocación posterior. Al recuperar la conexión se consulta nuevamente la sesión y se verifica el acceso; se retira la copia si el servidor lo rechaza. Mientras se identifica una sesión online no se muestra la copia de la cuenta anterior. Las respuestas tardías de sesión y perfil no sustituyen una identidad más reciente. Cerrar sesión o cambiar de cuenta cierra inmediatamente el acceso y elimina los paquetes/preparaciones de la cuenta anterior, conservando el diario musical pendiente. Un error de limpieza se informa.

## QA y publicación

- `npm run test:suite-api`: validadores y contrato del servidor.
- `sh suite-api/test/run-isolated.sh`: PostgreSQL 17 y API descartables, regresiones SQL, autorización, modos de autenticación y aislamiento.
- `npm run test:offline-service:isolated`: ejecutado desde Service con Worship como repositorio adyacente y ambos candidatos comprometidos. Empaqueta el núcleo real del cliente y registra su SHA y hash de fuente; exige que ese núcleo pruebe descarga interrumpida, reanudación y exportación contra API/PostgreSQL reales. No acepta una URL o base productiva.
- En Worship, `node apps/web/scripts/verify-offline-service.mjs` contra un build servido localmente en `127.0.0.1:5192`: Chromium, service worker e IndexedDB reales, reinicio offline, aislamiento, actualización interrumpida, exportación, revocación y logout. Su API es una fixture; no sustituye el gate anterior. CI publica el reporte y las capturas de esta prueba.

Orden de una eventual publicación: respaldo/restauración verificados, migración 013, API compatible y después Service/Worship Web. Mantener la autenticación nativa desactivada. La publicación requiere autorización independiente.

El rollback 013 solo procede mientras no existan datos de anexos; con datos se detiene con `55000`, para no borrar asignaciones ni retirar su protección. En ese caso se requiere una corrección hacia adelante revisada. Ningún procedimiento restaura automáticamente un backup sobre producción.

Este alcance no certifica el lector de paquetes instalado en Expo ni una nueva ejecución física de Presenter; se verifica su archivo de intercambio existente.
