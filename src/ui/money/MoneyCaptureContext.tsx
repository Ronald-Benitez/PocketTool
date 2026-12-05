import React, { createContext, useContext, useMemo } from 'react';

import type { MoneyMatch } from '@/src/utils/moneyText';

export type MoneySource = {
  kind: string;
  id?: number | null;
  name?: string | null;
  date?: number | null;
  /** Optional context used to build the captured description. */
  scope?: string | null;
  /** Group name for record-like sources. */
  groupName?: string | null;
};

export type MoneyCaptureHandler = (
  matches: MoneyMatch[],
  source?: MoneySource | null
) => void;

type MoneyCaptureContextValue = {
  enabled: boolean;
  handler: MoneyCaptureHandler | null;
  source: MoneySource | null;
};

const DEFAULT_VALUE: MoneyCaptureContextValue = {
  enabled: false,
  handler: null,
  source: null,
};

const MoneyCaptureContext = createContext<MoneyCaptureContextValue>(DEFAULT_VALUE);

export type MoneyCaptureProviderProps = {
  children: React.ReactNode;
  enabled?: boolean;
  onCapture?: MoneyCaptureHandler | null;
  source?: MoneySource | null;
};

export const MoneyCaptureProvider = ({
  children,
  enabled = true,
  onCapture = null,
  source = null,
}: MoneyCaptureProviderProps) => {
  const value = useMemo<MoneyCaptureContextValue>(
    () => ({ enabled, handler: onCapture, source }),
    [enabled, onCapture, source]
  );

  return (
    <MoneyCaptureContext.Provider value={value}>
      {children}
    </MoneyCaptureContext.Provider>
  );
};

/** Attaches the source metadata to every amount rendered below it. */
export const MoneySourceProvider = ({
  source,
  children,
}: {
  source: MoneySource;
  children: React.ReactNode;
}) => {
  const parent = useMoneyCapture();
  const value = useMemo<MoneyCaptureContextValue>(
    () => ({ ...parent, source }),
    [parent, source]
  );
  return (
    <MoneyCaptureContext.Provider value={value}>
      {children}
    </MoneyCaptureContext.Provider>
  );
};

/** Disables long-press capture for a subtree (for example, the bags screen). */
export const MoneyCaptureDisabled = ({ children }: { children: React.ReactNode }) => (
  <MoneyCaptureContext.Provider value={DEFAULT_VALUE}>
    {children}
  </MoneyCaptureContext.Provider>
);

export const useMoneyCapture = () => useContext(MoneyCaptureContext);
