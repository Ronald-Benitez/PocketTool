import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useRemindersRepository } from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import type { ReminderItem } from '@/src/domain/reminders/types';
import type { Reminder } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { DateField } from '@/src/ui/forms/DateField';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { TextField } from '@/src/ui/forms/TextField';
import { Modal } from '@/src/ui/overlays/Modal';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';

type ReminderFormProps = {
  visible: boolean;
  item: ReminderItem | null;
  onClose: () => void;
};

const STEP_MINUTES = 15;
const TIME_OPTIONS = Array.from({ length: (24 * 60) / STEP_MINUTES }, (_, index) => {
  const minutes = index * STEP_MINUTES;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return { label: value, value: minutes };
});

const roundToStep = (minutes: number) =>
  Math.round(minutes / STEP_MINUTES) * STEP_MINUTES % (24 * 60);

const minutesOf = (value: number) => {
  const date = new Date(value);
  return roundToStep(date.getHours() * 60 + date.getMinutes());
};

const applyMinutes = (timestamp: number, minutes: number) => {
  const date = new Date(timestamp);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date.getTime();
};

export const ReminderForm = ({ visible, item, onClose }: ReminderFormProps) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const repository = useRemindersRepository();
  const repositoryRef = useRef(repository);
  repositoryRef.current = repository;
  const editingId =
    item?.source === 'manual' ? Number(item.key.split(':')[1]) : null;
  const isEditing = editingId != null && Number.isFinite(editingId);

  const [row, setRow] = useState<Reminder | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState<number>(0);
  const [time, setTime] = useState<number>(9 * 60);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setSaving(false);
    if (isEditing && item) {
      setTitle(item.title);
      setNotes('');
      setDate(item.date);
      setTime(minutesOf(item.date));
      setCompleted(false);
      repositoryRef.current
        .fetchReminders()
        .then((rows) => {
          const match = rows.find((entry) => entry.id === editingId) ?? null;
          setRow(match);
          if (match) {
            setTitle(match.title);
            setNotes(match.notes ?? '');
            setDate(match.due_at);
            setTime(minutesOf(match.due_at));
            setCompleted(match.completed_at != null);
          }
        })
        .catch(() => undefined);
      return;
    }
    setRow(null);
    setTitle('');
    setNotes('');
    const next = Date.now() + 60 * 60 * 1000;
    setDate(next);
    setTime(minutesOf(next));
    setCompleted(false);
  }, [visible, isEditing, editingId, item]);

  const dueAt = useMemo(() => applyMinutes(date, time), [date, time]);

  const save = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(t('reminders.form.errors.title'));
      return;
    }
    if (dueAt <= Date.now() && !completed) {
      setError(t('reminders.form.errors.past'));
      return;
    }
    setSaving(true);
    try {
      await repository.saveReminder({
        id: isEditing ? (editingId as number) : undefined,
        title: cleanTitle,
        notes: notes.trim() ? notes.trim() : null,
        due_at: dueAt,
        completed_at: completed ? row?.completed_at ?? Date.now() : null,
      });
      showToast({ message: t('toast.edited'), type: 'success' });
      onClose();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!isEditing) return;
    setSaving(true);
    try {
      await repository.deleteReminder(editingId as number);
      showToast({ message: t('toast.deleted'), type: 'success' });
      onClose();
    } catch (cause) {
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({
        message: t(`dbErrors.${mapped.code}` as never),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={
        isEditing
          ? t('reminders.form.editTitle')
          : t('reminders.form.newTitle')
      }
      closeLabel={t('cancel')}
      scrollable
      footer={
        <Row gap='sm' style={{ flex: 1 }}>
          <Button
            label={isEditing ? t('reminders.form.saveChanges') : t('reminders.form.save')}
            onPress={() => void save()}
            loading={saving}
            style={{ flex: 1 }}
          />
        </Row>
      }
    >
      <Stack gap='md'>
        <TextField
          label={t('reminders.form.title')}
          value={title}
          onChangeText={setTitle}
          placeholder={t('reminders.form.titlePlaceholder')}
          error={error ?? undefined}
        />
        <TextField
          label={t('reminders.form.notes')}
          value={notes}
          onChangeText={setNotes}
          placeholder={t('reminders.form.notesPlaceholder')}
          multiline
        />
        <DateField
          label={t('reminders.form.date')}
          value={date}
          onChange={setDate}
          todayLabel={t('reminders.badgeToday')}
        />
        <SelectField<number>
          label={t('reminders.form.time')}
          value={time}
          options={TIME_OPTIONS}
          onChange={setTime}
          closeLabel={t('cancel')}
        />
        {isEditing ? (
          <SwitchField
            label={t('reminders.form.complete')}
            description={t('reminders.form.completeHint')}
            value={completed}
            onChange={setCompleted}
          />
        ) : null}
        <AppText color='muted'>{t('reminders.form.hint')}</AppText>
        {isEditing ? (
          <Button
            label={t('reminders.form.delete')}
            variant='ghost'
            onPress={() => void remove()}
          />
        ) : null}
      </Stack>
    </Modal>
  );
};

export default ReminderForm;
