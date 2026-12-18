import React, { useEffect, useState } from 'react';

import {
  CategoryFormModal,
  CategoryIcon,
} from '@/src/components/catalogs/categories';
import { useCategories } from '@/src/db';
import {
  deleteCategoryImage,
  sweepCategoryImages,
} from '@/src/db/categoryIcons';
import type { Category } from '@/src/interfaces/schema';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useDataStore } from '@/src/stores';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { SwipeAction } from '@/src/ui/actions/SwipeAction';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Screen } from '@/src/ui/primitives/Screen';
import { Stack } from '@/src/ui/primitives/Stack';

const CategoriesScreen = () => {
  const { t } = useLanguage();
  const { Categories, setCategories } = useDataStore();
  const { showToast } = useToast();
  const repository = useCategories();
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  const loadCategories = async () => {
    const rows = await repository.fetchCategories();
    setCategories(rows);
    try {
      // Only files referenced by active rows survive: interrupted saves and
      // images restored from an old SQL backup are cleaned here.
      sweepCategoryImages(
        rows.flatMap((row) =>
          row.icon_kind === 'image' && row.icon_value ? [row.icon_value] : []
        )
      );
    } catch (cause) {
      if (__DEV__) console.warn('[categories] icon sweep failed', cause);
    }
  };

  useEffect(() => {
    loadCategories().catch((cause) => {
      console.error(cause);
      showToast({ message: t('toast.error'), type: 'error' });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setFormVisible(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setFormVisible(true);
  };

  const closeForm = () => {
    setFormVisible(false);
    setEditing(null);
  };

  const handleDelete = async (category: Category) => {
    if (typeof category.id !== 'number') return;
    try {
      await repository.deleteCategory(category.id);
      if (category.icon_kind === 'image' && category.icon_value) {
        try {
          deleteCategoryImage(category.icon_value);
        } catch (cause) {
          // The sweep on the next open removes it.
          if (__DEV__) console.warn('[categories] icon image delete failed', cause);
        }
      }
      await loadCategories();
      showToast({ message: t('toast.deleted'), type: 'success' });
    } catch (cause) {
      console.error(cause);
      showToast({ message: t('toast.error'), type: 'error' });
    }
  };

  return (
    <Screen scroll edges={['left', 'right']}>
      <Stack gap='xl'>
        <SectionCard
          title={t('headers.categories')}
          action={<LinkButton label={t('add.category')} onPress={openCreate} />}
          padded={false}
        >
          {Categories?.length ? (
            Categories.map((item, index) => (
              <SwipeAction
                key={item.id ?? index}
                handleDelete={() => handleDelete(item)}
                handleUpdate={() => openEdit(item)}
              >
                <ListItem
                  title={item.category_name}
                  leading={<CategoryIcon category={item} size='md' />}
                  showDivider
                />
              </SwipeAction>
            ))
          ) : (
            <AppText color='muted' style={{ padding: 16 }}>
              {t('resume.noData')}
            </AppText>
          )}
        </SectionCard>
      </Stack>

      <CategoryFormModal
        visible={formVisible}
        category={editing}
        onClose={closeForm}
      />
    </Screen>
  );
};

export default CategoriesScreen;
