import { AI_BLOCK_IDS } from '../blocks';
import type { AiBlockId, AiLocale } from '../types';

/**
 * Canonical `data` shapes shown to the external AI. Values in `<...>` are
 * placeholders: they must be replaced with the live context or the data already
 * shared in the conversation, never copied literally.
 */
export const AI_BLOCK_SHAPES: Record<AiBlockId, Record<string, unknown>> = {
  catalogs: {
    paymentTypes: [{ typeName: '<payment type>' }],
    paymentMethods: [
      { methodName: '<payment method>', paymentTypeRef: 'PaymentTypes:<id>' },
    ],
    categories: [{ categoryName: '<category>' }],
    recordTypes: [{ typeName: '<record type>', effect: '<+|-|=>' }],
  },
  groups: {
    groups: [
      {
        ref: 'Groups:<id>',
        groupName: '<group name>',
        goal: '<amount>',
        year: '<year>',
        month: '<1-12>',
        periodStart: '<YYYY-MM-DD>',
        periodEnd: '<YYYY-MM-DD>',
        periodMode: 'calendar_month',
      },
    ],
  },
  people: {
    people: [{ ref: 'People:<id>', name: '<person>', isActive: true }],
  },
  budgets: {
    budgetPlans: [
      {
        ref: 'BudgetPlans:<id>',
        groupRef: 'Groups:<id>',
        planName: '<plan name>',
        alertThresholdPercent: 80,
        lines: [
          {
            ref: 'BudgetLines:<id>',
            categoryName: '<category>',
            recordTypeName: '<record type>',
            scope: 'category',
            plannedAmount: '<amount>',
            priority: 2,
            notes: '<why this amount>',
          },
        ],
      },
    ],
  },
  shopping: {
    shoppingLists: [
      {
        ref: 'ShoppingLists:<id>',
        listName: '<list name>',
        status: 'open',
        items: [
          {
            ref: 'ShoppingListItems:<id>',
            itemName: '<item>',
            priceCents: '<amount>',
            quantity: 1,
            unit: 'unit',
            isChecked: false,
            sortOrder: 0,
          },
        ],
      },
    ],
  },
  fixeds: {
    fixed: [
      {
        ref: 'Fixed:<id>',
        fixedName: '<name>',
        fixedAmount: '<amount>',
        fixedDay: '<1-31>',
        recordTypeName: '<record type>',
        categoryName: '<category>',
        paymentMethodName: '<payment method>',
      },
    ],
  },
  financings: {
    financings: [
      {
        ref: 'Financings:<id>',
        name: '<name>',
        kind: 'bank_loan',
        lender: '<lender>',
        principalCents: '<amount>',
        financedCents: '<amount>',
        annualRateBps: 0,
        rateType: 'fixed',
        termMonths: '<months>',
        startDate: '<YYYY-MM-DD>',
        paymentCents: '<amount>',
        paymentDay: '<1-31>',
        categoryName: '<category>',
        paymentMethodName: '<payment method>',
      },
    ],
  },
  savings: {
    savings: [
      {
        ref: 'Savings:<id>',
        savingName: '<name>',
        amount: '<current amount>',
        targetAmountCents: '<target amount>',
        targetDate: '<YYYY-MM-DD>',
        status: 'active',
        recordsMode: 'separate',
        contributionRule: 'none',
      },
    ],
    savingsHistory: [
      {
        ref: 'SavingsHistory:<id>',
        savingRef: 'Savings:<id>',
        kind: 'initial',
        amount: '<amount>',
        date: '<YYYY-MM-DD>',
        note: '<note>',
      },
    ],
  },
  vehicle: {
    vehicles: [
      {
        ref: 'Vehicles:<id>',
        name: '<name>',
        make: '<make>',
        model: '<model>',
        year: 2020,
        plate: '<plate>',
      },
    ],
    vehicleFuelEntries: [
      {
        ref: 'VehicleFuelEntries:<id>',
        vehicleRef: 'Vehicles:<id>',
        date: '<YYYY-MM-DD>',
        volume: '<volume>',
        totalCost: '<amount>',
        isFullTank: true,
      },
    ],
    vehicleMaintenance: [
      {
        ref: 'VehicleMaintenance:<id>',
        vehicleRef: 'Vehicles:<id>',
        date: '<YYYY-MM-DD>',
        serviceType: '<oil_change|tires|brakes|battery|filter|inspection|repair|other>',
        title: '<description>',
        cost: '<amount>',
        vendor: '<vendor>',
        notes: '<notes>',
      },
    ],
    vehicleMaintenanceItems: [
      {
        ref: 'VehicleMaintenanceItems:<id>',
        maintenanceRef: 'VehicleMaintenance:<id>',
        name: '<part>',
        notes: '<size, brand, details>',
        quantity: 1,
        unit: '<unit>',
        cost: '<amount>',
      },
    ],
  },
  bags: {
    bags: [
      {
        ref: 'Bags:<id>',
        bagName: '<bag name>',
        items: [
          {
            ref: 'BagItems:<id>',
            itemName: '<item>',
            amount: '<amount>',
            direction: 'add',
            sourceKind: 'manual',
          },
        ],
      },
    ],
  },
  records: {
    records: [
      {
        ref: 'Records:<id>',
        amount: '<amount>',
        recordName: '<name>',
        date: '<YYYY-MM-DD>',
        groupRef: 'Groups:<id>',
        recordTypeName: '<record type>',
        categoryName: '<category>',
        paymentMethodName: '<payment method>',
        paidScope: 'full',
      },
    ],
  },
  shared: {
    personSettlements: [
      {
        ref: 'PersonSettlements:<id>',
        personRef: 'People:<id>',
        groupRef: 'Groups:<id>',
        date: '<YYYY-MM-DD>',
        amountCents: '<amount>',
        direction: '<i_paid_them|they_paid_me>',
        notes: '<note>',
      },
    ],
  },
  closings: {
    groupClosings: [
      {
        ref: 'GroupClosings:<id>',
        groupRef: 'Groups:<id>',
        closeName: '<closing name>',
        closeDate: '<YYYY-MM-DD>',
        periodStart: '<YYYY-MM-DD>',
        periodEnd: '<YYYY-MM-DD>',
        status: 'draft',
        lines: [
          {
            ref: 'GroupClosingLines:<id>',
            section: 'available',
            kind: 'manual',
            label: '<label>',
            operation: 'add',
            amountCents: '<amount>',
          },
        ],
      },
    ],
  },
};

