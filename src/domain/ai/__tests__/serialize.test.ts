import {
  serializeRow,
  serializeTable,
  type AiSerializableTable,
} from '../serialize';

const table: AiSerializableTable = {
  name: 'Widgets',
  columns: [
    { name: 'id' },
    { name: 'amount', kind: 'money' },
    { name: 'date', kind: 'timestamp' },
    { name: 'month' },
    { name: 'is_active', kind: 'boolean' },
    { name: 'group_id', references: { table: 'Groups', column: 'id' } },
    { name: 'owner_id' },
    { name: 'record_name' },
    { name: 'notes' },
    { name: 'description' },
    { name: 'created_at', kind: 'timestamp' },
  ],
};

const row = {
  id: 7,
  amount: 125_000,
  date: new Date(2026, 11, 5, 23, 0, 0, 0).getTime(),
  month: 11,
  is_active: 1,
  group_id: 3,
  owner_id: 9,
  record_name: 'Compra',
  notes: 'nota',
  description: 'descripción',
  created_at: Date.now(),
};

describe('ai serialization', () => {
  it('converts money, dates, months, booleans and refs', () => {
    const output = serializeRow(table, row, {
      resolveReference: (tableName, column) =>
        tableName === 'Widgets' && column.name === 'owner_id'
          ? { table: 'People', id: 9 }
          : null,
    });

    expect(output).toEqual({
      ref: 'Widgets:7',
      amount: '1250.00',
      date: '2026-12-05',
      month: 12,
      isActive: true,
      groupRef: 'Groups:3',
      ownerRef: 'People:9',
      recordName: 'Compra',
      notes: 'nota',
      description: 'descripción',
    });
    expect(output).not.toHaveProperty('id');
    expect(output).not.toHaveProperty('created_at');
    expect(output).not.toHaveProperty('createdAt');
  });

  it('omits notes and description without dropping entity names', () => {
    const output = serializeRow(table, row, { includeNotes: false });
    expect(output).not.toHaveProperty('notes');
    expect(output).not.toHaveProperty('description');
    expect(output.recordName).toBe('Compra');
  });

  it('keeps null references explicit and skips unresolved ids', () => {
    const output = serializeRow(table, { ...row, group_id: null });
    expect(output.groupRef).toBeNull();
    expect(output).not.toHaveProperty('ownerRef');
    expect(output).not.toHaveProperty('owner_id');
    expect(output).not.toHaveProperty('ownerId');
  });

  it('serializes a table', () => {
    const rows = serializeTable(table, [row, { ...row, id: 8 }]);
    expect(rows).toHaveLength(2);
    expect(rows[1].ref).toBe('Widgets:8');
  });
});
