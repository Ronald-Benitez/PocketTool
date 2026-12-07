import { buildReminderPlan } from '../plan';
import type { ReminderItem } from '../types';

const item = (
  key: string,
  date: number,
  source: ReminderItem['source'] = 'fixed'
): ReminderItem => ({
  key,
  source,
  title: key,
  body: '',
  date,
  url: '/(reminders)',
  channelId: 'commitments',
});

describe('reminder plan', () => {
  const limits = { start: 0, end: 1000, maxCount: 10 };

  it('drops items outside the window', () => {
    const plan = buildReminderPlan(
      [item('a', -1), item('b', 10), item('c', 1001)],
      limits
    );
    expect(plan.map((entry) => entry.key)).toEqual(['b']);
  });

  it('deduplicates keys keeping the earliest date', () => {
    const plan = buildReminderPlan([item('a', 20), item('a', 10)], limits);
    expect(plan).toHaveLength(1);
    expect(plan[0].date).toBe(10);
  });

  it('orders the final plan by date', () => {
    const plan = buildReminderPlan([item('a', 30), item('b', 10)], limits);
    expect(plan.map((entry) => entry.key)).toEqual(['b', 'a']);
  });

  it('keeps primary notices before early notices when the cap is hit', () => {
    const plan = buildReminderPlan(
      [item('early', 5), item('primary', 5)],
      { ...limits, maxCount: 1 },
      (entry) => entry.key === 'primary'
    );
    expect(plan.map((entry) => entry.key)).toEqual(['primary']);
  });

  it('caps the number of scheduled notifications', () => {
    const plan = buildReminderPlan(
      Array.from({ length: 8 }, (_, index) => item(`k${index}`, index + 1)),
      { ...limits, maxCount: 3 }
    );
    expect(plan).toHaveLength(3);
    expect(plan.map((entry) => entry.key)).toEqual(['k0', 'k1', 'k2']);
  });
});
