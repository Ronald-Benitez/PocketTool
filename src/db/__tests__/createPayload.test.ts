import { withoutCreateId } from '@/src/db/utils/createPayload';
import {
  budgetLineInputSchema,
  budgetTemplateInputSchema,
  budgetTemplateItemInputSchema,
} from '@/src/validation/entities';

describe('create payloads without edit id', () => {
  it('accepts a template payload after removing the undefined id', () => {
    const payload = withoutCreateId({
      id: undefined,
      template_name: 'Casa',
      is_default: 0,
    });

    expect(budgetTemplateInputSchema.parse(payload)).toMatchObject({
      template_name: 'Casa',
      is_default: 0,
    });
  });

  it('accepts a template item payload after removing the undefined id', () => {
    const payload = withoutCreateId({
      id: undefined,
      budget_template_id: 1,
      amount: 120000,
      record_type_id: 2,
      category_id: 3,
      scope: 'category' as const,
    });

    expect(budgetTemplateItemInputSchema.parse(payload)).toMatchObject({
      budget_template_id: 1,
      amount: 120000,
    });
  });

  it('accepts a budget line payload after removing the undefined id', () => {
    const payload = withoutCreateId({
      id: undefined,
      budget_plan_id: 1,
      category_id: 3,
      record_type_id: 2,
      scope: 'category' as const,
      planned_amount: 120000,
    });

    expect(budgetLineInputSchema.parse(payload)).toMatchObject({
      budget_plan_id: 1,
      planned_amount: 120000,
    });
  });

  it('removes a real id from create payloads', () => {
    expect(
      withoutCreateId({ id: 42, template_name: 'Casa' })
    ).toEqual({ template_name: 'Casa' });
  });
});
