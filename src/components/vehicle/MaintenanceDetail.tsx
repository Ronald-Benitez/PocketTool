import { Modal } from '@/src/ui/overlays/Modal';
import { Button } from '@/src/ui/actions/Button';
import { Badge } from '@/src/ui/data-display/Badge';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { useRecordImageAttachments } from '@/src/hooks/useRecordImageAttachments';
import { formatMoneyWithSymbol } from '@/src/utils';
import type { VehicleMaintenanceView } from '@/src/db/repositories/vehicle';
import { RecordImagesField } from '@/src/components/records/RecordImagesField';
import { StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type MaintenanceDetailProps = {
  visible: boolean;
  entry: VehicleMaintenanceView | null;
  onClose: () => void;
  onEdit: () => void;
};

/**
 * Read-only detail of a maintenance entry: parts, linked record and its
 * attached images (with the zoomable viewer). Editing stays in `MaintenanceForm`.
 */
export const MaintenanceDetail = ({
  visible,
  entry,
  onClose,
  onEdit,
}: MaintenanceDetailProps) => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { colors } = useTheme();
  const recordImages = useRecordImageAttachments(entry?.record_id ?? null);

  const items = entry?.items ?? [];
  const partsTotal = items.reduce((sum, item) => sum + (item.cost ?? 0), 0);

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={entry?.title ?? t('vehicle.maintenance.title')}
      closeLabel={t('cancel')}
      scrollable
      footer={
        <Button
          label={t('vehicle.actions.edit')}
          onPress={onEdit}
          style={styles.footerButton}
        />
      }
    >
      {entry ? (
        <Stack gap='lg'>
          <Stack gap='xs'>
            <AppText variant='title'>{formatMoneyWithSymbol(entry.cost)}</AppText>
            <Row gap='sm' wrap>
              <Badge
                label={t(`vehicle.serviceTypes.${entry.service_type}` as never)}
                tone='info'
                size='sm'
              />
              <AppText variant='caption' color='muted'>
                {formatDate(entry.date)}
              </AppText>
            </Row>
          </Stack>

          <Stack gap='xs'>
            {entry.odometer != null ? (
              <Row justify='space-between'>
                <AppText variant='caption' color='muted'>
                  {t('vehicle.maintenance.odometer')}
                </AppText>
                <AppText variant='caption'>
                  {entry.odometer} {entry.distance_unit === 'km' ? t('vehicle.vehicle.kilometers') : t('vehicle.vehicle.miles')}
                </AppText>
              </Row>
            ) : null}
            {entry.vendor ? (
              <Row justify='space-between'>
                <AppText variant='caption' color='muted'>
                  {t('vehicle.maintenance.vendor')}
                </AppText>
                <AppText variant='caption'>{entry.vendor}</AppText>
              </Row>
            ) : null}
            {entry.notes ? (
              <AppText variant='caption' color='muted'>
                {entry.notes}
              </AppText>
            ) : null}
          </Stack>

          <Stack gap='xs'>
            <Row justify='space-between'>
              <AppText variant='caption' weight='600'>
                {t('vehicle.maintenance.items')}
              </AppText>
              <AppText variant='caption' color='muted'>
                {items.length}
              </AppText>
            </Row>
            {items.length === 0 ? (
              <AppText variant='caption' color='disabled'>
                {t('vehicle.maintenance.noItems')}
              </AppText>
            ) : (
              items.map((item, index) => (
                <Surface key={`${item.name}-${index}`} variant='outlined' style={styles.part}>
                  <Row justify='space-between' gap='sm'>
                    <AppText variant='caption' weight='600' style={styles.partName}>
                      {item.name}
                    </AppText>
                    {item.cost != null ? (
                      <AppText variant='caption'>
                        {formatMoneyWithSymbol(item.cost)}
                      </AppText>
                    ) : null}
                  </Row>
                  {item.notes ? (
                    <AppText variant='caption' color='muted'>
                      {item.notes}
                    </AppText>
                  ) : null}
                  {item.quantity != null || item.unit ? (
                    <AppText variant='caption' color='muted'>
                      {[
                        item.quantity != null ? `× ${item.quantity}` : null,
                        item.unit,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                  ) : null}
                </Surface>
              ))
            )}
            {items.length > 0 ? (
              <Row justify='space-between'>
                <AppText variant='caption' weight='600'>
                  {t('vehicle.maintenance.partsTotal')}
                </AppText>
                <AppText variant='caption' weight='600'>
                  {formatMoneyWithSymbol(partsTotal)}
                </AppText>
              </Row>
            ) : null}
          </Stack>

          <Stack gap='xs'>
            <AppText variant='caption' weight='600'>
              {t('vehicle.maintenance.recordSection')}
            </AppText>
            {entry.record_id ? (
              <Surface variant='outlined' style={styles.record}>
                <MaterialIcons name='receipt-long' size={20} color={colors.primary} />
                <Stack gap='xxs' style={styles.recordText}>
                  <AppText variant='caption' weight='600'>
                    {entry.record_name ?? ''}
                  </AppText>
                  <AppText variant='caption' color='muted'>
                    {[
                      entry.record_amount != null
                        ? formatMoneyWithSymbol(entry.record_amount)
                        : null,
                      entry.record_date != null ? formatDate(entry.record_date) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                </Stack>
              </Surface>
            ) : (
              <AppText variant='caption' color='disabled'>
                {t('vehicle.maintenance.noRecord')}
              </AppText>
            )}
          </Stack>

          {recordImages.items.length > 0 ? (
            <RecordImagesField
              readOnly
              items={recordImages.items}
              maxReached={recordImages.maxReached}
              error={recordImages.error}
            />
          ) : null}
        </Stack>
      ) : null}
    </Modal>
  );
};

const styles = StyleSheet.create({
  footerButton: { flex: 1 },
  part: { padding: 10, gap: 2 },
  partName: { flex: 1 },
  record: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  recordText: { flex: 1 },
});
