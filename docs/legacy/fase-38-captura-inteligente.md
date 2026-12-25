# Fase 38 — Captura inteligente de registros (texto y voz)

**Cuándo leer:** al planificar, diseñar, implementar o verificar la captura de registros por texto libre o voz.
**Resumen:** un campo donde el usuario escribe o dicta una frase como `20 super visa`; un parser local y determinista detecta monto, nombre, tipo, categoría, método de pago y fecha; una hoja de revisión con chips editables guarda el registro directo con las validaciones actuales.
**Secciones:** Estado · Decisiones · Alcance · Flujo · Dominio · Voz · Datos y Registros · UI e i18n · Ayuda · Diseño · Pruebas · Documentación · Builds y QA · Criterios · Riesgos · Futuro · Ejecución.

**Estado:** ✅ Finalizada · **Inicio:** 2026-12-24 · **Cierre:** 2026-12-24
**Fase:** 38 · **Plataformas:** Android e iOS (web fuera de alcance)
**Leer solo si:** necesitas el detalle de la captura rápida, el parser, la hoja de revisión, la voz o su QA.
**Relacionado:** [Fase 37](fase-37-imagenes-registros.md) · [Índice legacy](README.md) · [Estado](../phases.md) · Fase 39 no existe.
**Avance:** completada; commits 3a2c622 · 3a36b48 · 7f704d5 · 1056c25 · a5ea78c.

## Decisiones

Aprobadas por el usuario (2026-12-24):

- **Voz:** micrófono in-app con `expo-speech-recognition`.
- **Resultado:** hoja de revisión propia con chips editables y guardado directo.
- **Alcance de la frase:** un registro por frase.

Propuestas para aprobar junto con este plan:

- **Entradas:** acción `capture` configurable en el FAB de Inicio y botón en Registros.
- **Flag `voiceInput`** (grupo `capture`): activo en Esencial y Equilibrado, apagado en Completo (mismo patrón que `quickAdd`/`smartDefaults`). Solo controla el micrófono; la captura por texto funciona siempre.
- **Parser local y determinista**, sin IA externa ni red.

## Alcance

Incluye:

- Campo de texto multilínea corto con ejemplo `20 super visa` y botón de micrófono.
- Parser en español e inglés sobre los catálogos reales del usuario.
- Hoja de revisión con monto, nombre, tipo, categoría, método de pago y fecha corregibles.
- Guardado directo del registro y refresco de Registros y widgets.
- Salida al formulario completo (`AddItem`) cuando la frase implique un flujo que la hoja no cubre.
- Ayuda bilingüe, tableros BoardLab, pruebas y documentación.

No incluye:

- Varios registros por frase o por líneas.
- Reconocimiento forzado en el dispositivo (depende del servicio del sistema).
- Cambios a widgets, deep links o al esquema de la base de datos.
- Registros compartidos, movimientos de ahorro o pagos de tarjeta creados desde la hoja (solo handoff).
- Soporte web.

## Flujo

1. El usuario abre **Captura rápida** desde Inicio o Registros.
2. La hoja muestra el campo de texto y el micrófono (si el módulo y el permiso están disponibles).
3. Al escribir o terminar de dictar, el parser produce un borrador con confianza y advertencias.
4. La hoja muestra el resumen: monto, nombre, chips de tipo/categoría/método/fecha y avisos.
5. El usuario toca un chip para corregirlo; también puede editar el texto y volver a analizar.
6. **Guardar** crea el registro si los obligatorios están completos; si falta algo, se marca el campo.
7. Si se detecta pago de tarjeta, compartido o ahorro, se muestra un aviso y **Abrir formulario** precarga `AddItem` en su lugar.

Estados de la hoja: vacía · escuchando · interpretada (alta/media/baja confianza) · con advertencias · error de voz · guardando · guardada.

## Dominio

Nuevo módulo puro en `src/domain/records/capture/`:

