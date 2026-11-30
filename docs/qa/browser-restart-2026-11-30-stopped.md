# Ensayo de reinicio completo de Chromium: detenido

Fecha: 30 de noviembre de 2026. Gate `8a495877-90ac-46cf-ab80-19ce3ee2d733`. Runner Service `07448cfea9782319245d307a12f8e33cd4064ad7`; cliente Worship `c86b17f009e4d29c22f52b06e8a4a96529be2a2f`.

Actualización: el [ensayo posterior con base API corregida](browser-restart-2026-11-30.md) fue aprobado. Este informe conserva el resultado fallido original sin sobrescribir su evidencia.

## Cambio preparado

El runner de Worship usa un perfil persistente exclusivo del ensayo. Cierra el contexto persistente, exige que el navegador anterior quede desconectado y abre un proceso nuevo con ese mismo perfil, sin conexión antes de navegar. Comprueba la cookie Secure/HttpOnly sin reinyectarla. El recorrido preparado compara el diario completo y su UUID pendiente, reconecta con PostgreSQL y repite el cierre/apertura después de recuperar un borrador privado.

El perfil se elimina al terminar: no se incorpora a la evidencia porque contiene cookies y almacenamiento privado de QA. El runner de Service conserva su modo anterior sin perfil persistente.

## Resultado observado

**Falló el acceso inicial al culto, antes del primer reinicio.** La aserción de la cabecera `Culto Worship QA real` encontró la pantalla de inicio de sesión. Se detuvo el ensayo y no se repitió ni se modificó el producto para sortear la prueba.

El alta de la cuenta aislada devolvió 201 y las solicitudes directas del runner a `/api` crearon correctamente iglesia, anexo, canción, versiones, culto y configuración offline. Esto no acredita el acceso autenticado desde la aplicación. El reporte registra `passed: false`, `browserRestarts: 0` y ningún check funcional aprobado.

La compilación de QA se ejecutó con `VITE_API_URL=https://lvm-qa.invalid:5195`, sin `/api`. El singleton Web pasa esa variable directamente a `createLvmBackend`, que añade `/auth/session` y `/data`; por tanto, ese build apunta la autenticación a `/auth/session` en lugar de `/api/auth/session`. Esta configuración incompleta explica la discrepancia con las peticiones correctas del runner. No se presenta como una regresión demostrada de la sesión del producto ni como fallo del SQL.

La compilación Web, lint y comprobación sintáctica de ambos scripts terminaron correctamente. También se observó la advertencia de `VITE_SITE_URL` ausente durante el build; no se certifica su metadata pública. Los generadores SEO/sitemap se omitieron por ser preview de QA.

## Limpieza comprobada

[Resultados](browser-restart-2026-11-30-stopped/results.json) · [Limpieza del cluster](browser-restart-2026-11-30-stopped/cleanup.log).

El reporte confirma `qaClusterRemoved: true` y `browserProfileRemoved: true`. La inspección posterior encontró cero contenedores/redes con la etiqueta exacta del proyecto QA, ausencia de `/tmp/lvm-arrangement-browser-qa-8a495877-90ac-46cf-ab80-19ce3ee2d733` y ausencia local de `browser-profile` y `tls.key`.

## Siguiente acción

Preparar un build con base `https://lvm-qa.invalid:5195/api` y `VITE_SITE_URL` de QA, comprobar explícitamente su acceso a `/api/auth/session` y ejecutar un ensayo nuevo. No reutilizar cookies ni el entorno eliminado. El reinicio completo del navegador sigue **pendiente**, al igual que la validación física Expo aplazada por el usuario. No hubo merge ni despliegue; producción y autenticación nativa productiva permanecen sin cambios.
