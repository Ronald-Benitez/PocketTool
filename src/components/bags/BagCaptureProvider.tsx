import React, { useCallback, useState } from 'react';

import {
  MoneyCaptureProvider,
  type MoneyCaptureHandler,
  type MoneySource,
} from '@/src/ui/money';
import type { MoneyMatch } from '@/src/utils/moneyText';
import { AddToBagSheet } from './AddToBagSheet';

type PendingCapture = {
  matches: MoneyMatch[];
  source: MoneySource | null;
};

export const BagCaptureProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [pending, setPending] = useState<PendingCapture | null>(null);

  const handleCapture = useCallback<MoneyCaptureHandler>(
    (matches, source) => {
      if (matches.length === 0) return;
      setPending({ matches, source: source ?? null });
    },
    []
  );

  return (
    <MoneyCaptureProvider onCapture={handleCapture}>
      {children}
      <AddToBagSheet
        visible={pending != null}
        matches={pending?.matches ?? []}
        source={pending?.source ?? null}
        onClose={() => setPending(null)}
      />
    </MoneyCaptureProvider>
  );
};
