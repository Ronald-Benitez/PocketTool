import { SCHEMA_VERSION } from '@/src/db/schema/tables';
import type { FeatureId } from '@/src/features/types';

import { AI_BLOCKS, AI_BLOCK_IDS, filterAiBlocksByFeature } from '../blocks';
import { AI_FORMAT, AI_FORMAT_VERSION } from '../contract';
import { toIsoDate, toIsoDateTime } from '../dates';
import type { AiBlockId, AiLocale, AiTaskId } from '../types';
import { renderContextMarkdown, type AiPromptInput } from './system';
import { dataShapeForBlocks } from './shapes';

export type AiTaskDefinition = {
  id: AiTaskId;
  /** `null` means the task is always available. */
  feature: FeatureId | null;
  recommendedBlocks: AiBlockId[];
  outputTemplate: Record<string, unknown>;
  title: Record<AiLocale, string>;
  objective: Record<AiLocale, string>;
  /** Decision tasks add explicit assumptions and a no-advice warning. */
  decision?: boolean;
};

export type AiTaskPromptInput = AiPromptInput & {
  enabled?: Partial<Record<FeatureId, boolean>>;
};

export const AI_TASK_IDS: AiTaskId[] = [
  'budget',
  'budgetFromActuals',
  'shoppingFromInvoice',
  'recordsFromInvoice',
  'savingsPlan',
  'commitmentDecision',
  'debtPlan',
  'vehicleDecision',
  'vehicleFromInvoice',
  'catalogs',
  'closingReview',
  'peopleReconcile',
];

