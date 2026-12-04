# Fase 2: búsqueda combinada con preparación y género

Cliente Worship `e418f930df81b77b8196b294fc2e1ed2de813fc9`; runner Service `368e4e2489b1a64712dfd6e7769facc9f639cc7d`. Gate real `6417a215-7a05-49c1-b31a-3694f1bff35f`.

Web y Expo ofrecen filtros de preparación (todos/nueva/ensayada/ensamblada) y género en el selector de arreglos del anexo. La búsqueda por nombre de arreglo, título y género se combina con ambos. La lógica común normaliza acentos y mayúsculas; el género es una coincidencia exacta normalizada y sus opciones omiten valores vacíos y duplicados equivalentes. Los filtros no modifican snapshots, tonos ni estados institucionales y se reinician al cambiar de ámbito. La elección de una versión histórica sigue siendo explícita.

[Resultados reales](arrangement-filters-2026-11-30/results.json) · [Captura de 390 px inspeccionada](arrangement-filters-2026-11-30/worship-mobile.png) · [Limpieza](arrangement-filters-2026-11-30/cleanup.log).

La aplicación compilada usó `https://lvm-qa.invalid:5195/api` con PostgreSQL 17/API desechables. Los controles reales verificaron que **Nueva** oculta el arreglo ensayado y **Ensayada + Adoración** lo vuelve a mostrar. Después pasó el recorrido de versión histórica, duplicación/tonos independientes, propuesta mixta, dos reinicios completos de Chromium offline, reconexión con el mismo UUID, 409 explícito, incorporación en Service conservando el anuncio manual y recuperación privada anterior. La nueva ejecución no volvió a abrir Presenter: su gate real anterior conserva evidencia independiente.

Suite Web: **608 pruebas / 102 archivos**; móvil: **988 / 89**. TypeScript, lint Web, i18n Web/móvil y build preview aprobados. Las pruebas unitarias comprueban combinaciones, no mutación, géneros equivalentes y que el filtro Web no escriba una propuesta. El informe de Worship documenta los bundles nativos de este SHA.

Se verificaron cero contenedores/redes del proyecto exacto y ausencia de fuentes temporales, perfil Web y clave TLS. Producción no se consultó ni modificó. No hubo merge, nueva migración ni activación nativa productiva.

## Alcance que sigue abierto

Estos filtros pertenecen al **catálogo de arreglos del anexo**, no completan todos los filtros del catálogo general de canciones por autor/etiquetas. No se añadieron metadatos ficticios al modelo del arreglo. Importación masiva, paridad del lector/ejecución y consolidación de ramas siguen pendientes. Las exportaciones nativas no sustituyen interacción física: esa prueba continúa aplazada por el usuario. La cuenta Web QA es administrativa para crear fixtures; no se amplía con este ensayo la certificación de roles reducidos.
