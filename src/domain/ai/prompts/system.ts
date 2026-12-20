import type { FeatureId } from '@/src/features/types';

import { AI_BLOCK_IDS, getAiBlocks } from '../blocks';
import { toIsoDate, toIsoDateTime } from '../dates';
import { AI_FORMAT, AI_FORMAT_VERSION } from '../contract';
import type { AiBlockId, AiContext, AiLocale } from '../types';
import { dataShapeForBlocks, renderBlockShapes } from './shapes';

export type AiPromptInput = {
  locale: AiLocale;
  context: AiContext;
  promptToken: string;
  now?: number;
  blocks?: AiBlockId[];
  currency?: string;
  schemaVersion?: number;
  /** Optional feature flags used to list the available blocks. */
  enabled?: Partial<Record<FeatureId, boolean>>;
};

const languageLabel = (locale: AiLocale): string =>
  locale === 'es' ? 'Español' : 'English';

const emptyLabel = (locale: AiLocale): string =>
  locale === 'es' ? '(ninguno)' : '(none)';

const optionalValue = (value: string | null | undefined, locale: AiLocale) =>
  value && value.trim() ? value : emptyLabel(locale);

const joinOrEmpty = (
  values: readonly string[],
  locale: AiLocale
): string => (values.length > 0 ? values.join(', ') : emptyLabel(locale));

/** Renders the live groups, catalogs, people and fixed commitments as Markdown. */
export const renderContextMarkdown = (
  context: AiContext,
  locale: AiLocale
): string => {
  const copy =
    locale === 'es'
      ? {
          groups: '### Grupos',
          catalogs: '### Catálogos',
          recordTypes: 'Tipos de registro',
          categories: 'Categorías',
          paymentMethods: 'Métodos de pago',
          paymentTypes: 'Tipos de pago',
          people: '### Personas',
          fixeds: '### Compromisos fijos',
          savings: '### Ahorros',
          shoppingLists: '### Listas de compras',
          financings: '### Financiamientos',
          vehicles: '### Vehículos',
          bags: '### Bolsas',
          period: 'periodo',
          active: 'activa',
          inactive: 'inactiva',
        }
      : {
          groups: '### Groups',
          catalogs: '### Catalogs',
          recordTypes: 'Record types',
          categories: 'Categories',
          paymentMethods: 'Payment methods',
          paymentTypes: 'Payment types',
          people: '### People',
          fixeds: '### Fixed commitments',
          savings: '### Savings',
          shoppingLists: '### Shopping lists',
          financings: '### Financings',
          vehicles: '### Vehicles',
          bags: '### Bags',
          period: 'period',
          active: 'active',
          inactive: 'inactive',
        };

  const groups =
    context.groups.length > 0
      ? context.groups.map(
          (group) =>
            `- ${group.name} (${group.year}-${String(group.month).padStart(
              2,
              '0'
            )}) · ${copy.period} ${group.periodStart} → ${
              group.periodEnd
            } · ref ${group.ref}`
        )
      : [`- ${emptyLabel(locale)}`];

  const recordTypes =
    context.catalogs.recordTypes.length > 0
      ? context.catalogs.recordTypes
          .map((entry) => `${entry.name} (${entry.effect})`)
          .join(', ')
      : emptyLabel(locale);

  const paymentMethods =
    context.catalogs.paymentMethods.length > 0
      ? context.catalogs.paymentMethods
          .map(
            (entry) =>
              `${entry.name} (${
                entry.type && entry.type.trim() ? entry.type : '—'
              })`
          )
          .join(', ')
      : emptyLabel(locale);

  const people =
    context.people.length > 0
      ? context.people.map(
          (person) =>
            `- ${person.name} · ${
              person.active ? copy.active : copy.inactive
            } · ref ${person.ref}`
        )
      : [`- ${emptyLabel(locale)}`];

  const fixeds =
    context.fixeds.length > 0
      ? context.fixeds.map(
          (fixed) =>
            `- ${fixed.name} · ${fixed.amount} · day ${fixed.day} · ref ${
              fixed.ref
            } · ${optionalValue(fixed.recordType, locale)} / ${optionalValue(
              fixed.category,
              locale
            )} / ${optionalValue(fixed.paymentMethod, locale)}`
        )
      : [`- ${emptyLabel(locale)}`];

  const namedSection = (
    title: string,
    entries: { name: string; ref: string }[] | undefined
  ): string[] =>
    entries && entries.length > 0
      ? [
          '',
          title,
          ...entries.map((entry) => `- ${entry.name} · ref ${entry.ref}`),
        ]
      : [];

  const extraSections = [
    ...namedSection(copy.savings, context.savings),
    ...namedSection(copy.shoppingLists, context.shoppingLists),
    ...namedSection(copy.financings, context.financings),
    ...namedSection(copy.vehicles, context.vehicles),
    ...namedSection(copy.bags, context.bags),
  ];

  return [
    copy.groups,
    ...groups,
    '',
    copy.catalogs,
    `- ${copy.recordTypes}: ${recordTypes}`,
    `- ${copy.categories}: ${joinOrEmpty(
      context.catalogs.categories,
      locale
    )}`,
    `- ${copy.paymentMethods}: ${paymentMethods}`,
    `- ${copy.paymentTypes}: ${joinOrEmpty(
      context.catalogs.paymentTypes,
      locale
    )}`,
    '',
    copy.people,
    ...people,
    '',
    copy.fixeds,
    ...fixeds,
    ...extraSections,
  ].join('\n');
};

