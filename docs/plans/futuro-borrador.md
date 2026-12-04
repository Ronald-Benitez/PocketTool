# Borrador — Pendientes futuros

**Cuándo leer:** al planificar una fase posterior a la 13.
**Resumen:** pendientes que no forman parte de las fases cerradas.
No implementar aquí sin convertirlos en una fase con plan aprobado.
**Secciones:** [Plan mensual](#plan-mensual) · [Otros](#otros)

## Presupuestos

**Estado:** cerrado en la Fase 20. Ver
[`../legacy/fase-20-budget-plan.md`](../legacy/fase-20-budget-plan.md).

## Otros

- Evaluar un botón manual de actualizar en Resúmenes si el refresco por foco no
  cubre algún flujo. Hoy el refresco por foco está implementado en Inicio,
  Registros, Resúmenes y Personas.
- Revisar el comportamiento de `GroupSelector` al borrar el último grupo si
  aparece otro flujo que no pase por la limpieza actual.
- **Ahorros y backups anteriores:** si se importa un respaldo creado antes de
  las migraciones de movimientos, el `initial` puede volver a quedar después de
  los movimientos y deformar el gráfico. La importación debe reparar o reordenar
  `SavingsHistory` después de restaurar, no confiar solo en las migraciones que
  ya corrió esa base.
