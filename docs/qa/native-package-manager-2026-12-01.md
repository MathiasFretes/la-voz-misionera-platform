# Administración de descargas nativas — 2026-12-01

Cliente Worship `a4d7ffca8c476630d6b34253862edca5fc5df6e4`; Service/runner `58e2779161ca979c0179390f4cf585aeb2ef6095`. Gate `7f96f4af-cc37-487d-a4e8-c4883e6dd2e9`: **12 grupos aprobados** con API y PostgreSQL 17 aislados. [Procedencia](native-package-manager-2026-12-01/report.json), [resultados](native-package-manager-2026-12-01/results.json), [ejecución](native-package-manager-2026-12-01/integration.log), [limpieza](native-package-manager-2026-12-01/cleanup.log).

## Comportamiento y límites

El inventario devuelve únicamente ámbito, estado y bytes registrados de la cuenta actual. Permite identificar y retirar descargas completas, incompletas, pendientes de revalidación o ilegibles sin abrir su contenido. La retirada exige confirmación y solo afecta la copia local: conserva el culto institucional, los borradores musicales y las operaciones pendientes. Una respuesta atrasada no puede recrear la descarga retirada; cancelar una descarga no cancela las de otros ámbitos.

Los bytes corresponden al registro UTF-8 confirmado por el adaptador de archivos, incluido su envoltorio. No representan el consumo total del sistema de archivos: excluyen instantáneas sustituidas, temporales y sobrecarga del disco. El inventario no expone títulos, letras, notas ni tokens de paquetes bloqueados.

El ensayo comprobó que el tamaño coincide con los archivos reales, que otra cuenta no puede retirar el paquete, que una descarga bloqueada sigue siendo administrable y que retirar la copia local deja disponible el manifiesto del servidor. Conserva los controles previos de revalidación persistente, interrupción, reanudación, exportación Service 0.1 y aislamiento por anexo. La integración opcional del cliente de arreglos no recibió bundle y figura expresamente como SKIP.

## Validación del cliente

- 1.069 pruebas móviles en 97 archivos aprobadas; 19 del repositorio de paquetes.
- TypeScript y paridad en/es/ko/tr aprobados.
- Exportaciones Hermes Android e iOS aprobadas con origen QA `https://lvm-qa.invalid/api`.
- SHA-256 Android: `e1a2d7c1f618d34beaac1b57b1531d0b9475309a27f1abf8566412b66d05825e`.
- SHA-256 iOS: `a9e6d3323ea88194c0a2102823f04dadbf1378b1b670fddd85a5a60237d488c8`.

Las exportaciones no son APK instalados ni certificación física. El HONOR apareció inicialmente autorizado y después desapareció de ADB antes del build instalado. Sigue pendiente la prueba en dispositivo de esta revisión: archivos Expo, navegación, compartir, reinicio, TLS y Keystore.

Se verificó la retirada de contenedores, redes, etiqueta de imagen y fuente temporal exclusivos del gate. No se modificaron producción, main ni PR.
