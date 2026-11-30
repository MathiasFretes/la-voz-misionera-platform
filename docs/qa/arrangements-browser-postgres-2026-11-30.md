# Arreglos — navegador y PostgreSQL reales

Resultado: **aprobado en QA aislado**, sobre el candidato Service `4872ccb6f400ca7519ac2c61c1c9ed94bc62ac81`. No cierra la fase 2 completa, no aplica la migración 014 a producción ni integra la selección de arreglos en Worship.

## Entorno

El runner `scripts/run-arrangements-browser-isolated.mjs` crea un proyecto Docker nuevo por ejecución mediante `suite-api/test/arrangements-browser-qa.sh`. PostgreSQL utiliza tmpfs, una base vacía y secretos generados para ese ensayo. PostgreSQL/PostgREST no publican puertos. La API se vincula exclusivamente a `127.0.0.1` con puerto efímero; un túnel SSH lleva esa API a un proxy HTTPS local de QA que sirve el build de Service. No modifica Caddy ni utiliza volúmenes, secretos o bases productivos.

El origen es `https://lvm-qa.invalid:5195`, con certificado autofirmado de un día y excepción de confianza en el contexto de prueba. Esto comprueba el recorrido HTTPS y la cookie real `__Host-lvm_session` Secure/HttpOnly; **no certifica una cadena TLS pública**. Las solicitudes autenticadas se realizan dentro de Chromium para conservar la resolución del host QA y el procesamiento real de cookies. No se intercepta ni simula la API del recorrido final.

La única preparación privilegiada crea el rol administrativo de una cuenta nueva dentro del contenedor QA. La publicación de canción, organización, anexo, arreglos, propuestas y aplicación se realiza por la API autenticada. La autenticación nativa de esa API permanece explícitamente desactivada.

## Recorrido acreditado

1. El navegador busca una canción publicada y crea el arreglo, con letra y acordes. La consulta a PostgreSQL mediante las RPC confirma la revisión 1 y la canción fuente.
2. Se prepara e incorpora en Service una propuesta que usa dos veces esa versión, en G y A. Se conserva el elemento manual y el bajo transpuesto `A/C#`.
3. El usuario edita el nombre sin guardar; cierra el editor, recarga la página y recupera su borrador.
4. Otra solicitud autenticada guarda la revisión 2. El guardado de la copia anterior desde la interfaz devuelve un `409` real y conserva su texto.
5. El usuario consulta el historial y elige explícitamente la versión 1 como contenido para una revisión basada en la cabecera actual. Cambia la preparación a ensayada y guarda la revisión 3.
6. La API confirma las revisiones `[3,2,1]`, que el documento de la versión 1 permanece idéntico y que el culto aprobado continúa exactamente igual después de las actualizaciones del arreglo.
7. La captura de 390 px fue inspeccionada; no hay desbordamiento horizontal ni errores de página en el recorrido ensayado.

Los contenedores, redes y secretos propios se retiraron al finalizar; el runner confirma esa limpieza. La clave TLS privada local se eliminó y no aparece en el informe. Los fuentes y logs de QA se conservan como evidencia, sin credenciales.

## Trazabilidad

Ejecución aprobada: `f5825b1e-914c-4e92-bc73-27258d82f014`. Evidencia local en `test-results/arrangements-real/f5825b1e-914c-4e92-bc73-27258d82f014/`: `results.json`, `startup.log`, `cleanup.log`, `real-conflict-desktop.png` y `real-catalog-mobile.png`. El informe conserva el commit del producto, hash del archivo de fuentes API, estados de respuesta sin cookies/cuerpos y las comprobaciones ejecutadas.

La evidencia revisable también se conserva junto a este documento: [resultado estructurado](arrangements-real-2026-11-30/results.json), [conflicto en escritorio](arrangements-real-2026-11-30/conflict-desktop.png), [catálogo móvil](arrangements-real-2026-11-30/catalog-mobile.png) y [limpieza](arrangements-real-2026-11-30/cleanup.log). No se incluyen cookies, contraseñas, claves privadas ni contenido institucional productivo.

Los dos primeros intentos se detuvieron por configuración del ensayo: publicación del puerto en una red Docker interna y resolución del dominio QA en el transporte Node de Playwright. Ambos entornos se limpiaron. Se añadió una red frontal propia con publicación limitada a loopback y se llevaron las solicitudes al navegador. No se cambió código de producto para superar esos fallos.

Para repetir desde un checkout del candidato: compilar Service con `VITE_SERVICE_AUTH=1` y `VITE_SERVICE_PLANNING=church`, y ejecutar `node scripts/run-arrangements-browser-isolated.mjs`. Requiere el alias SSH autorizado, Docker en el host QA, Chromium de Playwright y OpenSSL. Se detiene si el puerto no es loopback, falla una comprobación o no se puede confirmar la limpieza. No es un despliegue.

## Pendiente

Catálogo y selección de versiones exactas en Worship Web/Expo, recuperación offline de esas selecciones, importación masiva y el alcance restante del plan. El ensayo físico Expo sigue aplazado. Esta evidencia une la administración Web con PostgreSQL real; no sustituye las pruebas de los clientes musicales todavía no conectados.
