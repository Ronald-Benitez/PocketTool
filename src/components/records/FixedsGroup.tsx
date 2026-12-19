import { Pressable, View } from 'react-native'

import { useLanguage } from '@/src/lang/LanguageContext'
import type { RecordFormEntry } from '@/src/interfaces/schema'
import { MoneySourceProvider, useMoneyCapture } from '@/src/ui/money'
import { AppText } from '@/src/ui/primitives/AppText'
import { RecordRow } from './RecordRow'

type FixedsGroupProps = {
    fixeds: RecordFormEntry[],
    onCreditPayment: (item: RecordFormEntry) => void,
}

const FixedsGroup = ({ fixeds, onCreditPayment }: FixedsGroupProps) => {
    const { t } = useLanguage()
    const { handler } = useMoneyCapture()

    if (!fixeds || fixeds.length === 0) {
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
                {t('records.fixeds')}
            </AppText>
            <View style={{ gap: 5, paddingHorizontal: 16 }}>
                {fixeds.map((item, index) => (
                    <Pressable
                        key={index}
                        onPress={() => onCreditPayment(item)}
                        delayLongPress={400}
                        onLongPress={() => {
                            const cents = Math.abs(
                                item.own_amount_cents ?? item.amount ?? 0
                            )
                            if (cents <= 0) return
                            handler?.(
                                [{ cents, sign: 1, raw: '', index: 0 }],
                                {
                                    kind: 'fixed',
                                    id: item.id ?? null,
                                    name: item.record_name ?? '',
                                    date: item.date ?? null,
                                    scope: 'fixed',
                                }
                            )
                        }}
                    >
                        <MoneySourceProvider
                            source={{
                                kind: 'fixed',
                                id: item.id ?? null,
                                name: item.record_name ?? '',
                                date: item.date ?? null,
                                scope: 'fixed',
                            }}
                        >
                            <RecordRow
                                date={item.date ?? 0}
                                title={item.record_name ?? ''}
                                ownCents={item.own_amount_cents ?? item.amount ?? 0}
                                sharedCents={item.shared_amount_cents ?? 0}
                                category={item.Categories}
                                recordTypeColor={item.RecordTypes?.record_color}
                                recordTypeLabel={item.RecordTypes?.type_name}
                                paymentColor={item.PaymentMethods?.PaymentTypes?.payment_color}
                                paymentLabel={item.PaymentMethods?.PaymentTypes?.payment_type_name}
                            />
                        </MoneySourceProvider>
                    </Pressable>
                ))}
            </View>
        </>
    )
}

export default FixedsGroup
