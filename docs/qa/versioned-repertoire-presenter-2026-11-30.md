# Repertorio versionado Web → PostgreSQL → Service → Presenter

Actualización posterior: la [recuperación explícita de borradores Web anteriores](legacy-draft-recovery-2026-11-30.md) ya tiene implementación y gate propio. Los límites de este informe conservan el alcance de su ejecución original.

## Procedencia del archivo

El gate Web real se repitió como `05e71144-21d4-4957-bd79-5af15ee93ba9`, con Service/runner `7d0a567604e26158f6ad04ec744307b45ad94895` y Worship `6f17725020f331847990616a02d0d1f29faa7939`. La compilación funcional de Worship corresponde a `87412f584`; los commits posteriores hasta el candidato citado contienen pruebas/documentación. El [informe Web](versioned-repertoire-presenter-2026-11-30/web-results.json) registra la huella del artefacto y las solicitudes reales.

Desde el botón **Descargar WorshipPlan** se descargó el [archivo musical](versioned-repertoire-presenter-2026-11-30/downloaded-worship-plan.json) y se comparó íntegramente con la propuesta que devuelve PostgreSQL tras resolver el conflicto. La incorporación posterior en Service generó el [Service 0.1 completo](versioned-repertoire-presenter-2026-11-30/complete-service-for-presenter.json). No se recrearon a mano las canciones para el ensayo de Presenter.

El archivo completo conserva un anuncio manual y tres apariciones musicales: dos de la versión histórica 1, en tonos C y A, y una canción común en D. SHA-256 del Service importado: `f66185e555be5dfcbe1167971601f6d841191b294a6a6458c45b2fdf16431653`.

## Presenter real en Windows

Se ejecutó `scripts/verify-presenter-service.mjs` con el archivo completo. Se utilizó la instalación local compilada de Electron y un perfil nuevo en `D:/lvm-qa/arrangement-presenter-1a2c6c34-cc13-4d7c-8d1b-4a7e1b3388ac`. El script comprueba que `config.json` apunte exclusivamente a ese directorio de datos QA; no abre los datos habituales del usuario.

- Se completó el asistente de ese perfil e importó el archivo mediante la acción de importación de la aplicación.
- El proyecto guardado contiene cuatro referencias, con tipos `ANNOUNCEMENT/SONG/SONG/SONG` e identificadores únicos. Los nombres repetidos no colapsaron las apariciones.
- Se leyeron los archivos `.show` realmente guardados por Electron. Para cada canción se comparó el tono de `meta.key`, cada línea de texto y cada acorde con su posición UTF-16. Los tonos C/A/D, bajos, letra con corchetes literales y emoji coinciden con el Service de entrada. El anuncio manual conserva título y cuerpo.
- Se cerró Presenter y se abrió otra vez el mismo perfil. Con las solicitudes HTTP/HTTPS bloqueadas durante la verificación se abrió el proyecto y su canción; la letra se mostró en `.previewOutput` y se inspeccionó la captura.

[Resultado Electron](versioned-repertoire-presenter-2026-11-30/presenter-results.json) · [Integridad musical](versioned-repertoire-presenter-2026-11-30/musical-integrity.json) · [Proyecto guardado](versioned-repertoire-presenter-2026-11-30/imported-project-evidence.json) · [Vista previa tras reabrir](versioned-repertoire-presenter-2026-11-30/offline-preview.png).

## Versiones y límites

El checkout de Presenter está en `54b7a2681a3c296df98d1181562087b8b78d3db5`, con una modificación preexistente en `public/assets/pdf.worker.min.mjs` que se conservó. **No se reconstruyó ni modificó Presenter para este gate**: la evidencia identifica los binarios realmente ejecutados mediante hashes de `build/electron/index.js` y `public/build/bundle.js`. No certifica que esos binarios representen un nuevo `main` ni valida la identidad visual más reciente; la captura muestra la marca de esa compilación local.

No se probó proyector, NDI, OBS, instalador firmado ni distribución. La vista previa local y la preservación del archivo no sustituyen una prueba de salida física. La prueba física del selector Expo sigue aplazada. La recarga offline de Worship se realizó dentro del navegador abierto, no reiniciando todo su proceso.

El entorno Web/API/PostgreSQL quedó retirado: la inspección por etiqueta Compose confirmó cero contenedores y redes del proyecto y ausencia de su carpeta temporal de fuentes. Las claves privadas TLS de QA no se conservaron. No se fusionaron PR, no se cambió producción y no se aplicó la migración 014 fuera de QA.
