import { normalizeReminderSettings } from '../normalize';
import { planReminderReconcile } from '../reconcile';
import type { ReminderItem } from '@/src/domain/reminders/types';

const item = (key: string, date: number, body = 'body'): ReminderItem => ({
  key,
  source: 'fixed',
  title: key,
  body,
  date,
  url: '/(reminders)',
  channelId: 'commitments',
});

describe('reminder settings', () => {
  it('falls back to defaults with invalid JSON', () => {
    const settings = normalizeReminderSettings({ enabled: 'yes', hour: 99 });
    expect(settings.enabled).toBe(false);
    expect(settings.hour).toBe(9);
    expect(settings.sources.manual.enabled).toBe(true);
  });

  it('normalizes days before to the allowed values', () => {
    const settings = normalizeReminderSettings({
      sources: { fixed: { enabled: false, daysBefore: 5 } },
    });
    expect(settings.sources.fixed.enabled).toBe(false);
    expect(settings.sources.fixed.daysBefore).toBe(0);
  });

  it('keeps the master switch independent from sources', () => {
    const settings = normalizeReminderSettings({
      enabled: false,
      sources: { vehicle: { enabled: true, daysBefore: 3 } },
    });
    expect(settings.enabled).toBe(false);
    expect(settings.sources.vehicle.daysBefore).toBe(3);
  });

  it('adds card cut and payment sources by default', () => {
    const settings = normalizeReminderSettings({
      sources: { cardCut: { enabled: false, daysBefore: 7 } },
    });
    expect(settings.sources.cardCut.enabled).toBe(false);
    expect(settings.sources.cardCut.daysBefore).toBe(7);
    expect(settings.sources.cardPayment.enabled).toBe(true);
    expect(settings.sources.cardPayment.daysBefore).toBe(0);
  });
});

describe('reminder reconcile', () => {
  it('schedules new items and keeps identical ones', () => {
    const desired = [item('a', 10), item('b', 20)];
    const previous = { a: { id: 'id-a', signature: '10|a|body|/(reminders)|commitments|fixed' } };
    const plan = planReminderReconcile({ desired, previous });
    expect(plan.cancel).toHaveLength(0);
    expect(plan.schedule.map((entry) => entry.key)).toEqual(['b']);
    expect(plan.next.a.id).toBe('id-a');
  });

  it('reschedules when the content changes', () => {
    const desired = [item('a', 10, 'new body')];
    const previous = { a: { id: 'id-a', signature: '10|a|old body|/(reminders)|commitments|fixed' } };
    const plan = planReminderReconcile({ desired, previous });
    expect(plan.cancel.map((entry) => entry.id)).toEqual(['id-a']);
    expect(plan.schedule.map((entry) => entry.key)).toEqual(['a']);
  });

  it('cancels only our own identifiers that are no longer desired', () => {
    const desired: ReminderItem[] = [];
    const previous = { a: { id: 'id-a', signature: 'x' } };
    const plan = planReminderReconcile({ desired, previous });
    expect(plan.cancel.map((entry) => entry.id)).toEqual(['id-a']);
    expect(plan.schedule).toHaveLength(0);
    expect(plan.next).toEqual({});
  });

  it('does not duplicate an item scheduled in the same pass', () => {
    const desired = [item('a', 10), item('a', 11)];
    const plan = planReminderReconcile({ desired, previous: {} });
    expect(plan.schedule).toHaveLength(1);
  });
});
