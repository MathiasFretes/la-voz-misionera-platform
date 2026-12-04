# Plan maestro de implementación para la suite LVM

## 1. Objetivo y decisiones acordadas

Ampliar LVM aprovechando las capacidades seleccionadas de Nación de Adoradores, adaptadas a nuestros productos, contratos e identidad visual. La primera entrega será **preparar y ejecutar un culto completo sin conexión**.

Decisiones confirmadas:

- **Una organización LVM con anexos separados**, conservando la infraestructura de identidad existente.
- Administración global con acceso a toda la información institucional de los anexos. Notas, tareas, estudios y borradores personales privados siguen siendo exclusivos de su autor.
- Comunidad y grupos privados de LVM, separados por anexo. El contenido público pasa por el CMS y aprobación editorial.
- Formación limitada a **selección de instrumento y tutoriales**. Se excluyen escuela completa, metas de aprendizaje, recomendaciones según dominio, ejercicios, exámenes, certificados y audiciones.
- **Tesorería y viajes quedan excluidos**.
- Contenido propio, de dominio público comprobado o expresamente autorizado.
- Mantener PostgreSQL en Docker, API de Service, cookies HttpOnly en web y SecureStore en Expo.
- Este plan no autoriza fusiones, distribución ni cambios en producción.

Las exclusiones anteriores sustituyen las propuestas más amplias de la tabla original. :codex-annotation{index="11" id="a63531f3-b37b-4dac-a0ad-349aa5907f92"}

## 2. Arquitectura y responsabilidades

| Producto | Responsabilidad |
|---|---|
| **LVM Service** | Identidad, anexos, personas, equipos, cultos, convocatorias, permisos, moderación, CMS y API |
| **LVM Worship Web y Expo** | Catálogo, arreglos, repertorios, tutoriales, preparación offline y ejecución musical |
| **LVM Presenter** | Importación del culto, proyección local, salida para transmisión y control Remote |
| **LVM Mobile** | Vida de iglesia, Biblia, biblioteca, agenda, comunidad y acceso a Remote |
| **LVM Web Pública** | Contenido institucional publicado, eventos y recursos expresamente públicos |

Reglas de integración:

- Una sola identidad y una sola autoridad de permisos; ningún producto crea cuentas o roles paralelos.
- Introducir `annexId` explícito para organización. **No reutilizar `branchId` del diario musical como identificador de anexo**.
- Una persona puede pertenecer a varios anexos; cambiar el anexo activo modifica el ámbito visible, no sus permisos.
- Responsables de anexo administran solo su ámbito; administradores globales consultan y gestionan todos los ámbitos institucionales.
- Compartir entre anexos exige una acción explícita autorizada.
- Los contratos `Service`, `WorshipContext` y `WorshipPlan` 0.1 conservan compatibilidad. Nuevas capacidades se incorporan mediante interfaces adicionales versionadas.

## 3. Fases de implementación

### Fase 0 — Consolidar la base actual

**Entrega:** punto de partida verificable, sin repetir trabajo cerrado.

- Crear una matriz por función y cliente: existente, parcial, nueva y evidencia disponible.
- Contrastar el roadmap con la publicación web y el informe físico del HONOR.
- Terminar UX-1: traducciones españolas de Cuenta.
- Terminar UX-2: distinguir sesión vencida, permiso insuficiente, recurso no disponible, conflicto y desconexión.
- Revisar las evidencias SQL, solicitudes HTTPS, capturas y checksums con un revisor distinto del ejecutor antes de declarar revisión independiente.
- Conservar los PR #24, #25 y #26 sin fusionar; preparar sus dependencias y criterios de integración.
- Registrar los límites todavía abiertos de M9/W2 y distribución.

**Aceptación:** matriz actualizada, correcciones probadas y evidencia trazable a SHA concretos.

### Fase 1 — Culto completo offline

Ampliar el ensayo descargable de Worship Web y el diario conectado de Expo; no crear otra cola de sincronización.

**Funciones:**

