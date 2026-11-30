# Worship: reinicio completo, reconexión y archivo real en Presenter

Gate aprobado `ebf31738-df96-4185-b731-94836fabaa2e`. Service/runner `76b8e893560341c4b6583a3f418a353bd343e439`; Worship `c86b17f009e4d29c22f52b06e8a4a96529be2a2f`. Fecha: 30 de noviembre de 2026.

## Configuración corregida

El [primer intento detenido](browser-restart-2026-11-30-stopped.md) no llegó a reiniciar Chromium. Este ensayo usa un build nuevo con `VITE_API_URL=https://lvm-qa.invalid:5195/api`, `VITE_SITE_URL=https://lvm-qa.invalid:5195` y `CF_PAGES_BRANCH=qa/browser-restart`. El runner exige observar una petición de la aplicación a `/api/auth/session`, con respuesta JSON 200, antes de continuar. No inyecta una sesión en localStorage.

Build preview, lint y validación sintáctica aprobados. SEO/sitemap omitidos deliberadamente en preview. Hash del `dist/index.html`: `e57b609a7988c918e0314249aea91a7edc25af574b8b6537c3449ff4a6b64b75`.

## Recorrido Web y PostgreSQL

[Resultados y solicitudes](browser-restart-2026-11-30/web-results.json) · [Borrador recuperado en 390 px](browser-restart-2026-11-30/recovered-draft-mobile.png).

1. Crear fixtures propios en API/PostgreSQL 17 desechables; elegir explícitamente la versión histórica 1 mientras existe la 2. Duplicarla, usar tonos independientes y añadir una canción común.
2. Preparar la pantalla sin conexión, cortar la red, recargar, editar y dejar una operación pendiente. Guardar la copia completa del diario para compararla, incluido UUID, generación y snapshots.
3. **Cerrar completamente Chromium y abrir un proceso nuevo con el mismo perfil QA**. Se exige la desconexión del navegador anterior; el contexto nuevo queda offline antes de navegar. Sin recrear datos, se recupera la cookie Secure/HttpOnly y el diario coincide íntegramente con la copia anterior.
4. Recuperar red: se envía la operación conservada, PostgreSQL registra revisión 1 con tonos G/A/D y procedencia histórica exacta, sin duplicar apariciones.
5. Provocar un conflicto real mediante otro escritor autorizado. La interfaz recibe 409; cancelación explícita, actualización del contexto y reenvío conservan las ediciones locales y llegan a revisión 3.
6. Incorporar las tres apariciones en Service, conservando el anuncio manual; descargar WorshipPlan desde el botón real y compararlo con la propuesta de PostgreSQL.
7. Recuperar explícitamente un borrador Web anterior, sin modificar sus bytes ni la propuesta aprobada. Conservar tono A, bajo A/C# y nota privada.
8. **Cerrar y abrir Chromium por segunda vez, offline**. Se conserva exactamente el diario recuperado, incluido `pending: null`, sus notas y el original. Reconectar no modifica la propuesta aprobada.

`browserRestarts: 2`, `errors: []`. La cuenta del ensayo es administrativa para preparar fixtures: no amplía por sí sola la certificación de interfaces con roles reducidos.

## Continuación en Presenter real

El [Service 0.1 completo](browser-restart-2026-11-30/complete-service-for-presenter.json) procede de la incorporación real anterior; no se recreó manualmente. SHA-256: `543471021537736a13c7490e701455969a8e599d31336befd4279dfe9efb5be9`. También se conserva el [WorshipPlan descargado](browser-restart-2026-11-30/downloaded-worship-plan.json). Ambos archivos están excluidos de normalización de texto y formato para preservar sus bytes.

`scripts/verify-presenter-service.mjs` importó ese archivo en Electron Windows con perfil exclusivo `D:/lvm-qa/arrangement-presenter-259431c5-e7b2-4acd-a46f-05b467675a85`. Verificó los archivos `.show` realmente guardados: cuatro elementos, anuncio manual y tres canciones independientes en C/A/D; letra literal, emoji y posiciones UTF-16 de acordes coinciden con el archivo de entrada. Cerró/reabrió Presenter con HTTP/HTTPS bloqueado y comprobó la letra en la vista previa.

[Resultado Electron y hashes de binarios](browser-restart-2026-11-30/presenter-results.json) · [Integridad musical](browser-restart-2026-11-30/musical-integrity.json) · [Proyecto](browser-restart-2026-11-30/imported-project-evidence.json) · [Vista previa inspeccionada](browser-restart-2026-11-30/offline-preview.png).

No se reconstruyó Presenter: se utilizaron los mismos binarios locales documentados previamente. Checkout `54b7a2681a3c296df98d1181562087b8b78d3db5`, con la modificación preexistente de `public/assets/pdf.worker.min.mjs` conservada. Los hashes, no el checkout, identifican lo ejecutado. No es una certificación del último main, del nuevo logo, de un instalador firmado ni de proyector/NDI/OBS.

## Limpieza y alcance pendiente

[Limpieza del cluster](browser-restart-2026-11-30/cleanup.log). Se verificaron cero contenedores/redes con la etiqueta Compose exacta y ausencia de su carpeta remota temporal. `qaClusterRemoved` y `browserProfileRemoved` son verdaderos. No se conservaron cookie, perfil Web ni clave privada TLS; la confianza de Chromium se limitó al certificado QA temporal.

Queda resuelto el pendiente específico de **reiniciar el proceso completo de Worship conservando borrador y cola**, con continuidad hasta Presenter. Este ensayo musical no vuelve a certificar los lectores de bosquejos/capítulos, todos los roles ni toda la fase 1: sus evidencias y ramas deben consolidarse. La recuperación nativa tiene pruebas locales y bundles separados; su interacción física continúa aplazada. La paridad musical restante y las fases posteriores del plan siguen abiertas. No hubo merge, despliegue ni cambios productivos; la migración 014 y autenticación nativa de este trabajo permanecen limitadas a QA.
