# Paquete de culto sin conexión — QA del 30 de noviembre de 2026

Resultado: candidato aprobado en QA para Service y Worship Web. No se fusionaron PR, no se aplicó la migración 013 en producción y no se modificaron sus servicios ni la autenticación nativa.

## Procedencia

- Service/API probado: `70a9b21febbf57d80f11d43efd374a2aa2d1c023`.
- Worship probado: `d8cfaf127d7ccd5cd309c17c2c0747c56849363d`.
- SHA-256 del núcleo `packages/core/src/setlists/servicePackages.ts`: `fb36a1faf8ba8a53a18dac72f20df04f08df516dd0bd3971620fa1765cfe52d4`.
- Ejecución conjunta: `08a0ca8a-bf54-4ffd-ac43-1cd1e97722c6`.
- Los commits documentales posteriores conservan estos árboles de código. [Contrato de la implementación](../../contracts/offline-service-1.md).

## Alcance implementado

Service permite administrar anexos y sus membresías, asignar explícitamente un culto a un anexo y adjuntar lecturas institucionales autorizadas con referencia, versión, fuente y texto. El paquete conserva canciones, acordes, bosquejos, Escrituras y anuncios en el orden del culto. Las referencias estructuradas `[[biblia:Juan 3]]` deben tener su lectura adjunta o incluida como Escritura; no hay descarga automática de traducciones ni reconocimiento de citas en prosa libre.

Worship Web descarga recursos verificados con SHA-256 y tamaño, conserva una versión utilizable durante las actualizaciones y recupera las descargas interrumpidas. IndexedDB separa cuenta, iglesia, anexo y culto. La recuperación de sesión y las respuestas tardías no muestran contenido de otra cuenta. La revocación comprobada al volver a estar conectado elimina el paquete; un dispositivo completamente desconectado no puede conocer una revocación remota. El cierre de sesión elimina estos paquetes sin eliminar el diario musical independiente.

La exportación sin conexión mantiene Service Contract 0.1 y el orden original; excluye las lecturas suplementarias de referencia y los metadatos internos del paquete. Los cultos históricos sin anexo siguen con su acceso anterior, pero necesitan asignación explícita para descargar un paquete.

## Pruebas ejecutadas

| Comprobación                            | Resultado                                           |
| --------------------------------------- | --------------------------------------------------- |
| Worship: `npm test -- --run`            | 594 pruebas, 100 archivos, aprobadas                |
| Service: pruebas Vitest                 | 60 pruebas, 15 archivos, aprobadas                  |
| API: `npm run test:suite-api`           | 21 pruebas aprobadas                                |
| Lint, paridad i18n, tipos y builds web  | Aprobados                                           |
| Exportaciones Expo Android e iOS        | Aprobadas; no equivalen a instalación física        |
| Navegador Service, build de QA          | 3 escrituras administrativas esperadas, sin errores |
| Navegador Worship, bundle compilado     | 10 recorridos aprobados, sin errores                |
| API/PostgreSQL y núcleo real de Worship | 9 grupos aprobados                                  |

`npm run test:offline-service:isolated` archivó los dos candidatos limpios, compiló el núcleo real de Worship y ejecutó la API contra PostgreSQL 17 en un proyecto Docker temporal. No usó bases, volúmenes ni credenciales productivas. La prueba conjunta comprobó interrupción, reanudación, integridad y exportación validada por el validador oficial Service 0.1, comparada con el culto original.

También pasaron las integraciones oficiales en los tres modos de autenticación nativa, aislamiento de iglesias, revocaciones y las regresiones SQL existentes. Se probó aplicar, retirar y reaplicar la migración 013 sin datos dependientes, y rechazar su retirada cuando ya existen asignaciones. Los endpoints antiguos de planificación e intercambio no eluden el aislamiento por anexo; se comprobaron 401, 403, conflictos de revisión y acceso SQL directo denegado.

Las pruebas de interfaz usan una API fixture y almacenamiento real del navegador; las comprobaciones de autorización y PostgreSQL corresponden a la ejecución aislada separada. No deben confundirse ambas fuentes. El navegador se cerró y reabrió sin red para recuperar el paquete real en IndexedDB. También se verificaron cambio de anexo, cambio de cuenta, cierre de sesión, reanudación y revocación al reconectar. Se inspeccionaron anchos de 390 y 1440 px sin desbordamiento horizontal.

## Evidencia y limpieza

Los [resultados conservados](offline-service-2026-11-30/postgresql-report.json), [salida de integración](offline-service-2026-11-30/postgresql-results.txt), [recorridos de Worship](offline-service-2026-11-30/worship-browser-report.json) y [recorrido de Service](offline-service-2026-11-30/service-browser-report.json) contienen exclusivamente datos de QA. Las capturas móviles y sus [checksums](offline-service-2026-11-30/SHA256SUMS.txt) acompañan el informe. No se publican perfiles de navegador ni secretos.

El runner confirmó la eliminación de su directorio temporal. Una comprobación posterior de solo lectura con filtros exactos de la etiqueta `com.docker.compose.project=lvm-suite-lvm-suite-integrationasbaas` no encontró contenedores, redes ni volúmenes de esa ejecución. Las imágenes de compilación pueden permanecer en caché. Los perfiles locales de Chromium de QA se conservan; una limpieza de perfil fue rechazada por la revisión automática y no se ejecutó.

## Límites y publicación

Esta entrega incorpora el lector de paquetes en Web y su exportación compatible, no un nuevo lector instalado de Expo ni una nueva certificación física de Presenter. No certifica textos bíblicos externos ni derechos de terceros. Los rótulos nuevos tienen español e inglés; coreano y turco conservan textos pendientes de revisión humana.

Los PR deben permanecer en borrador y el CI remoto debe evaluarse sobre sus HEAD publicados. La futura publicación requiere autorización independiente, respaldo/restauración y el orden migración 013 → API compatible → interfaces. No habilitar autenticación nativa como parte de esta entrega. La retirada de la migración con datos dependientes está deliberadamente bloqueada para preservar información; no restaurar un respaldo sobre escrituras posteriores como rollback automático.
