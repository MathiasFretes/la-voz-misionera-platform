# Fase 2 — versiones institucionales de arreglos

Estado: candidato de API/PostgreSQL, sin fusión ni despliegue. La migración 014 se aplicó únicamente a bases QA desechables. La fase 2 completa y sus interfaces Web/Expo no están cerradas por este informe.

## Modelo y contrato

`private.song_arrangements` identifica un arreglo de una canción publicada dentro de una iglesia/anexo. `song_arrangement_versions` conserva documentos inmutables, con nombre, género, preparación (`new`, `rehearsed`, `assembled`), enlaces HTTPS y snapshot musical Service 0.1. Cada guardado añade una revisión; no sustituye versiones anteriores. El tono y el orden de cada aparición siguen separados del catálogo.

`save_worship_arrangements` recibe una lista ordenada de `{ arrangementId, revision, key }`. Resuelve esas versiones dentro del anexo asignado al culto, transpone raíz/bajo y guarda una propuesta musical autocontenida. Se permite repetir una canción con versiones y tonos independientes. La procedencia de cada aparición se conserva fuera del contrato 0.1, en `worship_arrangement_occurrences`, sin añadir campos incompatibles a Presenter.

Publicar una nueva versión no actualiza propuestas ni cultos previamente aprobados. Incorporar una propuesta sigue siendo una decisión explícita en Service. Se conservan los elementos manuales y el control de revisiones del intercambio existente.

## Permisos e integridad

- Administración global o responsables de planificación con membresía activa en el anexo pueden guardar arreglos; los músicos asignados pueden consultarlos y preparar propuestas. Un músico común no modifica el arreglo institucional.
- La API y PostgreSQL conservan los controles de cuenta, iglesia/anexo y revocación. Las tablas nuevas y los auxiliares privados no tienen acceso directo para los roles de aplicación.
- Revisiones esperadas y UUID idempotentes son obligatorios. El mismo UUID con otro contenido responde conflicto; los reintentos no duplican versiones ni procedencia.
- Auditoría, nueva versión, cabecera y resultado de operación se confirman en una transacción. Un error de auditoría revierte todo.
- Las versiones y la procedencia no se borran ni editan. La anonimización del autor al eliminar una cuenta conserva el contenido institucional.
- La reversión de 014 funciona únicamente si la capacidad está vacía. Con datos, se detiene con `55000` conservando historial; requiere una migración hacia adelante. No restaura respaldos sobre producción ni descarta escrituras.

## Validación ejecutada

1. PostgreSQL 17 aislado, sin red, puertos ni volúmenes persistentes: instalación, regresión SQL, reversión vacía, reaplicación, segunda regresión y rechazo de reversión poblada. Historial y procedencia permanecieron intactos.
2. La regresión SQL comprobó versiones independientes de una canción repetida, tonos G/A, raíz/bajo, letras intactas, secciones y offsets UTF-16, extensiones `6/9`, estado de preparación, enlaces, permisos, revocación, reintentos, historial inmutable y fallo de auditoría.
3. Suite oficial completa en su proyecto Docker independiente: API sin flag nativo, explícitamente desactivada y activada solo en QA; identidad, sesiones web, permisos y revocación; ocho verificaciones offline previas y nueva integración HTTP de arreglos.
4. La integración HTTP publicó una canción, creó un arreglo, consultó catálogo/historial por anexo, preparó dos apariciones con tonos distintos, incorporó la propuesta en Service y preservó el elemento manual. Dos peticiones concurrentes con la misma revisión produjeron exactamente `200` y `409`. La revocación rechazó consultas y reintentos posteriores.
5. Las 21 pruebas unitarias existentes de la suite API y las 60 pruebas de Service pasaron; formato y lint también. Las nuevas regresiones SQL y HTTP están incluidas en el runner oficial y el workflow; no se afirma un resultado de GitHub Actions para una rama sin PR.

El primer ensayo HTTP se detuvo por un `GET` del montaje de prueba a una ruta individual que admite escritura. Se corrigió el ensayo para leer la lista existente de cultos, sin alterar la API, y se repitió desde cero. La segunda ejecución y la repetición final completa pasaron. El registro inicial se conserva.

Los contenedores, redes y secretos de los ensayos oficiales se retiraron al finalizar. No se modificaron contenedores productivos ni entornos QA anteriores ajenos a este ensayo. Evidencia local: `D:/lvm-qa/arrangements-20261130/` (`qa-final.log`, `all-final.log`, `official-qa-first.log`, `api-unit.log`).

## Próximo recorrido

La administración de catálogo/edición/historial en Service ya tiene un [gate posterior de navegador/PostgreSQL reales](arrangements-browser-postgres-2026-11-30.md). Falta conectar la selección de versiones en Worship Web y Expo, y probarla con estas RPC en QA. Mantener las colas de operaciones y los borradores por cuenta/anexo, conservar conflictos y no sustituir silenciosamente una versión seleccionada por la cabecera actual. La importación masiva, los filtros y la paridad restante de la fase 2 siguen abiertos. La prueba física de Expo continúa aplazada por decisión del propietario.
