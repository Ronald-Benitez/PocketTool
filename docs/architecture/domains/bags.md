# Bolsas

**Cuándo leer:** al tocar bolsas, valores copiados o la captura de montos.
**Resumen:** una bolsa es un cuaderno de cálculo global; sus valores son copias
independientes con signo y nunca mueven dinero.
**Secciones:** Datos · Reglas · Captura · Registros.

## Datos

- `Bags`: `bag_name` y auditoría; sin grupo ni periodo.
- `BagItems`: `amount_cents` positivo, `direction` (`add`/`subtract`) y origen
  congelado (`source_kind`, `source_id`, `source_name`, `source_date`).
- `source_id` no es FK: el origen puede cambiar o eliminarse sin tocar la bolsa.

## Reglas

- Total = suma algebraica de los valores en centavos
  (`src/domain/bags/totals.ts`).
- Borrar una bolsa hace soft delete de sus valores en la misma transacción.
- Los valores copiados no se sincronizan con el origen; nombre y descripción son
  editables.
- Las bolsas son globales y se seleccionan con la pill de la cabecera; la bolsa
  activa se recuerda en `AsyncStorage` (`bag`).

## Captura

- `AppText` detecta montos con `$` y abre la hoja al mantener presionado.
- `MoneySourceProvider` aporta el origen cuando la pantalla lo conoce; si no, la
  hoja usa un origen genérico. El origen incluye `scope` y `groupName` para
  generar descripciones como “Seleccionado de un registro del grupo X” o
  “Seleccionado de resumen por categoría”.
- La captura está desactivada dentro de la sección Bolsas.
- **Cobertura obligatoria:** cada vista del drawer que muestre montos declara
  `MoneySourceProvider` por bloque. Las secciones nuevas deben hacerlo desde su
  primera versión; la regla vive en `app/AGENTS.md` y el avance por bloques en el
  plan de la Fase 27.

## Registros

- No aplica `pockettool-records`: una bolsa no crea, vincula ni omite `Records`.
  Es un cálculo de solo lectura y no afecta saldos, presupuestos ni resúmenes.