- `types.ts`: borrador, catálogos, confianza y códigos de advertencia.
- `normalize.ts`: minúsculas, plegado de acentos (NFD sin diacríticos), puntuación y espacios. Mueve aquí el helper aislado de `src/domain/vehicle/colors.ts` para una sola implementación.
- `matching.ts`: coincidencia única por capas contra nombres de categorías, métodos de pago y tipos.
- `numberWords.ts`: números hablados es/en acotados (0–999 y decimales con “con”).
- `dates.ts`: `hoy`, `ayer`, `anteayer`, `dd/mm` y `dd/mm/yyyy`; por defecto `now`.
- `parseQuickRecord.ts`: orquestador.
- `validateQuickRecord.ts`: matriz de obligatorios compartida con `AddItem`.
- `__tests__/`: una suite por archivo.

Contrato mínimo:

```ts
type QuickRecordDraft = {
  amountCents: number | null;
  name: string;
  effect: '+' | '-' | '=' | null;
  recordTypeId: number | null;
  categoryId: number | null;
  paymentMethodId: number | null;
  date: number;
  confidence: 'high' | 'medium' | 'low';
  warnings: QuickRecordWarning[];
  matchedTokens: string[];
};
```

Reglas:

- **Monto:** primero montos con `$` (`findMoneyMatches`); si no hay, candidatos numéricos descartando fechas, años aislados, porcentajes y terminaciones de tarjeta (`*1234`, “termina en 1234”). Si hay varios, elegir el primero y advertir `multipleAmounts`. Convertir con `parseMoneyToCents`.
- **Números hablados:** `veinte`, `veinte dólares`, `one hundred twenty`, `doce con cincuenta` se normalizan antes de extraer.
- **Tipo:** palabras de ingreso (`ingreso`, `me pagaron`, `cobré`, `recibí`, `venta`) → `'+'`; transferencia (`transferí`, `pasé a`, `moví a`) → `'='`; pago de tarjeta (`pagué la tarjeta`, `cuota`, `abono`) → advertencia `creditPayment`; por defecto gasto `'-'`. Una compra con Visa sigue siendo **gasto** con método Visa, no “gastos de crédito”.
- **Categoría:** coincidencia contra nombres reales; mapa pequeño de alias genéricos (`super` → tokens `supermercado`, `market`, `groceries`, `comida`); solo gana una coincidencia única. Empate o ninguna → `null` con candidatos sugeridos.
- **Método de pago:** contra el nombre del método y el de su tipo de pago (`Visa`, `Tarjeta de crédito`); empate → `null` con hasta tres chips de candidatos.
- **Nombre:** se quitan el monto consumido, tokens de categoría/método, verbos y palabras vacías (`de`, `en`, `con`, `por`, `para`, `pagué`, `compré`); se recorta a 60 caracteres. Sin resto, se usa el nombre de la categoría (igual que `AddItem` en modo compacto).
- **Confianza:** alta si hay monto, categoría y método únicos; media si falta uno de los dos últimos; baja si falta el monto o hay ambigüedad.
- **Grupo:** el parser no lo recibe. La hoja usa el grupo activo del encabezado, sin forzar otro aunque la fecha quede fuera del periodo (misma regla que `AddItem`).

## Voz

- Dependencia: `expo-speech-recognition@58.2.0` (MIT, compatible con Expo SDK 58 / RN 0.88 / React 19.3; podspec iOS 16.4 coincide con el proyecto).
- `app.json`:
  - Corregir `expo-image-picker`: hoy tiene `microphonePermission: false`, que borra `RECORD_AUDIO` del manifest. Poner un texto bilingüe o quitar la clave.
  - Agregar el plugin con descripciones bilingües de micrófono y reconocimiento, y `androidSpeechServicePackages: ["com.google.android.googlequicksearchbox", "com.google.android.tts"]` (este teléfono usa Google TTS como servicio por defecto).
