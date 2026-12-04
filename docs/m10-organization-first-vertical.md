# M10 — preparación de la primera vertical de Organización

Fecha: 4 de diciembre de 2026. Rama exclusiva de preparación; no crea tablas, rutas ni permisos efectivos. Q01 permanece pausado. Este diseño no depende de Android, de activar la autenticación nativa ni de aplicar 014 en producción.

## Inventario previo: qué existe y debe reutilizarse

| Componente existente                | Fuente                                                       | Reutilización / límite                                                                                           |
| ----------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Cuenta, credenciales y sesiones     | `001_baseline.sql`, `server.mjs`, `SuiteAuth.tsx`            | `public.users.id` identifica la cuenta; no crear otro login ni copiar contraseñas/tokens                         |
| Iglesias y membresía                | `008_church_identity.sql`, `ChurchAdministration.tsx`        | Estado, rol, revisión y auditoría ya existen; pertenecer a un equipo no modifica el rol global ni la membresía   |
| Directorio global privado           | `009_account_directory.sql`                                  | Solo administración global; M10 no expone correos globales a un líder de iglesia                                 |
| Consulta de miembros autorizada     | `list_church_memberships`, `churchRepository.ts`             | Reutilizar IDs y nombres; los miembros comunes no adquieren permiso de enumerar personas                         |
| Anexos y pertenencia                | `013_offline_service_annexes.sql`, `AnnexAdministration.tsx` | Mantener FK compuesta `(church_id, annex_id)` y comprobar estados activos en cada petición                       |
| Planificación y preparación musical | `010_church_planning.sql`, `011_worship_exchange.sql`        | Consumidores separados: asignar un equipo no concede automáticamente permiso de editar un culto                  |
| Ministerios editoriales públicos    | `004_public_site.sql`, CMS                                   | Son contenido publicado, no una autoridad de permisos ni el organigrama privado; no usar sus IDs como membresías |
| Auditoría de identidad              | `private.identity_audit`                                     | Conservar patrón de actor, antes/después y transacción; decidir extensión de categorías antes de migrar          |

Actualmente no hay entidades privadas completas de equipo/ministerio organizacional ni directorio de personas sin cuenta. Una tarjeta del CMS no implementa esas entidades.

## Vertical propuesta: equipo de servicio de un ministerio en un anexo

Un administrador autorizado elige iglesia y anexo, crea un ministerio organizacional y un equipo, asigna dos miembros existentes y un responsable, consulta la composición y archiva el equipo. Incluye personas mediante sus membresías existentes; no crea cuentas ni importa datos personales. La administración vive en Service.

El alcance inicial cubre un ministerio y sus equipos por anexo. Personas sin cuenta, domicilios, menores, contactos privados, calendarios de disponibilidad, invitaciones, notificaciones y sincronización offline quedan fuera de esta primera entrega. Su ausencia debe figurar como pendiente de M10.

## Modelo mínimo propuesto, todavía no migrado

- `organization_ministries`: iglesia, anexo, nombre, estado, revisión. Claves compuestas preservan pertenencia a iglesia/anexo.
- `organization_teams`: iglesia, anexo, ministerio, nombre, estado, revisión; FK compuesta al ministerio del mismo ámbito.
- `organization_team_members`: equipo, `user_id` de una membresía existente, función de equipo (`member`/`responsible`), estado y revisión. La función de equipo no es un rol de identidad.
- Auditoría transaccional y operación UUID ligada a actor/ámbito/solicitud. Archivar en lugar de borrar historial. No escribir estas entidades desde el CMS.

Una futura migración 015 sería independiente de 014 y deberá tener rollback protegido por presencia de datos. No se reserva ese número ni se añade el archivo en esta preparación: debe comprobarse el inventario de migraciones al implementar.

## Política propuesta para revisar antes de implementar

| Actor                                  | Consultar                                                    | Crear/editar/asignar                                                     |
| -------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Administrador global                   | Ámbitos autorizados por política global                      | Sí, con validación completa del ámbito                                   |
| Administrador activo de iglesia        | Solo su iglesia y los anexos que la política autorice        | Sí dentro del ámbito; no eleva roles de identidad                        |
| Responsable de iglesia                 | Consulta del directorio que ya permite identidad             | Primera entrega sin escrituras nuevas hasta acordar delegación explícita |
| Miembro/consulta                       | Solo su propia asignación mínima, si se aprueba ese endpoint | No                                                                       |
| Sesión revocada o membresía suspendida | No                                                           | No                                                                       |

La decisión sobre si un administrador de iglesia puede administrar un anexo sin pertenencia explícita debe acordarse: planificación 013 exige pertenencia de anexo para usuarios no globales y no debe ensancharse accidentalmente desde Organización. Propuesta conservadora: exigir ambas pertenencias activas en esta vertical.

Cada RPC debe revalidar cuenta, iglesia, anexo y membresía al leer y escribir. Reutilizar el guard de cuenta de la API; no confiar en roles enviados por el cliente. No otorgar acceso directo a tablas privadas. Un responsable de equipo nunca puede nombrarse administrador de iglesia.

## Datos sintéticos y criterios de la futura entrega

Fixture propuesta: iglesias A/B; anexos A1/A2/B1; administrador global G; administrador de A C; responsables L; miembros U/V en A1; miembro X en B1. Un ministerio «Música QA» y equipo «Ensayo QA» solo en A1. Todos los identificadores de pruebas serán UUID aleatorios y los correos usarán `example.com`.

El gate de implementación debe probar contra API/PostgreSQL desechables:

1. Crear ministerio/equipo y asignar U/V sin crear usuarios, credenciales ni membresías nuevas.
2. Comprobar composición y responsable con revisiones confirmadas; reintento del mismo UUID no duplica filas/auditoría.
3. Rechazar iglesia B, anexo A2 no autorizado y un equipo vinculado a un ministerio de otro ámbito, incluso con IDs válidos.
4. Rechazar una asignación a usuario sin membresía activa en iglesia y anexo.
5. Suspender membresía durante la sesión y rechazar lectura/escritura posterior inmediatamente.
6. Cambiar de cuenta mientras una petición está pendiente: no ejecutar ni persistir bajo la cuenta nueva.
7. Dos ediciones con la misma revisión producen un éxito y un 409; conservar el formulario y ofrecer resolución explícita.
8. Un fallo de auditoría revierte la escritura; comprobar ausencia de publicación parcial y conservación de historial al archivar.
9. No listar correos globales ni campos personales ajenos; verificar la matriz de permisos por endpoint.
10. Repetir los contratos musicales de Service/Worship sin cambiar sus rutas, estados, UUID ni revisiones.

## Compatibilidad y decisión de inicio

La vertical puede implementarse en una rama nueva después de acordar esta política y el contrato de lectura/escritura. Requiere una migración nueva únicamente en QA y componentes de Service; no requiere modificar Worship ni Presenter. Antes de cualquier despliegue se necesita autorización independiente, respaldo/restauración y revisión del efecto sobre persistencia. Esta preparación no aumenta requisitos Aceptados ni declara M10 implementado.
