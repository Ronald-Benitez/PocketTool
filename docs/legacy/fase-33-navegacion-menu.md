# Fase 33 — Navegación y menú

**Resumen:** El drawer pasa de una lista plana de 16 ítems a tres secciones
colapsables (Movimiento diario, Planificación y control, Módulos especializados),
con una sección abierta por defecto y configuración en Ajustes → Menú. Finanzas
reduce sus tabs a Registros y Catálogos; Compromisos y Resumen agrupan sus
desgloses en una tab Análisis. Las rutas antiguas se conservan ocultas para no
romper deep links, widgets ni el dashboard.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-09
**Leer solo si:** necesitas el detalle del rediseño de navegación y sus
decisiones.
**Relacionado:** [`../phases.md`](../phases.md) · [`README.md`](README.md) ·
[`fase-32-1-evolucion-grupos.md`](fase-32-1-evolucion-grupos.md).

## Secciones

- Decisión: líneas 25–43.
- Drawer: líneas 44–65.
- Tabs y hubs: líneas 66–82.
- Ayuda y diseño: líneas 83–93.
- Verificación: líneas 94–110.
- Criterios: líneas 111–122.
- Riesgos y deuda: líneas 123–131.

## Decisión

- **Taxonomía por tarea**, no por dominio técnico:
  - Movimiento diario: Finanzas, Compromisos, Recordatorios, Bolsas, Compras.
  - Planificación y control: Presupuestos, Resumen, Créditos, Ahorros, Cierre.
  - Módulos especializados: Personas, Vehículo.
  - Inicio arriba; Ayuda, Datos e IA y Ajustes en un pie fijo.
- **Acordeón:** una sola sección abierta. Por defecto, Movimiento diario. Al
  abrir el menú se expande la sección de la ruta activa; la sección inicial solo
  se usa cuando la ruta no pertenece a ninguna.
- **Configuración sin duplicar Experiencia:** Ajustes → Menú controla la sección
  inicial y la visibilidad de secciones. Los módulos siguen dependiendo de los
  presets y flags de Experiencia.
- **Tabs:** máximo tres por módulo. Los desgloses de baja frecuencia se mueven a
  hubs segmentados dentro de la tab principal.
- **Compatibilidad:** las rutas antiguas siguen existiendo como tabs ocultas
  (`href: null`) para deep links, widgets, dashboard y el guard de
  `advancedCatalogs`.

## Drawer

- `src/components/navigation/drawer-sections.ts`: descriptor puro
  ruta → sección → feature, iconos tipados, `getVisibleDrawerSections`,
  `getDrawerSectionForRoute` y `isDrawerItemEnabled`.
- `src/components/navigation/drawer-preferences.ts`: store zustand persistido en
  AsyncStorage (`drawerPreferences`, versión 1) con `defaultSection` y
  `hiddenSections`. Normaliza datos inválidos y limpia la sección inicial cuando
  se oculta.
- `src/components/navigation/custom-drawer.tsx`: render por secciones con
  `DrawerItem`, cabeceras con `ListItem`, acordeón y `useDrawerStatus` para
  autoexpandir la sección activa al abrir. El pie vive fuera del scroll y usa
  `SafeAreaView` inferior.
- `src/components/settings/DrawerSettingsPanel.tsx`: selector de sección inicial,
  switches de visibilidad y restablecer menú.
- `app/(settings)/index.tsx`: nueva tarjeta «Menú» con keywords de búsqueda.
- Las secciones sin ítems activos desaparecen completas; las cabeceras no se
  dibujan vacías.
- Tests: `src/components/navigation/__tests__/drawer.test.ts` cubre unicidad de
  rutas, filtrado por features, ocultamiento de secciones, persistencia y datos
  inválidos.

## Tabs y hubs

