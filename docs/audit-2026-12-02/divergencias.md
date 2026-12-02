# E. Documentación, GitHub, checkout y producción

| Tema                       | Documentación                                     | Estado real al corte                                                | Acción                                                                       |
| -------------------------- | ------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Roadmap                    | Actualizado24/11;012/Expo pendientes              | 012 y013 en VPS; físicos 25/11 y02/12 con límites                   | Esta actualización manda como índice; conservar informes históricos          |
| Producción Service/Worship | Referencias7364/a622/71850                        | 406fa3f1 /3dc0845a; Pública 3d4c9b19                                | Mantener snapshot fechado y comparación por release                          |
| Manifiesto agregado VPS    | Archivo interno21/11 conserva PR19 abierto        | Archivos por producto y GET actual reflejan30/11                    | No usar agregado antiguo como autoridad; corrección remota requiere permiso  |
| PR24/25/26                 | Secuencia pendiente con CI verde                  | Todos abiertos draft;25 tiene conflictos;26 base25                  | Resolver en revisión, no declarar integrados                                 |
| UX Cuenta/403              | PR6 contiene corrección                           | PR6 3/4 verde, fallo manifiesto; actualprofileES sigue inglés       | Rescate selectivo y QA, no solo reejecutarCIviejo                            |
| Código musical             | Algunos informes dicen filtros/paridad pendientes | Ramas35a5389/6444dae contienen gate posterior y herramientas nuevas | Usar última evidencia aplicable, no borrar la fecha del informe viejo        |
| Nuevos HEAD                | 47/58 commits por delante del main                | Sin check-runs sobre los dos HEAD; más cambios locales              | No atribuir CI de main al candidato                                          |
| Bootstrap local            | Tests1083/689 PASS; listo paraQA                  | Sin commit ni gatePG/físico; buildcompleto fallóSEO                 | Implementado/Verificado parcial, no fase aceptada                            |
| API 014                    | Solo QA                                           | Producción termina013                                               | No activar clientes dependientes sin publicación coordinada autorizada       |
| Local Presenter            | Checkout54b7, PDFworker modificado                | No es main limpio4527819; binarios QA identificados porhash         | Conservar cambio ajeno; no atribuir build a checkout                         |
| Local Mobile/V0            | Carpetas extra sin seguir / V0 modificado         | Artefactos IDE y cambios V0 preexistentes                           | No borrar ni migrar automáticamente                                          |
| Studio                     | README describe app y release                     | Windows no acredita ejecuciónmacOS; configbackend previo            | AdaptaciónVPS y QA macOS antes de distribución                               |
| Backup                     | Dump/checksum/restauraciones históricas           | Timer activo ydump02/12; checksum pre013 válido                     | No declarar restaurado el último diario; ensayarlo aislado antes de publicar |

## Evidencia y cobertura de auditoría

Roadmap canónico leído íntegramente; READMEs/arquitecturas de repositorios y las 21 notas QA de la rama musical inventariadas y contrastadas, con informes posteriores que superseden límites antiguos. Se consultaron PR desde24/11 y checks por SHA, fuentes SQL/API/diarios/lector/errores, informe físico25/11 en su rama y reportes nativos/Web recientes. Los JSON/capturas citados conservan su procedencia original; no se vuelven a certificar todos sus bytes o todos los roles en esta auditoría.

Se ejecutaron consultas SQL READ ONLY e inventario/HTTP de producción. No hubo fixtures, restauraciones, migraciones, edición de configuración ni nuevos ensayos de carga contra producción. No se inspeccionó macOS ni se volvió a ejecutar hardware ya aceptado sin motivo.

[GitHub](github-snapshot.json), [checkout](local-snapshot.json), [producción](production-snapshot.json), [resumen](summary.json). Seis main reportan protected:false. No se cambian reglas ni se eliminan las 73 ramas secundarias. Su conteo no equivale a trabajo pendiente de integración.

El seguimiento más reciente fuera de main es docs/plan-maestro-seguimiento.md en da24edf (30/11,14:52:52-03:00), no el roadmap de24/11. Se revisaron íntegramente ese seguimiento y su gate Web/Presenter; no se reabre ese recorrido aprobado. Persisten los pendientes del cliente nuevo. La publicación de esta auditoría aumenta las ramas remotas de79 a80 sin añadir PR.

Inventario de recursos VPS de solo lectura: raíz193GB,6,6GB usados; memoria16GB con unos15GB disponibles. API31,5MiB/PostgreSQL68,2MiB en esa muestra; no es prueba de carga ni certificación de rendimiento.
