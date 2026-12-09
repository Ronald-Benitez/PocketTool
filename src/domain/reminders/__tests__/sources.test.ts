import {
  buildCardItems,
  buildFinancingItems,
  buildFixedItems,
  buildManualItems,
  buildVehicleItems,
  fixedPaidMonths,
  type ReminderLabels,
} from '../sources';
import type { ReminderBuildOptions } from '../types';

const labels: ReminderLabels = {
  money: (cents) => `$${(cents / 100).toFixed(2)}`,
  dueToday: 'Vence hoy',
  dueInDays: (days) => `Vence en ${days} días`,
  overdue: 'Vencido',
  manualToday: (time) => `Hoy ${time}`,
  manualTomorrow: (time) => time,
  cardCut: 'Corte',
  cardPayment: 'Pago',
};

const options: ReminderBuildOptions = {
  now: new Date(2026, 11, 1, 8, 0, 0).getTime(),
  hour: 9,
  minute: 0,
  windowDays: 45,
  daysBefore: 0,
  showAmounts: true,
};

describe('reminder sources', () => {
  it('builds a fixed item and skips already paid months', () => {
    const items = buildFixedItems(
      [
        { id: 1, name: 'Renta', amountCents: 85000, day: 5 },
        { id: 2, name: 'Internet', amountCents: 40000, day: 5, paidMonths: [2026 * 12 + 11] },
      ],
      options,
      labels
    );
    expect(items[0].title).toBe('Renta');
    expect(items[0].body).toBe('Vence hoy · $850.00');
    expect(items[0].date).toBe(new Date(2026, 11, 5, 9, 0, 0).getTime());
    const internetDecember = items.filter(
      (item) =>
        item.key.includes('fixed:2') &&
        new Date(item.date).getMonth() === 11 &&
        new Date(item.date).getFullYear() === 2026
    );
    expect(internetDecember).toHaveLength(0);
  });

  it('adds an early notice when daysBefore is set', () => {
    const items = buildFixedItems(
      [{ id: 1, name: 'Renta', amountCents: 0, day: 10 }],
      { ...options, daysBefore: 3 },
      labels
    );
    const early = items.find((item) => item.key.includes(':early:'));
    expect(early?.body).toBe('Vence en 3 días');
    expect(items.length).toBeGreaterThanOrEqual(2);
  });

  it('hides amounts when the preference is off', () => {
    const items = buildFixedItems(
      [{ id: 1, name: 'Renta', amountCents: 85000, day: 5 }],
      { ...options, showAmounts: false },
      labels
    );
    expect(items[0].body).toBe('Vence hoy');
  });

  it('skips inactive financings and advances paid installments', () => {
    const items = buildFinancingItems(
      [
        {
          id: 1,
          name: 'Moto',
          paymentCents: 32000,
          paymentDay: 10,
          firstPaymentDate: new Date(2026, 10, 10).getTime(),
          paidInstallments: 1,
          active: true,
        },
        {
          id: 2,
          name: 'Cerrado',
          paymentCents: 100,
          paymentDay: 10,
          firstPaymentDate: null,
          active: false,
        },
      ],
      options,
      labels
    );
    expect(items.every((item) => item.title === 'Moto')).toBe(true);
    expect(items[0].date).toBe(new Date(2026, 11, 10, 9, 0, 0).getTime());
  });

  it('includes vehicle reminders only when the due date is in the window', () => {
    const items = buildVehicleItems(
      [
        {
          id: 1,
          title: 'Aceite',
          vehicleName: 'Corolla',
          dueDate: new Date(2026, 11, 12).getTime(),
          active: true,
        },
        {
          id: 2,
          title: 'Viejo',
          vehicleName: 'Corolla',
          dueDate: new Date(2026, 0, 1).getTime(),
          active: true,
        },
      ],
      options,
      labels
    );
    expect(items).toHaveLength(1);
    expect(items[0].body).toBe('Vence hoy · Corolla');
  });

  it('builds manual items with their own time and ignores past ones', () => {
    const items = buildManualItems(
      [
        {
          id: 1,
          title: 'Banco',
          notes: 'Confirmar cargo',
          dueAt: new Date(2026, 11, 1, 16, 30).getTime(),
        },
        {
          id: 2,
          title: 'Ayer',
          notes: null,
          dueAt: new Date(2026, 10, 30, 10, 0).getTime(),
        },
      ],
      options,
      labels
    );
    expect(items).toHaveLength(1);
    expect(items[0].body.startsWith('Hoy 16:30')).toBe(true);
  });

  it('maps paid records to calendar months', () => {
    expect(
      fixedPaidMonths(
        [
          { fixed_id: 1, date: new Date(2026, 11, 5).getTime() },
          { fixed_id: 2, date: new Date(2026, 11, 6).getTime() },
        ],
        1
      )
    ).toEqual([2026 * 12 + 11]);
  });

  it('builds card cut and payment notices with stable keys', () => {
    const card = {
      id: 7,
      name: 'Visa',
      closingDay: 5,
      paymentDay: 20,
    };
    const cut = buildCardItems([card], 'cut', options, labels);
    const payment = buildCardItems([card], 'payment', options, labels);

    expect(cut[0]).toMatchObject({
      source: 'cardCut',
      title: 'Visa · Corte',
      body: 'Vence hoy',
      url: '/(credits)',
      channelId: 'commitments',
      date: new Date(2026, 11, 5, 9, 0, 0).getTime(),
    });
    expect(payment[0]).toMatchObject({
      source: 'cardPayment',
      title: 'Visa · Pago',
      date: new Date(2026, 11, 20, 9, 0, 0).getTime(),
    });
    expect(cut[0].key).not.toBe(payment[0].key);
  });

  it('skips a card event when its day is missing', () => {
    expect(
      buildCardItems(
        [{ id: 8, name: 'Amex', closingDay: 10, paymentDay: null }],
        'payment',
        options,
        labels
      )
    ).toHaveLength(0);
  });

  it('adds early card notices and clamps the day to the month', () => {
    const items = buildCardItems(
      [{ id: 9, name: 'Visa', closingDay: 31, paymentDay: null }],
      'cut',
      { ...options, daysBefore: 2 },
      labels
    );
    const early = items.find((item) => item.key.includes(':early:'));
    expect(early?.body).toBe('Vence en 2 días');
    expect(new Date(early!.date).getDate()).toBe(29);
  });
});
