import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type {
  EvolutionHeatmap,
  EvolutionHeatmapDimension,
  EvolutionRecord,
} from '@/src/domain/summaries/groupEvolution';
import { useLanguage } from '@/src/lang/LanguageContext';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { EmptyState } from '@/src/ui/feedback/EmptyState';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export type EvolutionHeatmapRow = EvolutionHeatmap['rows'][number];

type EvolutionHeatmapProps = {
  heatmap: EvolutionHeatmap;
  dimension: EvolutionHeatmapDimension;
  onDimensionChange: (dimension: EvolutionHeatmapDimension) => void;
  onCellPress: (records: EvolutionRecord[]) => void;
  /** Optional row label renderer, e.g. to add the category icon. */
  renderRowLabel?: (row: EvolutionHeatmapRow) => React.ReactNode;
  title: string;
  empty: string;
  dimensions: {
    type: string;
    paymentType: string;
    category: string;
    method: string;
  };
  less: string;
  more: string;
};

const DIMENSIONS: EvolutionHeatmapDimension[] = [
  'type',
  'paymentType',
  'category',
  'method',
];

export const EvolutionHeatmapCard = ({
  heatmap,
  dimension,
  onDimensionChange,
  onCellPress,
  renderRowLabel,
  title,
  empty,
  dimensions,
  less,
  more,
}: EvolutionHeatmapProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();

  return (
    <Surface variant='outlined' padding='md'>
      <Stack gap='sm'>
        <AppText variant='subtitle'>{title}</AppText>
        <Row gap='xs' wrap>
          {DIMENSIONS.map((entry) => (
            <Pressable
              key={entry}
              onPress={() => onDimensionChange(entry)}
              accessibilityRole='button'
              accessibilityState={{ selected: dimension === entry }}
              style={{
                minHeight: 40,
                paddingHorizontal: 12,
                borderRadius: 20,
                borderWidth: 1,
                borderColor:
                  dimension === entry ? colors.primary : colors.border,
                backgroundColor:
                  dimension === entry ? colors.primary : colors.surface,
                justifyContent: 'center',
              }}
            >
              <AppText
                variant='caption'
                color={dimension === entry ? 'inverse' : 'default'}
              >
                {dimensions[entry]}
              </AppText>
            </Pressable>
          ))}
        </Row>

        {heatmap.rows.length === 0 || heatmap.columns.length === 0 ? (
          <EmptyState title={empty} />
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <Row gap='xs' style={{ marginBottom: 6 }}>
                  <View style={{ width: 92 }} />
                  {heatmap.columns.map((column) => (
                    <View
                      key={column}
                      style={{ width: 46, alignItems: 'center' }}
                    >
                      <AppText variant='caption' color='muted' numberOfLines={1}>
                        {column}
                      </AppText>
                    </View>
                  ))}
                </Row>
                {heatmap.rows.map((row) => (
                  <Row key={row.key} gap='xs' align='center'>
                    <View style={{ width: 92 }}>
                      {renderRowLabel ? (
                        renderRowLabel(row)
                      ) : (
                        <AppText variant='caption' numberOfLines={1}>
                          {row.label}
                        </AppText>
                      )}
                    </View>
                    {row.values.map((value, index) => {
                      const ratio =
                        heatmap.max > 0
                          ? Math.max(0, Math.min(1, value / heatmap.max))
                          : 0;
                      return (
                        <Pressable
                          key={`${row.key}-${index}`}
                          accessible
                          accessibilityRole='button'
                          accessibilityLabel={`${row.label} ${heatmap.columns[index]}: ${value}`}
                          disabled={value <= 0}
                          onPress={() =>
                            onCellPress(row.records[index] ?? [])
                          }
                          style={{
                            width: 46,
                            height: 34,
                            borderRadius: 6,
                            overflow: 'hidden',
                            backgroundColor: colors.surfaceMuted,
                            marginBottom: 4,
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                        >
                          <View
                            style={{
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              top: 0,
                              bottom: 0,
                              backgroundColor: colors.primary,
                              opacity: ratio * 0.85,
                            }}
                          />
                          <AppText
                            variant='caption'
                            color={ratio > 0.55 ? 'inverse' : 'default'}
                            numberOfLines={1}
                          >
                            {value > 0
                              ? Math.round(value / 100).toLocaleString()
                              : ''}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </Row>
                ))}
              </View>
            </ScrollView>
            <Row justify='space-between'>
              <AppText variant='caption' color='muted'>
                {less}
              </AppText>
              <Row gap='xs' align='center'>
                {[0.15, 0.35, 0.55, 0.75, 0.95].map((ratio) => (
                  <View
                    key={ratio}
                    style={{
                      width: 18,
                      height: 10,
                      borderRadius: 3,
                      backgroundColor: colors.primary,
                      opacity: ratio,
                    }}
                  />
                ))}
              </Row>
              <AppText variant='caption' color='muted'>
                {more}
              </AppText>
            </Row>
            <AppText variant='caption' color='muted'>
              {t('resume.evolution.heatmapAmountHint')}
            </AppText>
          </>
        )}
      </Stack>
    </Surface>
  );
};
