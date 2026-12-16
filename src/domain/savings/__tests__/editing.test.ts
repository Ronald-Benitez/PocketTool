import { canEditSavingMovementDate } from '../editing';

describe('canEditSavingMovementDate', () => {
  it('allows only the initial balance', () => {
    expect(canEditSavingMovementDate('initial')).toBe(true);
    for (const kind of [
      'deposit',
      'withdrawal',
      'interest',
      'adjustment',
      'payment',
      'other',
    ]) {
      expect(canEditSavingMovementDate(kind)).toBe(false);
    }
  });
});
