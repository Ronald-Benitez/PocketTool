---
name: pockettool-release
description: Prepara una versión de PocketTool con notas de Google Play, novedades in-app y bump de versión. Úsala desde /notas-version.
---

# PocketTool Release

## En modo plan

1. Confirma la versión y si ya existe un archivo en `docs/release-notes/`.
2. Identifica los cambios visibles desde la versión anterior con git log y pesa
   si toca mayor, menor o parche (regla en modo build).
3. Agrupa por tema: Ahorros, Personas, Registros, Vehículo, Créditos,
   Presupuestos, Compromisos, UI, correcciones.
4. No incluyas detalles internos, nombres de tablas, commits ni datos reales.
5. No edites archivos ni subas la versión; entrega el borrador EN/ES.

## En modo build

`/notas-version <versión>` prepara la entrega completa. Si el usuario solo pide
un borrador, no edites archivos ni subas la versión.

1. Decide la versión objetivo:
   - Si el usuario la indica (`/notas-version 4.4.0`), úsala.
   - Si no, parte de la última versión liberada y pesa los cambios visibles
     desde entonces:
     - **Mayor** (`X+1.0.0`): se rompe un flujo o la compatibilidad, cambia el
       modelo de datos de forma que el usuario deba migrar, o hay un rediseño
       global.
     - **Menor** (`X.Y+1.0`): funciones nuevas visibles, módulos o pantallas
       nuevas, o mejoras grandes de experiencia. Compatible hacia atrás.
     - **Parche** (`X.Y.Z+1`): correcciones, textos, ajustes visuales menores,
       dependencias o parches técnicos, sin funciones nuevas.
   - Con cambios mezclados gana el peso mayor; sin cambios visibles, parche.
   - Reporta la versión elegida y el motivo, no lo metas en las notas.
2. Sube la versión en `package.json`, `package-lock.json` (raíz y
   `packages[""]`) y `app.json`.
3. Crea o actualiza `docs/release-notes/<versión>-google-play.md`:
   - `# Google Play — Notas de la versión <versión>`;
   - `## English (What's new)` con `PocketTool <versión>` y viñetas `•`;
   - `## Español (Novedades)` con el mismo contenido.
4. Agrega o actualiza la entrada del catálogo en
   `src/release-notes/catalog.ts`: `version`, `date` e items con `kind`,
   `titleKey` y `bodyKey`.
5. Agrega los textos EN/ES en `src/lang/messages/whatsNew.ts` y registra las
   claves en `src/lang/messages/index.ts` si hace falta.
6. Actualiza `docs/README.md` con el archivo de notas nuevo.
7. Ejecuta `npm run typecheck`, `npm test` y `npm run docs:audit`.
8. Sigue las reglas de paridad, hechos y catálogo manual de
   `src/release-notes/AGENTS.md`; no las dupliques aquí.

## Referencias

- `src/release-notes/AGENTS.md`
- `docs/release-notes/`
- `package.json`
- `docs/phases.md`
