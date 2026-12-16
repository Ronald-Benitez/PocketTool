import type { SQLiteDatabase } from 'expo-sqlite';

import { computeSavingSnapshot } from '../../domain/savings/balances';
import type {
  SavingMovementLike,
  SavingParticipantLike,
} from '../../domain/savings/types';
import { quoteIdent } from '../schema/sql';
import { APP_SCHEMA } from '../schema/tables';

type SavingRow = {
  id: number;
  amount: number;
  created_at: number | null;
};

type MovementRow = {
  id: number;
  kind: string;
  amount_cents: number;
  previous_amount: number;
  new_amount: number;
  change_date: number;
  period_year: number | null;
  period_month: number | null;
  person_id: number | null;
  deleted_at: number | null;
};

export const repairSavingsInitialOrder = async (db: SQLiteDatabase) => {
  const savingsTable = quoteIdent(APP_SCHEMA.Savings.sqlName);
  const historyTable = quoteIdent(APP_SCHEMA.SavingsHistory.sqlName);
  const participantsTable = quoteIdent(
    APP_SCHEMA.SharedExpenseParticipants.sqlName
  );
  const now = Date.now();

  const savings = await db.getAllAsync<SavingRow>(
    `SELECT id, amount, created_at
       FROM ${savingsTable}
      WHERE deleted_at IS NULL`
  );

  for (const saving of savings) {
    const movements = await db.getAllAsync<MovementRow>(
      `SELECT id, kind, amount_cents, previous_amount, new_amount,
              change_date, period_year, period_month, person_id, deleted_at
         FROM ${historyTable}
        WHERE savings_id = ? AND deleted_at IS NULL
        ORDER BY change_date ASC, id ASC`,
      [saving.id]
    );
    if (movements.length === 0) continue;

    const initials = movements.filter((movement) => movement.kind === 'initial');
    const firstRegular = movements.find((movement) => movement.kind !== 'initial');
    const opening = firstRegular
      ? Math.max(0, firstRegular.previous_amount ?? 0)
      : Math.max(0, saving.amount ?? 0);
    const targetDate = firstRegular
      ? firstRegular.change_date - 1
      : initials[0]?.change_date ?? saving.created_at ?? now;
    const periodDate = new Date(targetDate);
    const periodYear = periodDate.getFullYear();
    const periodMonth = periodDate.getMonth() + 1;
    const kept = initials[0];

    if (kept) {
      await db.runAsync(
        `UPDATE ${historyTable}
            SET kind = 'initial',
                amount_cents = ?,
                previous_amount = 0,
                new_amount = ?,
                change_date = ?,
                period_year = ?,
                period_month = ?
          WHERE id = ?`,
        [opening, opening, targetDate, periodYear, periodMonth, kept.id]
      );
    } else {
      await db.runAsync(
        `INSERT INTO ${historyTable}
           (savings_id, kind, amount_cents, previous_amount, new_amount,
            change_date, period_year, period_month)
         VALUES (?, 'initial', ?, 0, ?, ?, ?, ?)`,
        [saving.id, opening, opening, targetDate, periodYear, periodMonth]
      );
    }

    for (const extra of initials.slice(1)) {
      await db.runAsync(
        `UPDATE ${historyTable} SET deleted_at = ? WHERE id = ?`,
        [now, extra.id]
      );
    }

    const repaired = await db.getAllAsync<MovementRow>(
      `SELECT id, kind, amount_cents, previous_amount, new_amount,
              change_date, period_year, period_month, person_id, deleted_at
         FROM ${historyTable}
        WHERE savings_id = ? AND deleted_at IS NULL
        ORDER BY change_date ASC, id ASC`,
      [saving.id]
    );
    const participants = await db.getAllAsync<{
      person_id: number | null;
      share_percent: number | null;
    }>(
      `SELECT person_id, share_percent
         FROM ${participantsTable}
        WHERE owner_type = 'saving' AND owner_id = ? AND deleted_at IS NULL`,
      [saving.id]
    );
    const participantLikes: SavingParticipantLike[] = participants.flatMap(
      (participant) =>
        participant.person_id == null
          ? []
          : [
              {
                person_id: participant.person_id,
                share_percent: participant.share_percent ?? 0,
              },
            ]
    );
    const snapshot = computeSavingSnapshot(
      repaired as SavingMovementLike[],
      participantLikes
    );

    await db.runAsync(
      `UPDATE ${savingsTable}
          SET amount = ?, own_amount_cents = ?, shared_amount_cents = ?
        WHERE id = ?`,
      [snapshot.totalCents, snapshot.ownCents, snapshot.sharedCents, saving.id]
    );
  }
};

const up = (db: SQLiteDatabase) => repairSavingsInitialOrder(db);

export default {
  version: 29,
  name: '0029_savings_initial_order',
  up,
};
