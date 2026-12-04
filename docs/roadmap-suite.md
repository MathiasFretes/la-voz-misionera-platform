# Roadmap de La Voz Misionera

**Actualizado:** 2026-12-04 · **Alcance:** LVM Service, LVM Worship, LVM Presenter, LVM Web Pública y LVM Mobile.

## Continuación vigente — Directiva 03, 4 de diciembre de 2026

Punto de referencia aprobado: 144 requisitos, 11 Aceptados, 41 Integrados, 22 Verificados, 34 Implementados, 36 Pendientes; madurez ordinal 42,5 %. El [corte de Directiva 02](reviews/w2-directive02-2026-12-02.md) conserva las dos transiciones verificadas. Q01 permanece pausado por el propietario: no se solicita dispositivo ni build Android y no se concatena evidencia histórica para aceptar el recorrido nuevo.

La [revisión independiente de código y seguridad](reviews/directive03-independent-review-2026-12-04.md) encontró tres defectos concretos en los candidatos congelados. Se corrigen en ramas separadas de contratos; los HEAD finales, CI, compatibilidad y disposición de hallazgos figuran en el [informe de Directiva 03](reviews/directive03-2026-12-04.md). La [primera vertical propuesta de M10](m10-organization-first-vertical.md) reutiliza cuentas, membresías y anexos: es preparación, no un módulo ya implementado.

El último registro productivo sigue siendo el de la auditoría del 2/12: Service/API `406fa3f1`, Worship `3dc0845a`, Web Pública `3d4c9b19`, migraciones 012/013 y autenticación nativa desactivada. Esta continuación no consulta ni modifica el VPS; esas versiones se etiquetan como último registro, no como una inspección operativa nueva. Migración 014, fusiones y despliegues requieren autorización independiente.

## Línea base histórica del 2 de diciembre de 2026

La [auditoría maestra verificable](audit-2026-12-02/README.md) es el índice de estado actual. Sustituye los estados operativos anteriores que siguen como historia fechada: Service/API 406fa3f1 y Worship 3dc0845a están publicados con 012/013; Web Pública 3d4c9b19. La migración 014 es candidata de QA y la autenticación nativa permanece desactivada. Service #24/#25/#26 y Worship #6 siguen en borrador; #25 tiene conflictos y #6 tiene un check fallido. Los lectores y el editor nativos tienen evidencias físicas distintas, con revisión independiente pendiente; no cerrar fase 1/M9/W2 por concatenarlas.

Registro inicial: 144 tickets, 11 Aceptados (7.6%), 41 Integrados, 20 Verificados, 36 Implementados y 36 Pendientes. Índice ordinal estimativo 42.2%, sin pesos de esfuerzo aprobados; delta/velocidad históricos N/D. [Método y matriz](audit-2026-12-02/roadmap-maestro.md). P0 demostrados: 0, P1 abiertos: 10; [hallazgos y cierre](audit-2026-12-02/calidad.md).

Prioridad: descargar → primer editor offline → reconexión/409 → Service → Presenter sobre un candidato único, después identidad/organización y CMS/API pública. No hay autorización de fusiones, publicación ni activación nativa por este documento.

## Historia: consolidación y revisión del 24 de noviembre

La fase actual es **ecosistema conectado (M9–M14)**. M7 y M8 conservan su cierre histórico; no se declara cerrada la adopción nativa, la organización ni el CMS completo.

