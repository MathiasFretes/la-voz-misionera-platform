# Selector de versiones Expo — implementación y QA del contrato

Candidatos verificados: Service `0a8b063c4a9d35577e574dd9969324fa8a4ff3b5` y Worship `ea1232f54241a597118e56270c9af56c4767db2f`.

## Implementación

La preparación nativa admite `annexId` explícito en `/setlist/service?churchId=…&serviceId=…&annexId=…`. Los enlaces sin anexo conservan su comportamiento anterior y sus diarios independientes; no se migran ni se eliminan sus borradores automáticamente.

En el editor conectado, **Arreglos de este anexo** consulta el catálogo autorizado. Permite buscar por canción, arreglo o género sin sensibilidad a acentos, abrir el historial, elegir expresamente una revisión, ver una muestra breve y agregar su snapshot completo. La ventana se cierra después de persistir en el diario existente, no al comenzar el guardado. Los errores conservan la selección para reintentar. La lista está virtualizada y dispone de cierre, navegación atrás, estados de carga/error/vacío y espacio para el teclado.

Cada aparición conserva nombre y revisión. Duplicar, reordenar, quitar o cambiar tono utiliza el mismo diario probado previamente. Desmarcar una canción común no elimina sus versiones institucionales. El selector de tono conserva el modo menor de la canción. Las nuevas etiquetas están en español e inglés; coreano y turco conservan placeholders con revisión pendiente.

## Anexo verificado por servidor

La migración candidata 014 añade `annexId` a la respuesta del contexto, bajo el bloqueo por iglesia ya utilizado por la API. El contrato musical exportado sigue en 0.1. El cliente con anexo explícito rechaza una respuesta de otro anexo antes de persistirla. Consultar catálogo o historial desde ese enlace comprueba además su asignación autorizada mediante `get_service_offline_settings`.

Service conserva el anexo devuelto por la API en su enlace **Preparar en Worship**. No se confunde el identificador del anexo con `branchId`, que identifica una rama del borrador. La reversión vacía de 014 restaura el getter anterior; el rollback con datos sigue bloqueado para proteger el historial.

## Evidencia real

Gate `de133d87-dd2c-4a94-9a35-20598df2147b`: [informe](native-arrangement-picker-2026-11-30/report.json) y [registro](native-arrangement-picker-2026-11-30/integration.log).

- PostgreSQL 17 Docker y API desechables: integración oficial aprobada en los tres modos de autenticación nativa, identidad, revocación y ocho comprobaciones offline.
- El catálogo real comprueba el anexo antes de consultar versiones.
- El ensayo usa la fábrica real `arrangementVersionEntry` que invoca la pantalla nativa, persiste su aparición en el diario y recupera el UUID después de un reinicio offline.
- El contexto contiene el anexo asignado. Abrirlo con otro anexo provoca 409 y no crea un diario con esos datos.
- Se conserva contenido estructurado, letras literales, tonos, procedencia por ordinal, UUID y el culto aprobado anterior.
- Regresiones locales: 975 pruebas móviles, 594 Web y 74 Service; TypeScript, i18n, lint, formato de Service y builds de Service/Web aprobados. El build Web usa el modo preview de QA, sin generar SEO/sitemap de producción.
- Exportaciones Hermes Android e iOS aprobadas con un worker. [Hashes y alcance](native-arrangement-picker-2026-11-30/artifacts.json).

La inspección posterior por etiqueta Compose confirmó cero contenedores y cero redes de `lvm-suite-lvm-suite-integrationmgnbap`; tampoco existe la carpeta temporal de fuentes de esta ejecución.

## Límites

**No se ejercitó la nueva interfaz en Android físico ni en simulador.** La prueba física sigue aplazada por decisión del propietario. La ejecución conjunta utiliza el núcleo real contra una API real; no simula ni certifica gestos, teclado nativo, accesibilidad, texto ampliado o cierre de la ventana en un teléfono. Las exportaciones prueban resolución/compilación, no interacción.

La conexión equivalente en Worship Web sigue pendiente. Su workspace anterior continúa funcionando; recibir el parámetro de anexo no convierte ese editor en el selector nuevo. Los borradores anteriores requieren una recuperación o migración explícita, sin sobrescribir automáticamente los nuevos diarios del anexo.

No se fusionaron PR, no se distribuyó APK, no se activó autenticación nativa productiva y no se aplicó 014 fuera de QA.
