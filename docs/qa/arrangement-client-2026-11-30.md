# Cliente compartido de arreglos — gate conjunto

Ejecución `2063dfd9-88ce-4b99-93ae-65057fd09a8c`, aprobada en PostgreSQL 17 Docker desechable. Service: `e420ebc7499e33cb0cd15e037c4778969034e839`. Worship: `b73e52fbc72378bfcf309abddbaba5ef8a5b148e`.

El runner `scripts/run-arrangement-client-isolated.mjs` exige fuentes de API y cliente confirmadas y limpias. Empaqueta el módulo real `packages/core/src/setlists/arrangementVersions.ts`, registra su hash y lo incorpora a la integración oficial aislada. El runner exige que aparezca el resultado del cliente compartido; no aprueba una ejecución que lo haya omitido.

## Resultado

- El catálogo del cliente consulta versiones reales mediante RPC autenticadas, con ámbito de cuenta/iglesia/anexo y sin caché de respuestas API.
- La selección conserva una copia de la versión 1 aunque se publique posteriormente otra revisión.
- El cliente prepara apariciones de las versiones 1 y 3, en tonos independientes, incluida letra con emoji y corchetes literales. No convierte esas letras a ChordPro para conservarlas.
- El servidor resuelve las mismas versiones. Los snapshots musicales devueltos coinciden exactamente con los que calcula el módulo del cliente, incluido el bajo transpuesto.
- Serializar y recuperar la operación conserva UUID, versiones y orden. Repetirla devuelve la misma propuesta sin duplicar su procedencia.
- La consulta de procedencia conserva revisiones `[1,3]`. El culto aprobado previamente mantiene su contenido exacto.
- La suite oficial restante pasó: identidad, permisos y revocación, sesiones web, ocho comprobaciones offline y autenticación nativa ausente/desactivada/activada únicamente dentro de las APIs QA.

El proyecto Docker, red, secretos y fuentes temporales se retiraron. No hubo acceso a producción. El [informe estructurado](arrangement-client-2026-11-30/report.json) conserva los SHA y hash del módulo de entrada; el [registro de ejecución](arrangement-client-2026-11-30/integration.log) conserva los resultados reales.

## Alcance pendiente

Este gate acredita el núcleo compartido y su compatibilidad real con la API; **no acredita todavía un selector de versiones conectado en las interfaces de Worship Web o Expo**. La administración Service tiene su gate de navegador independiente. Falta integrar las selecciones en los diarios existentes por cuenta/anexo/culto, reordenarlas, duplicarlas, cambiar sus tonos y recuperar sus operaciones offline desde la interfaz, conviviendo con las canciones anteriores sin perder su contenido.

En la rama del cliente pasaron trece pruebas nuevas, la suite móvil completa de 963 pruebas, TypeScript, 594 pruebas Web, build Web y exportaciones Android/iOS. Los totales corresponden a esa rama basada en `main`; no incluyen automáticamente otros candidatos. No se instaló un APK, no se fusionó ningún PR ni se activó autenticación nativa productiva. La prueba física continúa aplazada.
