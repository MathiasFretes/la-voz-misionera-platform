# Recuperación explícita de borradores anteriores

Gate real aprobado: `20ecc22a-a38a-4727-974e-9ef958a9b864`. Service/runner `f2bea3b8eb0b6334a1952cdf175e3497f8de9ef6`; Worship `3ee2991ea0d92ef41d78c0b893deeb1fd8d7a3cf`.

## Comportamiento

El editor Web por anexo permite listar borradores anteriores de la misma cuenta, iglesia y culto, revisar sus canciones/tonos/notas y confirmar expresamente su copia. Se conserva el contexto de Service actual y se reemplaza únicamente el repertorio local; el original no se modifica ni se elimina. La pantalla avisa del reemplazo y permite descargar el WorshipPlan actual antes de confirmar.

No se migran operaciones pendientes. Un borrador de origen con un envío pendiente debe resolverse en el editor anterior. La recuperación tampoco sobrescribe un destino con operación pendiente. La copia no encola ni envía automáticamente una propuesta a Service.

Se exige contenido musical embebido: no se sustituye una canción faltante por la versión actual del catálogo. Se conservan orden de secciones, apariciones repetidas y tonos independientes mediante snapshots estructurados. No se inventa procedencia institucional: las canciones recuperadas siguen siendo comunes hasta que se elija explícitamente un arreglo versionado.

Las notas por aparición se conservan en el diario privado de esa cuenta/navegador. No se incluyen en WorshipPlan 0.1 ni se envían a Service; la interfaz lo explica. El nombre/contexto del culto no se reemplaza con datos antiguos.

## Protección frente a cambios concurrentes

- El origen se vuelve a leer al confirmar. Si cambió su contenido o metadatos desde la vista previa, se rechaza la copia y se solicita revisarla otra vez.
- El diario compara la generación del destino dentro de su sección exclusiva. Una edición posterior o una operación pendiente impiden el reemplazo.
- Durante la persistencia de la recuperación, los controles de edición se deshabilitan. Un error de almacenamiento conserva el repertorio previo.
- Los originales con metadata ilegible, referencias musicales sin snapshot fuente o ámbito conocido de otro anexo se rechazan; no se omiten elementos silenciosamente.

## Evidencia

[Informe real](legacy-draft-recovery-2026-11-30/results.json) · [Captura móvil](legacy-draft-recovery-2026-11-30/recovered-draft-mobile.png) · [Limpieza](legacy-draft-recovery-2026-11-30/cleanup.log).

El ensayo utiliza la aplicación Web completa, sesión Secure/HttpOnly, API y PostgreSQL 17 desechables. Primero repite selección histórica, recarga offline, reconexión, 409, resolución e incorporación musical. Después crea un borrador anterior propio de QA en el almacenamiento del navegador, abre la recuperación desde sus controles y comprueba que nada se reemplaza hasta confirmar.

Tras copiar y recargar, el nuevo diario conserva tono A, bajo A/C#, notas y snapshot; el original conserva sus bytes y la propuesta de PostgreSQL permanece idéntica. La recuperación no genera una operación de envío. El anexo sigue validándose mediante el contexto de servidor. La cuenta del ensayo es administrativa para preparar sus fixtures; este resultado no amplía la certificación de roles reducidos de la interfaz.

Regresiones: seis pruebas del recuperador, siete del componente Web y dos nuevas del reemplazo atómico en el diario. Suite completa Web: 607 pruebas en 102 archivos; móvil: 977 en 88 archivos. TypeScript, lint, i18n, formato de Service, build Web de preview y exportaciones Hermes Android/iOS aprobados. Los bundles nativos corresponden al cambio compartido de `f08e31e33`; los ajustes posteriores son de interfaz/traducción Web. Android SHA-256 `6a707d8807713eea128ab2f4666aa1c68e0915874d42748a2b92b7402ff1c607`; iOS `b7f59297cbd176a622b99d6509a1b27bb50c0e3e70fdc54ba660c54f50e8f909`.

La inspección final confirmó cero contenedores y redes del proyecto `lvm-arrangement-browser-20ecc22a-a38a-4727-974e-9ef958a9b864`, y ausencia de sus fuentes temporales. No se conservaron claves privadas TLS. La confianza de Chromium está limitada al certificado QA temporal, no constituye certificación de una cadena pública.

## Límites

La recuperación anterior implementada aquí es la del workspace Web con borradores `lvm.worship.service-draft.v1`. Los diarios nativos anteriores sin anexo tienen otro formato y requieren su propio recorrido de recuperación. No se certifica su migración por compartir el diario destino.

Siguen pendientes el reinicio del proceso completo de Worship, prueba física del selector Expo y paridad completa de las herramientas PDF/PPTX/Performer del workspace. La prueba de Presenter anterior mantiene su propio SHA y artefacto; este gate no vuelve a certificarlo. No se fusionaron PR ni se desplegaron cambios.