export const AI_TASKS: Record<AiTaskId, AiTaskDefinition> = {
  budget: {
    id: 'budget',
    feature: 'budget',
    recommendedBlocks: ['groups', 'catalogs', 'budgets'],
    title: {
      es: 'Crear un presupuesto para un grupo',
      en: 'Create a budget for a group',
    },
    objective: {
      es: 'Propón líneas de presupuesto para un grupo con montos realistas, prioridades y notas opcionales.',
      en: 'Propose budget lines for a group with realistic amounts, priorities and optional notes.',
    },
    outputTemplate: {
      data: {
        budgetPlans: [
          {
            ref: 'BudgetPlans:1',
            groupRef: 'Groups:1',
            planName: 'Diciembre 2026',
            alertThresholdPercent: 80,
          },
        ],
        budgetLines: [
          {
            ref: 'BudgetLines:1',
            budgetPlanRef: 'BudgetPlans:1',
            categoryRef: 'Categories:1',
            recordTypeRef: 'RecordTypes:1',
            scope: 'category',
            plannedAmount: '350.00',
            priority: 2,
          },
        ],
      },
    },
  },
  budgetFromActuals: {
    id: 'budgetFromActuals',
    feature: 'budget',
    recommendedBlocks: ['records', 'groups', 'catalogs'],
    title: {
      es: 'Analizar gastos y proponer un presupuesto',
      en: 'Analyze spending and propose a budget',
    },
    objective: {
      es: 'Revisa los registros del periodo, explica los patrones de gasto y propone un presupuesto con prioridades.',
      en: 'Review period records, explain spending patterns and propose a prioritized budget.',
    },
    outputTemplate: {
      data: {
        budgetPlans: [
          {
            ref: 'BudgetPlans:1',
            groupRef: 'Groups:1',
            planName: 'Diciembre 2026',
            alertThresholdPercent: 80,
          },
        ],
        budgetLines: [
          {
            ref: 'BudgetLines:1',
            budgetPlanRef: 'BudgetPlans:1',
            categoryRef: 'Categories:1',
            recordTypeRef: 'RecordTypes:1',
            scope: 'category',
            plannedAmount: '350.00',
            priority: 2,
          },
        ],
      },
    },
  },
  shoppingFromInvoice: {
    id: 'shoppingFromInvoice',
    feature: 'shopping',
    recommendedBlocks: ['catalogs', 'shopping'],
    title: {
      es: 'Convertir una factura o foto en lista de compras',
      en: 'Turn an invoice or photo into a shopping list',
    },
    objective: {
      es: 'Extrae artículos, cantidades y precios de una factura y devuélvelos como lista de compras.',
      en: 'Extract items, quantities and prices from an invoice and return them as a shopping list.',
    },
    outputTemplate: {
      data: {
        shoppingLists: [
          {
            ref: 'ShoppingLists:1',
            listName: 'Supermercado',
            status: 'open',
          },
        ],
        shoppingListItems: [
          {
            ref: 'ShoppingListItems:1',
            shoppingListRef: 'ShoppingLists:1',
            itemName: 'Leche',
            priceCents: '2.50',
            quantity: 1,
            unit: 'unit',
            isChecked: false,
            sortOrder: 0,
          },
        ],
      },
    },
  },
  recordsFromInvoice: {
    id: 'recordsFromInvoice',
    feature: null,
    recommendedBlocks: ['groups', 'catalogs', 'records'],
    title: {
      es: 'Crear registros desde una factura o texto',
      en: 'Create records from an invoice or text',
    },
    objective: {
      es: 'Convierte una factura o un texto en registros con fecha, monto, grupo, categoría y método de pago.',
      en: 'Turn an invoice or text into records with date, amount, group, category and payment method.',
    },
    outputTemplate: {
      data: {
        records: [
          {
            ref: 'Records:1',
            amount: '1250.00',
            recordName: 'Supermercado',
            date: '2026-12-04',
            groupRef: 'Groups:1',
            categoryRef: 'Categories:1',
            recordTypeRef: 'RecordTypes:1',
            paymentMethodRef: 'PaymentMethods:1',
          },
        ],
      },
    },
  },
  savingsPlan: {
    id: 'savingsPlan',
    feature: 'savings',
    recommendedBlocks: ['catalogs', 'savings'],
    title: {
      es: 'Diseñar un plan de ahorro',
      en: 'Design a savings plan',
    },
    objective: {
      es: 'Propón una cuenta o meta de ahorro con aportes, fecha objetivo y supuestos claros.',
      en: 'Propose a savings account or goal with contributions, target date and clear assumptions.',
    },
    outputTemplate: {
      data: {
        savings: [
          {
            ref: 'Savings:1',
            savingName: 'Fondo de emergencia',
            amount: '0.00',
            targetAmountCents: '3000.00',
            targetDate: '2027-06-30',
            contributionRule: 'amount',
            contributionAmountCents: '250.00',
          },
        ],
      },
    },
  },
  commitmentDecision: {
    id: 'commitmentDecision',
    feature: 'fixeds',
    recommendedBlocks: [
      'budgets',
      'fixeds',
      'financings',
      'records',
      'groups',
    ],
    title: {
      es: '¿Puedo asumir un fijo o financiamiento?',
      en: 'Can I take on a fixed payment or financing?',
    },
    objective: {
      es: 'Evalúa si el presupuesto y los movimientos actuales permiten asumir un nuevo compromiso.',
      en: 'Evaluate whether the current budget and movements can support a new commitment.',
    },
    decision: true,
    outputTemplate: {
      analysis: {
        assumptions: ['Supuesto explícito'],
        range: { low: '0.00', high: '0.00' },
        recommendation: 'review',
      },
      data: {
        fixed: [
          {
            ref: 'Fixed:1',
            fixedName: 'Nuevo compromiso',
            fixedAmount: '150.00',
            fixedDay: 15,
          },
        ],
      },
    },
  },
  debtPlan: {
    id: 'debtPlan',
    feature: 'financings',
    recommendedBlocks: ['fixeds', 'financings', 'budgets', 'records'],
    title: {
      es: 'Ordenar deudas y planificar pagos',
      en: 'Order debts and plan payments',
    },
    objective: {
      es: 'Ordena las deudas, propone un orden de pago y muestra el impacto en el flujo mensual.',
      en: 'Order debts, propose a payment order and show the impact on monthly cash flow.',
    },
    decision: true,
    outputTemplate: {
      analysis: {
        assumptions: ['Supuesto explícito'],
        order: ['Financings:1'],
        monthlyImpact: '0.00',
      },
      data: {
        financings: [
          {
            ref: 'Financings:1',
            name: 'Préstamo',
            kind: 'bank_loan',
            principalCents: '1000.00',
            financedCents: '1000.00',
            annualRateBps: 0,
            termMonths: 12,
            startDate: '2026-12-01',
          },
        ],
      },
    },
  },
  vehicleDecision: {
    id: 'vehicleDecision',
    feature: 'vehicle',
    recommendedBlocks: [
      'vehicle',
      'fixeds',
      'financings',
      'records',
      'budgets',
    ],
    title: {
      es: 'Reparar, cambiar o vender el vehículo',
      en: 'Repair, replace or sell the vehicle',
    },
    objective: {
      es: 'Compara el costo real del vehículo y recomienda reparar, cambiar o vender con supuestos explícitos.',
      en: 'Compare the real vehicle cost and recommend repairing, replacing or selling with explicit assumptions.',
    },
    decision: true,
    outputTemplate: {
      analysis: {
        assumptions: ['Supuesto explícito'],
        options: [
          { option: 'repair', monthlyCost: '0.00' },
          { option: 'replace', monthlyCost: '0.00' },
          { option: 'sell', monthlyCost: '0.00' },
        ],
      },
      data: {
        vehicles: [
          {
            ref: 'Vehicles:1',
            name: 'Vehículo',
            make: 'Marca',
            model: 'Modelo',
            year: 2020,
          },
        ],
      },
    },
  },
  vehicleFromInvoice: {
    id: 'vehicleFromInvoice',
    feature: 'vehicle',
    recommendedBlocks: ['vehicle', 'catalogs'],
    title: {
      es: 'Registrar combustible o mantenimiento',
      en: 'Log fuel or maintenance',
    },
    objective: {
      es: 'Convierte una factura de combustible o mantenimiento en entradas del vehículo.',
      en: 'Turn a fuel or maintenance invoice into vehicle entries.',
    },
    outputTemplate: {
      data: {
        vehicleFuelEntries: [
          {
            ref: 'VehicleFuelEntries:1',
            vehicleRef: 'Vehicles:1',
            date: '2026-12-04',
            volume: 10,
            totalCost: '35.00',
            isFullTank: true,
          },
        ],
        vehicleMaintenance: [
          {
            ref: 'VehicleMaintenance:1',
            vehicleRef: 'Vehicles:1',
            date: '2026-12-04',
            serviceType: 'oil_change',
            title: 'Cambio de aceite',
            cost: '45.00',
          },
        ],
        vehicleMaintenanceItems: [
          {
            ref: 'VehicleMaintenanceItems:1',
            maintenanceRef: 'VehicleMaintenance:1',
            name: 'Aceite 5W-30',
            quantity: 4,
            unit: 'cuartos',
            cost: '30.00',
          },
        ],
      },
    },
  },
  catalogs: {
    id: 'catalogs',
    feature: null,
    recommendedBlocks: ['catalogs'],
    title: {
      es: 'Crear catálogos iniciales',
      en: 'Create initial catalogs',
    },
    objective: {
      es: 'Propón categorías, tipos de registro, tipos de pago y métodos de pago coherentes con el uso descrito.',
      en: 'Propose categories, record types, payment types and payment methods that fit the described usage.',
    },
    outputTemplate: {
      data: {
        recordTypes: [{ typeName: 'Gasto', effect: '-' }],
        categories: [{ categoryName: 'Comida' }, { categoryName: 'Transporte' }],
        paymentTypes: [{ paymentTypeName: 'Efectivo' }, { paymentTypeName: 'Tarjeta' }],
        paymentMethods: [
          { methodName: 'Efectivo', paymentTypeRef: 'PaymentTypes:1' },
        ],
      },
    },
  },
  closingReview: {
    id: 'closingReview',
    feature: 'closing',
    recommendedBlocks: ['closings', 'records'],
    title: {
      es: 'Revisar el cierre del periodo',
      en: 'Review the period closing',
    },
    objective: {
      es: 'Revisa disponibilidad, reservas, obligaciones y resoluciones del cierre y señala diferencias.',
      en: 'Review availability, reserves, obligations and resolutions in the closing and flag differences.',
    },
    outputTemplate: {
      data: {
        groupClosings: [
          {
            ref: 'GroupClosings:1',
            groupRef: 'Groups:1',
            closeName: 'Cierre de diciembre',
            closeDate: '2026-12-31',
            periodStart: '2026-12-01',
            periodEnd: '2026-12-31',
            status: 'draft',
          },
        ],
        groupClosingLines: [
          {
            ref: 'GroupClosingLines:1',
            closingRef: 'GroupClosings:1',
            section: 'available',
            kind: 'manual',
            label: 'Ajuste',
            operation: 'add',
            amountCents: '0.00',
          },
        ],
      },
    },
  },
  peopleReconcile: {
    id: 'peopleReconcile',
    feature: 'people',
    recommendedBlocks: ['people', 'shared', 'records'],
    title: {
      es: 'Conciliar personas y liquidaciones',
      en: 'Reconcile people and settlements',
    },
    objective: {
      es: 'Compara compras compartidas, repartos y liquidaciones y propone los ajustes necesarios.',
      en: 'Compare shared purchases, splits and settlements and propose the needed adjustments.',
    },
    outputTemplate: {
      data: {
        personSettlements: [
          {
            ref: 'PersonSettlements:1',
            personRef: 'People:1',
            groupRef: 'Groups:1',
            date: '2026-12-04',
            amountCents: '20.00',
            direction: 'i_paid_them',
          },
        ],
      },
    },
  },
};

