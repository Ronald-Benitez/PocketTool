import React, { useCallback, useMemo, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import AddItem, { type RecordInitialValues } from '@/src/components/records/add-record';
import { QuickCaptureSheet } from '@/src/components/records/QuickCaptureSheet';
import useRecordsStore from '@/src/stores/RecordsStore';
import { Screen } from '@/src/ui/primitives/Screen';

const QuickRecordScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    type?: string;
    repeat?: string;
    capture?: string;
  }>();
  const records = useRecordsStore((state) => state.records);
  const closeStarted = useRef(false);
  const openCapture =
    params.capture === '1' || params.capture === 'true';

  const initialValues = useMemo<RecordInitialValues | undefined>(() => {
    if (params.repeat === 'last') {
      const latest = [...records].sort((left, right) => right.date - left.date)[0];
      if (!latest) return undefined;
      return {
        recordTypeId: latest.record_type_id ?? null,
        amountCents:
          (latest.own_amount_cents ?? latest.amount ?? 0) +
          (latest.shared_amount_cents ?? 0),
        name: latest.record_name,
        categoryId: latest.category_id ?? null,
        paymentMethodId: latest.payment_method_id ?? null,
      };
    }
    if (params.type === 'income') {
      return { recordTypeEffect: '+' };
    }
    if (params.type === 'expense') {
      return { recordTypeEffect: '-' };
    }
    return undefined;
  }, [params.repeat, params.type, records]);

  // Both AddItem and QuickCaptureSheet call onSaved and then onClose when saving;
  // navigate back only once so an extra screen is not popped.
  const close = useCallback(() => {
    if (closeStarted.current) return;
    closeStarted.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  if (openCapture) {
    return (
      <Screen>
        <QuickCaptureSheet open onClose={close} onSaved={close} />
      </Screen>
    );
  }

  return (
    <Screen>
      <AddItem
        open
        initialValues={initialValues}
        onClose={close}
        onSaved={close}
      />
    </Screen>
  );
};

export default QuickRecordScreen;
