import {
  reminderInputSchema,
  reminderUpdateSchema,
} from '@/src/validation/entities';

const base = {
  title: 'Llamar al banco',
  due_at: new Date(2026, 11, 6, 22, 0).getTime(),
};

describe('reminder schemas', () => {
  it('accepts a minimal manual reminder', () => {
    expect(reminderInputSchema.parse(base)).toMatchObject(base);
  });

  it('rejects an undefined id on create, so the repository strips it', () => {
    expect(() =>
      reminderInputSchema.parse({ ...base, id: undefined })
    ).toThrow();
  });

  it('trims the title and rejects blank titles', () => {
    expect(reminderInputSchema.parse({ ...base, title: '  Renta ' }).title).toBe(
      'Renta'
    );
    expect(() => reminderInputSchema.parse({ ...base, title: '   ' })).toThrow();
  });

  it('allows partial updates for editing', () => {
    expect(reminderUpdateSchema.parse({ title: 'Nuevo' })).toEqual({
      title: 'Nuevo',
    });
  });
});
