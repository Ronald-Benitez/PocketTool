import React, { useEffect } from 'react';

import {
  DRAWER_SECTIONS,
  type DrawerSectionId,
} from '@/src/components/navigation/drawer-sections';
import { useDrawerPreferences } from '@/src/components/navigation/drawer-preferences';
import { useLanguage } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { Stack } from '@/src/ui/primitives/Stack';

type SectionOption = DrawerSectionId | 'none';

export const DrawerSettingsPanel = () => {
  const { t } = useLanguage();
  const ready = useDrawerPreferences((state) => state.ready);
  const defaultSection = useDrawerPreferences((state) => state.defaultSection);
  const hiddenSections = useDrawerPreferences((state) => state.hiddenSections);
  const load = useDrawerPreferences((state) => state.load);
  const setDefaultSection = useDrawerPreferences(
    (state) => state.setDefaultSection
  );
  const setSectionHidden = useDrawerPreferences(
    (state) => state.setSectionHidden
  );
  const reset = useDrawerPreferences((state) => state.reset);

  useEffect(() => {
    if (!ready) void load();
  }, [load, ready]);

  const options = [
    ...DRAWER_SECTIONS.map((section) => ({
      label: t(section.titleKey),
      value: section.id as SectionOption,
    })),
    { label: t('settings.menuDefaultNone'), value: 'none' as SectionOption },
  ];

  return (
    <Stack gap='lg'>
      <SelectField<SectionOption>
        label={t('settings.menuDefaultSection')}
        title={t('settings.menuDefaultSection')}
        value={defaultSection ?? 'none'}
        options={options}
        onChange={(value) =>
          void setDefaultSection(value === 'none' ? null : value)
        }
        closeLabel={t('cancel')}
      />

      <Stack gap='sm'>
        {DRAWER_SECTIONS.map((section) => (
          <SwitchField
            key={section.id}
            label={t(section.titleKey)}
            value={!hiddenSections.includes(section.id)}
            onChange={(value) =>
              void setSectionHidden(section.id, !value)
            }
          />
        ))}
      </Stack>

      <InlineMessage variant='info' message={t('settings.menuSectionsHint')} />

      <Button
        label={t('settings.menuReset')}
        variant='outline'
        onPress={() => void reset()}
      />
    </Stack>
  );
};
