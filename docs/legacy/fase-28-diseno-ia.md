# Fase 28 — Diseño de Datos e IA

**Cuándo leer:** al mantener o auditar los tableros de Datos e IA y la ayuda
compartible.
**Resumen:** tableros `26`–`26o` del bloque 16 en `Bright`/`Dark`, switch en
`24 · Ajustes` y tableros `23e`–`23h` del bloque 13 para compartir ayuda y el
flujo de ejemplo.
**Secciones:** Tableros · Datos · Interacciones · Tokens · Hallazgos.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05 · **Fase:** 28
**Leer solo si:** necesitas el detalle de tableros o ayuda compartible.
**Plan:** [`fase-28-datos-ia-plan.md`](fase-28-datos-ia-plan.md)
**Contrato:** [`fase-28-contrato-ia.md`](fase-28-contrato-ia.md)

## Tableros

**Bloque 16 “Datos e IA”**, tableros `26`–`26o` en `Bright` y `Dark`; el bloque
13 de Ayuda suma `23e`–`23h`.

| Tablero | Contenido |
| --- | --- |
| `26 · Datos e IA · Exportar` | Aviso, bloques, alcance compacto, opciones y CTA. |
| `26o · Exportar · Alcance` | Año, grupos ordenados y filtros por entidad. |
| `26b · Exportar · Bloques` | Lista con checkboxes, chips y estado. |
| `26c · Exportar · Vista previa` | Recuento, tamaño y acciones. |
| `26d · Exportar · Compartir` | Archivo listo y aviso. |
| `26e · Importar` | Vacío, archivo y pista. |
| `26f · Importar · Validando` | Carga con pasos. |
| `26g · Importar · Errores` | Errores por ruta y corregir. |
| `26h · Importar · Previsualización` | Resumen y conflictos. |
| `26i · Importar · Confirmar` | Backup previo y todo o nada. |
| `26j · Agente` | Prompt, tareas y CTAs. |
| `26k · Agente · Vista previa` | Prompt, token y copiar. |
| `26l · Agente · Desactualizado` | Tokens viejo/nuevo y actualizar. |
| `26m · Agente · Compromisos` | Fijos y deudas. |
| `26n · Agente · Vehículo` | Costo y decisión. |
| `23e · Ayuda · Compartir` | Acción “Compartir ayuda”, copiar/compartir y aviso. |
| `23f · Ayuda · Flujo IA` | Tema `aiData` con el flujo de ejemplo de 5 pasos. |
| `23g · Ayuda · Compartir todo` | Opciones ayuda completa, por bloques o con IA. |
| `23h · Ayuda · Compartir bloques` | Categorías, preview Markdown y CTA. |

`26o`, `23g` y `23h` están construidos en `Bright` y `Dark` (2026-12-05). Suman
63 interacciones por página (1227 totales).

## Datos

- Grupo “Diciembre 2026”; categorías “Comida” y “Transporte”; presupuesto de
  $1,250.00; lista “Supermercado” con 4 ítems; token `ai1-8f3c2a19`; aviso
  “Catálogos actualizados el 4 dic 2026”.
- Alcance: grupos “Diciembre 2026” y “Noviembre 2026”; entidades “Ahorro Viaje”,
  “Supermercado”, “Alquiler”, “Auto”, “Corolla” y bolsa “Diciembre”. Vacío =
  todas.
- Las tareas de Compromisos y Vehículo muestran supuestos y el aviso de que no
  son asesoría financiera.
- El switch `Datos e IA` vive en `24 · Ajustes` y la fila del drawer va antes de
  Ajustes.

## Interacciones

- Drawer → `26`; tabs → `26e` y `26j`; `26` → `26b` → `26c` → `26d`;
  `26` → `26o` (Alcance) → `26`; `26e` → `26f` → `26g`/`26h` → `26i`;
  `26j` → `26k`, `26l`, `26m`, `26n`.
- Ayuda: hub `23` → `23f` y `23g`; `23b` → `23e`; `23g` → `23h` y `23e`;
  `23f` → `26` y `23e`; `23h` → `23`. `23e` cierra al detalle o al flujo que
  la abrió. Flows `PocketTool · Bright` y `PocketTool · Dark` desde
  `12 · Inicio`.
- “Compartir ayuda” y “Copiar” generan Markdown con título, resumen, secciones y
  pregunta guía; no incluyen datos financieros y muestran el aviso de
  responsabilidad.
- Flujo de ejemplo: activar `ai` en Experiencia → Exportar grupo/bloques → pedir
  presupuesto o lista a la IA → Importar JSON → revisar previsualización →
  actualizar el prompt del agente si cambian catálogos.

## Tokens

Superficies `flat`/`outlined`; avisos con `warning`/`info`; estados con
`success`/`danger`; chips con `chipBg` y `border`. Sin glass. La pill de grupo
sigue en la cabecera; el multi-selector de grupos es un campo.

## Hallazgos

- `Bolsas` enlaza `25 · Bolsas` desde el drawer; `24 · Ajustes` ya no se solapa y
  su pill muestra “Diciembre 2026”.
- Pendiente no bloqueante: el resultado de importación (toast y acciones “Ver
  sección afectada”/“Restaurar respaldo previo”) no tiene tablero propio.
- Hallazgo preexistente: `23b · Ayuda · Tema` y `22f · Cierre · Finalizado`
  comparten x y se solapan; no se movió para no alterar el layout aprobado.
