import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SegmentedControl } from '@/components/SegmentedControl';
import { useMeasurementHistory } from '@/context/HistoryContext';
import { useAppTheme } from '@/context/ThemeContext';
import { SYRINGE_PRESETS } from '@/domain/syringePresets';
import type { ThemePreference } from '@/domain/types';

export default function SettingsScreen() {
  const { colors, preference, resolvedScheme, setPreference } = useAppTheme();
  const { records, defaultSyringe, updateDefaultSyringe, clearRecords } = useMeasurementHistory();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showTempStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      {statusMessage ? (
        <View
          style={[
            styles.feedbackBox,
            { backgroundColor: colors.successSoft, borderColor: colors.success },
          ]}
        >
          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          <Text style={[styles.feedbackText, { color: colors.success }]}>{statusMessage}</Text>
        </View>
      ) : null}

      {/* Appearance / Theme Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Ionicons name="color-palette-outline" size={19} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Aparência (Tema)</Text>
        </View>
        <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>
          Escolha entre tema claro, escuro ou automático conforme o sistema. Tema ativo:{' '}
          <Text style={{ fontWeight: '700', color: colors.text }}>
            {resolvedScheme === 'dark' ? 'Escuro' : 'Claro'}
          </Text>
          .
        </Text>

        <SegmentedControl<ThemePreference>
          options={[
            { value: 'system', label: 'Automático' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Escuro' },
          ]}
          value={preference}
          onChange={(pref) => {
            setPreference(pref);
            showTempStatus('Preferência de tema atualizada.');
          }}
        />
      </View>

      {/* Default Syringe Preference */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Ionicons name="eyedrop-outline" size={19} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Seringa Padrão</Text>
        </View>
        <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>
          Selecionada para novos cálculos quando não houver rascunho ativo.
        </Text>

        <View style={styles.presetList}>
          {SYRINGE_PRESETS.map((preset) => {
            const active =
              defaultSyringe.type === preset.config.type &&
              defaultSyringe.capacityMl === preset.config.capacityMl &&
              defaultSyringe.insulinScale === preset.config.insulinScale &&
              defaultSyringe.graduationStep === preset.config.graduationStep;

            return (
              <Pressable
                key={preset.id}
                onPress={async () => {
                  await updateDefaultSyringe(preset.config);
                  showTempStatus(`Seringa padrão salva: ${preset.label}`);
                }}
                style={[
                  styles.presetRow,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.presetTitle,
                      { color: active ? colors.primary : colors.text },
                    ]}
                  >
                    {preset.label}
                  </Text>
                  <Text style={[styles.presetSubtitle, { color: colors.textMuted }]}>
                    {preset.subtitle}
                  </Text>
                </View>
                {active ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Local Cache Management */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Ionicons name="save-outline" size={19} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Cache Local</Text>
        </View>
        <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>
          Registros armazenados offline neste aparelho: {records.length} medida(s).
        </Text>

        <View style={styles.cacheActions}>
          <Pressable
            onPress={async () => {
              await clearRecords('consulted');
              showTempStatus('Medidas apenas consultadas removidas do cache.');
            }}
            style={[
              styles.cacheBtn,
              { backgroundColor: colors.infoSoft, borderColor: colors.info },
            ]}
          >
            <Text style={[styles.cacheBtnText, { color: colors.info }]}>
              Limpar Consultadas
            </Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              await clearRecords('all');
              showTempStatus('Todo o histórico em cache foi limpo.');
            }}
            style={[
              styles.cacheBtn,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.cacheBtnText, { color: colors.danger }]}>
              Limpar Tudo
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Reference Guide */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Ionicons name="book-outline" size={19} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Guia de Referência (U.I. e Graduação)
          </Text>
        </View>

        <View style={styles.guideItem}>
          <Text style={[styles.guideTitle, { color: colors.text }]}>
            • Seringa de Insulina U-100 vs U-40
          </Text>
          <Text style={[styles.guideBody, { color: colors.textSecondary }]}>
            Na seringa padrão U-100, 1,0 mL equivale a 100 U.I. (0,5 mL = 50 U.I.; 0,3 mL = 30 U.I.).
            Já na seringa U-40, 1,0 mL equivale a 40 U.I. Sempre confirme o rótulo da sua seringa antes de aspirar.
          </Text>
        </View>

        <View style={styles.guideItem}>
          <Text style={[styles.guideTitle, { color: colors.text }]}>
            • Leitura dos traços (graduação)
          </Text>
          <Text style={[styles.guideBody, { color: colors.textSecondary }]}>
            Seringas de 1 mL (100 U.I.) costumam ter graduação de 2 em 2 U.I. (cada traço vale 2 U.I.).
            Seringas de 0,5 mL (50 U.I.) costumam ter graduação de 1 em 1 U.I., e as de 0,3 mL (30 U.I.) podem ter graduação de 0,5 U.I.
          </Text>
        </View>

        <View
          style={[
            styles.disclaimerBox,
            { backgroundColor: colors.warningSoft, borderColor: colors.warning },
          ]}
        >
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.warning} />
          <Text style={[styles.disclaimerText, { color: colors.warning }]}>
            Ferramenta auxiliar de cálculo. Confira sempre a prescrição, a concentração do frasco e a escala impressa na seringa antes da aplicação.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  presetList: {
    gap: 8,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  presetTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  presetSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  cacheActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cacheBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  cacheBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  guideItem: {
    gap: 4,
  },
  guideTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  guideBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginTop: 4,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
});
