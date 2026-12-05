import { sortSavingMovements } from '../ordering';

const movement = (
  id: string,
  kind: string,
  change_date: number
): { id: string; kind: string; change_date: number } => ({
  id,
  kind,
  change_date,
});

describe('sortSavingMovements', () => {
  const rows = [
    movement('initial', 'initial', 100),
    movement('deposit', 'deposit', 300),
    movement('withdrawal', 'withdrawal', 200),
  ];

  it('places the edited initial balance by date in both orders', () => {
    expect(sortSavingMovements(rows, 'asc').map((row) => row.id)).toEqual([
      'initial',
      'withdrawal',
      'deposit',
    ]);
    expect(sortSavingMovements(rows, 'desc').map((row) => row.id)).toEqual([
      'deposit',
      'withdrawal',
      'initial',
    ]);
  });

  it('keeps the initial balance first when dates tie', () => {
    const tied = [
      movement('deposit', 'deposit', 100),
      movement('initial', 'initial', 100),
    ];
    expect(sortSavingMovements(tied, 'asc').map((row) => row.id)).toEqual([
      'initial',
      'deposit',
    ]);
    expect(sortSavingMovements(tied, 'desc').map((row) => row.id)).toEqual([
      'initial',
      'deposit',
    ]);
  });
});
