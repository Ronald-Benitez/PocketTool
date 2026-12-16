# Vehículo

**Cuándo leer:** al tocar unidades, combustible, mantenimiento y recordatorios.
**Resumen:** reglas de negocio del dominio; la UI no calcula dinero.

- `src/domain/vehicle/`: unidades, consumo, promedios, recordatorios,
  resolución de colores (`colors.ts`) y tipos/referencias visuales
  (`models.ts`).
- `src/domain/vehicle/fuel.ts`: odómetro efectivo que conserva la inferencia a
  través de entradas con solo distancia; se usa en consumo, recordatorios y
  lecturas previas. Compara por día calendario (no por milisegundo) y filtra
  segmentos completos por grupo del gasto vinculado.
- Costos de segmento en centavos enteros (`segmentCostCents`); las métricas y
  la simulación usan precisión completa y solo la UI redondea al mostrar.
- `src/domain/vehicle/comparison.ts`: filas comparables por segmento,
  destacados (mejor consumo, menor costo, menor precio), simulación de misma
  distancia, mismo consumo o mismo gasto y constructor libre que elige el
  origen (segmento A, segmento B o manual) de distancia, consumo y precio. La
  base se normaliza a la misma distancia y la UI solo redondea al mostrar.
- `src/domain/vehicle/units.ts`: conversiones de unidades y de consumo en los
  formatos de visualización (`fromKmPerL`/`toKmPerL`) para que el constructor
  reciba y muestre el mismo formato que el resto de la sección.
- `src/domain/vehicle/charts.ts`: builders de rendimiento, volumen, precio,
  total gastado y comparativa de movilidad por segmento de tanque lleno.
- `app/(vehicle)/fuel.tsx`: segmentos, selector de unidad de volumen/precio y
  gráficos.
- `src/components/vehicle/FuelEntryForm.tsx`: alta/edición de combustible y
  preferencias de unidades por vehículo en AsyncStorage.
- `src/components/vehicle/VehicleVisual.tsx`: modelos SVG por tipo de vehículo
  con animación Reanimated; `VehicleColorField` resuelve texto/HEX/paleta.
- `src/db/repositories/vehicle.ts`: vehículos, combustible, mantenimiento,
  piezas, recordatorios, settings y vínculos con `Records`. El tipo de registro
  se configura en `VehicleSettings.record_type_id`.
- `src/hooks/useVehicle.ts` y `src/stores/VehicleStore.ts`: vehículo activo y
  refresco.
- `app/(vehicle)/`: `StackBase` con tabs de resumen, combustible, mantenimiento
  y recordatorios.
- Detalle en `docs/legacy/fase-08-vehiculo.md` (histórico).
