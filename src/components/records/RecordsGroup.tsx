import { Pressable, View } from 'react-native';

import { SwipeAction } from '@/src/ui/actions/SwipeAction';
import { MoneySourceProvider, useMoneyCapture } from '@/src/ui/money';
import { useLanguage } from '@/src/lang/LanguageContext';
import useRecordsStore from '@/src/stores/RecordsStore';
import type { RecordView } from '@/src/interfaces/schema';
import { RecordRow } from './RecordRow';

type RecordsGroupProps = {
    records: RecordView[],
    handleUpdate: (record: RecordView) => void,
    handleDelete: (record: RecordView) => void,
}

const RecordsGroup = ({ records, handleDelete, handleUpdate }: RecordsGroupProps) => {
    const { t } = useLanguage()
    const groupName = useRecordsStore((state) => state.group?.group_name ?? null)
    const { handler } = useMoneyCapture()

    return (
        <View style={{ gap: 5, paddingHorizontal: 16 }}>
            {records?.map((item) => (
                <SwipeAction
                    handleDelete={() => handleDelete(item)}
                    handleUpdate={() => handleUpdate(item)}
                    key={item.id}
                >
                    <Pressable
                        delayLongPress={400}
                        onLongPress={() => {
                            const cents = Math.abs(item.own_amount_cents ?? item.amount ?? 0)
                            if (cents <= 0) return
                            handler?.(
                                [{ cents, sign: 1, raw: '', index: 0 }],
                                {
                                    kind: 'record',
                                    id: item.id ?? null,
                                    name: item.record_name,
                                    date: item.date,
                                    scope: 'record',
                                    groupName,
                                }
                            )
                        }}
                    >
                        <MoneySourceProvider
                            source={{
                                kind: 'record',
                                id: item.id ?? null,
                                name: item.record_name,
                                date: item.date,
                                scope: 'record',
                                groupName,
                            }}
                        >
                            <RecordRow
                                date={item.date}
                                title={item.record_name}
                                ownCents={item.own_amount_cents ?? item.amount}
                                sharedCents={item.shared_amount_cents ?? 0}
                                category={item.Categories}
                                recordTypeColor={item.RecordTypes?.record_color}
                                recordTypeLabel={item.RecordTypes?.type_name}
                                paymentColor={item.PaymentMethods?.PaymentTypes?.payment_color}
                                paymentLabel={item.PaymentMethods?.PaymentTypes?.payment_type_name}
                                paidByName={
                                    item.paid_by_person_id != null
                                        ? item.People?.name ?? t('shared.deletedPerson')
                                        : null
                                }
                                savingName={item.saving_name}
                            />
                        </MoneySourceProvider>
                    </Pressable>
                </SwipeAction>
            ))}
        </View>
    )
}

export default RecordsGroup
