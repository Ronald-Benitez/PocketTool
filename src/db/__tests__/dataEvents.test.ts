import { notifyDataChanged, subscribeDataChanged } from '../dataEvents';

describe('dataEvents', () => {
  it('notifies subscribers and stops after unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeDataChanged(listener);

    notifyDataChanged();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyDataChanged();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps notifying other listeners when one throws', () => {
    const bad = jest.fn(() => {
      throw new Error('listener failed');
    });
    const good = jest.fn();
    const unsubscribeBad = subscribeDataChanged(bad);
    const unsubscribeGood = subscribeDataChanged(good);

    expect(() => notifyDataChanged()).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);

    unsubscribeBad();
    unsubscribeGood();
  });
});