const isTaskEnabled = (
  task: AiTaskDefinition,
  enabled?: Partial<Record<FeatureId, boolean>>
): boolean => {
  if (!task.feature) return true;
  if (!enabled) return true;
  return enabled[task.feature] === true;
};

/** Tasks available for the active feature flags. */
export const getAiTasks = (
  enabled?: Partial<Record<FeatureId, boolean>>
): AiTaskDefinition[] =>
  AI_TASK_IDS.map((id) => AI_TASKS[id]).filter((task) =>
    isTaskEnabled(task, enabled)
  );

/**
 * Builds a standalone Markdown prompt for one task: objective, live context,
 * recommended blocks, JSON output template and responsibility warnings.
 */
const blockForCollection = (collection: string): AiBlockId | null => {
  for (const blockId of AI_BLOCK_IDS) {
    if (
      AI_BLOCKS[blockId].tables.some(
        (table) => table.collection === collection
      )
    ) {
      return blockId;
    }
  }
  return null;
};

const outputBlocks = (template: Record<string, unknown>): AiBlockId[] => {
  const data =
    template.data && typeof template.data === 'object'
      ? (template.data as Record<string, unknown>)
      : {};
  const blocks = Object.keys(data)
    .map(blockForCollection)
    .filter((block): block is AiBlockId => block !== null);
  return AI_BLOCK_IDS.filter((id) => blocks.includes(id));
};