- **Finanzas:** de 5 tabs a 2 (`Registros`, `Catálogos`). Los catálogos se
  extrajeron a `src/components/catalogs/` y el hub alterna métodos, categorías y
  —con `advancedCatalogs`— tipos de pago y de registro. Las rutas anteriores
  quedan como wrappers ocultos.
- **Compromisos:** de 6 tabs a 3 (`Compromisos`, `Financiamientos`, `Análisis`).
- **Resumen:** de 5 tabs a 3 (`Resumen`, `Análisis`, `Evolución`).
- `src/components/summaries/AnalysisScreen.tsx` reutiliza `CatalogSummaryScreen`
  y el resumen por tipo de registro, con selector de dimensión. Compromisos y
  Resumen lo comparten con `variant`.
- `src/components/common/ChoiceRow.tsx`: fila de chips reutilizable para los
  hubs, sin componente nuevo en el kit de `src/ui`.
- Los enlaces de Datos e IA a catálogos apuntan a
  `/(financials)/CatalogsScreen?tab=categories`.
- Vehículo (4 tabs) y Datos e IA (3 tabs) no cambian.

## Ayuda y diseño

- `src/lang/messages/help.ts` (ES/EN): Primeros pasos y Experiencia explican las
  secciones y Ajustes → Menú; Resumen y Compromisos describen la tab Análisis.
- `src/lang/messages/headers.ts`: `catalogs`, `analysis` y `drawerSections`.
- `src/lang/messages/settings.ts`: sección Menú, sección inicial, visibilidad y
  reset, con la aclaración de que ocultar no desactiva módulos.
- `docs/design/board-inventory.md`: deuda de paridad para `13b`, `14b`, `16b` y
  `24`.
- `docs/architecture/dependencies/screens.md`: hubs, rutas ocultas y flags.

## Verificación

- `npm run typecheck`: OK.
- `npm run test:db`: OK.
- `npm test`: 96 suites, 609 pruebas, OK.
- `npm run lint`: 0 errores; 118 warnings preexistentes.
- `npm run doctor`: 20/20 (se alineó `react-native` a 0.88.2 con Expo SDK
  58.1.2).
- `npm run docs:audit`: presupuesto en verde.
- `npx expo export --platform android`: bundle generado.
- APK: `dist/apk-local/PocketTool-4.1.0-vc84-arm64-v8a.apk` (teléfono) y
  `PocketTool-4.1.0-vc84-x86_64.apk` (emulador), compilados con
  `react-native 0.88.2`.
- Validación visual previa en emulador: drawer con secciones e inset correcto,
  acordeón, hub de Catálogos y panel Menú en Ajustes. El teléfono físico
  instaló el APK pero MIUI lo abrió en blanco; se registra como deuda de
  instalación, no de código (el mismo binario funciona en emulador).

## Criterios

- [x] El drawer muestra secciones colapsables con una abierta.
- [x] La sección activa se expande al abrir el menú.
- [x] Ajustes → Menú permite elegir la sección inicial y ocultar secciones.
- [x] Ocultar una sección no desactiva sus módulos.
- [x] Finanzas, Compromisos y Resumen tienen como máximo 3 tabs.
- [x] Los desgloses siguen accesibles desde la tab Análisis o Catálogos.
- [x] Deep links, widgets y dashboard conservan sus rutas.
- [x] Ayuda ES/EN actualizada.
- [x] Typecheck, tests, test:db, lint, doctor, docs:audit y export en verde.

## Riesgos y deuda

- Penpot no refleja aún los tableros `13b`, `14b`, `16b` ni `24`.
- La instalación en el POCO X3 Pro quedó en blanco tras la reinstalación y MIUI
  bloqueó reinstalaciones USB; pendiente de probar con instalación manual limpia.
- Las tabs ocultas conservan wrappers de 1 línea; si cambian los deep links se
  pueden eliminar.
- `tabBarShowLabel: false` mantiene tabs solo con icono; con 2–3 tabs se podría
  evaluar mostrar etiquetas en una fase de identidad visual.