const contractExample = (
  locale: AiLocale,
  token: string,
  blocks: readonly AiBlockId[]
): string => {
  const block = blocks[0] ?? 'groups';
  return JSON.stringify(
    {
      format: AI_FORMAT,
      formatVersion: AI_FORMAT_VERSION,
      kind: 'data',
      createdAt: '2026-01-01T00:00:00.000Z',
      appVersion: '0.0.0',
      schemaVersion: 1,
      locale,
      currency: 'USD',
      promptToken: token,
      blocks: [block],
      scope: { groups: [], includeNotes: true },
      context: {
        groups: [],
        catalogs: {
          recordTypes: [],
          categories: [],
          paymentMethods: [],
          paymentTypes: [],
        },
        people: [],
        fixeds: [],
      },
      data: dataShapeForBlocks([block]),
    },
    null,
    2
  );
};

/**
 * Builds the agent/system prompt with live catalogs, the output contract,
 * responsibility warnings and the reminder to copy it again after catalog
 * changes.
 */
export const buildSystemPrompt = (input: AiPromptInput): string => {
  const { locale, context, promptToken } = input;
  const now = input.now ?? Date.now();
  const currency = input.currency ?? 'USD';
  const availableBlocks = input.blocks?.length
    ? input.blocks
    : input.enabled
      ? getAiBlocks(input.enabled).map((block) => block.id)
      : null;
  const blocks = availableBlocks
    ? availableBlocks.join(', ')
    : locale === 'es'
      ? 'todos los bloques disponibles'
      : 'all available blocks';
  const blockIds = availableBlocks ?? AI_BLOCK_IDS;

  const copy =
    locale === 'es'
      ? {
          title: '# Asistente de datos de PocketTool',
          role:
            'Eres un asistente de datos para PocketTool. Ayudas a crear y revisar presupuestos, compras, registros, ahorros, compromisos, deudas y decisiones sobre el vehículo.',
          notAdvisor:
            'No eres asesor financiero. Explica los supuestos, muestra rangos y recuerda al usuario que revise la propuesta antes de actuar.',
          contextTitle: '## Contexto actual',
          date: 'Fecha actual',
          language: 'Idioma',
          currency: 'Moneda',
          token: 'Token de catálogos',
          generated: 'Generado',
          blocks: 'Bloques disponibles',
          contractTitle: '## Contrato de salida',
          contractIntro:
            'Devuelve **solo** un objeto JSON válido con el formato `pockettool-ai`. No agregues texto fuera del JSON. Este es un ejemplo del sobre; abajo está la estructura de `data` de cada bloque:',
          structuresTitle: '## Estructura de datos por bloque',
          rulesTitle: '## Reglas',
          rules: [
            'Usa exactamente los nombres de grupos, categorías, tipos y métodos que aparecen en el contexto. No inventes catálogos ni IDs.',
            'El dinero va como texto decimal con dos decimales y punto: "1250.00".',
            'Las fechas van como "YYYY-MM-DD" en hora local; los meses van de 1 a 12.',
            'Las referencias (`ref`) son cadenas únicas dentro del archivo, por ejemplo "Groups:1" o "Fixed:4".',
            'Usa los `*Ref` y el contexto con nombres para relacionar cada fila con su grupo, ahorro, lista, financiamiento, vehículo o bolsa.',
            'Si la conversación ya contiene datos reales del usuario, úsalos. Los valores entre `< >` son marcadores de estructura: reemplázalos y no los copies literalmente.',
            'Si falta un dato indispensable, pregunta antes de inventarlo. No inventes movimientos, pagos ni personas.',
            'Cada fila debe incluir solo campos existentes del contrato. No agregues IDs internos ni fechas de auditoría.',
            'Las partes de un mantenimiento son filas de `vehicleMaintenanceItems` que apuntan a su mantenimiento con `maintenanceRef`; incluye tantas como piezas tenga la factura.',
            'Incluye en `blocks` y `data` solo los bloques que devuelvas; puedes combinar varios bloques en un mismo archivo.',
          ],
          privacyTitle: '## Privacidad y responsabilidad',
          privacy:
            'PocketTool no envía datos a ningún servidor. Todo se genera en el teléfono y el usuario decide qué comparte. Compartir estos datos con una IA externa es responsabilidad del usuario y el servicio externo queda fuera del control de la app. La salida de la IA puede ser incorrecta.',
          notAdvice:
            'La respuesta no es asesoría financiera. Verifica montos, fechas y supuestos antes de importar o actuar.',
          updateTitle: '## Cuándo actualizar este prompt',
          update:
            'Si agregaste o cambiaste categorías, métodos de pago, tipos de registro, personas o grupos, o si la app indica que el prompt cambió, vuelve a copiar este prompt para que la IA use los nombres y la estructura vigentes.',
        }
      : {
          title: '# PocketTool data assistant',
          role:
            'You are a data assistant for PocketTool. You help create and review budgets, shopping lists, records, savings, commitments, debts and vehicle decisions.',
          notAdvisor:
            'You are not a financial advisor. Explain assumptions, show ranges and remind the user to review the proposal before acting.',
          contextTitle: '## Current context',
          date: 'Current date',
          language: 'Language',
          currency: 'Currency',
          token: 'Catalog token',
          generated: 'Generated',
          blocks: 'Available blocks',
          contractTitle: '## Output contract',
          contractIntro:
            'Return **only** a valid JSON object in the `pockettool-ai` format. Do not add text outside the JSON. This is an envelope example; the `data` structure for each block is below:',
          structuresTitle: '## Data structure per block',
          rulesTitle: '## Rules',
          rules: [
            'Use the exact group, category, type and payment method names from the context. Never invent catalogs or IDs.',
            'Money is a decimal string with two decimals and a dot: "1250.00".',
            'Dates use "YYYY-MM-DD" in local time; months are 1 to 12.',
            'References (`ref`) are unique strings inside the file, for example "Groups:1" or "Fixed:4".',
            'Use `*Ref` fields and the named context to relate each row to its group, saving, list, financing, vehicle or bag.',
            'If the conversation already contains real user data, use it. Values inside `< >` are structure placeholders: replace them and never copy them literally.',
            'If essential information is missing, ask before inventing it. Never invent movements, payments or people.',
            'Each row must include only fields that exist in the contract. Do not add internal IDs or audit timestamps.',
            'Maintenance parts are `vehicleMaintenanceItems` rows that point to their maintenance with `maintenanceRef`; include one row per part on the invoice.',
            'Include in `blocks` and `data` only the blocks you return; you can combine several blocks in one file.',
          ],
          privacyTitle: '## Privacy and responsibility',
          privacy:
            'PocketTool does not send data to any server. Everything is generated on the phone and the user decides what to share. Sharing this data with an external AI is the user’s responsibility and the external service is outside the app’s control. AI output can be wrong.',
          notAdvice:
            'The answer is not financial advice. Verify amounts, dates and assumptions before importing or acting.',
          updateTitle: '## When to update this prompt',
          update:
            'If you added or changed categories, payment methods, record types, people or groups, or if the app says the prompt changed, copy this prompt again so the AI uses the current names and structure.',
        };

  return [
    copy.title,
    '',
    copy.role,
    copy.notAdvisor,
    '',
    copy.contextTitle,
    `- ${copy.date}: ${toIsoDate(now)}`,
    `- ${copy.language}: ${languageLabel(locale)}`,
    `- ${copy.currency}: ${currency}`,
    `- ${copy.token}: ${promptToken}`,
    `- ${copy.generated}: ${toIsoDateTime(now)}`,
    `- ${copy.blocks}: ${blocks}`,
    '',
    renderContextMarkdown(context, locale),
    '',
    copy.contractTitle,
    '',
    copy.contractIntro,
    '',
    '```json',
    contractExample(locale, promptToken, blockIds),
    '```',
    '',
    copy.structuresTitle,
    '',
    renderBlockShapes(blockIds, locale),
    '',
    copy.rulesTitle,
    ...copy.rules.map((rule) => `- ${rule}`),
    '',
    copy.privacyTitle,
    '',
    copy.privacy,
    '',
    copy.notAdvice,
    '',
    copy.updateTitle,
    '',
    copy.update,
  ].join('\n');
};