- Seleccionar un culto y descargar su contexto aprobado.
- Incluir canciones, arreglos, orden, tonos por aparición y notas autorizadas.
- Incorporar bosquejos institucionales vinculados al culto y los capítulos bíblicos citados.
- Descargar capítulos sin duplicarlos, respetando las restricciones de cada fuente.
- Mostrar progreso, tamaño, fecha, revisión y recursos faltantes.
- Permitir varios cultos descargados, con administración de espacio.
- Mantener lectura y ensayo disponibles después de reiniciar sin red.
- Separar el paquete descargado del borrador editable y sus operaciones pendientes.
- No incluir directorios, teléfonos, convocados ni otros datos personales innecesarios.
- Al cerrar sesión, retirar acceso a paquetes privados y credenciales. Avisar si existen operaciones pendientes antes de descartarlas; no borrarlas silenciosamente.

:codex-annotation{index="4" id="628155e2-762a-4384-b925-7ff559c9751b"}

**Interfaz nueva:** `OfflineServicePackage` con versión, ámbito de cuenta/iglesia/anexo/culto, revisión de origen y manifiesto de recursos con tamaño, hash y disponibilidad offline. Las credenciales nunca forman parte del paquete.

**Aceptación:** descargar → cortar red → reiniciar → abrir canciones y lecturas → editar → reconectar → resolver conflicto → incorporar en Service → importar en Presenter, conservando elementos manuales.

### Fase 2 — Repertorio y arreglos musicales

Completar la paridad funcional entre Worship Web y Expo:

- Catálogo con búsqueda y filtros por título, autor, género, etiquetas y preparación.
- Letras y acordes con secciones estructuradas.
- Versiones de arreglos con historial, sin sustituir silenciosamente una versión usada en un culto.
- Transposición de raíz y bajo, cifrado americano/latino, grados y modo de solo letra.
- Simplificación visual opcional, incluyendo tratamiento de extensiones, `sus` y `add`.
- Diagramas y visualización para zurdos donde corresponda.
- Preferencias persistentes de lectura.
- Estados **nueva, ensayada y ensamblada**.
- Enlaces y tutoriales asociados.
- Importación masiva con previsualización, validación, detección de posibles duplicados y reporte de errores por fila.

:codex-annotation{index="1" id="11a79cb2-4b9a-4012-9fe6-2ad94918730f"}

**Modelo:** separar canción, versión de arreglo y aparición dentro del repertorio. El estado de preparación pertenece al arreglo en su ámbito institucional; una preferencia personal de visualización no modifica el arreglo oficial.

**Aceptación:** una canción repetida mantiene tonos y arreglos independientes; cambiar una versión del catálogo no altera retrospectivamente un culto aprobado.

### Fase 3 — Ensayo y ejecución en vivo

- Modo oscuro de escenario.
- Acorde actual y siguiente destacados.
- Línea de lectura resaltada mediante posición y selección manual; no se promete detección automática del audio.
- Desplazamiento continuo con velocidad ajustable.
- Pausa temporal tras intervención del músico y reanudación controlada.
- Pantalla encendida durante el ensayo activo, liberando el bloqueo al salir.
- Tamaño de letra y controles utilizables con poca luz.

:codex-annotation{index="3" id="ee91d4f7-1666-4747-ae82-1ea4e85ef0e6"}

- Canción anterior/siguiente.
- Teclado y pedales Bluetooth que envían eventos de teclado.
- Avance por página o sección y configuración de teclas.
- Atajos inactivos mientras se escribe o fuera del modo de ejecución.
- Recuperación de posición y preferencias sin cambiar el orden aprobado.

:codex-annotation{index="2" id="e2c41c91-cab4-4178-98a2-8fa90cd6b4af"}

**Aceptación:** recorrido completo con teclado y pedal físico compatible; no presentar una prueba de teclado como certificación de todos los pedales.

### Fase 4 — Organización, convocatorias y eventos por anexo

**Service:**

- Personas, anexos, equipos, responsables y membresías.
- Invitaciones con código/QR revocable y vencimiento.
- Solicitud de acceso y aprobación de nuevas unidades institucionales.
- Convocatorias vinculadas al culto, función asignada y respuesta de disponibilidad.
- Fechas bloqueadas y vista de participación para ayudar a distribuir asignaciones.
- Agenda, eventos y recordatorios.
- Inscripción con cupos, acompañantes y responsables cuando corresponda.
- Asistencia por código/QR y exportación CSV autorizada.
- Tareas institucionales asignadas; tareas personales, subtareas y rutinas privadas.
- Administración global transversal y vistas limitadas por anexo.

No habrá confirmación offline de cupos ni asistencia autoritativa: esas operaciones requieren servidor.

