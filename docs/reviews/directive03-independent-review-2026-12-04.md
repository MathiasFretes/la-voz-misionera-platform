# Directiva 03 — revisión independiente de código y seguridad

Fecha: 4 de diciembre de 2026. Revisión asistida por dos agentes separados del implementador, con acceso solo de lectura. No es una auditoría externa ni una certificación física. El HONOR y Q01 permanecen pausados.

## Candidatos examinados y trazabilidad

- Service congelado: `10013673a57317c5096a0419d2f3d976893a2438`; base `406fa3f1dbfe174b8fa7b25eed028f21245a7cfc`.
- Worship congelado: `0a551d938c589e6eb390bbf9a1ca9025bb54a8a3`; base `3dc0845a7b6456f57e3576b3e9b4ccd9e2f211d9`.
- Revisión de código: agente `independent_code_review`; seguridad: `independent_security_review`. Ninguno editó fuentes ni contactó el VPS.

Se verificaron por historial los ancestros de Service #24/#25/#26 y Worship #6. El revisor de código comparó 22 archivos QA Android/HONOR de #26 por identificador de blob: idénticos en el candidato. Las migraciones anteriores, incluidas 012/013, y `native-session.mjs` conservan sus bytes contra main; 014 se añade como candidata con rollback protegido. Los CI de los dos HEAD congelados fueron consultados directamente: 3/3 y 4/4.

## Hallazgos nuevos

### S01 / Q16 — P1: cuenta del comando distinta de la sesión

El proxy genérico de `suite-api/server.mjs` ignoraba `X-LVM-Account`, aunque las rutas de planificación sí lo verificaban. Un comando capturado para A podía ejecutarse y auditarse con la sesión de B si B también tenía autorización para el ámbito. No era una elevación anónima de privilegios: PostgreSQL aplicaba los permisos de B.

El revisor reprodujo el defecto extrayendo el dispatcher del SHA congelado y ejecutándolo en `node:vm` con autenticación/upstream sintéticos. Comprobó la ausencia del guard antes del proxy, sin afirmar una escritura PostgreSQL.

La corrección forward añade `assertAccountBinding` antes de firmar credenciales o reenviar: 401 sin sesión, 403 con cuenta discordante y compatibilidad con clientes sin encabezado. El revisor ejecutó 3 pruebas unitarias y 6 escenarios de dispatcher: los rechazos no contactan upstream; las llamadas legítimas y anónimas históricas sin encabezado conservan su ruta. La prueba real añadida usa dos cuentas autorizadas y exige 403 para catálogo/escritura, cero propuestas creadas y funcionamiento legítimo posterior. Su resultado final se registra en el informe de Directiva 03 y en CI, no se presume por esta revisión estática.

### C01 — P2: nombre versionado no canónico

`restorePlan` preservaba el nombre de una propuesta anterior; SQL014 deriva el nombre versionado del contexto actual de Service. La comparación completa del ACK podía dejar permanentemente una operación pendiente aunque el servidor ya la hubiera guardado.

Reproducción independiente: repositorio real con contexto actual y nombre anterior, más una respuesta con la forma SQL. Corrección forward: normalizar solo el nombre de la operación versionada y reconocer diarios pendientes antiguos con el contexto capturado antes del envío. No se altera el borrador ni se reemplazan generaciones posteriores. El protocolo/API y SQL014 no cambian.

### C02 — P2: límite de línea incompatible

El cliente admitía 10.000 unidades UTF-16 sin comprobar el límite SQL de 5.000 caracteres después de `btrim`. Una línea ASCII de 5.001 caracteres era aceptada localmente y rechazada por SQL014.

La corrección cuenta puntos de código tras retirar espacios U+0020, conservando los offsets UTF-16 de acordes y el límite bruto preexistente. Pruebas de 5.000/5.001 ASCII, 5.000 caracteres astrales, espacios y tabuladores finales. El límite bruto UTF-16 sigue siendo una restricción adicional conservadora: no se promete equivalencia para toda cadena que SQL pudiera admitir.

## Segunda pasada y alcance de aprobación

El revisor de código ejecutó 56 pruebas enfocadas en cuatro archivos sobre los cambios forward: aprobadas. Confirmó que los cambios no sobrescriben borradores, no alteran SQL ni relajan el ACK musical. Detectó además que el bundle de CI omitía `arrangementPicker.ts`; se incorporó su exportación y se verificó localmente que existen las cuatro funciones utilizadas por el gate.

La revisión de seguridad no encontró otro P0/P1 demostrado en el alcance examinado. Verificó opt-in nativo exacto, revocación, ámbito, UUID ligados a actor/solicitud, diario, historial y ausencia de credenciales en paquetes; 16 aserciones independientes sobre el parser nativo congelado pasaron. Esas comprobaciones no certifican toda la plataforma.

Los candidatos congelados **no son la propuesta final recomendada**: conservan S01/C01/C02. Las correcciones se encuentran en ramas nuevas `claude/w2-integration-review-contracts-20261204`. Antes de recomendar su integración se exige CI sobre sus HEAD exactos y el gate emparejado contra API/PostgreSQL. El informe final identifica esos SHA y resultados.

Q03 puede cerrarse para la propuesta reconciliada, sin modificar la condición del PR25 original. Q04 puede cerrarse para los HEAD con CI bloqueante realmente ejecutado. Q05 sigue condicionado a reconciliar e integrar documentación/inventario; no autoriza cambios productivos. Q06 acredita su parte de revisión de código, pero permanece abierto para la revisión independiente de la evidencia física nueva, que no existe mientras Q01 está pausado.