- `src/voice/native.ts`: wrapper perezoso con guarda de plataforma y `try/catch` (patrón de `src/widgets/native.ts`); en Expo Go el módulo no existe y el micrófono se oculta sin romper la app.
- `src/voice/useSpeechRecognition.ts`: estados idle/permiso/escuchando/error, texto parcial y final, `start`, `stop`, `abort`.
- `src/voice/locale.ts`: idioma de la app → locale (`es-US` si el dispositivo es es, si no `es-ES`; `en-US`), con consulta a `getSupportedLocales()` y mensaje si no hay soporte.
- Opciones: `interimResults: true`, `continuous: false` (Android 12 no lo soporta), `maxAlternatives: 5`, `iosTaskHint: 'dictation'`, `contextualStrings` con nombres de categorías/métodos/grupos (solo Android 13+/iOS; se ignora en Android 12), sin persistir audio.
- Errores mapeados a textos bilingües: permiso denegado, servicio no disponible, sin voz, red, ocupado, idioma no soportado. Permiso denegado ofrece abrir Ajustes con `Linking.openSettings()`.
- Privacidad: el reconocedor del sistema puede usar red. No se guarda audio ni se registran transcripciones; la ayuda lo explica. On-device solo si `supportsOnDeviceRecognition()` es verdadero, nunca forzado.
- Jest: `jest.mock('expo-speech-recognition', …)` explícito; la lógica pura vive fuera del hook.

## Datos y Registros

- **Sin migración:** `Records` ya tiene monto, nombre, tipo, grupo, categoría, método, fecha y reparto. `SCHEMA_VERSION` y `docs/schema.md` no cambian.
- **`pockettool-records` aplica y la decisión es “crear”**, porque la captura produce el registro directamente. No se vincula ni se omite.
- La hoja llama `saveRecord({ record })` (`src/db/repositories/index.ts`) con: `amount = own_amount_cents = monto`, `shared_amount_cents = 0`, `paid_scope = 'full'`, `paid_by_person_id = null`, `record_name` detectado, `group_id` activo, `record_type_id`, `category_id`, `payment_method_id` y `date`.
- Validación compartida: extraer la matriz base de `AddItem` (tipo, grupo, categoría, método si hay pago, “a pagar” si es pago de tarjeta, monto > 0, fecha) a `validateQuickRecord.ts`; `AddItem` la consume sin cambiar su comportamiento y la hoja usa la misma fuente. Las reglas de participantes, ahorro/tarjeta y reparto siguen en `AddItem`.
- **Handoff:** si el borrador advierte `creditPayment`, o el usuario quiere compartido/ahorro, la hoja no guarda: cierra y abre `AddItem` con `initialValues` (tipo, monto, nombre, categoría, método, fecha). Así no se crea un gasto plano que duplique el pago de tarjeta.
- Grupo: el activo. Sin grupo activo, la hoja muestra el aviso, desactiva Guardar y enlaza a Grupos.
- Post-guardado: mismo refresco que `AddItem` (`fetchRecords` del grupo, `fetchPaidCreditsByGroup`, `refreshWidgets`) y, si `smartDefaults` está activo, recordar tipo/categoría/método. Un solo registro por captura; no hay lotes.

## UI e i18n

- Componentes: `src/components/records/QuickCaptureSheet.tsx` (hoja) y `src/components/records/CaptureChip.tsx` local (chip presionable que envuelve `Badge`; `Badge` no es interactivo).
- Reutiliza `Modal` (`src/ui/overlays/Modal`, placement `bottom`, `scrollable`, footer con `flex: 1`), `TextField`, `MoneyField`, `SelectField`, `DateField`, `InlineMessage`, `Button`, `IconButton` y `useToast`.
- Tokens con `useTheme()`; sin colores literales. Si Designer pide un color semántico nuevo, registrar los cuatro puntos de `src/ui/AGENTS.md`.
- Claves bilingües en `src/lang/messages/records.ts` bajo `records.capture.*` (título, placeholder, mic, estados, chips, advertencias, errores, handoff, acciones). Etiquetas de la acción del dashboard en `src/lang/messages/home.ts` (`dashboard.actions.capture.*`) y del flag en `src/lang/messages/features.ts`.
- Accesibilidad: labels para micrófono y chips, estados anunciados, objetivos táctiles de 44, el input enfocado visible sobre el teclado (regla de `src/ui/AGENTS.md`).

