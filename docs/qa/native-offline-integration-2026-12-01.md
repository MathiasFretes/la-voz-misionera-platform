# Cliente nativo de paquetes con API y PostgreSQL reales — 2026-12-01

Actualización posterior: [marca persistente y bloqueo tras fallo de borrado](native-access-journal-2026-12-01.md), probado con un nuevo candidato y gate. Los límites de esta revisión anterior conservan su alcance histórico.

Gate `934d5a95-b152-457a-b801-c24fde95b1cf`: **12 grupos aprobados**. Service/runner `3ba7996cb6fc0de1046b199f11dcd7d7c3730e09`; cliente Worship `aad0cf99f29970197af55c9c4ea26143a3e7c064` (implementación funcional hasta `5edfb8ddf`). Evidencias y hashes de fuentes en [el directorio del gate](native-offline-integration-2026-12-01/report.json).

## Qué se ejecutó

`node scripts/run-offline-service-isolated.mjs` empaqueta los clientes actuales de core y Expo, exige candidatos comprometidos en Git y ejecuta la integración oficial en un proyecto Compose nuevo. PostgreSQL 17 usa tmpfs, sin puertos host ni montajes de datos productivos; API nativa optativa solamente en `api-on` dentro de la red interna. Los modos predeterminado y explícitamente desactivado también ejecutan la integración oficial. No se configuró ni accedió a una base productiva.

El gate agrega el cliente real `createNativeServicePackages`, el motor de transacciones `createPackageFileStorage`, `createDeviceBackend` y el adaptador estructurado de lectura. Las escrituras/renombrados/lecturas de paquete se ejecutan con archivos reales de Node en el contenedor, no con un Map de contenido. Las credenciales de dispositivo se inyectan en memoria aparte y se comprueba que no aparezcan en los archivos.

Resultados específicos:

- Login nativo real de las dos cuentas del fixture mediante la API y PostgreSQL.
- Interrupción durante recursos, paquete incompleto no legible y reanudación sin repetir recursos ya confirmados.
- Reapertura de las instancias del repositorio/almacenamiento sin red, conservando el paquete exacto. Esto no es un reinicio físico de Android ni del proceso de la app.
- Canción, bosquejo, lectura institucional y capítulo complementario recuperados y verificados por SHA-256/tamaño.
- Adaptación de la canción sin convertir su letra a ChordPro; exportación Service 0.1 idéntica al servicio esperado y aceptada por el validador de Presenter. No se volvió a abrir Electron en este gate.
- Dos cuentas con anexos distintos: lectura local ajena bloqueada, consulta de otro anexo rechazada por API y paquetes propios separados.
- Token nativo emitido por API habilitada rechazado al utilizarlo en la API con flag ausente.
- Revisión de servicio real actualizada en PostgreSQL: snapshot viejo conservado hasta refresco explícito y promoción de la nueva revisión completa.
- Suspensión real de membresía: manifiesto/recurso rechazados, paquete retirado del cliente y credencial inyectada eliminada al cerrar sesión. La limpieza de A conserva el paquete real de B.

También pasaron los controles oficiales de identidad/iglesias, permisos y revisión, los modos nativos/web y la integración HTTP/SQL de arreglos. El módulo adicional de cliente Worship de arreglos indica SKIP porque este runner no suministra ese bundle; no se cuenta como aprobado por esta ejecución.

## Fallo anterior y limpieza

El ensayo `f5b46d00-66ef-4d53-bc92-089f6676f148` se detuvo en login: el mapper devolvía un Response con URL `http://api-on:4318`, diferente del origen HTTPS lógico configurado, y el cliente lo rechazó correctamente. Se corrigió solamente el mapper: destino interno fijo, redirecciones rechazadas y Response reconstruido después de verificar su origen. No se relajó el guard del cliente. Se conserva [el resumen detenido](native-offline-integration-2026-12-01/stopped-summary.json).

La repetición creó otro clúster. Se verificó después que ambos proyectos exactos carecían de contenedores y redes; se eliminaron sus alias de imagen QA y sus directorios temporales. Los secretos efímeros se retiraron mediante el trap del runner, que finalizó con código 0. Ver [limpieza](native-offline-integration-2026-12-01/cleanup.log) y [resultados](native-offline-integration-2026-12-01/results.json).

Lint de los scripts modificados, formato y comprobación sintáctica aprobados. No se ejecutó GitHub Actions sobre esta revisión ni se abrió un PR.

## Límites de aceptación

La conexión del cliente usa un mapper Node de origen HTTPS lógico a HTTP interno fijo. **No certifica TLS, confianza de certificados, SecureStore/Keystore ni expo-file-system de Android/iOS.** Tampoco renderiza las pantallas RN o el diálogo nativo de compartir. La prueba física sigue aplazada y requiere un build actual y QA HTTPS activa.

La contingencia de denegación cuando falla el borrado físico y luego termina el proceso sigue fuera del alcance de este gate; las regresiones headless cubren la instancia viva. No se da por cerrado ese caso ni la fase 1 completa.

No se fusionó ningún PR, no se modificó main y no se desplegó ni habilitó autenticación nativa en producción.
