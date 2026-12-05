# Fase 28 — Ajustes de alcance y relaciones

**Cuándo leer:** al revisar los filtros de exportación, las relaciones del
contexto o la ayuda compartible de la Fase 28.
**Resumen:** amplía Datos e IA con selector de grupos por año, filtros por
ahorros/personas/compras/fijos/financiamientos/vehículos/bolsas, contexto con
nombres y referencias para que la IA entienda las relaciones, y ayuda completa o
por bloques.
**Secciones:** Cambios · Datos · Interfaz · Ayuda · Pruebas · Estado.

**Estado:** ✅ Finalizada · **Fecha:** 2026-12-05 · **Fase:** 28

## Cambios

- El selector de grupos de Exportar replica el selector global: año, lista
  ordenada y selección múltiple; los años no se mezclan.
- Se pueden acotar los bloques por entidad: ahorros, personas, compras, fijos,
  financiamientos, vehículos y bolsas. Vacío significa “todas”.
- El contexto exportado incluye nombres y refs de grupos, catálogos, personas,
  fijos, ahorros, listas de compras, financiamientos, vehículos y bolsas. Las
  filas hijas usan `*Ref` para enlazar con ellos.
- El system prompt explica que `*Ref` y el contexto permiten relacionar cada
  fila con su grupo, ahorro, lista, financiamiento, vehículo o bolsa.
- La ayuda se puede compartir completa o por categorías, además de un tema
  concreto.

## Datos

- `AiContext` añade `savings`, `shoppingLists`, `financings`, `vehicles` y
  `bags` con `ref`, `name` y metadatos mínimos.
- `AiExportOptions` acepta refs de `savings`, `people`, `shoppingLists`,
  `fixeds`, `financings`, `vehicles` y `bags`.
- Los hijos se filtran con el padre incluido: historial por ahorro, artículos
  por lista, pagos/ajustes por financiamiento, combustible/mantenimiento/
  recordatorios por vehículo y valores por bolsa.
- El contexto se filtra por la selección, pero el token del agente sigue
  calculándose con los catálogos/grupos/personas completos.
- Los grupos del contexto se ordenan por año y mes descendentes.

## Interfaz

- `AiGroupSelector`: campo con resumen, modal por año, “Seleccionar año”,
  “Limpiar” y checkboxes.
- Sección “Alcance” en Exportar: grupos y selectores de entidades según los
  bloques activos. No muestra selectores de módulos ocultos.
- Ayuda: “Compartir ayuda completa” y “Compartir por bloques” generan Markdown
  con todos los temas o con las categorías elegidas.

## Ayuda

- Se actualiza el tema `aiData` para explicar los filtros y las relaciones.
- La ayuda compartible incluye una pregunta guía distinta para colecciones
  (“usa esta ayuda oficial…”) y no incluye datos financieros.

## Pruebas

- DB: filtrar ahorros/historial, personas, listas/artículos y bolsas/valores;
  comprobar contexto y orden de grupos.
- Ayuda: Markdown de colección con varios temas y aviso de responsabilidad.
- QA: selector de grupos por año, filtros de entidades, exportación de una
  selección y ayuda completa/por bloques.

## Estado

Implementado el 2026-12-05; pendiente QA visual y prueba manual del APK.