**Aceptación:** probar dos anexos y una persona con varias membresías; ninguna consulta, exportación o notificación debe ampliar su alcance por cambiar el selector.

### Fase 5 — Instrumentos y tutoriales

- Instrumento principal y secundarios: guitarra, teclado, bajo, violín, batería, arpa y voz.
- Tutoriales por canción, versión, instrumento y nivel.
- Crédito, fuente, revisión editorial y reporte de enlace roto.
- Acceso desde canción, repertorio y preparación del culto.
- Distinguir claramente enlaces que requieren conexión de recursos autorizados para descargar.

:codex-annotation{index="5" id="d9682dd6-cf85-41f2-9ccf-35ba339ef80c"}

**Aceptación:** filtros y asociaciones correctos en Web/Expo; seleccionar un instrumento no cambia permisos ni limita el catálogo musical.

### Fase 6 — Biblia, estudio y biblioteca

Implementación progresiva sobre una capa de contenido compartida:

- Lectura por libro/capítulo, búsqueda y comparación de versiones autorizadas.
- Selección múltiple, notas, marcas, copia y compartir.
- Descarga por capítulo o versión cuando la licencia lo permita.
- Audio autorizado, velocidad, posición persistente y temporizador.
- Texto original, Strong, diccionarios, fichas y referencias cruzadas con fuente y versión del contenido.
- Estudios privados y bosquejos personales.
- Publicación explícita de una copia institucional de un bosquejo para incorporarla al culto.
- Planes de lectura individuales y grupos privados por anexo.
- Biblioteca de textos nativos, EPUB y PDF con progreso y marcadores.
- Propuesta, revisión y reporte de obras.
- Registro opcional de lectura física con páginas, tiempo y objetivos.

:codex-annotation{index="6" id="277c1b56-9507-4583-a091-87abcd080e67"}

**Decisiones:** no descargar contenido protegido por defecto; no traducir ni generar audio automáticamente sin un flujo editorial autorizado. Las notas individuales no pasan a ser visibles para administradores globales.

**Aceptación:** progreso recuperable, búsqueda y lectura offline comprobadas, atribución visible y prohibición de descarga aplicada según cada recurso.

### Fase 7 — Comunidad privada y vida de LVM

- Muro por anexo con publicaciones, comentarios, reacciones y reportes.
- Moderación central y responsables limitados al anexo.
- Bloqueo de usuarios, gestión de denuncias y trazabilidad de decisiones.
- Pedidos de oración con visibilidad personal, de equipo o de anexo.
- Encuestas con votación validada por servidor.
- Push con consentimiento, preferencias, enlaces internos y segmentación.
- Cultos grabados, prédicas, podcasts y covers propios o autorizados.
- Tiempo de oración, hábitos y ayuno digital voluntario.
- Logros personales opcionales, sin rankings públicos ni uso como medida de espiritualidad.
- Información comunitaria visible para administradores globales; contenido personal privado protegido.

:codex-annotation{index="7" id="e248ce9b-c351-4e6a-8b68-649961377f31"}

**Límite:** el ayuno digital ofrece sesiones y recordatorios dentro de LVM; no promete bloquear otras aplicaciones del sistema.

**Aceptación:** moderación disponible antes de habilitar publicaciones, notificaciones sin filtraciones entre anexos y publicaciones privadas inaccesibles desde Web Pública.

### Fase 8 — Proyección y comunicación visual

**Presenter:**

- Mantenerlo como motor principal.
- Salida de proyector y salida adecuada para OBS.
- Emparejamiento autorizado por código con vencimiento y revocación.
- Reutilizar el protocolo Remote existente.
- Vista web complementaria para pantallas compatibles: comunicación local, Presentation API cuando exista y consulta remota como alternativa.
- Conservar última salida, blackout y orden de revisiones durante desconexiones.
- No mostrar una actualización antigua sobre una más reciente.

**Service/CMS:**

- Tarjetas con versículos y flyers.
- Plantillas, capas, texto, fotografías y formatos de publicación.
- Fondos con créditos.
- Logos autorizados según ámbito y rol.
- Registro y verificación de publicaciones institucionales.
- Recorte local ONNX en Worker, cargado solo bajo demanda, con peso visible, cancelación y alternativa manual.

:codex-annotation{index="8" id="fd7d0034-6b8b-4be9-8b10-6a447da65e93"}

