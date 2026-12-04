# Mapa de dependencias

**Cuándo leer:** antes de ocultar un módulo, mover una opción de pantalla o
decidir qué debe desaparecer con un flag de experiencia.
**Resumen:** dependencias duras entre features, reglas de decisión y enlaces a
las capas detalladas. Sirve para decidir alcance; el código sigue siendo la fuente
de verdad. Lee solo el archivo de la capa que vas a tocar.
**Secciones:** Features y dependencias duras · Archivos por capa · Reglas de
decisión.

## Features y dependencias duras

| Feature | Depende de | Nota |
| --- | --- | --- |
| `financings` | `fixeds` | El financiamiento vive como tab de Compromisos. |
| `shared` | `people` | Sin personas no hay participantes ni pagador. |
| `budget` | — | Si `fixeds` está apagado, se oculta “crear desde fijos”. |
| `savings` | — | Personas solo es necesaria para ahorros compartidos. |
| `shopping` | — | Listas globales; el registro usa grupos y catálogos base. |
| `closing` | — | Lee datos de otros módulos, pero no los exige. |
| `quickAdd` | — | Solo afecta la captura. |
| `smartDefaults` | — | Solo afecta la captura. |

## Archivos por capa

| Capa | Archivo | Qué cubre |
| --- | --- | --- |
| Datos | [`dependencies/data.md`](dependencies/data.md) | Qué tablas y dominio consume cada feature. |
| Pantallas | [`dependencies/screens.md`](dependencies/screens.md) | Qué muestra cada pantalla y sus flags. |
| Componentes | [`dependencies/components.md`](dependencies/components.md) | Qué ocultar en componentes y toggles. |
| Hooks y stores | [`dependencies/hooks-stores.md`](dependencies/hooks-stores.md) | Dependencias de hooks, stores y selectores. |
| Dominio | [`dependencies/domain.md`](dependencies/domain.md) | Dependencias de los módulos puros. |
| Registros | [`dependencies/records.md`](dependencies/records.md) | Campos y comportamiento del flujo de registros. |
| Ayuda | [`dependencies/help.md`](dependencies/help.md) | Relación entre temas de ayuda y features. |

## Reglas de decisión

1. Un flag de presentación nunca cambia cálculos, `Records` ni saldos.
2. Ata cada control al feature que posee el concepto:
   - modos de importe (`Propio/Compartido/Total/Pagado`) → `shared`;
   - modo `Consumo/Caja` → `savings`;
   - filas de liquidación → `shared`/`people`;
   - filtros y orden → `filters`;
   - gráficos → `charts`.
3. Si un módulo lee datos de otro, oculta la presentación, no el cálculo.
4. En edición, los campos obligatorios y los vínculos existentes se mantienen
   visibles aunque el módulo esté oculto.
5. Al agregar un feature: actualiza `definitions.ts`, `features.md`, este mapa,
   la ayuda y las pruebas.
6. Si una pantalla nueva usa un toggle o dato de otro módulo, agrega una fila en
   “Pantallas” o “Componentes y toggles”.
