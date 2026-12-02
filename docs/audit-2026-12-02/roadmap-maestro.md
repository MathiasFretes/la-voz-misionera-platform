# B. Roadmap maestro cuantificado

Fecha: 2026-12-02. Estado de corte; no autorización de publicación.

## Metodología

Una fila por viñeta funcional del plan original, conservando sus requisitos compuestos. Se añaden 23 tickets canónicos de M7–M14/operaciones que no tienen equivalente íntegro en esas viñetas. Es un **registro nuevo de seguimiento**, no una afirmación de que estos IDs ya existían en GitHub Issues. Las decisiones y exclusiones originales son guardrails: tesorería/viajes/escuela completa fuera, privacidad personal y anexos explícitos, contratos 0.1 y una sola identidad. [Fuente íntegra](plan-fuente.md).

Estados: Pendiente=sin implementación completa identificada; Implementado=código parcial/no evidencia suficiente; Verificado=pruebas de módulo; Integrado=recorrido entre componentes con límites; Aceptado=gate completo aceptado en el alcance histórico citado. Una capacidad compuesta puede permanecer Implementada aunque alguna parte esté probada. `source`, `scope` y evidencia explican las limitaciones de cada fila. `previousState:null` significa falta de baseline fiable, no que antes no existiera código.

Métrica principal: aceptados/total. Por separado, índice de madurez igualitario 0/25/50/75/100, **estimación de orden**, no porcentaje de esfuerzo/tiempo. No hay pesos confiables; no se fabrica un porcentaje ponderado de trabajo. No promediar porcentajes de módulos: agregarlos por filas. Delta y velocidad anteriores N/D.

## Por fase

| Grupo              | Total | Aceptados | Aceptación | Índice de madurez |
| ------------------ | ----: | --------: | ---------: | ----------------: |
| F0                 |     7 |         0 |         0% |             35.7% |
| F1                 |    10 |         0 |         0% |               75% |
| F2                 |    10 |         0 |         0% |             67.5% |
| F3                 |    12 |         0 |         0% |             37.5% |
| F4                 |    10 |         0 |         0% |             12.5% |
| F5                 |     5 |         0 |         0% |               10% |
| F6                 |    11 |         0 |         0% |             15.9% |
| F7                 |    10 |         0 |         0% |                5% |
| F8                 |    13 |         5 |      38.5% |             44.2% |
| UX                 |    11 |         1 |       9.1% |               50% |
| TECH               |    13 |         0 |         0% |             57.7% |
| QA                 |     9 |         0 |         0% |             55.6% |
| Canónico adicional |    23 |         5 |      21.7% |             51.1% |

## Por módulo

| Grupo          | Total | Aceptados | Aceptación | Índice de madurez |
| -------------- | ----: | --------: | ---------: | ----------------: |
| Dirección/QA   |     7 |         0 |         0% |             35.7% |
| M11/W2         |    10 |         0 |         0% |               75% |
| W3             |    27 |         0 |         0% |             43.5% |
| M10            |    20 |         0 |         0% |              8.8% |
| M14            |    22 |         6 |      27.3% |             39.8% |
| M12            |    10 |         0 |         0% |             22.5% |
| UX transversal |    11 |         1 |       9.1% |               50% |
| Integración    |    13 |         0 |         0% |             57.7% |
| QA transversal |     9 |         0 |         0% |             55.6% |
| M7–M8          |     3 |         3 |       100% |              100% |
| M9             |     3 |         0 |         0% |             33.3% |
| M13            |     4 |         0 |         0% |             43.8% |
| W4             |     1 |         0 |         0% |               25% |
| Operaciones    |     4 |         1 |        25% |             56.3% |

## Gates

M7/M8 cerrados históricamente. M9 abierto por recuperación/adopción/rollout. M10 parcial por anexos, no por equipos o convocatorias inexistentes. W2 Web integrado con reinicio real; Expo tiene gate histórico de edición y gate nuevo del lector, faltando continuidad del bootstrap actual. W3/fases2–3 parciales con candidatos. M12 seis colecciones y cuatro superficies conectadas; medios/resto editorial pendientes. M13 18 rutas y cuatro formularios integrados; contenido definitivo/API versionada pendientes. M14 Remote HONOR y marca aceptados en su alcance; distribución, proyección y Studio tienen gates propios.

## Registro completo

[CSV con todos los campos](tickets.csv) · [JSON](tickets.json) · [Resumen calculado](summary.json). Cada ticket contiene responsable, prioridad, estado anterior/actual, método/porcentaje, evidencia, bloqueante y próxima acción. No se declararán nuevos Aceptado sin criterio completo y revisión correspondiente.
