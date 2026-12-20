import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useLanguage } from '@/src/lang/LanguageContext';
import { useCreditStore, type Credit } from '@/src/stores/CreditsStore';
import { useDataStore } from '@/src/stores';
import useRecordsStore from '@/src/stores/RecordsStore';
import {
  useFinancingsRepository,
  usePaymentMethods,
  useRecords,
} from '@/src/db';
import { mapDatabaseError } from '@/src/db/errors';
import { PaymentMethodVisual } from '@/src/components/payments/PaymentMethodVisual';
import { SummaryModeToggle } from '@/src/components/summaries/SummaryModeToggle';
import {
  cardOutstandingCents,
  cardUtilization,
} from '@/src/domain/credits/amortization';
import { isMonthlyCashRecord } from '@/src/domain/summaries/monthly';
import { resolveNextMonthlyDay } from '@/src/domain/shared/recurrence';
import { useSummaryMode } from '@/src/hooks/useSummaryMode';
import useDate from '@/src/hooks/useDate';
import { formatMoneyWithSymbol } from '@/src/utils';
import type { RecordWithRelations } from '@/src/interfaces/schema';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { StatTile } from '@/src/ui/data-display/StatTile';
import { MoneySourceProvider } from '@/src/ui/money';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Screen } from '@/src/ui/primitives/Screen';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

