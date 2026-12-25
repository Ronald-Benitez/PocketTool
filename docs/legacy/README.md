# Archivo histórico

Aquí se conserva el detalle de trabajo ya completado para no cargar el contexto
diario de [`../phases.md`](../phases.md).

**Cómo leer:** empieza por el `**Resumen:**` de cada documento. Si necesitas
detalle, usa `**Secciones:**` y busca el encabezado con
`rg -n "^## " archivo.md`; no leas el plan completo.

**Nombres:** `fase-NN-tema.md` con el número de la fase (dos dígitos). Si un
documento cubre varias fases, usa `fase-NN-MM-tema.md`. Si una fase tiene varias
partes (plan y continuación, por ejemplo), va en un solo archivo con una sección
por parte.

**Navegación:** cada documento enlaza a su fase anterior y siguiente, a este
índice y a [`../phases.md`](../phases.md). Con Obsidian, abre la carpeta
`PocketTool` como bóveda y usa el grafo o los enlaces de cada documento.

## Índice por fase

| Fase | Documento | Contenido |
| --- | --- | --- |
| 0–3 | [`fase-00-03-historial.md`](fase-00-03-historial.md) | Base técnica: acceso a datos, esquema declarativo, ORM, pruebas, export/import y CI. |
| 1 | [`fase-01-db-resumen.md`](fase-01-db-resumen.md) | Resumen anterior de la base de datos (obsoleto; reemplazado por `../database.md`). |
| 1–31 | [`fase-01-31-migraciones.md`](fase-01-31-migraciones.md) | Tabla histórica de migraciones `0001`–`0030`; la fuente vigente es `src/db/migrations/`. |
| 4 | [`fase-04-ui.md`](fase-04-ui.md) | Sistema de UI reutilizable: plan original e historial de ejecución UI-0 a UI-4. |
| 5–6 | [`fase-05-06-i18n-ayuda.md`](fase-05-06-i18n-ayuda.md) | Traducciones tipadas y centro de ayuda. |
| 7 | [`fase-07-presupuestos.md`](fase-07-presupuestos.md) | Presupuestos: plan mensual, plantillas, proyección y gráficos. |
| 8 | [`fase-08-vehiculo.md`](fase-08-vehiculo.md) | Vehículo: combustible, mantenimiento, piezas, recordatorios y consumo. |
| 9 | [`fase-09-fijos-creditos.md`](fase-09-fijos-creditos.md) | Gastos fijos y créditos: tarjetas, financiamientos, pagos y simulaciones. |
| 10 | [`fase-10-siguiente-version.md`](fase-10-siguiente-version.md) | Errores y ajustes de la siguiente versión: personas, compartidos y modos de importe. |
| 11 | [`fase-11-ahorros.md`](fase-11-ahorros.md) | Ahorros compartidos, metas, intereses e integración con Registros. |
| 12 | [`fase-12-compras-compartidas.md`](fase-12-compras-compartidas.md) | Compras compartidas, saldo por persona, doble balance y liquidaciones. |
| 13 | [`fase-13-pendientes.md`](fase-13-pendientes.md) | Pendientes de la Fase 12 y ajustes de Registros y Vehículo. |
| 14 | [`fase-14-novedades.md`](fase-14-novedades.md) | “Qué hay de nuevo” acumulado. |
| 15 | [`fase-15-fechas-pendientes.md`](fase-15-fechas-pendientes.md) | Fechas de pagos pendientes de tarjeta y fijos. |
| 16 | [`fase-16-cierre-periodo.md`](fase-16-cierre-periodo.md) | Cierre informativo de periodo configurable. |
| 17 | [`fase-17-periodos.md`](fase-17-periodos.md) | Grupos automáticos y periodos unificados. |
| 18 | [`fase-18-graficos.md`](fase-18-graficos.md) | Motor de gráficos nativo. |
| 19 | [`fase-19-experiencia.md`](fase-19-experiencia.md) | Experiencia configurable: niveles, flags y simplificación. |
| 20 | [`fase-20-presupuestos-saldo.md`](fase-20-presupuestos-saldo.md) | Presupuestos con saldo esperado y obligaciones. |
| 21 | [`fase-21-dashboard.md`](fase-21-dashboard.md) | Identidad visual y dashboard configurable de Inicio. |
| 22 | [`fase-22-coherencia-visual.md`](fase-22-coherencia-visual.md) | Coherencia visual restante en pantallas y tablas internas. |
| 23 | [`fase-23-lista-compras.md`](fase-23-lista-compras.md) | Lista de compras: listas globales, cierre y registro de la compra. |
| 25 | [`fase-25-penpot.md`](fase-25-penpot.md) | Diseño en Penpot desde cero: plan y continuación. |
| 25.1 | [`fase-25-1-grupo-global.md`](fase-25-1-grupo-global.md) | Fixes de grupo global, registros y orden del ahorro inicial. |
| 26 | [`fase-26-estetica.md`](fase-26-estetica.md) | Estética limpia sin glass y correcciones FF-01 a FF-20: plan y continuación. |
| 27 | [`fase-27-bolsas.md`](fase-27-bolsas.md) | Bolsas de valores a mano alzada y cobertura de captura por bloques. |
| 28 | [`fase-28-datos-ia.md`](fase-28-datos-ia.md) | Datos e IA: plan, contrato, tableros, ajustes de alcance y verificación. |
| 29 | [`fase-29-widgets.md`](fase-29-widgets.md) | Widgets nativos de Android con Glance. |
| 30 | [`fase-30-recordatorios.md`](fase-30-recordatorios.md) | Recordatorios y notificaciones locales. |
| 31 | [`fase-31-combustible.md`](fase-31-combustible.md) | Vehículo: combustible, filtros, comparativa y pago con ahorros. |
| 32 | [`fase-32-errores-tarjetas-resumen.md`](fase-32-errores-tarjetas-resumen.md) | Presupuestos, widgets, recordatorios de tarjetas, financiamientos y resumen visual. |
| 32.1 | [`fase-32-1-evolucion-grupos.md`](fase-32-1-evolucion-grupos.md) | Evolución por grupos, mapa de valor, calendario y widgets 32.2. |
| 33 | [`fase-33-navegacion-menu.md`](fase-33-navegacion-menu.md) | Drawer por secciones, configuración del menú y hubs de catálogos/análisis. |
| 34 | [`fase-34-arranque.md`](fase-34-arranque.md) | Estabilidad de arranque: `SafeAreaProvider`, splash, SQLite y parche de Expo Router. |
| 35 | [`fase-35-revision-notificaciones-evolucion-vehiculo.md`](fase-35-revision-notificaciones-evolucion-vehiculo.md) | Recordatorios con scroll y filtros, evolución con transferencias/neto/memoria y constructor de vehículo. |
| 36 | [`fase-36-iconos-categorias.md`](fase-36-iconos-categorias.md) | Iconos de categoría (preset/emoji/imagen) con color, fila de registros A, backup ZIP y unique parcial. |
| 37 | [`fase-37-imagenes-registros.md`](fase-37-imagenes-registros.md) | Imágenes adjuntas a registros (0–10) en todos los flujos, recorte, visor con zoom/paneo, calidad configurable, backup y detalle de mantenimiento. |
| 38 | [`fase-38-captura-inteligente.md`](fase-38-captura-inteligente.md) | Captura rápida de registros por texto y voz: parser local, hoja de revisión con chips, flag `voiceInput`, ayuda y QA. |

Fase 24 (escaneo de facturas) está en espera y su plan vive en
[`../plans/fase-24-escaneo-facturas-plan.md`](../plans/fase-24-escaneo-facturas-plan.md).

Estos documentos son referencia histórica. La documentación vigente vive en
`docs/` (fuera de `legacy/`).
