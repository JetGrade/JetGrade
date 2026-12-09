import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { formatLocaleNumber } from '@/domain/calculator';
import type { MeasurementResult, SyringeConfig } from '@/domain/types';
import { useAppTheme } from '@/context/ThemeContext';

interface SyringeVisualizerProps {
  syringe: SyringeConfig;
  result: MeasurementResult;
}

const SVG_WIDTH = 340;
const SVG_HEIGHT = 128;
const BARREL_X = 48;
const BARREL_Y = 30;
const BARREL_WIDTH = 228;
const BARREL_HEIGHT = 44;

export function SyringeVisualizer({ syringe, result }: SyringeVisualizerProps) {
  const { colors } = useAppTheme();
  const isInsulin = syringe.type === 'insulin';
  const maxScaleValue = isInsulin
    ? result.syringeCapacityUI ?? syringe.capacityMl * 100
    : syringe.capacityMl;
  const currentValue = result.valid
    ? isInsulin
      ? result.syringeReadingUI ?? 0
      : result.volumeMl
    : 0;

  const clampedRatio = maxScaleValue > 0 ? Math.min(Math.max(currentValue / maxScaleValue, 0), 1) : 0;
  const fillWidth = clampedRatio * BARREL_WIDTH;
  const markerX = BARREL_X + fillWidth;
  const fluidColor = result.exceedsCapacity ? colors.danger : colors.syringeFluid;

  const ticks = useMemo(() => {
    if (maxScaleValue <= 0 || syringe.graduationStep <= 0) return [];
    const totalSteps = Math.round(maxScaleValue / syringe.graduationStep);
    // Keep visual tick count readable on small screens
    const stepMultiplier = totalSteps > 100 ? Math.ceil(totalSteps / 50) : 1;
    const majorEvery = totalSteps >= 20 ? 5 : totalSteps >= 10 ? 2 : 1;

    const list: { x: number; isMajor: boolean; label?: string }[] = [];
    for (let i = 0; i <= totalSteps; i += stepMultiplier) {
      const val = i * syringe.graduationStep;
      const ratio = Math.min(val / maxScaleValue, 1);
      const x = BARREL_X + ratio * BARREL_WIDTH;
      const isMajor = i === 0 || i === totalSteps || i % (majorEvery * stepMultiplier) === 0;
      const showLabel =
        i === 0 ||
        i === totalSteps ||
        (totalSteps <= 10 ? i % 2 === 0 : i % Math.max(Math.round(totalSteps / 5), 1) === 0);

      list.push({
        x,
        isMajor,
        label: showLabel ? formatLocaleNumber(val, isInsulin ? 0 : 2) : undefined,
      });
    }
    return list;
  }, [maxScaleValue, syringe.graduationStep, isInsulin]);

  const targetText = result.valid
    ? isInsulin
      ? `${formatLocaleNumber(result.syringeReadingUI ?? 0, 1)} U.I.`
      : `${formatLocaleNumber(result.volumeMl, 3)} mL`
    : '0';

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
      ]}
      accessibilityLabel={`Representação visual da seringa marcando ${targetText}`}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.textSecondary }]}>
          Escala visual da seringa ({isInsulin ? `${syringe.insulinScale} · U.I.` : 'mL'})
        </Text>
        <Text
          style={[
            styles.badgeText,
            { color: result.exceedsCapacity ? colors.danger : colors.primary },
          ]}
        >
          {result.valid ? `${formatLocaleNumber(result.fillPercent, 1)}% da seringa` : 'Aguardando dados'}
        </Text>
      </View>

      <Svg
        width="100%"
        height={SVG_HEIGHT}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
      >
        {/* Needle & hub */}
        <Line
          x1={8}
          y1={BARREL_Y + BARREL_HEIGHT / 2}
          x2={34}
          y2={BARREL_Y + BARREL_HEIGHT / 2}
          stroke={colors.textMuted}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Rect
          x={34}
          y={BARREL_Y + 14}
          width={14}
          height={BARREL_HEIGHT - 28}
          rx={3}
          fill={colors.syringePlunger}
        />

        {/* Syringe barrel */}
        <Rect
          x={BARREL_X}
          y={BARREL_Y}
          width={BARREL_WIDTH}
          height={BARREL_HEIGHT}
          rx={6}
          fill={colors.syringeBarrel}
          stroke={colors.border}
          strokeWidth={2}
        />

        {/* Liquid fill */}
        {fillWidth > 0 && (
          <Rect
            x={BARREL_X + 2}
            y={BARREL_Y + 2}
            width={Math.max(fillWidth - 2, 2)}
            height={BARREL_HEIGHT - 4}
            rx={4}
            fill={fluidColor}
            opacity={0.78}
          />
        )}

        {/* Rubber plunger stopper */}
        <Rect
          x={markerX}
          y={BARREL_Y + 3}
          width={9}
          height={BARREL_HEIGHT - 6}
          rx={2}
          fill={colors.syringeTick}
        />

        {/* Plunger stem & thumb flange */}
        <Line
          x1={markerX + 9}
          y1={BARREL_Y + BARREL_HEIGHT / 2}
          x2={BARREL_X + BARREL_WIDTH + 34}
          y2={BARREL_Y + BARREL_HEIGHT / 2}
          stroke={colors.syringePlunger}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Rect
          x={BARREL_X + BARREL_WIDTH + 34}
          y={BARREL_Y + 6}
          width={8}
          height={BARREL_HEIGHT - 12}
          rx={3}
          fill={colors.syringePlunger}
        />

        {/* Barrel top flange */}
        <Rect
          x={BARREL_X + BARREL_WIDTH}
          y={BARREL_Y - 8}
          width={7}
          height={BARREL_HEIGHT + 16}
          rx={3}
          fill={colors.textMuted}
        />

        {/* Graduation ticks */}
        <G>
          {ticks.map((tick, index) => (
            <G key={`${tick.x}-${index}`}>
              <Line
                x1={tick.x}
                y1={BARREL_Y + BARREL_HEIGHT}
                x2={tick.x}
                y2={BARREL_Y + BARREL_HEIGHT - (tick.isMajor ? 14 : 8)}
                stroke={colors.syringeTick}
                strokeWidth={tick.isMajor ? 1.5 : 1}
              />
              {tick.label !== undefined && (
                <SvgText
                  x={tick.x}
                  y={BARREL_Y + BARREL_HEIGHT + 17}
                  fontSize={10}
                  fontWeight="600"
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {tick.label}
                </SvgText>
              )}
            </G>
          ))}
        </G>

        {/* Active measurement indicator pin */}
        {result.valid && (
          <G>
            <Line
              x1={markerX}
              y1={BARREL_Y - 12}
              x2={markerX}
              y2={BARREL_Y + BARREL_HEIGHT + 2}
              stroke={result.exceedsCapacity ? colors.danger : colors.primary}
              strokeWidth={2}
              strokeDasharray="3,2"
            />
            <SvgText
              x={Math.min(Math.max(markerX, BARREL_X + 26), BARREL_X + BARREL_WIDTH - 10)}
              y={BARREL_Y - 16}
              fontSize={11}
              fontWeight="700"
              fill={result.exceedsCapacity ? colors.danger : colors.primary}
              textAnchor="middle"
            >
              {result.exceedsCapacity ? `Máx (${targetText})` : targetText}
            </SvgText>
          </G>
        )}
      </Svg>

      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Capacidade: {formatLocaleNumber(syringe.capacityMl, 2)} mL
        {isInsulin ? ` (${formatLocaleNumber(maxScaleValue, 0)} U.I.)` : ''} · Graduação:{' '}
        {formatLocaleNumber(syringe.graduationStep, 2)} {isInsulin ? 'U.I.' : 'mL'} / traço
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  caption: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
});
