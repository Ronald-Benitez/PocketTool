export type ReminderSourceId =
  | 'fixed'
  | 'financing'
  | 'vehicle'
  | 'manual'
  | 'cardCut'
  | 'cardPayment';

export type ReminderItem = {
  /** Stable key: source + entity + variant + occurrence date. */
  key: string;
  source: ReminderSourceId;
  title: string;
  body: string;
  /** Local instant at which the notification must fire. */
  date: number;
  /** Deep link opened when the notification is tapped. */
  url: string;
  channelId: string;
};

export type ReminderPreferences = {
  daysBefore: number;
  showAmounts: boolean;
};

export type FixedReminderInput = {
  id: number;
  name: string;
  amountCents: number;
  day: number;
  /** Months (calendar) already recorded for this fixed, as `year*12+month`. */
  paidMonths?: readonly number[];
};

export type FinancingReminderInput = {
  id: number;
  name: string;
  paymentCents: number | null;
  paymentDay: number | null;
  firstPaymentDate: number | null;
  /** Installments already paid; used to advance monthly occurrences. */
  paidInstallments?: number;
  active: boolean;
};

export type VehicleReminderInput = {
  id: number;
  title: string;
  vehicleName: string | null;
  dueDate: number | null;
  active: boolean;
};

export type ManualReminderInput = {
  id: number;
  title: string;
  notes: string | null;
  dueAt: number;
};

export type CardReminderInput = {
  id: number;
  name: string;
  closingDay: number | null;
  paymentDay: number | null;
};

export type CardReminderEvent = 'cut' | 'payment';

export type ReminderBuildOptions = {
  now: number;
  hour: number;
  minute: number;
  windowDays: number;
  daysBefore: number;
  showAmounts: boolean;
};