export const buildTaskPrompt = (
  taskId: AiTaskId,
  input: AiTaskPromptInput
): string => {
  const task = AI_TASKS[taskId];
  const { locale } = input;
  const now = input.now ?? Date.now();
  const token = input.promptToken;
  const recommended = filterAiBlocksByFeature(
    task.recommendedBlocks,
    input.enabled
  );
  const blocks =
    recommended.length > 0 ? recommended.join(', ') : input.blocks?.join(', ') ?? '';
  const outputBlockIds = outputBlocks(task.outputTemplate);
  const template: Record<string, unknown> = {
    format: AI_FORMAT,
    formatVersion: AI_FORMAT_VERSION,
    kind: 'data',
    createdAt: toIsoDateTime(now),
    appVersion: '<app version>',
    schemaVersion: input.schemaVersion ?? SCHEMA_VERSION,
    locale,
    currency: input.currency ?? 'USD',
    promptToken: token,
    blocks:
      outputBlockIds.length > 0
        ? outputBlockIds
        : recommended.length > 0
          ? recommended
          : input.blocks ?? [],
    scope: {
      groups: input.context.groups.map((group) => group.ref),
      includeNotes: true,
    },
    data: dataShapeForBlocks(outputBlockIds),
  };
  const analysis = task.outputTemplate.analysis;
  if (analysis !== undefined) template.analysis = analysis;

  const copy =
    locale === 'es'
      ? {
          title: `# ${task.title.es}`,
          objectiveTitle: '## Objetivo',
          contextTitle: '## Contexto',
          date: 'Fecha',
          language: 'Idioma',
          token: 'Token de catálogos',
          blocksTitle: '## Bloques recomendados para exportar',
          outputTitle: '## Formato de salida',
          outputIntro:
            'Devuelve **solo** un JSON `pockettool-ai`. La plantilla muestra la estructura de `data`; los valores entre `< >` son marcadores. Si ya compartiste datos reales en esta conversación, úsalos en lugar de los marcadores:',
          rulesTitle: '## Reglas',
          rules: [
            'Usa los nombres exactos de grupos, categorías, tipos y métodos del contexto; no inventes IDs.',
            'El dinero va como texto decimal con dos decimales: "1250.00".',
            'Las fechas van como "YYYY-MM-DD" y los meses de 1 a 12.',
            'Las referencias deben ser únicas dentro del archivo.',
            'Si la conversación ya contiene datos reales del usuario, úsalos; no los sustituyas por los marcadores de la plantilla.',
            'Devuelve solo el JSON; si falta un dato, pregunta antes de inventarlo.',
          ],
          decision:
            'Explica los supuestos, muestra rangos y no presentes la respuesta como asesoría financiera. Verifica antes de actuar.',
          privacy:
            'PocketTool no envía datos. Compartir el contexto con una IA externa es responsabilidad del usuario; la salida puede ser incorrecta y debe revisarse antes de importar.',
          update:
            'Si cambiaron los catálogos, grupos o personas, vuelve a copiar el prompt del agente.',
        }
      : {
          title: `# ${task.title.en}`,
          objectiveTitle: '## Objective',
          contextTitle: '## Context',
          date: 'Date',
          language: 'Language',
          token: 'Catalog token',
          blocksTitle: '## Recommended blocks to export',
          outputTitle: '## Output format',
          outputIntro:
            'Return **only** a `pockettool-ai` JSON. The template shows the `data` structure; values inside `< >` are placeholders. If you already have real data in this conversation, use it instead of the placeholders:',
          rulesTitle: '## Rules',
          rules: [
            'Use the exact group, category, type and method names from the context; never invent IDs.',
            'Money is a decimal string with two decimals: "1250.00".',
            'Dates use "YYYY-MM-DD" and months are 1 to 12.',
            'References must be unique inside the file.',
            'If the conversation already contains real user data, use it; do not replace it with the template placeholders.',
            'Return only the JSON; if a value is missing, ask before inventing it.',
          ],
          decision:
            'Explain assumptions, show ranges and do not present the answer as financial advice. Verify before acting.',
          privacy:
            'PocketTool does not send data. Sharing context with an external AI is the user’s responsibility; output can be wrong and must be reviewed before importing.',
          update:
            'If catalogs, groups or people changed, copy the agent prompt again.',
        };

  return [
    copy.title,
    '',
    copy.objectiveTitle,
    '',
    task.objective[locale],
    '',
    copy.contextTitle,
    `- ${copy.date}: ${toIsoDate(now)}`,
    `- ${copy.language}: ${locale === 'es' ? 'Español' : 'English'}`,
    `- ${copy.token}: ${token}`,
    `- ${AI_FORMAT} v${AI_FORMAT_VERSION}`,
    '',
    renderContextMarkdown(input.context, locale),
    '',
    copy.blocksTitle,
    '',
    blocks ? `- ${blocks.split(', ').join('\n- ')}` : '',
    '',
    copy.outputTitle,
    '',
    copy.outputIntro,
    '',
    '```json',
    JSON.stringify(template, null, 2),
    '```',
    '',
    copy.rulesTitle,
    ...copy.rules.map((rule) => `- ${rule}`),
    ...(task.decision ? ['', copy.decision] : []),
    '',
    copy.privacy,
    '',
    copy.update,
    '',
    `<!-- ${copy.date}: ${toIsoDateTime(now)} · ${copy.token}: ${token} -->`,
  ].join('\n');
};
