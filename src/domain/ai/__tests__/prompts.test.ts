import type { AiContext } from '../types';
import {
  AI_TASKS,
  buildTaskPrompt,
  getAiTasks,
} from '../prompts/tasks';
import { buildSystemPrompt, renderContextMarkdown } from '../prompts/system';

const now = new Date(2026, 11, 5, 12, 0, 0, 0).getTime();

const context: AiContext = {
  groups: [
    {
      ref: 'Groups:1',
      name: 'Diciembre 2026',
      year: 2026,
      month: 12,
      periodStart: '2026-12-01',
      periodEnd: '2026-12-31',
    },
  ],
  catalogs: {
    recordTypes: [{ name: 'Gasto', effect: '-' }],
    categories: ['Comida', 'Transporte'],
    paymentMethods: [{ name: 'Efectivo', type: 'Efectivo' }],
    paymentTypes: ['Efectivo'],
  },
  people: [{ ref: 'People:1', name: 'Ana', active: true }],
  fixeds: [
    {
      ref: 'Fixed:1',
      name: 'Alquiler',
      amount: '500.00',
      recordType: 'Gasto',
      category: 'Comida',
      paymentMethod: 'Efectivo',
      day: 5,
    },
  ],
};

describe('ai system prompt', () => {
  it('renders the live context', () => {
    const markdown = renderContextMarkdown(context, 'es');
    expect(markdown).toContain('Diciembre 2026');
    expect(markdown).toContain('Comida');
    expect(markdown).toContain('Ana');
    expect(markdown).toContain('Alquiler');
  });

  it('builds a Spanish system prompt with contract and warnings', () => {
    const prompt = buildSystemPrompt({
      locale: 'es',
      context,
      promptToken: 'ai1-8f3c2a19',
      now,
    });
    expect(prompt).toContain('Asistente de datos de PocketTool');
    expect(prompt).toContain('2026-12-05');
    expect(prompt).toContain('Diciembre 2026');
    expect(prompt).toContain('Comida');
    expect(prompt).toContain('ai1-8f3c2a19');
    expect(prompt).toContain('no es asesoría financiera');
    expect(prompt).toContain('vuelve a copiar este prompt');
    expect(prompt).toContain('PocketTool no envía datos');
    expect(prompt).toContain('"1250.00"');
  });

  it('builds an English system prompt', () => {
    const prompt = buildSystemPrompt({
      locale: 'en',
      context,
      promptToken: 'ai1-8f3c2a19',
      now,
    });
    expect(prompt).toContain('PocketTool data assistant');
    expect(prompt).toContain('not financial advice');
    expect(prompt).toContain('copy this prompt again');
  });

  it('names related entities and explains *Ref relationships', () => {
    const relationalContext: AiContext = {
      ...context,
      savings: [{ ref: 'Savings:1', name: 'Viaje', status: 'active' }],
      shoppingLists: [
        { ref: 'ShoppingLists:1', name: 'Supermercado', status: 'open' },
      ],
      financings: [
        {
          ref: 'Financings:1',
          name: 'Auto',
          kind: 'loan',
          lender: 'Banco',
          status: 'active',
        },
      ],
      vehicles: [{ ref: 'Vehicles:1', name: 'Corolla', plate: 'ABC123' }],
      bags: [{ ref: 'Bags:1', name: 'Diciembre' }],
    };

    const markdown = renderContextMarkdown(relationalContext, 'es');
    expect(markdown).toContain('Viaje');
    expect(markdown).toContain('Supermercado');
    expect(markdown).toContain('Auto');
    expect(markdown).toContain('Corolla');
    expect(markdown).toContain('Diciembre');

    const prompt = buildSystemPrompt({
      locale: 'es',
      context: relationalContext,
      promptToken: 'ai1-rel',
      now,
    });
    expect(prompt).toContain('Usa los `*Ref`');
    expect(prompt).toContain('Savings:1');
    expect(prompt).toContain('ShoppingLists:1');
  });
});

describe('ai tasks', () => {
  it('filters tasks by active features', () => {
    const core = getAiTasks({}).map((task) => task.id);
    expect(core).toEqual(
      expect.arrayContaining(['recordsFromInvoice', 'catalogs'])
    );
    expect(core).not.toContain('budget');
    expect(core).not.toContain('vehicleDecision');

    const withBudget = getAiTasks({ budget: true }).map((task) => task.id);
    expect(withBudget).toContain('budget');
    expect(withBudget).toContain('budgetFromActuals');
  });

  it('builds a task prompt with blocks and JSON template', () => {
    const prompt = buildTaskPrompt('budget', {
      locale: 'es',
      context,
      promptToken: 'ai1-8f3c2a19',
      now,
      enabled: { budget: true },
    });
    expect(prompt).toContain(AI_TASKS.budget.title.es);
    expect(prompt).toContain('budgetPlans');
    expect(prompt).toContain('"plannedAmount": "<amount>"');
    expect(prompt).toContain('"categoryName": "<category>"');
    expect(prompt).not.toContain('"plannedAmount": "350.00"');
    expect(prompt).toContain('- groups');
    expect(prompt).toContain('- catalogs');
    expect(prompt).toContain('- budgets');
    expect(prompt).toContain('pregunta antes de inventarlo');
  });

  it('includes the budget structure in the system prompt alone', () => {
    const prompt = buildSystemPrompt({
      locale: 'es',
      context,
      promptToken: 'ai1-8f3c2a19',
      now,
      blocks: ['groups', 'catalogs', 'budgets'],
    });
    expect(prompt).toContain('Estructura de datos por bloque');
    expect(prompt).toContain('"budgetPlans"');
    expect(prompt).toContain('"lines"');
    expect(prompt).toContain('"plannedAmount": "<amount>"');
    expect(prompt).toContain('"categoryName": "<category>"');
    expect(prompt).toContain('reemplázalos por los datos reales');
  });

  it('adds decision warnings to financial decisions', () => {
    const prompt = buildTaskPrompt('vehicleDecision', {
      locale: 'es',
      context,
      promptToken: 'ai1-8f3c2a19',
      now,
      enabled: { vehicle: true },
    });
    expect(prompt).toContain('supuestos');
    expect(prompt).toContain('asesoría financiera');
    expect(prompt).toContain('Verifica antes de actuar');
  });
});