const Index = () => {
    const { colors } = useTheme();
    const { t } = useLanguage();
    const { showToast } = useToast();
    const { credits } = useCreditStore();
    const { group } = useRecordsStore();
    const { fetchRecords } = useRecords();
    const { setFinancings, setPaymentMethods } = useDataStore();
    const financingsRepository = useFinancingsRepository();
    const paymentMethodsRepository = usePaymentMethods();
    const { getStringDate } = useDate();
    const { mode } = useSummaryMode();
    const [now, setNow] = useState(0);
    const [groupRecords, setGroupRecords] = useState<RecordWithRelations[]>([]);

    useEffect(() => {
        setNow(Date.now());
    }, []);

    useEffect(() => {
        let active = true;
        if (!group?.id) {
            setGroupRecords([]);
            return;
        }
        fetchRecords(group.id)
            .then((rows) => {
                if (active) setGroupRecords(rows ?? []);
            })
            .catch((cause) => {
                if (__DEV__) console.warn('[credits] group records load failed', cause);
                if (active) setGroupRecords([]);
            });
        return () => {
            active = false;
        };
        // The repository object is recreated every render; the group is the input.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [group?.id]);

    /**
     * Amount of the active group charged to each payment method, with the same
     * rules used for the billing period totals (monthly cash records, no third
     * party payer) split by own/shared so it follows the summary mode.
     */
    const groupAmountByMethod = useMemo(() => {
        const map = new Map<number, { own: number; shared: number; combined: number }>();
        for (const record of groupRecords) {
            if (!isMonthlyCashRecord(record)) continue;
            if (record.paid_by_person_id != null) continue;
            const methodId = record.payment_method_id;
            if (methodId == null) continue;
            const own = record.own_amount_cents ?? record.amount ?? 0;
            const shared =
                record.paid_scope === 'own' ? 0 : (record.shared_amount_cents ?? 0);
            const entry = map.get(methodId) ?? { own: 0, shared: 0, combined: 0 };
            entry.own += own;
            entry.shared += shared;
            entry.combined += own + shared;
            map.set(methodId, entry);
        }
        return map;
    }, [groupRecords]);

    const amountForMode = (
        entry?: { own: number; shared: number; combined: number }
    ) => {
        if (!entry) return 0;
        if (mode === 'total' || mode === 'paid') return entry.combined;
        if (mode === 'shared') return entry.shared;
        return entry.own;
    };

    const groupCurrentAmount = (credit: Credit) =>
        amountForMode(credit.id != null ? groupAmountByMethod.get(credit.id) : undefined);

    const currentAmount = (credit: Credit) =>
        mode === 'total' || mode === 'paid'
            ? credit.totalCurrentCombined ?? credit.totalCurrent ?? 0
            : mode === 'shared'
              ? credit.totalCurrentShared ?? 0
              : credit.totalCurrentOwn ?? credit.totalCurrent ?? 0;
    const previousAmount = (credit: Credit) =>
        mode === 'total' || mode === 'paid'
            ? credit.totalPreviousCombined ?? credit.totalPrevious ?? 0
            : mode === 'shared'
              ? credit.totalPreviousShared ?? 0
              : credit.totalPreviousOwn ?? credit.totalPrevious ?? 0;

    const totalCurrent = credits
        ? credits.reduce((total, credit) => total + currentAmount(credit), 0)
        : 0;
    const totalPrevious = credits
        ? credits.reduce((total, credit) => total + previousAmount(credit), 0)
        : 0;

    const cardMetrics = useMemo(
        () =>
            (credits ?? []).map((credit) => {
                const amountPaid = credit.totalCurrentPayments ?? 0;
                const previousBalance = previousAmount(credit);
                const currentBalance = currentAmount(credit);
                const pendingCents = previousBalance - amountPaid;
                const cardPendingCents = Math.max(0, pendingCents);
                const installmentsPendingCents = Math.max(
                    0,
                    credit.installmentsPendingCents || 0
                );
                const usedCents = cardOutstandingCents({
                    previousCents: previousBalance,
                    currentCents: currentBalance,
                    paymentsCents: amountPaid,
                    installmentsCents: installmentsPendingCents,
                });
                const groupCurrentCents = groupCurrentAmount(credit);
                const utilization = cardUtilization({
                    limitCents: credit.credit_limit ?? 0,
                    usedCents,
                });
                return {
                    credit,
                    amountPaid,
                    previousBalance,
                    currentBalance,
                    cardPendingCents,
                    installmentsPendingCents,
                    groupCurrentCents,
                    usedCents,
                    utilization,
                };
            }),
        [credits, mode, groupAmountByMethod]
    );

    const limitedMetrics = cardMetrics.filter(
        (item) => (item.credit.credit_limit ?? 0) > 0
    );
    const hasTotalLimit = limitedMetrics.length > 0;
    const totalLimit = limitedMetrics.reduce(
        (total, item) => total + (item.credit.credit_limit ?? 0),
        0
    );
    const totalUsed = limitedMetrics.reduce(
        (total, item) => total + item.usedCents,
        0
    );
    const totalAvailable = hasTotalLimit
        ? Math.max(0, totalLimit - totalUsed)
        : 0;
    const totalUtilization =
        hasTotalLimit && totalLimit > 0
            ? Math.min(100, (totalUsed / totalLimit) * 100)
            : 0;
    const totalGroupCurrent = cardMetrics.reduce(
        (total, item) => total + item.groupCurrentCents,
        0
    );

    useEffect(() => {
        let active = true;
        Promise.all([
            financingsRepository.fetchFinancings(),
            paymentMethodsRepository.fetchPaymentMethods(),
        ])
            .then(([rows, methods]) => {
                if (!active) return;
                setFinancings(rows);
                setPaymentMethods(methods);
            })
            .catch((cause) => {
                if (!active) return;
                if (__DEV__) console.warn('[credits] data load failed', cause);
                const mapped = mapDatabaseError(cause, t('toast.error'));
                showToast({
                    message: t(`dbErrors.${mapped.code}` as never),
                    type: 'error',
                });
            });
        return () => {
            active = false;
        };
    }, []);

    const dateForDay = (year: number, month: number, day: number) =>
        new Date(
            year,
            month,
            Math.min(day, new Date(year, month + 1, 0).getDate())
        );

    const closingDateToShow = (day: number) => {
        const today = new Date(now);
        let closingDate = dateForDay(
            today.getFullYear(),
            today.getMonth(),
            day
        );
        if (closingDate > today) {
            closingDate = dateForDay(
                today.getFullYear(),
                today.getMonth() - 1,
                day
            );
        }
        return getStringDate(closingDate.getTime());
    };

    const nextPaymentDateToShow = (day: number) =>
        getStringDate(resolveNextMonthlyDay({ now, day }));

    if (!credits || !now) {
        return (
            <Screen>
                <LoadingState fullScreen />
            </Screen>
        );
    }

    return (
        <Screen scroll edges={['left', 'right']}>
            <Stack gap='xl'>
                <SummaryModeToggle />

                <MoneySourceProvider
                    source={{
                        kind: 'summary',
                        name: t('headers.credits'),
                        scope: 'credit',
                    }}
                >
                <SectionCard title={t('headers.credits')}>
                    <Stack gap='md'>
                        <Row gap='md'>
                            <StatTile
                                label={t('credits.previousTotal')}
                                cents={totalPrevious}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                            <StatTile
                                label={t('credits.currentTotal')}
                                cents={totalCurrent}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                        </Row>
                        <Row gap='md'>
                            <StatTile
                                label={t('credits.totalLimit')}
                                cents={totalLimit}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                            <StatTile
                                label={t('credits.totalUsed')}
                                cents={totalUsed}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                        </Row>
                        <Row gap='md'>
                            <StatTile
                                label={t('credits.totalAvailable')}
                                cents={hasTotalLimit ? totalAvailable : null}
                                value={hasTotalLimit ? undefined : t('credits.noLimit')}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                            <StatTile
                                label={t('credits.utilization')}
                                value={
                                    hasTotalLimit
                                        ? `${totalUtilization.toFixed(0)}%`
                                        : t('credits.notAvailable')
                                }
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                        </Row>
                        <Row gap='md'>
                            <StatTile
                                label={t('credits.currentGroup')}
                                cents={totalGroupCurrent}
                                size='sm'
                                valueColor={colors.text}
                                style={{ flex: 1 }}
                            />
                        </Row>
                    </Stack>
                </SectionCard>
                </MoneySourceProvider>

                {cardMetrics.length === 0 ? (
                    <EmptyState title={t('resume.noData')} />
                ) : (
                    cardMetrics.map(
                        ({
                            credit,
                            amountPaid,
                            previousBalance,
                            cardPendingCents,
                            installmentsPendingCents,
                            groupCurrentCents,
                            usedCents,
                            utilization,
                        }) => {
                            const hasLimit = (credit.credit_limit ?? 0) > 0;
                            const details = [
                                `${t('credits.previous')}: ${formatMoneyWithSymbol(previousBalance)}`,
                                `${t('credits.paid')}: ${formatMoneyWithSymbol(amountPaid)}`,
                                `${t('credits.installmentsPending')}: ${formatMoneyWithSymbol(installmentsPendingCents)}`,
                                `${t('credits.currentGroup')}: ${formatMoneyWithSymbol(groupCurrentCents)}`,
                                `${t('credits.totalUsed')}: ${formatMoneyWithSymbol(usedCents)}`,
                                `${t('credits.limit')}: ${
                                    hasLimit
                                        ? formatMoneyWithSymbol(credit.credit_limit)
                                        : t('credits.noLimit')
                                }`,
                                `${t('credits.closingDate')}: ${
                                    credit.closing_date
                                        ? closingDateToShow(credit.closing_date)
                                        : 'N/A'
                                }`,
                                `${t('credits.paidDate')}: ${
                                    credit.payment_date
                                        ? nextPaymentDateToShow(credit.payment_date)
                                        : 'N/A'
                                }`,
                            ].join('\n');

                            return (
                                <MoneySourceProvider
                                    key={credit.id}
                                    source={{
                                        kind: 'credit',
                                        id: credit.id ?? null,
                                        name: credit.method_name,
                                        scope: 'credit',
                                    }}
                                >
                                <SectionCard
                                    title={credit.method_name}
                                    tooltip={{
                                        title: credit.method_name,
                                        body: details,
                                    }}
                                >
                                    <View style={{ marginBottom: 12 }}>
                                        <PaymentMethodVisual
                                            kind={
                                                credit.is_credit_card
                                                    ? 'credit_card'
                                                    : credit.visual_kind
                                            }
                                            brand={credit.card_brand}
                                            style={credit.card_style}
                                            color={credit.card_color ?? colors.primary}
                                            name={credit.method_name}
                                            last4={credit.card_last4}
                                            holder={credit.card_holder}
                                            issuer={credit.card_issuer}
                                            limitCents={
                                                hasLimit
                                                    ? credit.credit_limit
                                                    : null
                                            }
                                            usedCents={usedCents}
                                            closingDate={credit.closing_date}
                                            paymentDate={credit.payment_date}
                                            height={110}
                                        />
                                    </View>
                                    <Row gap='md'>
                                        <StatTile
                                            label={t('credits.current')}
                                            cents={currentAmount(credit)}
                                            size='sm'
                                            valueColor={colors.text}
                                            style={{ flex: 1 }}
                                        />
                                        <StatTile
                                            label={t('credits.pending')}
                                            cents={cardPendingCents}
                                            size='sm'
                                            valueColor={colors.text}
                                            style={{ flex: 1 }}
                                        />
                                    </Row>
                                    <Row gap='md' style={{ marginTop: 8 }}>
                                        <StatTile
                                            label={t('credits.available')}
                                            cents={
                                                hasLimit
                                                    ? utilization.availableCents
                                                    : null
                                            }
                                            value={
                                                hasLimit
                                                    ? undefined
                                                    : t('credits.noLimit')
                                            }
                                            size='sm'
                                            valueColor={colors.text}
                                            style={{ flex: 1 }}
                                        />
                                        <StatTile
                                            label={t('credits.currentGroup')}
                                            cents={groupCurrentCents}
                                            size='sm'
                                            valueColor={colors.text}
                                            style={{ flex: 1 }}
                                        />
                                    </Row>
                                    <AppText
                                        variant='caption'
                                        color='muted'
                                        style={{ marginTop: 12 }}
                                    >
                                        {t('credits.paidDate')}:{' '}
                                        {credit.payment_date
                                            ? nextPaymentDateToShow(credit.payment_date)
                                            : 'N/A'}
                                    </AppText>
                                </SectionCard>
                                </MoneySourceProvider>
                            );
                        }
                    )
                )}
            </Stack>
        </Screen>
    );
};

export default Index;
