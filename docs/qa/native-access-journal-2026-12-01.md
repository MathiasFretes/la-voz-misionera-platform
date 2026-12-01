# Revalidación persistente de paquetes nativos — 2026-12-01

Cliente funcional Worship `1c1620c56c36396524a0c3b09b69598e1907097b`; servidor/runner `f5b79eefffda2492092233792e4ff93f32b60fa1`. Gate real `41e6fa77-2d52-424b-8ab0-09cb12a78be4`: **12 grupos aprobados** en PostgreSQL 17/API aislados. [Procedencia y hashes](native-access-journal-2026-12-01/report.json), [resultados](native-access-journal-2026-12-01/results.json), [limpieza](native-access-journal-2026-12-01/cleanup.log).

## Corrección

Antes de consultar el manifiesto o preparar una descarga, el cliente confirma en disco una marca de comprobación pendiente. Esa marca pertenece al registro local del paquete, fuera del manifiesto y recursos firmados por hash. Las actualizaciones del core la conservan, incluida la promoción final. Solo una validación nueva completada por su propia operación puede retirarla; una respuesta anterior no puede retirar la marca de otra comprobación.

Si la API responde 401/403/404 y falla la retirada física, la marca permanece. Una instancia nueva no ofrece el paquete en su lista ni permite leerlo: devuelve 428/revalidación necesaria hasta una autorización nueva. El lector muestra ese estado sin presentar los archivos bloqueados como una descarga inexistente.

Si no se puede confirmar la marca inicial, el cliente no consulta la API y comunica el fallo de validación/almacenamiento. No se afirma haber registrado una revocación que todavía no se consultó. Ante un fallo de red ordinario que termina normalmente, se restaura el permiso offline anterior; si el proceso termina durante una comprobación, se requiere reconexión explícita. Esta elección conservadora evita recuperar como autorizado un resultado de acceso cuyo desenlace quedó incompleto.

## Pruebas

La suite móvil completa pasó **1.064 pruebas en 97 archivos**, incluidos 24 casos específicos del repositorio y de la marca persistente. TypeScript y paridad de idiomas aprobados. Los primeros fallos de regresión distinguieron el nuevo preflight de un fallo de borrado y corrigieron un harness de lectura que pausaba todas las lecturas posteriores; los resultados finales corresponden al código candidato corregido.

El gate real empleó el cliente de sesión, repositorio y transacciones actuales, con archivos Node reales en el contenedor y PostgreSQL/API nuevos. Se simuló el rechazo de escritura del tombstone después de recibir un 403 real por suspensión de membresía. La marca previa ya estaba confirmada: al reabrir las instancias de repositorio/almacenamiento, el paquete seguía bloqueado con 428. Después se permitió la limpieza y se verificó que no retirase el paquete de la otra cuenta. También pasaron interrupción/reanudación, exportación Service 0.1, actualización real de revisión y controles oficiales de permisos/nativo/web.

No es un reinicio físico de Android ni una avería real de su almacenamiento: la inyección de fallo se hace en el adaptador Node. No se vuelve a atribuir a este SHA la exportación o prueba física de candidatos anteriores.

## Preparación del dispositivo

Se reutilizó el harness de QA aislada del candidato histórico `3946aa2`, sin fusionar su PR. Ahora tiene fixtures de iglesia/anexo, canción, bosquejo y lectura autorizada, y una ruta directa al lector offline. Sus **20 pruebas de protección** y lint pasaron: origen/certificado limitado a QA, selección explícita del dispositivo, procedencia de APK, puertos internos, secretos efímeros y rechazo de configuración productiva. La compilación requiere una nueva sesión de QA activa.

El HONOR `AE6RUT4C25003519` apareció como `device`/ELP-NX9 al comenzar, pero desapareció antes de iniciar la compilación e instalación. Se pidió reconectarlo. No se inició el gate físico ni se instaló APK de esta revisión; no se mantienen recursos de QA esperando indefinidamente al teléfono.

El proyecto Compose de este ensayo terminó; se verificó que no quedan sus contenedores/redes, alias de imagen ni directorio temporal. Producción, main y PR permanecen sin cambios. Siguen pendientes TLS/Keystore, archivos Expo, navegación, compartir y reinicio físico de la versión actual en el dispositivo.
