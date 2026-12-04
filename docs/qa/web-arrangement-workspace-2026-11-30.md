# Worship Web — diario compartido y verificación PostgreSQL

Actualización posterior: [pantalla Web contra API/PostgreSQL reales](worship-web-postgres-2026-11-30.md), aprobada. Este informe conserva el alcance del ensayo separado anterior.

Ejecución `2faabbdb-6672-46c0-a4e6-df4a0f3f7ce2`. Service `21acac4698bba9e3781738398995b2a8d4f1aa14`, Worship `a3a494859579dae534bb24d65b86b5f521b79c56`.

El cliente Web candidato utiliza el diario existente de Expo, añadiendo un ejecutor exclusivo proporcionado por el host Web para serializar lecturas/modificaciones entre pestañas mediante Web Locks. Los clientes nativos conservan su serialización anterior. No se añadió otra cola de envío.

El gate del núcleo real contra PostgreSQL 17 y API aislados pasó: anexo en contexto, rechazo de otro anexo antes de guardar, selecciones versionadas y canciones comunes, recuperación offline de la instancia, UUID persistido, contenido estructurado, procedencia por ordinal y conservación del culto aprobado. La suite oficial de identidad/autenticación pasó en sus tres modos; ocho comprobaciones offline continuaron aprobadas.

[Informe estructurado](web-arrangement-workspace-2026-11-30/report.json) · [registro](web-arrangement-workspace-2026-11-30/integration.log).

La inspección final confirmó cero contenedores y redes Compose del proyecto `lvm-suite-lvm-suite-integrationq5rrdv`, y ausencia de su carpeta temporal de fuentes. No hubo acceso a producción.

## Alcance de interfaz separado

Worship incorpora un editor para enlaces con anexo explícito y mantiene el workspace previo para los enlaces anteriores. Sus pruebas Chromium usan transporte simulado: dos pestañas, persistencia tras recargar, versiones/tonos, envío y alcance de los controles en 390 px. El informe del cliente y las capturas están en `apps/web/public/wiki/evidence/web-arrangement-workspace-2026-11-30.md` y `test-results/annex-workspace` de Worship.

**Falta el gate conjunto de la nueva pantalla Web contra API/PostgreSQL reales.** Las pruebas separadas del núcleo y de Chromium no lo sustituyen. Falta además certificar recuperación de borradores anteriores y paridad de las herramientas musicales del workspace. La validación física del selector Expo continúa aplazada. No se fusionaron PR ni se desplegaron cambios.
