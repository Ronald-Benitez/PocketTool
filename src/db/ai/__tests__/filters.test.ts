import {
  filterSharedAllocations,
  filterSharedParticipants,
  filterVehicleExpenseLinks,
} from '../filters';

describe('ai export shared filters', () => {
  it('keeps participants whose owner is inside the export', () => {
    const rows = [
      { owner_type: 'fixed', owner_id: 1 },
      { owner_type: 'record', owner_id: 2 },
      { owner_type: 'saving', owner_id: 3 },
      { owner_type: 'financing', owner_id: 4 },
      { owner_type: 'record', owner_id: 99 },
      { owner_type: 'unknown', owner_id: 1 },
    ];
    const included = {
      Fixed: new Set([1]),
      Records: new Set([2]),
      Savings: new Set([3]),
    };

    expect(filterSharedParticipants(rows, included)).toEqual([
      { owner_type: 'fixed', owner_id: 1 },
      { owner_type: 'record', owner_id: 2 },
      { owner_type: 'saving', owner_id: 3 },
    ]);
  });

  it('keeps allocations only when owner, record and payment are included', () => {
    const rows = [
      {
        owner_type: 'fixed',
        owner_id: 1,
        record_id: 10,
        financing_payment_id: null,
      },
      {
        owner_type: 'financing',
        owner_id: 2,
        record_id: 10,
        financing_payment_id: 20,
      },
      {
        owner_type: 'fixed',
        owner_id: 1,
        record_id: 99,
        financing_payment_id: null,
      },
      {
        owner_type: 'financing',
        owner_id: 2,
        record_id: 10,
        financing_payment_id: 99,
      },
      {
        owner_type: 'fixed',
        owner_id: 99,
        record_id: 10,
        financing_payment_id: null,
      },
    ];
    const included = {
      Fixed: new Set([1]),
      Financings: new Set([2]),
      Records: new Set([10]),
      FinancingPayments: new Set([20]),
    };

    expect(filterSharedAllocations(rows, included)).toEqual([
      rows[0],
      rows[1],
    ]);
  });

  it('accepts a Map of included ids', () => {
    const map = new Map<string, Set<number>>([
      ['Fixed', new Set([1])],
      ['Records', new Set([10])],
      ['FinancingPayments', new Set()],
    ]);
    expect(
      filterSharedAllocations(
        [
          {
            owner_type: 'fixed',
            owner_id: 1,
            record_id: 10,
            financing_payment_id: null,
          },
        ],
        map
      )
    ).toHaveLength(1);
  });

  it('keeps vehicle links only when record and entry are included', () => {
    const rows = [
      { record_id: 10, fuel_entry_id: 20, maintenance_id: null },
      { record_id: 10, fuel_entry_id: null, maintenance_id: 30 },
      { record_id: 99, fuel_entry_id: 20, maintenance_id: null },
      { record_id: 10, fuel_entry_id: 99, maintenance_id: null },
      { record_id: 10, fuel_entry_id: null, maintenance_id: null },
    ];
    const included = {
      Records: new Set([10]),
      VehicleFuelEntries: new Set([20]),
      VehicleMaintenance: new Set([30]),
    };

    expect(filterVehicleExpenseLinks(rows, included)).toEqual([
      rows[0],
      rows[1],
    ]);
  });
});
