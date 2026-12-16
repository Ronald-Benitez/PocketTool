# Ahorros

**Cuándo leer:** al tocar metas, movimientos, aportes y vínculos con registros.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `Savings`: cuentas/metas con meta global opcional, regla de aporte, estado y
  modo de `Records`.
- `SavingsHistory`: movimientos tipados (inicial, aporte, retiro, interés,
  ajuste) con persona, periodo, notas y vínculo opcional a `Records`.
- `SavingsSettings`: valores por defecto de registros y color del trofeo.
- Dominio en `src/domain/savings/`: balances, metas, aportes, proyección y
  gráficos.
- El aporte sugerido es proporcional a la parte propia o a la persona
  seleccionada; la regla se mantiene hasta que el usuario la cambie.
- Detalle en `docs/legacy/fase-11-ahorros.md` (histórico).
