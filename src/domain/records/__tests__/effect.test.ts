import { recordEffect } from '../effect';

describe('recordEffect', () => {
  it('uses the flattened effect when present', () => {
    expect(
      recordEffect({ effect: '-', RecordTypes: { effect: '+' } } as never)
    ).toBe('-');
  });

  it('falls back to the joined RecordTypes relation', () => {
    expect(recordEffect({ RecordTypes: { effect: '-' } } as never)).toBe('-');
    expect(recordEffect({ effect: null, RecordTypes: { effect: '+' } } as never)).toBe(
      '+'
    );
  });

  it('returns null when no effect is available', () => {
    expect(recordEffect({} as never)).toBeNull();
  });
});
