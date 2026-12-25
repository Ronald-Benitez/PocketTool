# Módulos y datos

**Cuándo leer:** al revisar qué datos y dominio consume cada feature.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

| Módulo / feature | Datos y dominio que consume |
| --- | --- |
| `summaries` | `Records`, `PaidCredits`, `SavingsHistory` (`savingsPaid`), `PersonSettlements`, `RecordTypes`, `Groups`; `src/domain/summaries/*` y `src/domain/summaries/charts.ts`. |
| `fixeds` | `Fixed`, `Records`, `SharedExpenseParticipants`, `People`, `Categories`, `PaymentMethods`, `RecordTypes`; `src/domain/records/fixedPending.ts`. |
| `financings` | `Financings`, `FinancingPayments`, `FinancingAdjustments`, `SharedExpenseParticipants`, `People`, `Records`, `PaidCredits`; `src/domain/credits/*`. |
| `credits` | `PaymentMethods` (tarjetas), `PaidCredits`, `Records`, `Groups`, `useConfigs` (`creditType`, `paymentCreditType`). |
| `budget` | `BudgetPlans`, `BudgetLines`, `BudgetTemplates`, `Records`, `Fixed`, `Financings`, `Savings`/`SavingsHistory`, `Vehicle*`, `PaidCredits`, `Groups`; `src/domain/budgets/*`, `useSummaryMode`, `useBudgetProjection`; sugerencias de ahorros y orden manual. |
| `savings` | `Savings`, `SavingsHistory`, `SavingsSettings`, `People`, `SharedExpenseParticipants`, `Records`; `src/domain/savings/*`. |
| `vehicle` | `Vehicles`, `VehicleFuelEntries`, `VehicleMaintenance`, `VehicleReminders`, `VehicleSettings`, `VehicleExpenseLinks`, `Records`; `src/domain/vehicle/*`. |
| `shopping` | `ShoppingLists`, `ShoppingListItems`, `Records`, grupos y catálogos base; `src/domain/shopping/*`. |
| `closing` | `GroupClosings`, `GroupClosingLines`, `Groups`, `PaymentMethods`, `Savings`, `Fixed`, `Financings`, `People`, `Records`; `src/domain/closing/*`. |
| `people` | `People`, `PersonSettlements`, `SharedExpenseParticipants`, `SharedPaymentAllocations`, `Savings`, `Fixed`, `Financings`, `Records`; `src/domain/shared/*`. |
| `shared` | `SharedExpenseParticipants`, `People`, `Records` (`paid_by_person_id`, `paid_scope`), `PersonSettlements`, `SharedPaymentAllocations`; `src/domain/shared/*`. |
| `charts` | `ChartPreferences` y builders de `src/domain/charts/*`; los datos vienen del módulo que pinta el gráfico. |
| `filters` | `Records` y campos de `src/domain/records/filterFields.ts`; `src/domain/filters/*`. |
| `advancedCatalogs` | `PaymentTypes`, `RecordTypes` (gestión); `Categories` y `PaymentMethods` son catálogos base. |
| `quickAdd` | `AddItem`, `RecordTypes`, `Categories`, `PaymentMethods`. |
| `reminders` | `Reminders`, `Fixed`, `Financings`, `PaymentMethods` (corte/pago), `VehicleReminders` y `remindersSettings` (AsyncStorage). |
| `smartDefaults` | `recordDefaults` (AsyncStorage), `AddItem`, catálogos anteriores. |
| `voiceInput` | `expo-speech-recognition` (módulo nativo perezoso en `src/voice/native.ts`), `useSpeechRecognition`, `QuickCaptureSheet`; no persiste audio ni transcripción. |
