# Catálogo general: autor combinado con etiquetas y criterios musicales

Cliente Worship `c5f9ac3bf24993363300a8f95c249fce8db23ac0`; runner Service `fc53c52beee43ba0bbcc203befd3596f9c122b3f`. Gate real `dc7140bc-6c80-44d7-b671-caf5706cdb2b`.

Se añadió **Autor o artista** al panel de filtros del catálogo Web y al formSheet de Expo. El modelo compartido acepta `artist` nativo y `authors` Web, ignorando acentos y mayúsculas. Las palabras deben coincidir en un mismo nombre disponible. El criterio se combina con tono, BPM, origen y los filtros de etiquetas que ya existían. Restablecer filtros musicales retira el autor sin borrar las etiquetas ni la búsqueda general. El indicador de filtros activos de Expo incluye el autor.

No se duplicó el filtro de etiquetas, no se añadieron permisos ni tablas, y no se atribuye preparación institucional a una canción: preparación y género pertenecen al catálogo de arreglos documentado por separado.

## Verificación

- **989 pruebas móviles / 89 archivos**, TypeScript y paridad i18n Web/móvil aprobados. Lint Web sin errores.
- Regresión del componente Web: combinación autor/etiqueta y restablecimiento conservando la etiqueta, además de los escenarios anteriores de búsqueda y filtros.
- Primer `npm run test:run` Web: **607 aprobadas y 2 fallidas**, ambas por `Hook timed out in 10000ms` durante importaciones `beforeEach` (`useSetlistBuilder` y `SetlistWorkspace.signedIn`), antes de sus aserciones. No se declara aprobado ese intento.
- Nueva ejecución completa con `npm run test:run -- --maxWorkers=2`, sin otras compilaciones simultáneas: **609 aprobadas / 102 archivos**. No se cambió código, no se ampliaron timeouts ni se omitieron casos. Esto prueba el candidato con concurrencia acotada, no demuestra que el problema de carga sea imposible con la configuración por defecto. Logs locales en `C:/la-voz-misionera/.verification/author-filter-web-tests*.log`.
- Build preview configurado con API QA `/api`, sin SEO/sitemap productivos; exportaciones Hermes Android/iOS aprobadas. El informe de Worship conserva sus hashes.

[Resultado API/navegador/PostgreSQL](author-filter-2026-11-30/results.json) · [Captura móvil inspeccionada](author-filter-2026-11-30/author-filter-mobile.png) · [Limpieza](author-filter-2026-11-30/cleanup.log).

El fixture publicado mediante RPC contiene `artist: José Pérez`. Desde `/songs` se abrió el panel real: `PEREZ jose` conserva la canción, `Autor inexistente QA` la excluye y restablecer recupera la fila y vacía el campo. El gate también repitió filtros de arreglos, versión histórica, dos reinicios offline, reconexión, conflicto, incorporación musical en Service y recuperación privada. No se volvió a ejecutar Presenter; su evidencia anterior permanece separada.

## Limpieza y límites

Se verificaron cero contenedores/redes con la etiqueta Compose exacta, ausencia de fuentes remotas, perfil Web y clave TLS. No hubo acceso a producción, merge, despliegue ni nueva migración. La autenticación nativa productiva no cambió.

La cuenta Web aislada es administrativa para preparar fixtures. El filtro no amplía el alcance de los datos autorizados y la prueba no certifica todas las interfaces de roles reducidos. La UI Expo compiló pero no se instaló en un dispositivo; la validación física sigue aplazada por el usuario. La importación masiva y la paridad musical restante siguen abiertas en la fase 2.
