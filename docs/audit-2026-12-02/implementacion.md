# D. Plan de implementación y responsabilidades

## Próxima vertical prioritaria

**Entrada offline completa desde una descarga nueva, sin visita previa al editor.** Cierra el hueco entre lector de paquetes y diario musical; aporta más valor inmediato que otra capacidad aislada. Afecta Service/API/014, Worship Web/Expo, contratos 0.1 y entrega a Presenter. La prueba de25/11 no se repite como pendiente: se vuelve a ensayar solamente lo afectado por el bootstrap y las herramientas recientes sobre un candidato único.

1. Inventariar cambios locales sin mezclarlos con documentos. Preparar bootstrap solo con permisos/revisión del intercambio autenticado, sin promover un manifiesto a credencial y sin sobrescribir diarios/pending/conflictos. Mantener snapshots estructurados y cada aparición.
2. Corregir UX-1/UX-2 desde #6 sobre la rama actual, conservando los avances de arreglos y recuperación. Pruebas de401/403/404/409/red/almacenamiento; no divulgar detalles arbitrarios del servidor.
3. Gate PostgreSQL/API aislado del cliente exacto: descarga, diario nuevo durable separado, reinicio, edición offline, mismo UUID, reconexión, conflicto, permisos/anexo y preservación de elementos manuales. Si falla, detener y conservar evidencia.
4. Build Android nuevo con TLS/CA efímera y protección ELF/ZIP; HONOR solo para el recorrido nuevo. Exportación real a Presenter, perfil aislado, guardar/reiniciar. No proyector implícito. Revisor distinto comprueba evidencia antes de aceptar.
5. Preparar dependencias PR24/25/26 y candidato musical sin duplicar commits ni borrar ramas. #25 necesita resolver conflictos; #26 sigue apilado. #24 es documental e independiente, pero su texto ya vuelve a quedar desactualizado frente013. No fusionar ni retargetear automáticamente.

## Backlog por prioridad

**P0:** ninguno demostrado; cualquier pérdida de datos, fuga de ámbito o fallo de migración detiene el recorrido y se reclasifica.

**P1, entrega inmediata:** Q01,Q03–Q08,Q14; review de014 y QA de candidato, CI completo y revisión independiente. Q10/Q11 bloquean sus distribuciones específicas, no el desarrollo Web.

**P1, siguientes entregas de producto:** recuperación de cuentas M9; personas/equipos/ministerios/funciones y disponibilidad por anexo M10; CMS/medios y contenido editorial M12; API pública versionada y completar acciones/páginas M13. Primero permisos/contrato, después UI y gate con dos anexos. Cupos y asistencia requieren servidor.

**P2:** fase3 (línea/acorde, posición, pedal, paridadExpo), tutoriales instrumentales acotados, Biblia/biblioteca autorizadas, comunidad moderada y flyers/ONNX bajo demanda. Respetar el orden del plan; no habilitar comunidad sin moderación ni contenido sin derechos.

## Frentes de un desarrollador

| Frente           | Propiedad                                        | Dependencia / gate                                                                    |
| ---------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Service          | Identidad, anexos, organización, CMS, SQL/API    | Define permisos y revisiones antes de activar consumidores                            |
| Worship          | Catálogo/arreglos, diario, ensayo, UX            | Consume contrato versionado; no crea segunda identidad o CMS                          |
| Presenter/Mobile | Remote, nativo, distribución                     | No cambia Service0.1 unilateralmente; hardware y firma por release                    |
| Web Pública      | Publicaciones, navegación y formularios          | Solo publicaciones CMS y endpoints públicos; no consulta privados                     |
| Integración/QA   | Contratos, CI, migraciones, evidencias, rollback | Matriz de compatibilidad por SHA; revisor independiente externo a ejecución pendiente |

Un cambio de contrato exige decisión registrada, fixture común y compatibilidad de productores/consumidores. Anexo organizativo y rama musical son identificadores distintos. Cada paso tiene rama pequeña; main/despliegue son aprobaciones independientes.

## Criterios de próximas entregas

- V1 offline: flujo íntegro citado con primer acceso real, cero duplicados, 409 explícito, datos manuales preservados y dos cuentas/anexos; sin credenciales en diario.
- V2 identidad/organización: dos anexos y persona multimembresía, selector no amplía permisos; exportaciones/notificaciones quedan limitadas; recuperación de cuenta comprobada.
- V3 CMS/Pública: borrador no público, aprobación/publicación/retiro y medios con fuente; formularios y18 rutas con estados vacíos/errores reales; API versionada.
- V4 distribución: builds firmados, arranque limpio/migración de preferencias, rollback compatible; gates físicos concretos.

Después de este diagnóstico, la tarea segura es revisar y validar la prueba de integración ya escrita para V1, usando fuentes comprometidas y clúster desechable. No continuar con un despliegue ni aplicar014 a producción.
