# AGENTS.md — Diseño

Reglas locales del espejo de diseño en Penpot. El código es la fuente de verdad;
Penpot es navegable, editable y verificable, pero no cambia la app por sí solo.

## Cuándo leer

- Antes de tocar Penpot, crear un bloque o cambiar una pantalla visible.
- Al auditar paridad, actualizar tokens/componentes o cerrar una fase.

## Orden de lectura

1. [`overview.md`](overview.md): contrato, páginas, convenciones y estado.
2. [`board-inventory.md`](board-inventory.md): tableros y bloques existentes.
3. [`penpot-workflow.md`](penpot-workflow.md): procedimiento y comandos.
4. [`parity-checklist.md`](parity-checklist.md): criterios de aceptación.
5. [`penpot-backup.md`](penpot-backup.md): snapshot, restauración y entorno.

## Reglas

- **Código primero:** si el diseño y el código discrepan, gana el código hasta
  que exista un plan aprobado. El diseño no autoriza cambios de producto.
- **Doble página:** toda pantalla visible se refleja en `Bright` y `Dark`.
- **Grupo global:** pill en la cabecera; no selectores de grupo dentro de la
  pantalla. Compra usa “Grupo activo” y Editar registro muestra el campo Grupo.
- **Sin glass:** superficies sólidas, borde de 1 px y tokens semánticos.
- **Un bloque = una sección del drawer.** Un tab es un tablero; un modal es un
  overlay; un estado especial es un tablero de estado, no una pantalla.
- **Nombres:** `NN · Sección`, `NNb · Tab`, `NNc · Modal`, `NNd · Estado`; los
  flujos se llaman `PocketTool · Bright` y `PocketTool · Dark`.
- **Sin solapes:** antes de mover o clonar un tablero, verifica los bounds de
  todos los tableros de la página. Un bloque nunca debe tapar a otro; si no hay
  espacio en la fila, usa la siguiente fila libre.
- **Interacciones:** drawer, tabs, botones, formularios, cierres y “Ver todo”
  deben navegar. Un botón sin destino es deuda, no un adorno.
- **Datos:** solo columnas existentes; si falta un estado, crear datos de ejemplo
  por UI o respaldo, nunca inventar campos.
- **Hallazgos:** todo defecto de la app se registra en la sección Hallazgos del
  plan de la fase vigente; si no hay fase activa, abre una con el hallazgo. No
  se corrige desde el diseño.
- **Builder:** el diseño aprobado se implementa en una fase con plan; el builder
  actualiza código, pruebas y ayuda, y luego verifica paridad.
- **Cierre:** actualizar inventario, checklist, ayuda si aplica y `docs:audit`;
  exportar los tableros tocados.
- **Respaldo:** al cerrar una fase o antes de un cambio grande, guardar un
  `.penpot` en `docs/design/penpot/` y validarlo con `unzip -t`. Ver
  [`penpot-backup.md`](penpot-backup.md).
- **Entorno:** `npm run design:env` comprueba y levanta Penpot, MCP y emulador;
  `--build` compila e instala el APK local.

## Verificación

- `npm run docs:audit`.
- Exportación PNG de los tableros del bloque.
- Recorrido de interacciones/flows en modo visualización.
- Checklist de [`parity-checklist.md`](parity-checklist.md).

## Referencias

- [`overview.md`](overview.md)
- [`board-inventory.md`](board-inventory.md)
- [`penpot-workflow.md`](penpot-workflow.md)
- [`parity-checklist.md`](parity-checklist.md)
- [`penpot-backup.md`](penpot-backup.md)
- Skill `pockettool-design`.