**Aceptación:** ensayo con Presenter, OBS y pantalla real; exportación de imágenes con fuentes correctas; el editor sigue utilizable si no puede ejecutar los modelos.

## 4. Sistema de diseño y experiencia transversal

Aplicar estas reglas desde las primeras fases:

- Identidad blanco/azul/dorado y emblema institucional aprobado.
- Tokens semánticos compartidos; tipografía de interfaz, lectura y acordes.
- Contraste medido, fuentes propias y tamaños accesibles.
- Composición adaptada a escritorio y móvil.
- Paneles y gestos nativos en Expo.
- Esqueletos, estados vacíos y errores recuperables.
- Indicadores claros de descarga, conexión, guardado local, pendiente, conflicto y sincronización.
- Movimiento reducido y restauración de navegación/posición.
- Buscador de funciones por intención, con sinónimos y filtrado por capacidades.
- Ayuda contextual y presentación de funciones nuevas.
- Español completo y paridad de claves entre idiomas.

:codex-annotation{index="9" id="f25e5ed7-5826-4b11-8743-3fb9c9879985"}

El buscador usa un registro compartido de capacidades y destinos; no ofrece rutas que el usuario no puede utilizar.

## 5. API, persistencia y garantías técnicas

- Mantener la API autenticada de Service; no introducir GoTrue ni otra sesión paralela solo por imitar el repositorio.
- Nuevos dominios: anexos/equipos, disponibilidad/convocatorias, eventos/asistencia, tutoriales, recursos de contenido, comunidad y plantillas.
- API/RPC recalcula permisos en cada operación; los selectores y roles del cliente no autorizan.
- Escrituras colaborativas con revisión esperada, UUID idempotente e historial.
- Diario local con generación de mutación: una respuesta antigua no sobrescribe una edición nueva ni elimina su operación pendiente.
- Confirmar persistencia antes de anunciar “guardado”; disco lleno y almacenamiento denegado deben ser visibles.
- Caché explícita por cuenta y ámbito. Mantener las respuestas autenticadas `/api` fuera del caché del service worker.
- Separar recursos descargados de datos privados y operaciones pendientes.
- Descarga reanudable, verificación de hashes y sustitución atómica: una actualización incompleta no destruye el paquete anterior.
- Fechas institucionales en `America/Asuncion`; fechas sin hora sin conversión accidental.
- Migraciones con procedencia y checksum, respaldo y restauración comprobados.
- CI reproducible, sin rutas personales ni credenciales incluidas.
- Carga diferida de lectores, editores y modelos pesados.

:codex-annotation{index="10" id="2bfad7b2-d63a-418d-b2e8-bf8bb84d095e"}

## 6. Pruebas, entregables y publicación

Cada fase entrega código, migraciones cuando correspondan, documentación, capturas, SHA exactos y resultados verificables. Una capacidad existente se amplía; no se duplica para aparentar avance.

**Pruebas obligatorias:**

- Unitarias de lógica musical, fechas, permisos y estados.
- Contratos entre Service, Worship y Presenter.
- API/PostgreSQL aislados: aislamiento, revocación, revisiones, reintentos y rollback.
- Offline: descarga interrumpida, almacenamiento lleno, reinicio, actualización de paquete, cola pendiente y cambio de cuenta/anexo.
- Concurrencia: edición durante envío, respuestas atrasadas, dos pestañas/dispositivos y `409`.
- Seguridad de contenido: archivos inválidos, límites de tamaño, HTML/EPUB no confiable y enlaces externos.
- UI web móvil/escritorio y Android físico para cambios nativos.
- Proyector, pedal y OBS físicos para sus respectivos gates.
- Accesibilidad, traducciones y ausencia de credenciales en diarios o evidencias.

**Orden:** fase 0 → culto offline → repertorio → ejecución → organización → tutoriales → Biblia/biblioteca → comunidad → comunicación visual. Las mejoras visuales y técnicas acompañan todas las fases.

**Publicación:** PR pequeños por capacidad, revisión y CI sobre cada candidato. Integración y despliegue se autorizan por separado. Antes de producción: respaldo nuevo, restauración aislada, ensayo de migración, compatibilidad y rollback que preserve escrituras posteriores.

El cierre exige el recorrido completo de cada fase; un build, un check verde o un informe del operador no sustituyen la evidencia funcional ni autorizan cerrar globalmente M9/W2.