Service [#19](https://github.com/MathiasFretes/la-voz-misionera-platform/pull/19) y Worship [#4](https://github.com/MathiasFretes/lvm-worship/pull/4) están fusionados mediante merge commits en sus respectivos `main`: `097508bdf4ec8d59cb5c0c9d78af5e07f2ae38d8` y `cf6c3bf0132d10b01ae02d908d3397497331a7a4`. Sus verificaciones posteriores a la integración fueron aprobadas. B1–B5 y G1/G2 permanecen cerrados; solo una regresión demostrada justificaría reabrirlos.

**Integración en GitHub no equivale a despliegue.** El último registro operativo conserva Worship `7364f3ee8ae15ca2b4fb919cdc0c1e57951fd18e` en el VPS. Esta actualización documental no vuelve a inspeccionar producción ni acredita la aplicación allí de la migración 012. La publicación coordinada requiere autorización independiente, respaldo y restauración comprobados, orden de migraciones y rollback.

Presenter [#13](https://github.com/MathiasFretes/lvm-presenter/pull/13) y Mobile [#17](https://github.com/MathiasFretes/lvm-mobile/pull/17) se integraron en ese orden mediante merge commits, conservando los candidatos autorizados `107d18ed8eb792c8fea6329044dd850ba3385609` y `57288cf0f03a6a962e2bb4b8a11c856c0c7393bd`. Presenter main quedó en `fb2ce69cd650839223fb41ee421fdb9afbebe691`, con CI completo aprobado antes de fusionar Mobile. Mobile main quedó en `cfa37a539d7622e48c3acba02b0e885c7b089f0f`, con sus cinco checks posteriores aprobados. La [evidencia de integración M14E](remote-integration-review-2026-11-24.md) identifica workflows, SHA, pruebas y límites.

El gate físico M14E.3 pasó en el HONOR ELP-NX9 / Android 16 autorizado y la LAN Wi-Fi ensayada: QR, navegación, blackout, interrupción de transporte, nuevo emparejamiento manteniendo la salida en negro y restauración explícita. El APK proviene del SHA exacto de Mobile y fue archivado con manifiestos y checksums. Esto no certifica Samsung A12, todas las redes, clic manual de aprobación en escritorio, instalador firmado ni salida física NDI/proyector; no incorpora reconexión automática.

La consolidación original está **completada: 5 de 5 PR integrados**, incluido Mobile #11. La identidad oficial blanco sobre círculo dorado también quedó integrada mediante los siete PR autorizados, con merge commits y CI posterior aprobado en cada paso.

| Producto            | Main tras la integración                   | CI posterior                        |
| ------------------- | ------------------------------------------ | ----------------------------------- |
| Service #22         | `238ff5c91a29fa5df4ff24f8323f4ec3e1ff49ba` | 3/3                                 |
| Worship #5          | `71850c7f5e0037c928202a503d511e53a70d57f4` | 4/4                                 |
| Presenter #14       | `4527819e0d0791fced6acdf487460cccae91d694` | 1/1                                 |
| Web Pública #3 y #4 | `3d4c9b19ddd536334678f1df094dc894b04a91dc` | 1/1 en cada main intermedio y final |
| Mobile #11 y #18    | `995a4e61219b26926e9980c492f0573efa609bde` | 5/5 en cada main intermedio y final |

Web #4 cambió su base a main después de integrar #3; se comprobó que conservaba sus 31 archivos de identidad y se repitió CI antes del merge. Mobile #11 aporta únicamente dos documentos históricos y no sustituye recursos institucionales. La referencia a estos SHA registra esta entrega; no impide futuros commits documentales.

La [prueba física de identidad](https://github.com/MathiasFretes/lvm-mobile/blob/e1deaaff70750190e49442bfff96c27fb0fe3a21/docs/qa/brand-device-2026-11-24.md) pasó en HONOR ELP-NX9 / Android 16: icono, apertura desde el launcher, arranque en frío, cinco pestañas y temas claro, oscuro y automático. El candidato `f4f1c157` conserva el mismo código de aplicación en el main final, que añade únicamente los dos documentos de #11. Esta prueba de apariencia no repite ni sustituye el gate funcional Remote anterior; tampoco certifica Expo, otros dispositivos o distribución firmada.

La suite comparte el SVG institucional aprobado y los mismos valores de tokens. M14A.2 queda integrado en ese alcance. La variante histórica Android solo se rescata por archivo si existe valor exclusivo; no se fusiona indiscriminadamente. La protección o eliminación de ramas, distribución y producción mantienen gates separados. La [restauración aislada del respaldo del 24 de noviembre](backup-restore-2026-11-24.md) fue satisfactoria. Antes de publicar deberá tomarse y validarse un respaldo nuevo; la migración 012 y el despliegue siguen pendientes de autorización.

## Despliegue del 20 de noviembre

Por instrucción del usuario, el VPS compartido usa Docker y una base PostgreSQL nueva, sin importar datos de Supabase. La raíz de `srv2137598.hstgr.cloud` reutiliza las 18 pantallas públicas de V0, `/app` abre Worship y `/service/` aloja Service. **Service es el panel administrativo de la suite**: gestiona cuentas/roles y recibe las solicitudes de los formularios públicos. La API compartida está en `suite-api/`; Worship consume esa API y su anterior ruta `/admin` redirige a Service. La fuente V0 original quedó intacta.

HTTPS, RLS, aislamiento de canciones/repertorios, activación de propietario, cookies HttpOnly, restauración de backups y el flujo formulario público → bandeja Service se comprobaron contra el VPS. Esto no cierra M9/W2/W3: faltan adopción integral de capacidades por iglesia, sincronización completa/offline de repertorios y migración de clientes nativos; la planificación Service 0.1 ya persiste por iglesia en PostgreSQL con diario local y conserva sus handoffs existentes. La edición editorial completa, email/OAuth y pagos tampoco se dan por terminados. Los gates que siguen conservan su alcance.

Este documento es el índice canónico del avance de la suite. Los documentos de cada milestone conservan la evidencia técnica y los contratos versionados; este archivo fija el orden de producto y evita que los repositorios avancen con prioridades contradictorias.

## Revisión integral y prioridad actual

La [auditoría del 20 de noviembre](auditoria-suite-2026-11-20.md) contrasta los cinco repositorios con el VPS. Por indicación del usuario, la prioridad inmediata es **Web Pública + Service como administración central**. No se desplazan personas, contenido editorial ni permisos generales a Worship.

El CMS conectado incorpora eventos, prédicas, sedes, pastores, ministerios y horarios. Se guardan borradores separados de la versión pública, se publica o retira explícitamente y cada escritura comprueba la revisión esperada. La API conserva un historial privado de revisiones. Esto es una primera vertical de M12, no su cierre: faltan las demás colecciones, edición de otras páginas, medios y un flujo editorial completo. La web lee sin cookies y filtra contenido publicado; incluso en registros publicados, las columnas de borrador no tienen permiso de lectura pública.

La conexión editorial también está desplegada: Inicio y transmisión usan `contenido/home`, Nosotros usa `contenido/nosotros` y el devocional usa `contenido/general`. Service edita registros únicos, conserva borradores privados y publica con revisión esperada. Inicio refleja la misión y el devocional publicados. La transmisión valida y abre su enlace y permite desactivarla; el devocional ofrece impresión y compartir reales. El recorrido se verificó en el VPS a 1440/390 px, incluyendo carga fallida y reintento, y se corrigieron controles móviles recortados y el acceso flotante que tapaba contenido. Se conserva el resto de M12 pendiente.

La trazabilidad del VPS está documentada con commits y `deployment.json`. Al 24 de noviembre, Service #19 y Worship #4 ya están integrados en sus respectivos `main`, con CI posterior aprobado. Esa consolidación no actualiza por sí sola el VPS ni automatiza CI/CD: la versión desplegada y la publicación coordinada siguen siendo verificaciones separadas. No se asigna un porcentaje global sin un inventario ponderado y criterios de aceptación aprobados.

M7 y M8 se conservan cerrados **dentro del alcance histórico documentado**. Sus gates locales/CI no prueban que toda la suite esté conectada en producción. La API anterior de planificación sigue privada; Service usa ahora las rutas autenticadas por iglesia de `suite-api`, conservando el modo local anterior como opción explícita. Las afirmaciones de PR y CI en documentos históricos deben leerse con su fecha, no como una verificación remota actual.

## Estado actual

| Bloque                              | Estado                                | Evidencia y límite actual                                                                                                                         |
| ----------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| M7 — Suite funcional e identidad V0 | Cerrado en su alcance local           | Contratos 0.1 y handoffs offline; no equivale a toda la suite conectada.                                                                          |
| M7.8A–E — LVM NDI                   | Gate histórico funcional              | No se repitieron pruebas físicas ni benchmarks en esta auditoría.                                                                                 |
| M7.8F — distribución NDI            | Pendiente de release                  | NSIS, VM limpia y firma; no bloquea el CMS.                                                                                                       |
| M8 — Backend y datos                | Cerrado en alcance local/CI           | Persistencia y concurrencia de planificación probadas en su entorno; backend anterior sigue privado.                                              |
| M9 — Identidad y capacidades        | En curso                              | Sesión, iglesias/membresías y permisos administrativos por organización desplegados; falta adopción integral en los clientes.                     |
| M10 — Organización                  | Pendiente                             | Personas, equipos y permisos por iglesia/sede. Una tarjeta editorial de sede no implementa este dominio.                                          |
| M11 / W2 — Ecosistema conectado     | Vertical Web verificada               | Edición offline, conflicto y resolución en HTTPS, incorporación y entrega por archivo a Presenter Windows; adopción nativa pendiente.             |
| M12 — CMS                           | En curso                              | Seis colecciones y cuatro pantallas editoriales conectadas; faltan otras páginas/colecciones, medios y flujo editorial completo.                  |
| M13 — API pública y Web 2           | Parcial                               | Web V0 publicada; faltan API pública versionada y migración funcional completa.                                                                   |
| M14A.1 — Fundación Flutter          | Gate histórico cerrado                | Cuatro bases Android; no reemplazan Expo ni prueban API real.                                                                                     |
| M14E — Presenter Remote Core        | Gate físico histórico                 | No se repitió QA de dispositivo en esta revisión.                                                                                                 |
| M14E.2 — Presenter enriquecido      | Integrado; CI aprobado                | Main `fb2ce69`: contratos, unitarias y compilación completos; gate técnico y Electron real verificados.                                           |
| M14E.3 — Mobile Remote              | Integrado; gate físico HONOR aprobado | Main `cfa37a5`, 5/5 checks; QR, navegación y recuperación en LAN ensayados con APK de `57288cf`. Distribución y proyección física fuera del gate. |
| M14A.2 — Identidad institucional    | Integrada; QA HONOR aprobado          | Sello blanco/dorado compartido en cinco main; auditoría #11 integrada. Otros dispositivos y distribución conservan gates propios.                 |

La [primera vertical de identidad por iglesia](identity-churches.md) agrega gestión global de iglesias y membresías, acceso limitado de responsables a `/service/organization`, aislamiento en PostgreSQL y revocación efectiva sobre sesiones existentes. El directorio de correos solo es visible para administración global. Las capacidades de planificación son un contrato para la siguiente integración; no convierten el planificador local ni los clientes nativos en clientes conectados. M9 permanece abierto.

La [planificación por iglesia](planning-church-integration.md) está desplegada. El [gate de ocho escenarios](planning-acceptance.md) pasó en preproducción y contra el VPS publicado, con dos pestañas, reinicio del navegador, desconexión, respuestas atrasadas, conflicto 409 y revocación. Esto no completa W2 ni la adopción de identidad en clientes nativos.

El [preflight de sesión nativa](native-device-auth.md) ya incluye transporte VPS, adaptación de sesión y SecureStore optativos en Expo, pruebas contra PostgreSQL aislado y un APK Android debug compilado con el módulo y sus reglas de respaldo verificados. Falta instalarlo y probar el recorrido autenticado/offline en ejecución; no se publicó la API nativa ni se activó una distribución. Este paso no cierra M9/W1 ni sustituye la planificación musical nativa conectada pendiente en W2.

Worship `5cd6845fb` incorpora además el editor Expo conectado por enlace de Service, con un diario duradero por cuenta/iglesia/culto/rama, cola idempotente, conflictos explícitos y recuperación de propuestas musicales existentes. Pasaron 950 pruebas móviles, los exports y el build web con catálogo del VPS. Falta verificar esta integración contra la API aislada e instalada, y completar selección de iglesia/culto, recuperación entre ramas y comparación visual; es avance de código en W2, no una publicación nativa ni el cierre del gate.

## Orden de ejecución

1. Preparar la publicación coordinada de Service + Worship: respaldo/restauración, migración 012, compatibilidad y rollback. Ejecutarla solo tras autorización de despliegue.
2. Conservar la integración Presenter–Remote ya verificada y su evidencia física. La firma/distribución y la salida física NDI/proyector requieren gates propios; no se repiten como pendientes los escenarios ya aprobados en el HONOR y la LAN ensayada.
3. Mantener la identidad aprobada y su evidencia. Evaluar cualquier recurso histórico exclusivo por archivo; la protección/limpieza de ramas y la distribución requieren decisiones separadas.
4. Completar M9 y W2 en Expo: identidad por iglesia, recuperación de cuenta, planificación musical y recuperación offline verificadas contra API/PostgreSQL y en Android físico. Conservar los contratos 0.1.
5. Avanzar M10, las páginas/colecciones, medios y flujo editorial restantes de M12, y la API pública versionada/migración funcional de M13. Service sigue siendo la administración central y se conserva la apariencia V0.

M7.8F se retoma solo con evidencia nueva de electron-builder/NSIS, una actualización relevante de esas herramientas o una VM limpia. No se reabre NDI técnico.

## LVM Worship: decisión de producto

LVM Worship ya es un producto propio y funcional. El siguiente paso no es otra reimplementación general, sino elegir clientes canónicos y conectar un flujo musical completo al backend de M8.

### Superficies canónicas

| Superficie                              | Rol decidido                                                     | Próximo tratamiento                                                                               |
| --------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Worship Web (React)                     | Cliente principal de biblioteca, autoría y planificación musical | Evolucionar sobre la implementación existente.                                                    |
| Worship Mobile (Expo)                   | Cliente nativo canónico para músicos, repertorios y Worship Mode | Conservar offline; conectar por repositorios/adaptadores.                                         |
| Worship Studio (macOS)                  | Cliente especializado de escritorio                              | Mantener; cerrar QA nativo en macOS antes de distribuir.                                          |
| `LVM Mobile/apps/lvm_worship` (Flutter) | Preview contractual de la suite                                  | No duplicar aquí el producto Expo. Mantener lectura local hasta una decisión formal de migración. |

Esta decisión evita mantener dos aplicaciones móviles con el mismo dominio, dos editores y dos bibliotecas que diverjan.

## Próximos bloques de Worship

### W0 — Baseline y límites

- Documentar las funciones que ya son producto: biblioteca, búsqueda, editor, arreglos, repertorios, Worship Mode, exportación y operación offline.
- Congelar el contrato observable de Web/Expo/Studio con tests existentes.
- Clasificar la persistencia actual: datos musicales, sesión/identidad, contenido editorial y caché local.
- Mantener fuera de Worship el CMS, blog, devocionales editoriales y administración de personas.

**Gate:** una matriz única de capacidades por cliente y una lista de datos que migrarán sin pérdida.

### W1 — Frontera de datos e identidad

- Definir `WorshipRepository` y `SessionCapabilities` como límites de aplicación.
- Mantener adaptadores actuales durante la transición; ninguna pantalla consume directamente un backend nuevo.
- Adoptar `UserId`, `ChurchId`, `Membership` y capacidades de M9 cuando estén disponibles.
- Conservar las rutas y sesiones existentes hasta probar migración y recuperación.

**Gate:** Web y Expo funcionan con adaptadores intercambiables; no existe una segunda fuente de usuarios o roles.

### W2 — Primera vertical conectada

Flujo objetivo:

```text
LVM Service crea el culto
        ↓
Worship recibe WorshipContext 0.1
        ↓
equipo prepara canciones, tonos y orden
        ↓
Worship guarda el borrador y trabaja offline
        ↓
Worship publica WorshipPlan 0.1
        ↓
Service integra el bloque musical
        ↓
Presenter recibe Service 0.1
```

La vertical debe usar PostgreSQL/API para sincronización y una cola local para continuar sin red. Los contratos 0.1 no cambian en este bloque.

**Gate:** crear el contexto en Service, editarlo en Worship Web o Expo, perder red, continuar, reconectar, resolver la revisión esperada y completar el handoff hasta Presenter.

**Evidencia del 21 de noviembre:** la vertical Web está publicada con PostgreSQL/migración 011: Service crea el contexto, Worship prepara y conserva una operación tras interrupción/recarga, reconecta y Service revisa e incorpora sin reemplazar elementos manuales. Pasaron la recuperación desde otro navegador y el retorno a la iglesia autorizada, incluso con otra selección guardada; los enlaces a iglesias no disponibles no abren otro ámbito. Se actualizaron también las entradas HTML directas de Worship.

El JSON descargado mediante «Presentación → Descargar para Presenter» del HTTPS publicado se importó directamente en la compilación Windows de Presenter, sin conversión por consola; se guardó, se reinició sin Internet y se mostró su letra en `.previewOutput`. Después se completó la pérdida total de red durante edición vinculada, recarga offline, conflicto 409 concurrente real y resolución explícita desde Worship. La versión resuelta se incorporó en Service conservando la bienvenida y ambas apariciones musicales; ese archivo final también pasó importación, persistencia y reinicio offline en Presenter. Esto verifica la vertical W2 Web → escritorio por archivo; no demuestra sincronización automática del escritorio, adopción Expo, instalador firmado ni salida física. La evidencia y límites están en [worship-connected-exchange.md](worship-connected-exchange.md).

### W3 — Producto Worship

- Unificar biblioteca, búsqueda, arreglos y repertorios entre Web y Expo.
- Hacer explícitos los estados `loading`, `empty`, `offline`, `conflict` y `error`.
- Mejorar ensayo/Worship Mode con el mismo modelo musical, sin duplicar parser o transposición.
- Conservar ES/EN y validar paridad i18n.
- Completar accesibilidad, responsive y QA táctil con datos de prueba seguros.

**Gate:** flujo de preparación musical completo en Web y Android, sin errores técnicos visibles y con recuperación offline comprobada.

**Avance Web del 21 de noviembre:** ensayo descargable y recuperación offline publicados; prueba con service worker real, letras/acordes, lecturas, notas, canciones privadas y tonos repetidos. Se comprobó que no se almacenan respuestas API en caché y que cambiar de cuenta revoca el acceso local. Worship pasó 546 pruebas locales. Android/Expo todavía no comparten esta API ni completaron este gate; el avance Web no cierra W3.

### W4 — Studio y distribución

- Compilar y ejecutar Studio en macOS.
- Validar Keychain/Auth, bridge JS/Swift, importación y exportación PDF/JPG.
- Verificar firma, notarización, iconos y migración de preferencias `gc.*` → `lvm.*`.

**Gate:** build firmado en macOS y compatibilidad de datos con Web/Expo.

## Primer slice musical — referencia histórica

Esta secuencia documenta la recomendación inicial, no una nueva lista de tareas pendientes. La vertical Web de W2 ya implementó y verificó el intercambio con Service, el trabajo offline, la reconexión y el retorno de WorshipPlan con revisión esperada; su evidencia está en la sección W2. La adopción completa en Expo sigue pendiente y no se da por cerrada por el avance Web.

La recomendación inicial consistía en:

1. Crear la matriz W0 y fijar Web/Expo como clientes canónicos.
2. Introducir `WorshipRepository` detrás del listado de repertorios, sin cambiar la UI.
3. Añadir un adaptador de API para leer un `WorshipContext 0.1` persistido por Service.
4. Mantener el adaptador local y probar modo offline.
5. Guardar y devolver `WorshipPlan 0.1` con control de revisión, sin modificar el contrato.

Se conservan los límites de ese slice: no introduce un editor Flutter, CMS dentro de Worship, blog, identidad propia de Worship, reescritura de ChordPro ni cambios a M7.8F. La publicación autorizada de las aplicaciones web y el CMS de Service se gestionan en el bloque de despliegue y en la prioridad actual, fuera de ese slice musical.

## Gates transversales

- Los contratos `WorshipContext 0.1`, `WorshipPlan 0.1`, `Service 0.1` y `PublicContent 0.1` permanecen versionados.
- Ningún cliente requiere red para continuar un culto ya descargado.
- Los permisos se validan en API/repositorio además de la UI.
- No se migra ni elimina información sin un inventario, correspondencia de IDs y rollback.
- Cada milestone termina con tests, build y una prueba humana del flujo real.
