import { Pressable, View } from 'react-native'

import type { RecordFormEntry, RecordType } from '@/src/interfaces/schema'
import { useLanguage } from '@/src/lang/LanguageContext'
import { MoneySourceProvider, useMoneyCapture } from '@/src/ui/money'
import { AppText } from '@/src/ui/primitives/AppText'
import { RecordRow } from './RecordRow'

type CreditsGroupsProps = {
    credits: RecordFormEntry[],
    selectedPaymentCreditType: RecordType | undefined,
    onCreditPayment: (item: RecordFormEntry) => void,
}

export const CreditsGroups = ({ credits, selectedPaymentCreditType, onCreditPayment }: CreditsGroupsProps) => {
    const { t } = useLanguage()
    const { handler } = useMoneyCapture()

    if (!credits || credits.length === 0) {
        return null
    }

    return (
        <>
            <AppText
                variant='label'
                color='muted'
                align='center'
                style={{ marginTop: 12 }}
            >
                {t('records.creditPayments')}
            </AppText>
            <View style={{ gap: 5, paddingHorizontal: 16 }}>
                {credits.map((item, index) => (
                    <Pressable
                        key={index}
                        onPress={() => onCreditPayment(item)}
                        delayLongPress={400}
                        onLongPress={() => {
                            const cents = Math.abs(item.amount ?? 0)
                            if (cents <= 0) return
                            handler?.(
                                [{ cents, sign: 1, raw: '', index: 0 }],
                                {
                                    kind: 'credit',
                                    id: item.id ?? null,
                                    name: item.record_name ?? '',
                                    date: item.date ?? null,
                                    scope: 'creditPayment',
                                }
                            )
                        }}
                    >
                        <MoneySourceProvider
                            source={{
                                kind: 'credit',
                                id: item.id ?? null,
                                name: item.record_name ?? '',
                                date: item.date ?? null,
                                scope: 'creditPayment',
                            }}
                        >
                            <RecordRow
                                date={item.date ?? 0}
                                title={item.record_name ?? ''}
                                ownCents={item.amount ?? 0}
                                recordTypeColor={selectedPaymentCreditType?.record_color}
                                recordTypeLabel={selectedPaymentCreditType?.type_name}
                            />
                        </MoneySourceProvider>
                    </Pressable>
                ))}
            </View>
        </>
    )
}

export default CreditsGroups
