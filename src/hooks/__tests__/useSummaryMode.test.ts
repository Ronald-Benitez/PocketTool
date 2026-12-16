/* eslint-disable @typescript-eslint/no-require-imports */
import { pickSummaryDisplayAmount } from '../useSummaryMode';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const transfer = {
  effect: '=',
  own: 1200,
  shared: 0,
  total: 1200,
  paid: 0,
  cash: 0,
};

describe('summary display amount', () => {
  it('keeps the gross amount of a transfer visible in every mode', () => {
    expect(pickSummaryDisplayAmount('own', transfer)).toBe(1200);
    expect(pickSummaryDisplayAmount('total', transfer)).toBe(1200);
    expect(pickSummaryDisplayAmount('own', transfer, true)).toBe(1200);
  });

  it('keeps the signed and cash behavior for other effects', () => {
    const expense = { ...transfer, effect: '-' };
    expect(pickSummaryDisplayAmount('own', expense)).toBe(1200);
    expect(pickSummaryDisplayAmount('own', expense, true)).toBe(0);
  });
});
