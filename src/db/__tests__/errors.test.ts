import { QueryError } from '@/src/orm/errors';

import { DatabaseMappedError, mapDatabaseError } from '../errors';

describe('mapDatabaseError', () => {
  it('reads the cause chain behind an ORM QueryError', () => {
    const wrapped = new QueryError(
      'Error inserting into PersonSettlements',
      new Error('FOREIGN KEY constraint failed')
    );

    expect(mapDatabaseError(wrapped).code).toBe('DB_FOREIGN_KEY');
  });

  it('detects migration, duplicate and required errors in causes', () => {
    expect(
      mapDatabaseError(new Error('no such column: group_id')).code
    ).toBe('DB_MIGRATION_REQUIRED');
    expect(
      mapDatabaseError(new Error('UNIQUE constraint failed: people.id')).code
    ).toBe('DB_DUPLICATE');
    expect(
      mapDatabaseError(new Error('NOT NULL constraint failed: settlements.date'))
        .code
    ).toBe('DB_REQUIRED');
  });

  it('keeps an already mapped error and falls back to DB_UNKNOWN', () => {
    const mapped = new DatabaseMappedError('DB_REQUIRED', 'missing');
    expect(mapDatabaseError(mapped)).toBe(mapped);
    expect(mapDatabaseError(new Error('random failure')).code).toBe(
      'DB_UNKNOWN'
    );
  });
});