## Ayuda

Nuevo tema `quickCapture` (categoría `records`, icono `keyboard-voice`, relacionado con `records` y `experience`):

- `src/help/types.ts`: agregar el ID.
- `src/help/registry.ts`: seed con icono, categoría y relaciones existentes.
- `src/lang/messages/help.ts`: contenido completo en `helpEn.topics.quickCapture` y `helpEs.topics.quickCapture` (title, summary, what, how, steps ×3, example, tips, warning).
- Ejemplo ficticio: `20 super visa` → $20.00, Supermercado, Visa, hoy.
- Aviso: revisar los chips antes de guardar; el micrófono requiere permiso y un APK de desarrollo; el reconocimiento del sistema puede usar red; los pagos de tarjeta se hacen en el formulario completo.
- `whatsNew`/notas de versión se agregan al cerrar con `pockettool-release`.

## Diseño (BoardLab)

- Nuevo tablero `13m-captura-rapida` en `design/boardlab/pages/main/`: estados vacío, escuchando, interpretado, ambiguo con candidatos, error de voz, handoff y guardado; temas light y dark con tokens existentes.
- Actualizar `13-registros` (botón de entrada) e `12-inicio` (acción del FAB).
- Interacciones: `open-overlay` desde ambas pantallas, `close-overlay` al cerrar, `navigate` al handoff/ajustes.
- Actualizar `design/boardlab/review/ledger.json` e `inventory.md`; `boardlab validate` y `boardlab audit`.
- En este entorno los CLI no están en `PATH`: usar `node ../boardlab/bin/boardlab.js` y `node ../pocketdeploy/bin/pocketdeploy.js`.
- El código manda: si el tablero y la app discrepan, se corrige el tablero.

## Pruebas

- Parser: `20 super visa`, `$20`, orden libre, `veinte dólares`, fechas (`20/12`, `ayer`), tarjetas `*1234`, porcentajes, `1.234,56`, ingreso, pago de tarjeta, transferencia, acentos, empates, sin monto, cero y bordes; números hablados es/en.
- Matching: exacto, prefijo, contención, Levenshtein, alias y único ganador.
- Voz (mock y mapeo): permiso, sin voz, red, servicio no disponible, módulo ausente.
- Features/dashboard y ayuda: presets de `voiceInput`, `capture`, `registry.test.ts`; cobertura existente de `saveRecord` sin cambio de esquema.
- Manual en teléfono `e6194ac1`: texto, voz, permisos, oscuro y ambos idiomas.

## Documentación

- `docs/architecture/features.md`: flag `voiceInput`, captura inteligente y matriz de builds.
- `docs/architecture/dependencies/components.md` (o `screens.md`): dependencia de la hoja y del hook de voz.
- `docs/phases.md`: fase activa ahora y cierre al final.
- `docs/README.md`: este plan en el índice.
- Sin cambios en `docs/database.md` ni `docs/schema.md`.

## Builds y QA

