# Hooks y stores

**Cuándo leer:** al revisar qué hooks y stores usa cada feature.
**Resumen:** dependencias de esta capa; el código sigue siendo la fuente de verdad.

| Hook / store | Usa | Flag que lo hace visible |
| --- | --- | --- |
| `useFeatures` | `experienceSettings` | Siempre. |
| `useSummaryMode` | Modo `own/shared/total/paid`; lo consume `budget` | `shared` para el selector. |
| `useBalanceMode` | Modo `consumption/cash`; lo consume `closing` | `savings` para el selector de Resumen. |
| `usePendingFixeds` | `Fixed`, `Records`, participantes, `useConfigs` | `fixeds`; los montos compartidos dependen de `shared`/`people`. |
| `useBudgetPlan` / `useBudgetProjection` / `useBudgetObligations` | `BudgetPlans`, `Financings`, `Savings`, `Vehicle*`, `PaidCredits` y `SummaryMode` | `budget`; obligaciones filtradas por `financings`, `savings`, `vehicle` y `credits`. |
| `useRecordDefaults` | `recordDefaults` | `smartDefaults`. |
| `useSpeechRecognition` | `expo-speech-recognition` (eventos `result`, `error`, `end`), locale del idioma de la app | `voiceInput`; en Expo Go no hay módulo. |
| `useReminderSettings` / `useReminderPlan` | `remindersSettings` y `remindersSchedule` (AsyncStorage) | Programa, reconcilia y publica los próximos avisos; respeta `reminders`. |
| `useDashboardLayout` | `dashboardLayout` (AsyncStorage) | Core; el orden y la visibilidad no dependen de flags. |
| `useAutoGroup` | Grupos del periodo | Core. |
| `ResumesStore` | `Records`, `PaidCredits`, `SavingsHistory`, `PersonSettlements` | `summaries`; las filas de ahorros/compartidos se ocultan por flag. |
| `FixedsResumesStore` | `Fixed`, `Financings`, participantes | `fixeds`, `financings`, `shared`. |
| `CreditsStore` | Tarjetas, pagos y `Records` | `credits`. |
| `SavingsStore` | `Savings`, `SavingsHistory`, `People` | `savings`; lo compartido depende de `people`. |
| `VehicleStore` | `Vehicles`, `Records` | `vehicle`. |
| `useClosings` / `useClosingSuggestions` | `GroupClosings`, `Fixed`, `Financings`, `Savings`, `People`, `Records` | `closing`; las fuentes de créditos/fijos/financiamientos se filtran por sus flags. |
| `useClosingSources` | `PaymentMethods`, `Fixed`, `Financings`, `Credits` | `closing`; no ofrece fuentes de módulos apagados. |
