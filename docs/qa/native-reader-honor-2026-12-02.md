# Lector offline Android y exportación real a Presenter — 2026-12-02

Cliente Worship `f75a004d75a7f65bdafe2b03524056b1148fc2fb`; servidor/runner Service `805a4207cb3e5df92035dc67274de864056523e0`. HONOR ELP-NX9, Android 16, páginas de memoria de 4 KB. Aplicación QA separada `com.lavozmisionera.qa`, HTTPS con CA temporal limitada a lvm-qa.invalid, PostgreSQL 17 desechable. [Resultados estructurados](native-reader-honor-2026-12-02/report.json).

## Resultado observado

- APK reconstruido e instalado; digest instalado verificado. SHA-256: `30de9ea02bf0a0d88c3f2022e5a8672dce868ed99a3672917093ec96c8a671d5`.
- Inicio de sesión y selección limitados a la cuenta, iglesia y anexo del músico QA. No apareció la descarga de la cuenta del ensayo anterior.
- Descarga confirmada como «Paquete guardado», sin indicador obsoleto de revalidación. Canción en D, letra literal con emoji y acordes; bienvenida, bosquejo y lectura original autorizada visibles.
- Tras retirar exclusivamente el túnel ADB de QA y forzar el cierre de la aplicación, el paquete se abrió desde disco sin volver a iniciar sesión. La conectividad general del teléfono permaneció activa: esto certifica indisponibilidad del servidor QA, no modo avión global.
- Diagramas locales de guitarra y teclado; D para zurdos refleja cuerdas y trastes. La opción de zurdos queda deshabilitada para teclado.
- Compartir generó un archivo Service 0.1 real desde el teléfono. Se copió únicamente ese archivo de la caché QA y se canceló el selector de Android, sin enviarlo a terceros; la copia temporal se eliminó. [Archivo](native-reader-honor-2026-12-02/exported-service.json).
- Presenter Electron importó los tres elementos con perfil aislado y red bloqueada, conservó letra, emoji y posiciones UTF-16 de acordes, guardó y volvió a abrir la vista previa tras reiniciar. [Resultados](native-reader-honor-2026-12-02/presenter-results.json). No se probó salida NDI/proyector.
- Al suspender la membresía del anexo, el cliente retiró el contenido y mostró el mensaje específico de permisos. Tras cortar el acceso QA y reiniciar, la descarga no reapareció; los dos registros versionados restantes eran tombstones `raw:null`, sin contenido activo ni parcial. [Resumen de almacenamiento](native-reader-honor-2026-12-02/revocation-storage-summary.json).

## Fallos anteriores y correcciones

1. Gate `0009987a-8b1e-41b3-ba3a-53aa1ac8aa71`: Android mostró una advertencia de compatibilidad; el recorrido se detuvo sin aceptarla. La biblioteca fijada ONNX JSI tenía segmentos LOAD de 4 KB. Worship `0e9ac25b1` añade las opciones de enlazado de 16 KB mediante el plugin CNG; Service `805a420` rechaza artefactos incumplidores antes de instalarlos. Los 28 ELF del APK final y su alineación ZIP pasan. Esto no equivale a ejecutar en un dispositivo de páginas de 16 KB. [Limpieza](native-reader-honor-2026-12-02/startup-warning-cleanup.log).
2. Gate `c4bb3761-8e8f-46ed-a03d-dc44ded418ee`: el archivo quedó guardado y autorizado, pero la interfaz conservaba «Requiere validar el acceso». Se detuvo el recorrido. Worship `f75a004d7` actualiza el inventario al validar, protege la generación de lecturas y agrupa comprobaciones de primer plano. El nuevo APK confirmó la corrección. [Limpieza](native-reader-honor-2026-12-02/stale-package-ui-cleanup.log).

Validaciones de código registradas antes del build final: 1.076 pruebas móviles en 98 archivos y TypeScript; 3 pruebas del plugin ONNX; 25 pruebas de protección del runner Android. No se repitieron ni atribuyeron pruebas web previas a este cambio nativo.

## Límites y siguiente trabajo

El informe conserva `complete:false`: la declaración del operador requiere revisión independiente. No certifica el cierre global de fase 1/M9/W2. Quedan por comprobar el primer acceso al editor musical sin conexión, sus conflictos en este APK, auditoría de Keystore, pedal físico y otros dispositivos. El mensaje genérico de conexión/espacio cuando solo falla la API queda como observación UX.

Las capturas permanecen privadas porque la barra de estado puede contener una imagen personal; se publican únicamente XML de la app y datos ficticios. La sesión terminó con cero usuarios, iglesias y sesiones QA; se verificó la retirada de contenedores, redes, etiqueta de imagen, fuente/secretos temporales y túnel ADB propios. [Limpieza final](native-reader-honor-2026-12-02/cleanup-verified.log).

No se modificó producción, main ni PR. El APK instalado ya no puede usar la sesión QA eliminada; un nuevo ensayo requiere una sesión y compilación nuevas.
