# C. Matriz de calidad

Corte2026-12-02. 0 P0 demostrados; 10 P1 y 5 P2 abiertos. El alcance no incluye una auditoría de seguridad ofensiva completa.

| ID  | Gravedad | Hallazgo / evidencia                                                                                                           | Responsable                          | Criterio de cierre                                                                                             |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Q01 | P1       | Primer acceso editor offline: Bootstrap local: 1.083 tests; API/PG y dispositivo nuevos no ejecutados.                         | Worship/QA                           | Descarga nueva → cerrar → API inaccesible → editar → UUID → 409 → Service → Presenter, mismo candidato.        |
| Q02 | P2       | UX-1/UX-2 fuera del candidato: PR #6 con textos ES/errores; main y rama actual no lo contienen íntegramente.                   | Worship                              | Integrar selectivamente correcciones, tipos/i18n/tests y prueba focalizada de Cuenta/401/403/404/409.          |
| Q03 | P1       | Service #25 conflictivo: GitHub mergeable=false; #26 depende de #25.                                                           | Integración                          | Resolver en rama de revisión contra main, preservar harness actual, CI completo; no fusionar sin autorización. |
| Q04 | P1       | CI ausente en candidatos y checks móviles no bloqueantes: 35a5389/6444dae sin check-runs; workflow conserva continue-on-error. | QA                                   | CI del SHA a integrar y pasos individuales sin fallos; acordar política de bloqueos.                           |
| Q05 | P1       | Trazabilidad documental divergente: Roadmap 24/11 y manifiesto agregado 21/11 vs VPS con 013.                                  | Service/Operaciones                  | Revisar/integrar este corte; sincronizar inventario activo solo con autorización productiva.                   |
| Q06 | P1       | Revisión independiente pendiente: Informes físicos complete:false y operatorReportedPassed:true.                               | Revisor no ejecutor, aún sin asignar | Revisor distinto contrasta hashes, SQL, solicitudes y capturas redactadas; aceptación explícita.               |
| Q07 | P1       | 014 y clientes nuevos solo QA: Producción termina en 013; catálogo versionado requiere 014.                                    | Service/Worship                      | Gate coordinado candidato/API, respaldo/restauración, rollback con datos; despliegue separado autorizado.      |
| Q08 | P1       | Recuperación externa dependiente de PC: Timer activo; copia externa DPAPI manual; última restauración diaria no repetida.      | Operaciones                          | Restauración aislada del backup seleccionado y estrategia externa automática con recuperación ensayada.        |
| Q09 | P2       | Mensaje genérico ante API inaccesible: HONOR lector muestra conexión/espacio aunque paquete sigue legible.                     | Worship                              | Distinguir red/almacenamiento en la frontera, conservar lectura y probar ambos fallos.                         |
| Q10 | P1       | Studio aún depende del backend anterior: README/config Swift SUPABASE_URL; sin gate macOS/VPS.                                 | Worship Studio                       | Adaptador VPS/Keychain y ejecución macOS antes de distribuir Studio; no altera el gate Web.                    |
| Q11 | P1       | Gates de distribución y salida física abiertos: Debug QA no es firma/NSIS/NDI/OBS/proyector.                                   | Presenter/Mobile                     | Ensayar cada release en equipo limpio y dispositivos físicos delimitados; firma y aceptación propias.          |
| Q12 | P2       | Cobertura 16 KB y otros dispositivos incompleta: 28 ELF/ZIP corregidos; HONOR de páginas 4 KB.                                 | Worship Android                      | Build/emulador/dispositivo 16 KB cuando disponible; no volver a afirmar certificación física 16 KB.            |
| Q13 | P2       | Coste y portabilidad de QA: Scripts de SDK/JDK/SSH locales; Service jsdom 17 entornos y advertencias.                          | QA                                   | Documentar dependencias y parametrizar harness; perfil reproducible antes de ampliar paralelismo.              |
| Q14 | P1       | main sin protección: Los seis branches main reportan protected:false.                                                          | Propietario/Integración              | Definir revisión/checks requeridos y autorizar aplicar protección; no cambiar reglas automáticamente.          |
| Q15 | P2       | QA antiguo persistente en VPS: Contenedores lvm-planning-qa y tls históricos en loopback; no pertenecen al ensayo actual.      | Operaciones                          | Inventariar propiedad/retención antes de limpiar; no eliminar recursos ajenos.                                 |

## No reabrir sin regresión

B1–B5 del editor y G1/G2 permanecen cerrados en su alcance. En producción012 y flag0 comprobados hoy. El fallo de conexión con rol postgres durante el inventario fue una suposición incorrecta del comando de auditoría: el rol de inicialización es lvm_owner; la consulta READ ONLY correcta pasó. No fue un fallo del servicio.

ONNX LOAD/ZIP y UI obsoleta del paquete fueron defectos reproducidos, corregidos y probados en f75a004d/805a420; no se vuelven a presentar como bloqueantes actuales. El lector revocado no resucitó en HONOR. La repetición de UI del selector de tono de noviembre no constituye un crash demostrado.

## Cobertura y límites

- Pruebas frescas: 74 Service,21 API,41 Pública,8 contrato Presenter PASS; sin nuevos writes contra producción.
- Evidencia física25/11: login/TLS positivo/SecureStore cifrado/diario/409/revocación, limitada al candidato antiguo y HONOR.
- Evidencia física02/12: lector, recursos, diagramas, reinicio y archivo real en Electron; sin auditoría nueva del Keystore ni 409 del nuevo editor.
- Web30/11: dos procesos Chromium offline, respuesta idempotente, conflicto real, Service y Presenter real. Cuentas administrativas QA no certifican todas las interfaces de roles reducidos.
- SKIP conocidos: cliente de arreglos omitido por algunos runners de paquetes; generadores SEO/sitemap omitidos en preview; no confundir con PASS del alcance omitido.
- Main CI verde histórico y jobs móviles warn-only no prueban el último candidato. Mac/16KB físico/pedal/OBS/proyector/distribución firmada siguen sin gate nuevo.

Los reportes físicos conservan complete:false hasta revisión independiente. No hay revisor distinto designado en esta ejecución.
