# Integración del lector: grados, simplificación y preservación musical

Gate real aprobado `952dd713-4d96-4424-85ef-3fef5186af71`. Worship `fb25519dd49c63b6648972575e2148f9873c3f92`; runner Service `e799a753b22c67f812b16bf0994feeb55a8589e4`.

## Consolidación del candidato

Los cambios existentes de `claude/musical-presentation-20261130` se incorporaron mediante cherry-pick en la rama candidata de arreglos/importación: origen `509ea899b` → `872b226cb`, origen `b96dc1404` → `ef14a6970`. No se fusionó un PR ni se modificó main. Así, grados relativos, simplificación opcional y preferencias nativas se verifican junto con los avances recientes en lugar de duplicarlos.

Se corrigió un defecto compartido: dividir por `/` podía truncar `C6/9/E` a una extensión incompleta y perder su bajo. El reconocimiento común de símbolos completos distingue `6/9` de la barra de bajo. Transposición, Do–Re–Mi y grados conservan la estructura: `C6/9/E` → `D6/9/F#`, `Do6/9/Mi`, `1(6/9)/3`. La simplificación explícita produce `C/E` o `1/3`. Anotaciones desconocidas y texto como `A Dios cantamos` se conservan, sin transponer palabras.

Las extensiones `sus` y `add` no se eliminan sin su opción adicional. Se añadieron regresiones para `add#11`, `addb5` y varias extensiones `add`. Las funciones actúan sobre lectura; no reescriben letras, snapshots institucionales ni propuestas.

Web ahora muestra un aviso cuando falla la persistencia de preferencias: se aplican a la sesión pero podrían perderse al reabrir. La primera simulación de fallo interceptaba `Storage.prototype`, no el objeto localStorage del harness, y por eso no provocó el fallo esperado; se corrigió esa simulación. La prueba comprueba el aviso y la lectura temporal. Expo conserva su guardado serializado y error visible existente.

## Evidencia real Web/API/PostgreSQL

[Resultado y solicitudes](reading-integration-2026-11-30/results.json) · [Captura móvil inspeccionada](reading-integration-2026-11-30/reading-options-mobile.png) · [Limpieza](reading-integration-2026-11-30/cleanup.log).

Tras repetir el flujo anterior de filtros, versiones históricas, dos reinicios offline, conflicto 409, incorporación y borradores privados, se creó una canción original QA en C con `[C6/9/E]Texto original para lectura musical`.

Desde la biblioteca real se abrió el visor y sus controles: grados mostró `1(6/9)/3`, simplificar mostró `1/3`, retirar grados mostró `C/E`. Después de recargar siguió `C/E`. La consulta a PostgreSQL devolvió exactamente el ChordPro original, sin simplificación persistida. La captura de 390 px muestra el acorde simplificado y letra; el diagrama conserva el símbolo original y comunica que no dispone de esa digitación, sin inventar una.

El hash de `dist/index.html` ensayado fue `4e242d797b01146f135065fa942a71899e08a575428d05564d87e2bece2a15dd`. Build preview con base API QA `/api`; no se generaron SEO/sitemap productivos. Exportaciones Hermes y regresiones se detallan en Worship `apps/web/public/wiki/evidence/reading-integration-2026-11-30.md`.

La repetición completa del candidato final aprobó **652 pruebas Web en 105 archivos**, con dos workers, y **1.013 móviles en 92 archivos**. TypeScript, lint y paridad i18n se comprobaron durante la integración. Esto acredita la combinación candidata de código, no CI de un nuevo main ni instalación del cliente nativo.

## Limpieza y límites

Se comprobó ausencia de contenedores/redes con la etiqueta exacta del proyecto, fuentes temporales, perfil Chromium y clave TLS. No hubo cambio de esquema, merge ni despliegue. La autenticación nativa productiva permanece desactivada.

La UI nativa se compiló; no se instaló en el dispositivo. El gate Web no sustituye prueba de Expo/Performer físico, pedal, proyector, OBS o NDI y no volvió a ejecutar Presenter. Tampoco certifica todos los roles: la cuenta QA administradora prepara fixtures propios. Los símbolos no reconocidos se conservan; no se anuncia un parser universal de notación musical ni cobertura completa de digitaciones.

La fase 2 sigue abierta: faltan diagramas/paridad restante, validación física aplazada y consolidación/revisión de otras ramas. Las fases posteriores del plan no se dan por completadas con esta integración.
