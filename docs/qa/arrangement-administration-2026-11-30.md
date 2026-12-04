# Fase 2 — administración de arreglos en Service

Candidato en `claude/arrangement-versions-20261130`, sobre el backend `7322536`. Sin PR abierto, fusión ni despliegue. La migración 014 sigue aplicada únicamente en los contenedores de ensayo desechables documentados en [el gate de API/PostgreSQL](arrangement-versions-2026-11-30.md).

## Recorrido implementado

La navegación de Service ofrece **Arreglos musicales** al utilizar planificación por iglesia. El selector de iglesia existente y una selección explícita de anexo delimitan el catálogo. Se puede filtrar por canción, nombre, género o preparación y consultar las versiones conservadas. Los responsables autorizados pueden crear un arreglo desde una canción publicada o guardar una nueva revisión de un arreglo existente. La consulta no otorga permisos de edición: la interfaz y las RPC mantienen comprobaciones independientes.

El editor utiliza la notación existente de Service: secciones `# Estrofa`, `# Coro` y acordes `[G/B]` sobre la letra. Un cambio únicamente de metadatos conserva exactamente las secciones y el orden del documento original. Si se cambia el texto, el editor informa que el orden será el escrito; no interpreta silenciosamente un arreglo musical distinto.

Las copias locales están separadas por cuenta, iglesia, anexo y arreglo/canción. El editor conserva texto, metadatos y operación pendiente. Antes de enviar, persiste la revisión esperada, documento y UUID. Si no puede conservarlos, no envía. Una respuesta incierta bloquea nuevas ediciones hasta reintentar el mismo UUID. Un `409` conserva la copia y exige una elección explícita desde el historial; no sustituye automáticamente el borrador. La descarga de la copia local permanece disponible. Un rechazo de validación confirmado permite corregir el contenido y crear una nueva operación.

Al confirmar un guardado solo se elimina la copia local que todavía corresponde a esa operación; una respuesta vieja no borra otra operación más reciente. El cambio de cuenta/iglesia/anexo desmonta la vista anterior y las respuestas tardías no se muestran en la nueva.

## Evidencia y alcance

- **73 pruebas de Service en 17 archivos**, todas aprobadas. Incluyen siete recorridos de la pantalla y seis pruebas del transporte de arreglos: recuperación local, aislamiento de cuentas/anexos, reintento idéntico, conflicto y base de revisión explícita, fallo de almacenamiento, corrección tras rechazo y consulta sin controles de edición.
- Build con autenticación y planificación por iglesia: aprobado.
- `scripts/verify-arrangements-ui.mjs` ejecutado sobre la aplicación compilada en Chromium: catálogo por ámbito, recuperación tras recarga, respuesta interrumpida, reintento idéntico, conflicto conservado, elección histórica explícita, guardado y vista móvil de 390 px. Capturas inspeccionadas.
- Ese gate de navegador usa una API de fixtures. **No acredita por sí solo la integración de esta pantalla con PostgreSQL real**. La integración HTTP/PostgreSQL separada comprueba las RPC, permisos, concurrencia y snapshots. El [gate posterior de navegador/PostgreSQL reales](arrangements-browser-postgres-2026-11-30.md) une ambas capas y documenta su propia ejecución.
- Las primeras comprobaciones detectaron selectores de prueba demasiado estrictos y un nombre accesible del selector de anexo que incluía sus opciones. Se usaron consultas por rol para campos obligatorios y se añadió el nombre accesible explícito al selector. Lint detectó la inicialización de estado desde un efecto y una función con prefijo de hook; se corrigieron mediante recuperación inicial del borrador y nombre de acción explícito. No se deshabilitaron reglas.

El script se incorpora al job de CI junto con la subida de `test-results/arrangements-ui/`; todavía no se declara un resultado de GitHub Actions para esta rama. Evidencia local adicional: `D:/lvm-qa/arrangements-20261130/ui-*.log`.

## Pendientes del plan completo

Tras el gate real posterior, conectar catálogo y selección de versiones en Worship Web/Expo, incorporar las referencias de versión a sus operaciones offline, completar filtros/importación masiva y la paridad musical restante. La prueba física Expo sigue aplazada. La preparación del catálogo no modifica ningún culto aprobado ni completa por sí sola la fase 2.
