import React, { useMemo, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';

import { monthKey } from '@/src/lang/keys';
import { useLanguage } from '@/src/lang/LanguageContext';
import type { Group } from '@/src/interfaces/schema';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { IconButton } from '@/src/ui/actions/IconButton';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { Modal } from '@/src/ui/overlays/Modal';
import { SelectField } from '@/src/ui/forms/SelectField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type AiGroupSelectorProps = {
  groups: Group[];
  values: number[];
  onChange: (values: number[]) => void;
};

const groupYear = (group: Group): number => Number(group.year) || 0;
const groupMonth = (group: Group): number => Number(group.month) || 0;

const groupLabel = (group: Group): string =>
  group.group_name || `${groupYear(group)}-${String(groupMonth(group) + 1).padStart(2, '0')}`;

export const AiGroupSelector = ({
  groups,
  values,
  onChange,
}: AiGroupSelectorProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);

  const byYear = useMemo(() => {
    const map = new Map<number, Group[]>();
    for (const group of groups) {
      const year = groupYear(group);
      const bucket = map.get(year) ?? [];
      bucket.push(group);
      map.set(year, bucket);
    }
    for (const bucket of map.values()) {
      bucket.sort(
        (left, right) =>
          groupMonth(right) - groupMonth(left) ||
          groupLabel(left).localeCompare(groupLabel(right))
      );
    }
    return map;
  }, [groups]);

  const years = useMemo(
    () => [...byYear.keys()].sort((left, right) => right - left),
    [byYear]
  );

  const [year, setYear] = useState<number>(() => {
    const selected = groups.find((group) => group.id != null && values.includes(group.id));
    return selected ? groupYear(selected) : years[0] ?? new Date().getFullYear();
  });

  const rows = byYear.get(year) ?? [];
  const selectedGroups = groups.filter(
    (group) => group.id != null && values.includes(group.id)
  );

  const toggle = (id: number) => {
    onChange(
      values.includes(id)
        ? values.filter((value) => value !== id)
        : [...values, id]
    );
  };

  const selectYear = () => {
    const ids = rows
      .map((group) => group.id)
      .filter((id): id is number => typeof id === 'number');
    onChange([...new Set([...values, ...ids])]);
  };

  const clearYear = () => {
    const ids = new Set(rows.map((group) => group.id));
    onChange(values.filter((value) => !ids.has(value)));
  };

  const triggerTitle =
    selectedGroups.length === 0
      ? t('ai.scope.allGroups')
      : t('ai.scope.selectedGroups', { count: selectedGroups.length });
  const triggerSubtitle =
    selectedGroups.length === 0
      ? t('ai.scope.groupsHint')
      : selectedGroups
          .slice(0, 3)
          .map((group) => groupLabel(group))
          .join(', ') +
        (selectedGroups.length > 3 ? '…' : '');

  return (
    <>
      <ListItem
        title={triggerTitle}
        subtitle={triggerSubtitle}
        leading={
          <MaterialIcons name='groups' size={22} color={colors.primary} />
        }
        trailing={
          <MaterialIcons
            name='chevron-right'
            size={20}
            color={colors.textMuted}
          />
        }
        onPress={() => {
          const selected = groups.find(
            (group) => group.id != null && values.includes(group.id)
          );
          setYear(
            selected
              ? groupYear(selected)
              : years[0] ?? new Date().getFullYear()
          );
          setVisible(true);
        }}
      />

      <Modal
        visible={visible}
        onClose={() => setVisible(false)}
        title={t('ai.scope.groupsTitle')}
        closeLabel={t('ai.scope.done')}
        scrollable
        footer={
          <Row style={{ flex: 1 }}>
            <Button
              label={t('ai.scope.done')}
              onPress={() => setVisible(false)}
              style={{ flex: 1 }}
            />
          </Row>
        }
      >
        <Stack gap='md'>
          <AppText color='muted'>{t('ai.scope.groupsHint')}</AppText>

          {years.length > 1 ? (
            <SelectField<number>
              label={t('ai.scope.year')}
              value={year}
              options={years.map((value) => ({
                label: String(value),
                value,
              }))}
              onChange={setYear}
              closeLabel={t('cancel')}
            />
          ) : null}

          <Row justify='space-between' align='center'>
            <AppText variant='caption' color='muted'>
              {groups.length > 0 ? String(year) : t('ai.scope.allYears')}
            </AppText>
            <Row gap='sm'>
              {years.length > 1 ? (
                <LinkButton
                  label={t('ai.scope.selectYear')}
                  onPress={selectYear}
                />
              ) : null}
              <LinkButton label={t('ai.scope.clear')} onPress={clearYear} />
            </Row>
          </Row>

          {rows.length === 0 ? (
            <AppText color='muted'>{t('ai.scope.noGroups')}</AppText>
          ) : (
            <Surface variant='outlined' padding='none'>
              {rows.map((group, index) => {
                const selected =
                  group.id != null && values.includes(group.id);
                return (
                  <ListItem
                    key={group.id ?? `${group.group_name}-${index}`}
                    title={groupLabel(group)}
                    subtitle={t(monthKey(groupMonth(group)))}
                    selected={selected}
                    leading={
                      <MaterialIcons
                        name={selected ? 'check-box' : 'check-box-outline-blank'}
                        size={22}
                        color={selected ? colors.primary : colors.textMuted}
                      />
                    }
                    onPress={() => {
                      if (group.id != null) toggle(group.id);
                    }}
                    accessibilityRole='checkbox'
                    accessibilityState={{ checked: selected }}
                    showDivider={index < rows.length - 1}
                  />
                );
              })}
            </Surface>
          )}

          <Row justify='space-between' align='center'>
            <AppText variant='caption' color='muted'>
              {t('ai.scope.selectedGroups', {
                count: selectedGroups.length,
              })}
            </AppText>
            <IconButton
              label={t('close')}
              icon={
                <MaterialIcons
                  name='close'
                  size={20}
                  color={colors.textMuted}
                />
              }
              onPress={() => setVisible(false)}
            />
          </Row>
        </Stack>
      </Modal>
    </>
  );
};
