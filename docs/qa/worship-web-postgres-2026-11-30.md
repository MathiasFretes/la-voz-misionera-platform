# Worship Web por anexo — navegador, API y PostgreSQL reales

Actualización posterior: el [nuevo repertorio también se importó y reabrió en Presenter real](versioned-repertoire-presenter-2026-11-30.md). Los límites de este informe conservan el alcance de su ejecución original.

Gate aprobado: `9a6f55c7-0743-467c-ae08-9526dedb3875`.

- Service y runner ensayados: `634d3a8b989d96f7aeb1a2f384b1d2b758884ed3`.
- Worship candidato: `01404fdb95d42c6775ddd45471fd03ee367d8a3d`.
- La compilación Web incluye el cambio funcional `87412f584`; `01404fdb9` solo añade una regresión de pruebas. La huella del HTML y el archivo API se conservan en el [informe estructurado](worship-web-postgres-2026-11-30/results.json).
- PostgreSQL 17 y API en contenedores propios, credenciales temporales, puerto API de loopback y túnel SSH. Autenticación nativa de QA desactivada. Sin acceso a la base ni a los volúmenes productivos.

## Recorrido comprobado

1. La página real `/setlist` se abre con sesión de servidor mediante cookie Secure/HttpOnly y un culto/anexo creados en QA. La cuenta es administrativa para preparar la fixture; este informe no acredita por sí solo la interfaz de un músico con rol reducido.
2. Desde los controles de Worship se carga un catálogo real y su historial. Se elige explícitamente la versión 1 mientras ya existe una versión 2. La muestra conserva emoji, corchetes literales y bajo `G/B`.
3. La versión se agrega, se duplica y una aparición cambia a A. Se agrega también la canción común del catálogo, con snapshot independiente y sin procedencia institucional inventada.
4. **Preparar sin conexión** guarda los recursos estáticos necesarios y el permiso local de reapertura únicamente después de completar esa preparación. No crea una sesión ni un permiso de servidor. El navegador se pone sin red y recarga la página; el diario y las tres apariciones se recuperan.
5. Sin conexión se cambia el tono de la canción común a D y se intenta enviar. Se conserva la operación pendiente. Al recuperar la red se envía a la API real y PostgreSQL devuelve la revisión 1 con tonos G/A/D. La procedencia conserva versión 1 en ordinales 1 y 2; la tercera canción no recibe procedencia falsa.
6. Un segundo escritor autorizado crea una propuesta concurrente. El envío desde la pantalla recibe un 409 real; conserva el tono local C, las tres apariciones y sus versiones. El usuario cancela expresamente el envío, actualiza el contexto y reenvía: PostgreSQL queda en revisión 3 con tonos C/A/D y las versiones históricas originales.
7. La incorporación real en Service conserva el anuncio manual y añade las tres apariciones musicales. Las capturas de escritorio y 390 px se inspeccionaron; el catálogo inferior sigue alcanzable y no hay desbordamiento horizontal.

[Escritorio](worship-web-postgres-2026-11-30/worship-desktop.png) · [Móvil](worship-web-postgres-2026-11-30/worship-mobile.png) · [Limpieza](worship-web-postgres-2026-11-30/cleanup.log).

## Correcciones y ensayos previos

- El archivo shell del harness llegó inicialmente con CRLF y falló antes de iniciar PostgreSQL. El runner ahora empaqueta el árbol Git confirmado, y `.gitattributes` fija LF para ese script. Se retiraron las fuentes temporales del intento.
- El localizador de una comprobación de vista previa exigía la letra como texto completo, aunque la línea también contiene acordes. Se corrigió el localizador sin modificar ni eliminar la comprobación del contenido.
- El certificado autofirmado de QA impedía preparar correctamente el worker. Chromium ahora admite exclusivamente la huella SPKI del certificado efímero generado para el ensayo. Esto no certifica una cadena TLS pública ni modifica la confianza del sistema operativo.
- El verificador consultaba `get_worship_exchange` como RPC, que la API no expone. Se corrigió para consultar la ruta GET autenticada del culto, sin ampliar la API ni sus permisos.

Los informes de intentos fallidos se conservan localmente en `test-results/worship-workspace-real`. No se reportaron como aprobados. El último ensayo aprobado se adjunta aquí. La última inspección por etiqueta Compose confirmó cero contenedores y redes del proyecto; se retiraron los secretos y fuentes temporales de este ensayo y de los anteriores. La clave privada TLS local también fue eliminada.

## Verificación adicional y límites

Worship: 599 pruebas Web en 101 archivos; lint, i18n y build Web de preview QA aprobados. La regresión nueva comprueba que el permiso de reapertura offline solo se concede tras leer el diario. Las 975 pruebas móviles corresponden al candidato anterior; el cambio funcional actual está limitado a Web y no modifica el bundle nativo. Service: lint y formato aprobados; los nuevos cambios son del harness, no de las reglas SQL.

Este gate usa la aplicación Web completa, no una entrada de fixture React ni una API simulada. No acredita cierre/reinicio del proceso completo de Chromium, prueba física de Expo, importación del nuevo archivo en Presenter, migración de borradores antiguos o paridad de PDF/PPTX/Performer con el workspace anterior. Esos alcances siguen pendientes. La migración 014 continúa sin aplicarse en producción. No se fusionó ningún PR ni se desplegó.
