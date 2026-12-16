# Fase 34 — Estabilidad de arranque

**Resumen:** corrige la pantalla blanca que aparecía tras `adb install` o
`force-stop`. La causa era `SafeAreaProvider` sin `initialMetrics` en native: no
renderizaba hijos hasta recibir insets y, si el evento se perdía, el árbol quedaba
vacío. Se inicializa con `initialWindowMetrics` y un fallback de insets cero;
además se endurecen splash, SQLite y la carga de features.
**Estado:** ✅ Finalizada · **Fecha:** 2026-12-09
**Leer solo si:** necesitas el detalle del bug de arranque y su verificación.
**Relacionado:** [`../phases.md`](../phases.md) · [`README.md`](README.md) ·
[`fase-33-navegacion-menu.md`](fase-33-navegacion-menu.md).

## Secciones

- Síntoma.
- Causa raíz.
- Arreglo.
- Verificación.
- Archivos.
- Deuda.

## Síntoma

- El APK abría en blanco tras `adb install -r` o `am force-stop`.
- Cerrar con la X de recientes y abrir desde el icono funcionaba.
- 10/10 `force-stop` reproducían el blanco; 55 s después seguía igual.
- El proceso seguía vivo, con hilos dormidos y CPU al 0 %; la jerarquía de vistas
  no tenía nodos React.

## Causa raíz

- `ExpoRoot` pasaba `initialMetrics={undefined}` en native.
- `SafeAreaProvider` inicializa `insets` en `null` y solo renderiza hijos cuando
  `insets != null`; espera `onInsetsChange`.
- Tras un cierre abrupto el evento de insets se perdía y el árbol quedaba sin
  hijos. El estado inicial de Expo Router sí resolvía y
  `BaseNavigationContainer` devolvía, pero `Content`/`RootLayout` nunca se
  montaban porque quedaban dentro del `SafeAreaProvider` sin insets.
- El splash se ocultaba demasiado pronto, así que el hueco se veía blanco.

## Arreglo

- `patches/expo-router+58.0.35.patch`: `INITIAL_METRICS` usa
  `initialWindowMetrics` en native y, si no existe, insets/frame cero.
  `postinstall: patch-package` aplica el parche.
- `app/_layout.tsx`: splash controlado, overlay de “Preparando datos…” con
  timeout de 20 s y botones Reintentar/Cerrar, error boundary de arranque.
- `FeatureProvider`: carga visible y timeout de 8 s para AsyncStorage.
- `seedDefaults`: misma conexión SQLite (`withTransactionAsync`) para evitar
  locks de la segunda conexión durante el arranque.
- `migrateDb`: `wal_checkpoint(TRUNCATE)` al terminar.

## Verificación

- `npm run typecheck`, 609 tests, lint 0 errores y `docs:audit`.
- Instalación `vc92` y `vc93`; **10/10 arranques con `force-stop`** renderizando
  UI, sin blanco.
- Ciclo X → icono y apertura normal verificados.
- Captura final ~420 KB (no blanco).

## Archivos

- `app/_layout.tsx`
- `src/features/FeatureProvider.tsx`
- `src/db/migration.ts`
- `src/db/schema/seed.ts`
- `patches/expo-router+58.0.35.patch`
- `package.json` (`postinstall`)

## Deuda

- El parche es un workaround de Expo Router 58.0.35; revisar al actualizar Expo
  Router.
- El blanco de `vc84` se atribuyó inicialmente a MIUI; la causa real era esta.
