# Fase 27 — Cobertura de captura por bloques

**Cuándo leer:** al extender la captura de montos a una vista del drawer o al
revisar el detalle de la Fase 27.
**Leer solo si:** necesitas el checklist de cobertura por bloques.
**Resumen:** checklist de bloques para que cada vista del drawer provea
`MoneySourceProvider` y la captura a bolsas autocomplete nombre y descripción.
**Secciones:** Regla (12) · Bloques (20) · Procedimiento (57) · Resultado (67).

**Estado:** ✅ Completo · **Fase:** 27 · **Fecha:** 2026-12-04

## Regla

Cada bloque debe envolver sus montos capturables en `MoneySourceProvider` con
`kind`, `name`, `scope` y `groupName` cuando aplique; probar nombre y descripción
en la hoja; y actualizar la ayuda si cambia el texto visible. La regla permanente
vive en [`app/AGENTS.md`](../../app/AGENTS.md) y el dominio en
[`bags.md`](../architecture/domains/bags.md).

## Bloques

| Bloque | Vista(s) | Estado |
| --- | --- | --- |
| A | Inicio y bloques del dashboard (saldo, pendientes, ahorros, presupuesto, créditos, vehículo) | ✅ |
| B | Registros | ✅ |
| C | Compromisos: fijos y financiamientos | ✅ |
| D | Personas y compartidos | ✅ |
| E | Resumen: balance, categorías, métodos y tipos | ✅ |
| F | Créditos | ✅ |
| G | Ahorros | ✅ |
| H | Compras | ✅ |
| I | Presupuestos | ✅ |
| J | Vehículo: combustible y mantenimiento | ✅ |
| K | Cierre | ✅ |
| L | Bolsas | ✅ (captura desactivada a propósito) |
| M | Ayuda y Ajustes | N/A si no muestran montos capturables |

### Notas de verificación

- A: probado en Inicio con `Balance de consumo` → “Seleccionado de Inicio”.
- B: probado con `Water` → “Seleccionado de un registro del grupo …”.
- C: probado con `Rent` → “Seleccionado de un fijo”. Financiamiento sin datos
  en el emulador; rutas y proveedores conectados.
- D: probado con `Saldo - Karen` → “Seleccionado de personas”.
- E: probado con `Debit expense - Super` → “Seleccionado de resumen por
  categoría”.
- F: probado con `Créditos` → “Seleccionado de créditos”; cada tarjeta usa el
  nombre del método.
- I: probado con `November` → “Seleccionado de presupuesto”; líneas y plantillas
  usan su nombre.
- J: probado con `Empana movil` → “Seleccionado de vehículo”; combustible y
  mantenimiento usan su propio `scope`.
- K: probado con `Disponible` → “Seleccionado de cierre”.
- G: probado con `Multimoney` → “Seleccionado del ahorro …”.
- H: total de compra con “Seleccionado de la compra …”.

## Procedimiento

1. Identifica los montos visibles del bloque y su dato de origen.
2. Envuelve cada monto o tarjeta en `MoneySourceProvider`.
3. Define `kind`, `name`, `scope` y `groupName`; usa los `scope` existentes en
   `bags.context` o agrega uno bilingüe.
4. Si el monto está dentro de un gesto o `Pressable`, agrega un `onLongPress`
   explícito que llame al handler de captura.
5. Prueba en claro/oscuro y actualiza esta tabla.

## Resultado

Todos los bloques A–L quedaron cubiertos; M no aplica. La regla se mantiene para
secciones nuevas en [`app/AGENTS.md`](../../app/AGENTS.md). Verificación de la
fase en [`fase-27-bolsas-mano-alzada-plan.md`](fase-27-bolsas-mano-alzada-plan.md).