1. `npx expo install expo-speech-recognition` y fijar `58.2.0`; revisar que no toque otras versiones.
2. Ajustar `app.json` (image-picker + plugin de voz) y ejecutar prebuild.
3. Verificar en `android/app/src/main/AndroidManifest.xml`: `RECORD_AUDIO` presente y `<queries>` con `android.speech.RecognitionService`.
4. `npm run apk-local -- --abi arm64-v8a` (release con R8 activo).
5. `pocketdeploy add` e instalar en `e6194ac1` con `--dry-run` antes; `pocketdeploy doctor --serial e6194ac1` si falla.
6. QA con `pocketdeploy shot`/`logs`; probar Expo Go (sin micrófono, texto funciona) y el APK release.
7. Si R8 elimina clases de la librería, agregar reglas ProGuard en `expo-build-properties` y repetir el build release.

## Criterios de aceptación

- Escribir `20 super visa` produce monto $20.00, nombre y chips de categoría/método (o candidatos claros), y permite guardar tras revisar.
- Cada chip se puede corregir y el registro guardado aparece en Registros con el grupo activo y la fecha elegida.
- El micrófono muestra parciales, inserta el texto final y explica cada error; en Expo Go se oculta sin romper la app.
- Una frase de pago de tarjeta no crea un gasto plano: abre el formulario completo.
- Un solo registro por captura, sin duplicados ni vínculos inventados.
- Español e inglés, claro y oscuro, ayuda actualizada.
- `typecheck`, `test:db`, Jest, lint, `doctor`, `docs:audit`, `boardlab validate/audit` y QA en teléfono en verde.

## Riesgos

- **Catálogos ambiguos del usuario:** solo ganador único; chips con candidatos y edición manual.
- **Heurística de monto:** advertencias visibles, monto editable y pruebas con fechas/card endings.
- **Android 12:** sin `continuous` ni `contextualStrings`; sesión simple y botón “escuchar otra vez”.
- **Privacidad de voz:** el servicio del sistema puede usar red; no persistir audio ni transcripciones, documentarlo en la ayuda.
- **`RECORD_AUDIO` bloqueado por image-picker:** corregir la clave y verificar el manifest generado antes de compilar.
- **R8 en release:** probar release minificado, no solo debug.
- **Divergencia con `AddItem`:** matriz de validación compartida y pruebas; el handoff evita duplicar flujos complejos.
- **Expo Go/Jest sin módulo nativo:** wrapper perezoso y mock explícito.
- **MIUI/permisos:** `pocketdeploy doctor` y el skill `pockettool-builds`.

## Futuro

- Varios registros por frase o pegado de listas.
- Aprendizaje de alias por historial de uso.
- Captura desde widgets/deep links y desde el teclado del sistema.
- Reconocimiento on-device garantizado cuando el sistema lo permita.
- Voz en idiomas adicionales.

## Ejecución

1. **Planner:** ✅ plan creado; aprobado el 2026-12-24.
2. **Designer:** ✅ 7 tableros `13m-captura-*`, pill en `13-registros` y fila en `12b-inicio-editar`; `boardlab validate/audit`; aprobado.
3. **Builder:** ✅ parser, voz, hoja, entradas, flag, ayuda, pruebas y docs. Ver `Implementación`.
4. **Verifier:** ✅ checks, APK vc119 (`arm64-v8a`, release R8) instalado en `e6194ac1`, QA y paridad hechos; cierre pendiente de confirmación.

## Implementación

