# Fase 1 — Recorrido Web → Service → Presenter

Verificación del 30 de noviembre de 2026. No se realizaron nuevos despliegues, merges ni cambios de configuración productiva durante este ensayo.

## Resultado y procedencia

El recorrido funcional Web pasó sobre Service/API `406fa3f1dbfe174b8fa7b25eed028f21245a7cfc` y Worship `3dc0845a7b6456f57e3576b3e9b4ccd9e2f211d9`, con migración 013. Se usaron exclusivamente cuentas, anexos, canciones y cultos temporales propios, eliminados al finalizar. La autenticación nativa productiva permaneció desactivada.

Se verificó la cookie HttpOnly/Secure/SameSite y su vencimiento real, obtenido mediante login HTTPS en el propio contexto de Chromium. Tras cerrar y reabrir completamente el navegador, la cookie persistió sin reinsertarla. Pasaron lectura sin red, cambio de anexo, reconexión y actualización interrumpida, conservando la versión completa anterior.

En el editor conectado se duplicó una canción sin conexión y se conservaron tonos independientes G/A. La operación pendiente mantuvo su UUID después de recargar. Otra propuesta real provocó HTTP 409 al reconectar; la resolución explícita canceló el envío anterior, refrescó el contexto y guardó la versión local. Service incorporó ambas apariciones sin perder los cuatro elementos manuales: canción, bosquejo, Escritura y anuncio. El archivo descargado desde su interfaz coincidió con el registro PostgreSQL.

## Presenter real en Windows

Se importó ese mismo archivo en Electron, usando configuración y datos exclusivos de QA en `D:/lvm-qa/presenter-phase1-final`. Se comprobaron seis elementos en el mismo orden, identificadores únicos, guardado en disco, cierre, reinicio con HTTP/HTTPS bloqueados y letra visible en la vista previa.

SHA-256 del archivo importado: `bb0a4278050751b18ad68130801ef0c49a2f236c9bee00aaad6f21d53fb7fcd0`.

Los hashes de los artefactos locales de Presenter están en [su reporte](phase1-connected-2026-11-30/presenter-results.json). No se atribuye el build a un SHA de fuente sin evidencia de su construcción. Esta prueba no certifica instalador firmado, salida física, NDI ni OBS.

## Incidencias del ejecutor

Se corrigieron tres problemas del ensayo: cookie inyectada sin expiración, dos instalaciones simultáneas de Playwright y resolución incorrecta de los recursos por Electron. La copia de QA contiene un package.json que fija su raíz y un HTML que referencia el bundle compilado existente; no se cambió la aplicación del usuario.

Una ejecución mostró un error genérico al guardar TEMPLATES durante la primera inicialización. No se capturó su excepción exacta y no se declara un defecto corregido. El diagnóstico posterior y el gate final guardaron correctamente las plantillas, esperando la inicialización y usando D: para los temporales. C: tenía poco espacio; eso es una observación, no una causa demostrada. Los fallos anteriores se conservan como históricos y no se transforman retroactivamente en aprobados.

## Evidencia y límites

- [Resolución y estado SQL](phase1-connected-2026-11-30/connected-results.json).
- [Elementos importados](phase1-connected-2026-11-30/imported-project-evidence.json).
- [Vista previa tras reinicio offline](phase1-connected-2026-11-30/offline-preview.png).

El gate Web/Service/intercambio de archivo con Presenter queda aprobado para este recorrido. La fase 1 global sigue abierta: falta integrar el lector completo en Expo y validarlo en Android físico contra QA, sin habilitar su API productiva. La revocación del paquete en la web publicada no se alcanzó en esta misma ejecución; sus pruebas anteriores de navegador y PostgreSQL aislado siguen siendo evidencia distinta.
