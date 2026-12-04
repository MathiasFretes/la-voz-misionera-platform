# Importación masiva Web: vista previa y borradores personales

Candidato Web `ab5a16fccbbb08953c951203d98b417735b56d6f`, runner Service `6c175a60851c9897d69627b44dc4ac093b51630c`. Gate final `5c79e5d9-55d9-4edf-90ec-fa228869df8c`.

## Función implementada

Desde el editor de canción nueva se abre **Importar varias canciones**. Acepta hasta 100 canciones y 2 MB totales: archivos ChordPro con metadatos o JSON (objeto/lista con campos del formulario). No se ofrece CSV en esta entrega. Cada fila muestra título, errores, posibles duplicados y letra/acordes desplegables; no se ejecuta HTML importado. Se rechazan campos desconocidos, tonos inválidos, falta de letra, tamaños excesivos y enlaces de presentación con esquemas no admitidos. Los enlaces YouTube se normalizan a ID.

Las posibles coincidencias por título normalizado o letra se contrastan con catálogo, borradores propios y filas anteriores del lote. Son advertencias, no una identidad definitiva: quedan desmarcadas y requieren selección explícita. Las filas inválidas no pueden seleccionarse. No se inventan etiquetas ni tonos faltantes.

La selección crea **borradores personales privados**, incluso con una cuenta administradora. No publica ni envía propuestas automáticamente. Cada borrador se abre en su editor para revisión y envío posterior por el flujo existente.

El motor compartido guarda un lote por cuenta antes de llamar al RPC `mutate_editor_song/create_draft`. Conserva ID de borrador y UUID de operación; un error detiene la ejecución, preserva lo confirmado y permite reintento explícito con los mismos IDs. Si falla persistir el acuse, no anuncia guardado y conserva la operación incierta. No hay envíos automáticos al abrir la pantalla. Web Locks coordina pestañas y el motor evita ejecutores simultáneos en un mismo proceso.

El informe descargable conserva el seguimiento. Descartar pendientes requiere confirmación que advierte sobre guardados cuyo acuse pudo perderse; retira solo el seguimiento local, sin borrar registros del servidor. Un lote incompleto no se reemplaza silenciosamente. No se introdujeron migraciones ni rutas de publicación paralelas.

## Pruebas y correcciones

- Siete pruebas del motor: vista previa, duplicados, límites, privacidad, reintentos, persistencia fallida, cambio de cuenta y ejecución concurrente. Suite móvil completa: **996 pruebas / 90 archivos** sobre `1642f6c98`; son pruebas de lógica, no una UI Expo de importación.
- Suite Web con `--maxWorkers=2`: **612 / 103 archivos** sobre esa implementación. Incluye tres recorridos del nuevo componente: selección/errores/privacidad, recuperación pendiente con UUID idéntico y descarte confirmado. La primera prueba de remount falló porque el helper esperaba elegir archivos aunque ya se mostraba correctamente el lote recuperado; se corrigió esa expectativa, no el resultado esperado del guardado.
- TypeScript, lint e i18n Web aprobados. La validación posterior de enlaces/normalización (`65401fe9d`) pasó las siete regresiones del motor. Ajustes posteriores de previsualización y composición responsive pasaron build preview y gate real sobre el candidato final.
- El primer gate real `22923acb-5379-4ba6-bb99-602b32e54549` pasó persistencia, pero su [captura móvil fue rechazada](bulk-import-2026-11-30/initial-layout-rejected.png): Card usaba distribución horizontal. Se añadió una clase propia de una columna y ajuste de palabras. **Ese primer resultado no certifica diseño móvil.**
- El gate final añadió una aserción de ausencia de desbordamiento horizontal a 390 px y se inspeccionó la nueva captura.

[Resultado final](bulk-import-2026-11-30/results.json) · [Captura corregida](bulk-import-2026-11-30/bulk-import-mobile.png) · [Limpieza](bulk-import-2026-11-30/cleanup.log).

Con API/PostgreSQL 17 aislados, los controles reales importaron tres filas: duplicado desmarcado, canción válida seleccionada e inválida bloqueada. Solo apareció un registro propio `personal_songs.status=draft`; la consulta a `songs` confirmó ausencia de publicación. Recargar recuperó el lote confirmado y dejó deshabilitado reintentar sin pendientes. El ensayo repitió también filtros, versiones históricas, reinicios offline, conflicto e incorporación musical en Service. No volvió a ejecutar Presenter.

Se verificaron cero contenedores/redes del proyecto exacto y ausencia de fuentes temporales, perfil Web y clave TLS. No hubo cambios productivos, activación nativa ni merge.

## Pendientes explícitos

La pérdida de respuesta después del commit se simula en la prueba del motor; este gate Web no fuerza ese fallo contra PostgreSQL. La cuenta real es administrativa para preparar fixtures y no sustituye la revisión de todos los roles. La detección de duplicados no es una restricción única del servidor frente a importadores distintos concurrentes.

**La UI de importación Expo sigue pendiente**: compartir motor no certifica paridad ni instalación física. La prueba de dispositivo continúa aplazada. CSV, edición de filas dentro de la vista previa y migración de cualquier lote antiguo ajeno a este formato no se implementaron. El resto de la fase 2 y la consolidación de ramas permanecen abiertos.
