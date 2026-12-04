# Repertorios mixtos y diario de Worship — QA aislado

## Candidato verificado

- Service/API: `3a18b0b6f30109e56f0dacfbeebac79b9efaaca4`.
- Worship: `02bd9e17796fa522a80a26c69defb4e9bd9db7fe`.
- Ejecución: `0634c473-92a3-4934-bec2-04dd66f7269c`.
- [Informe estructurado](mixed-arrangement-journal-2026-11-30/report.json) y [registro completo](mixed-arrangement-journal-2026-11-30/integration.log).

La migración 014 continúa siendo candidata, aplicada exclusivamente en PostgreSQL 17 Docker desechable. No se ejecutó SQL ni se cambiaron servicios productivos. La nueva validación comparte las reglas estructurales de las canciones; no amplía permisos de tablas ni de funciones privadas.

## Comportamiento probado

1. Una propuesta conserva, en el mismo orden, canciones comunes y apariciones de versiones inmutables. Las comunes conservan su snapshot y no reciben una procedencia institucional inventada.
2. La procedencia usa el ordinal completo del repertorio: las versiones en posiciones 2 y 4 conservan revisiones 3 y 1, sin comprimir la numeración por excluir canciones comunes.
3. Los tonos y bajos son independientes por aparición. Se conservan letra, corchetes literales, emoji y orden de secciones.
4. Una entrada ambigua o inválida aborta la propuesta entera. El reintento idéntico devuelve la misma respuesta; reutilizar el UUID cambiando el orden produce 409. Un usuario ajeno recibe 403.
5. El diario compartido existente persiste selecciones y UUID antes del envío. Tras simular desconexión y destruir la instancia del repositorio, una nueva instancia recupera exactamente la operación y la envía a la API real.
6. Al abrir una propuesta del servidor, el diario recupera snapshots estructurados. Consulta la procedencia autorizada y el historial exacto; compara cada versión transpuesta con la canción recibida antes de adoptarla. No elige la última versión del catálogo ni convierte el texto a ChordPro.
7. El resultado enviado y la exportación Service 0.1 coinciden con el snapshot preparado. El culto aprobado anterior no cambia por enviar otra propuesta.

La suite oficial también pasó en modos nativos ausente, desactivado y activado solo en QA; identidad, permisos, revocación y las ocho comprobaciones offline continuaron aprobadas. El runner exige la ejecución tanto del módulo de selecciones como del diario real, y registra ambos hashes.

## Fallo encontrado y corrección

El primer ensayo del diario (`a40aaf39-2a79-4aac-b8ff-e3d4472f6d16`) falló al restaurar una canción con corchetes literales: el restaurador anterior exigía un round-trip exacto a través de ChordPro. No se aceptó ese resultado. Se conservan su [informe fallido](mixed-arrangement-journal-2026-11-30/failed-report.json) y el registro local original.

Worship `02bd9e177` corrige la recuperación con snapshots estructurados y comprobación de procedencia. La repetición final pasó. Los contenedores y secretos del proyecto QA se retiran mediante el trap del runner, tanto ante fallo como ante éxito; las fuentes temporales se retiraron según ambos informes.

## Límites y siguiente trabajo

Este gate acredita el transporte y diario compartidos contra PostgreSQL, no un recorrido de usuario por un selector visual. Falta conectar esos contratos a Worship Web y Expo, incluida la selección explícita de anexo, revisar la experiencia de conflictos y probar el flujo desde las pantallas. El parámetro opcional de anexo mantiene separados los diarios nuevos y los anteriores.

La verificación local del candidato Worship terminó con 971 pruebas móviles, 594 Web, TypeScript, lint, build Web de preview y exportaciones Hermes Android/iOS aprobados. La primera invocación del build sin configurar su modo QA falló en el generador SEO por ausencia de credenciales; el build posterior usa el modo preview documentado y omite SEO/sitemap productivos. No equivale a probar un catálogo SEO de producción ni un dispositivo físico.

La inspección posterior por etiqueta Compose de `lvm-suite-lvm-suite-integration3pml7x` confirmó cero contenedores y cero redes del ensayo final. La carpeta temporal de fuentes tampoco existe.

No se abrieron ni fusionaron PR, no se distribuyó APK y no se habilitó autenticación nativa productiva. La prueba física sigue aplazada por decisión del propietario.