/** Merges the shapes of several blocks into one `data` object. */
export const dataShapeForBlocks = (
  blocks: readonly AiBlockId[]
): Record<string, unknown> =>
  blocks.reduce<Record<string, unknown>>((shape, block) => {
    if (!AI_BLOCK_IDS.includes(block)) return shape;
    return { ...shape, ...AI_BLOCK_SHAPES[block] };
  }, {});

const shapeCopy = (locale: AiLocale) =>
  locale === 'es'
    ? {
        intro:
          'Estructura de `data` por bloque. Los valores entre `< >` son marcadores: reemplázalos por los datos reales del contexto o de la conversación; nunca los copies literalmente.',
        noData: 'No devuelvas bloques que no necesites.',
      }
    : {
        intro:
          '`data` structure per block. Values inside `< >` are placeholders: replace them with the real context or conversation data; never copy them literally.',
        noData: 'Do not return blocks you do not need.',
      };

/** Renders the per-block `data` structures as Markdown code fences. */
export const renderBlockShapes = (
  blocks: readonly AiBlockId[],
  locale: AiLocale
): string => {
  const copy = shapeCopy(locale);
  const entries = AI_BLOCK_IDS.filter((id) => blocks.includes(id));
  if (entries.length === 0) return '';
  return [
    copy.intro,
    '',
    ...entries.flatMap((block) => [
      `#### \`${block}\``,
      '```json',
      JSON.stringify(AI_BLOCK_SHAPES[block], null, 2),
      '```',
      '',
    ]),
    copy.noData,
  ].join('\n');
};