- **Dominio:** `src/domain/records/capture/` (`parseQuickRecord`, `matching`, `numberWords`, `dates`, `normalize`, `validate`, `buildRecord`) con 38 pruebas.
- **Voz:** `expo-speech-recognition@58.2.0`; `src/voice/native.ts` (wrapper perezoso), `locale.ts`, `useSpeechRecognition.ts`; `voiceInput` activo en Esencial/Equilibrado y apagado en Completo; sin módulo (Expo Go) se oculta el micrófono y el texto sigue funcionando.
- **UI:** `src/components/records/QuickCaptureSheet.tsx` y `CaptureChip.tsx`; hoja inferior con chips editables, candidatos, avisos, handoff a `AddItem` y guardado directo con `saveRecord`. `getMissingRecordFields` compartido con `AddItem`.
- **Entradas:** pill **Captura rápida** en `app/(financials)/RecordsScreen.tsx`; acción `capture` en `QuickActionsFab` y en el editor del panel (`src/dashboard/*`).
- **Configuración nativa:** `app.json` agrega el plugin de voz con permisos bilingües y quita `microphonePermission: false` de `expo-image-picker` para conservar `RECORD_AUDIO`.
- **Ayuda y docs:** tema `quickCapture` en `src/help/*` y `src/lang/messages/help.ts`; `docs/architecture/features.md` y `docs/architecture/dependencies/*` actualizados.
- **Verificación Builder:** typecheck ✅ · Jest 749/749 ✅ · `test:db` ✅ · lint 0 errores ✅ · `docs:audit` ✅ · `expo export --platform android` ✅. APK, instalación y QA en teléfono quedan para Verifier.

## Resultado del Verifier

- **Build e instalación:** QA/paridad sobre vc119; tras actualizar los 7 paquetes de Expo se compiló release R8 limpio `PocketTool-4.5.0-vc120-arm64-v8a.apk` (52.1 MB, `RECORD_AUDIO` verificado), registrado en PocketDeploy (`id e3fd26c2`, es el `--latest` disponible para descarga/QR) e instalado por USB en `e6194ac1` con smoke test OK.
- **QA en teléfono:** pill en Registros y acción `capture` en el FAB de Inicio; `20 super visa` → $20.00, Super, Expense, Groceries, Visa y guardado real (balance -650→-670 y fila en Registros); edición de monto y chips; aviso de múltiples montos; handoff de pago de tarjeta abre `AddItem` con $50.00, Visa y Payments; permiso nativo de micrófono y estado Escuchando con indicador verde del sistema, y `no-speech` mapeado a mensaje claro; ayuda `quickCapture` buscable y abrible; interfaz y parser verificados en inglés (`20 groceries visa`) y español, en modo claro y oscuro.
- **Corregido durante el Verifier:** fondo circular del botón de micrófono (envuelto en `View` porque `android_ripple` de `IconButton` no pintaba el fondo de `style`), aviso de múltiples montos oculto al editar el monto, y tableros BoardLab alineados a `TextField` multiline (112) y chips de 56.
- **Paridad BoardLab (recorte de hoja en teléfono):** `13m-captura-rapida` 11.75% / 11.96% (oscuro), `13m-captura-escuchando` 9.87%, `13m-captura-error` 12.88%, `13m-captura-vacia` 12.14%, `13m-captura-guardado` 12.90%, `13m-captura-handoff` 13.71% / 22.85%; `13-registros` 11.90% y `12b-inicio-editar` 9.36% de pantalla completa. `13m-captura-ambigua` sin paridad de empate (el catálogo del teléfono no empata en `super`/`comida`; cubierto por pruebas).
- **Estado del teléfono restaurado:** registros temporales borrados (balance final `$-650.00`), `voiceInput` y acciones del FAB en su estado original, idioma Español, modo claro.
- **Verificación final:** typecheck ✅ · `test:db` ✅ · Jest 749/749 ✅ · lint 0 errores ✅ · `docs:audit` ✅ · `expo export --platform android` ✅ · `boardlab validate` ✅ / `audit` 0 nuevos hallazgos ✅ · `pocketdeploy doctor` ✅. `expo-doctor` **20/20** tras actualizar `expo` (~58.1.5), `expo-linking` (~58.0.18), `expo-router` (~58.1.2), `expo-sharing` (~58.0.25), `expo-splash-screen` (~58.0.16), `expo-sqlite` (~58.0.20) y `jest-expo` (~58.0.18); patch local renombrado a `patches/expo-router+58.1.2.patch` y aplicado sin warnings.

Nota de trabajo local: los cambios del usuario en widgets y en `src/lang/messages/help.ts` (texto del tema `widgets`) se conservaron intactos.
