import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { NumericInputField } from '@/components/NumericInputField';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SyringeVisualizer } from '@/components/SyringeVisualizer';
import { useMeasurementHistory } from '@/context/HistoryContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  calculateConcentrationFromVial,
  calculateMeasurement,
  concentrationUnitToDoseUnit,
  formatLocaleNumber,
  parseLocaleNumber,
} from '@/domain/calculator';
import {
  CONVENTIONAL_CAPACITY_PRESETS,
  CONVENTIONAL_GRADUATION_STEPS,
  DEFAULT_SYRINGE_CONFIG,
  INSULIN_CAPACITY_PRESETS,
  INSULIN_GRADUATION_STEPS,
  INSULIN_SCALE_UI_PER_ML,
  SYRINGE_PRESETS,
} from '@/domain/syringePresets';
import type {
  ConcentrationUnit,
  DoseUnit,
  InputMode,
  InsulinScale,
  MeasurementInput,
  MeasurementStatus,
  SyringeType,
} from '@/domain/types';
import { loadCalculatorDraft, saveCalculatorDraft } from '@/storage/measurementCache';

const CONCENTRATION_UNITS: ConcentrationUnit[] = ['mg/mL', 'mcg/mL', 'g/mL', 'UI/mL'];
const MASS_DOSE_UNITS: DoseUnit[] = ['mg', 'mcg', 'g'];

export default function CalculatorScreen() {
  const { colors } = useAppTheme();
  const {
    records,
    defaultSyringe,
    registerInputLoader,
    recordMeasurement,
  } = useMeasurementHistory();

  const [productName, setProductName] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('dose');

  // Concentration state
  const [useReconstitution, setUseReconstitution] = useState(false);
  const [concentrationText, setConcentrationText] = useState('10');
  const [concentrationUnit, setConcentrationUnit] = useState<ConcentrationUnit>('mg/mL');
  const [vialAmountText, setVialAmountText] = useState('50');
  const [vialUnit, setVialUnit] = useState<DoseUnit>('mg');
  const [diluentMlText, setDiluentMlText] = useState('5');

  // Dose / Volume input state
  const [doseText, setDoseText] = useState('2,5');
  const [doseUnit, setDoseUnit] = useState<DoseUnit>('mg');
  const [volumeText, setVolumeText] = useState('0,25');

  // Syringe configuration state
  const [syringeType, setSyringeType] = useState<SyringeType>(DEFAULT_SYRINGE_CONFIG.type);
  const [capacityText, setCapacityText] = useState(String(DEFAULT_SYRINGE_CONFIG.capacityMl));
  const [insulinScale, setInsulinScale] = useState<InsulinScale>(DEFAULT_SYRINGE_CONFIG.insulinScale);
  const [graduationText, setGraduationText] = useState(String(DEFAULT_SYRINGE_CONFIG.graduationStep));

  const [feedbackBanner, setFeedbackBanner] = useState<{
    message: string;
    tone: 'info' | 'success';
  } | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = useCallback((message: string, tone: 'info' | 'success') => {
    setFeedbackBanner({ message, tone });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackBanner(null);
    }, 3200);
  }, []);

  const applyInputToForm = useCallback((input: MeasurementInput) => {
    setProductName(input.productName ?? '');
    setInputMode(input.inputMode);
    setConcentrationText(formatLocaleNumber(input.concentrationValue, 4));
    setConcentrationUnit(input.concentrationUnit);
    setDoseText(formatLocaleNumber(input.doseValue, 4));
    setDoseUnit(input.doseUnit);
    setVolumeText(formatLocaleNumber(input.volumeMl, 4));
    setSyringeType(input.syringe.type);
    setCapacityText(formatLocaleNumber(input.syringe.capacityMl, 3));
    setInsulinScale(input.syringe.insulinScale);
    setGraduationText(formatLocaleNumber(input.syringe.graduationStep, 3));

    if (input.reconstitution?.enabled) {
      setUseReconstitution(true);
      setVialAmountText(formatLocaleNumber(input.reconstitution.vialAmount, 4));
      setVialUnit(input.reconstitution.vialUnit);
      setDiluentMlText(formatLocaleNumber(input.reconstitution.diluentMl, 3));
    } else {
      setUseReconstitution(false);
    }
  }, []);

  // Hydrate last draft or default syringe on mount
  useEffect(() => {
    let active = true;
    loadCalculatorDraft()
      .then((draft) => {
        if (!active) return;
        if (draft) {
          applyInputToForm(draft);
        } else {
          setSyringeType(defaultSyringe.type);
          setCapacityText(formatLocaleNumber(defaultSyringe.capacityMl, 3));
          setInsulinScale(defaultSyringe.insulinScale);
          setGraduationText(formatLocaleNumber(defaultSyringe.graduationStep, 3));
        }
      })
      .finally(() => {
        if (active) setDraftHydrated(true);
      });

    return () => {
      active = false;
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, [applyInputToForm, defaultSyringe]);

  // Register handler so History screen can load a consulted item directly into the form
  useEffect(() => {
    return registerInputLoader((input) => {
      applyInputToForm(input);
      showFeedback('Medida carregada do histórico para consulta.', 'info');
    });
  }, [applyInputToForm, registerInputLoader, showFeedback]);

  const handleConcentrationUnitChange = (nextUnit: ConcentrationUnit) => {
    setConcentrationUnit(nextUnit);
    if (nextUnit === 'UI/mL') {
      setDoseUnit('UI');
    } else if (doseUnit === 'UI') {
      setDoseUnit(concentrationUnitToDoseUnit(nextUnit));
    }
  };

  const handleVialUnitChange = (nextUnit: DoseUnit) => {
    setVialUnit(nextUnit);
    if (nextUnit === 'UI') {
      setDoseUnit('UI');
    } else if (doseUnit === 'UI') {
      setDoseUnit(nextUnit);
    }
  };

  const handleSyringeTypeChange = (nextType: SyringeType) => {
    setSyringeType(nextType);
    if (nextType === 'insulin') {
      const cap = parseLocaleNumber(capacityText);
      if (!Number.isFinite(cap) || cap > 1 || cap <= 0) {
        setCapacityText('1');
      }
      setGraduationText('1');
    } else {
      const cap = parseLocaleNumber(capacityText);
      if (!Number.isFinite(cap) || cap <= 0) {
        setCapacityText('3');
      }
      setGraduationText(cap <= 1 ? '0,02' : '0,1');
    }
  };

  const computedReconstitution = useMemo(() => {
    if (!useReconstitution) return null;
    const vialAmount = parseLocaleNumber(vialAmountText);
    const diluentMl = parseLocaleNumber(diluentMlText);
    return calculateConcentrationFromVial(vialAmount, vialUnit, diluentMl);
  }, [useReconstitution, vialAmountText, vialUnit, diluentMlText]);

  const effectiveConcentrationValue = useReconstitution
    ? (computedReconstitution?.value ?? 0)
    : parseLocaleNumber(concentrationText);

  const effectiveConcentrationUnit: ConcentrationUnit = useReconstitution
    ? (computedReconstitution?.unit ?? (`${vialUnit}/mL` as ConcentrationUnit))
    : concentrationUnit;

  const measurementInput: MeasurementInput = useMemo(
    () => ({
      productName: productName.trim() || undefined,
      inputMode,
      concentrationValue: effectiveConcentrationValue,
      concentrationUnit: effectiveConcentrationUnit,
      doseValue: parseLocaleNumber(doseText),
      doseUnit,
      volumeMl: parseLocaleNumber(volumeText),
      syringe: {
        type: syringeType,
        capacityMl: parseLocaleNumber(capacityText),
        insulinScale,
        graduationStep: parseLocaleNumber(graduationText),
      },
      reconstitution: useReconstitution
        ? {
            enabled: true,
            vialAmount: parseLocaleNumber(vialAmountText),
            vialUnit,
            diluentMl: parseLocaleNumber(diluentMlText),
          }
        : undefined,
    }),
    [
      productName,
      inputMode,
      effectiveConcentrationValue,
      effectiveConcentrationUnit,
      doseText,
      doseUnit,
      volumeText,
      syringeType,
      capacityText,
      insulinScale,
      graduationText,
      useReconstitution,
      vialAmountText,
      vialUnit,
      diluentMlText,
    ]
  );

  // Persist active draft locally whenever inputs change
  useEffect(() => {
    if (!draftHydrated) return;
    saveCalculatorDraft(measurementInput);
  }, [draftHydrated, measurementInput]);

  const result = useMemo(() => calculateMeasurement(measurementInput), [measurementInput]);

  const handleSaveRecord = async (status: MeasurementStatus) => {
    if (!result.valid) return;
    await recordMeasurement(measurementInput, result, status);
    if (status === 'used') {
      showFeedback('Aplicação registrada como utilizada no cache local.', 'success');
    } else {
      showFeedback('Medida salva como consultada no cache local.', 'info');
    }
  };

  const recentMeasurements = useMemo(() => records.slice(0, 5), [records]);
  const availableDoseUnits: DoseUnit[] =
    effectiveConcentrationUnit === 'UI/mL' ? ['UI'] : MASS_DOSE_UNITS;

  const currentCapacityMl = parseLocaleNumber(capacityText);
  const currentGradStep = parseLocaleNumber(graduationText);
  const insulinCapacityUI =
    syringeType === 'insulin' && Number.isFinite(currentCapacityMl) && currentCapacityMl > 0
      ? currentCapacityMl * INSULIN_SCALE_UI_PER_ML[insulinScale]
      : 0;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {feedbackBanner ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor:
                  feedbackBanner.tone === 'success' ? colors.successSoft : colors.infoSoft,
                borderColor: feedbackBanner.tone === 'success' ? colors.success : colors.info,
              },
            ]}
          >
            <Ionicons
              name={feedbackBanner.tone === 'success' ? 'checkmark-circle' : 'bookmark'}
              size={18}
              color={feedbackBanner.tone === 'success' ? colors.success : colors.info}
            />
            <Text
              style={[
                styles.bannerText,
                { color: feedbackBanner.tone === 'success' ? colors.success : colors.info },
              ]}
            >
              {feedbackBanner.message}
            </Text>
          </View>
        ) : null}

        {/* Quick recent measurements from local cache */}
        {recentMeasurements.length > 0 ? (
          <View style={styles.sectionCompact}>
            <Text style={[styles.microHeader, { color: colors.textMuted }]}>
              RECENTES DO CACHE LOCAL
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalChips}
            >
              {recentMeasurements.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    applyInputToForm(item.input);
                    showFeedback(`Consulta rápida: ${item.productName}`, 'info');
                  }}
                  style={[
                    styles.recentChip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          item.status === 'used' ? colors.success : colors.info,
                      },
                    ]}
                  />
                  <Text style={[styles.recentChipTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.productName}
                  </Text>
                  <Text style={[styles.recentChipSub, { color: colors.textMuted }]}>
                    {item.input.syringe.type === 'insulin'
                      ? `${formatLocaleNumber(item.result.syringeReadingUI ?? 0, 1)} U.I.`
                      : `${formatLocaleNumber(item.result.volumeMl, 2)} mL`}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Product Name & Concentration Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="flask-outline" size={18} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                1. Produto e Concentração
              </Text>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Nome do produto / aplicação (opcional)
            </Text>
            <TextInput
              value={productName}
              onChangeText={setProductName}
              placeholder="Ex.: Vitamina B12, Peptídeo, Insulina NPH..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.switchTitle, { color: colors.text }]}>
                Calcular concentração pelo frasco
              </Text>
              <Text style={[styles.switchSubtitle, { color: colors.textMuted }]}>
                Massa/U.I. total do frasco ÷ volume do diluente (mL)
              </Text>
            </View>
            <Switch
              value={useReconstitution}
              onValueChange={setUseReconstitution}
              trackColor={{ false: colors.border, true: colors.primarySoft }}
              thumbColor={useReconstitution ? colors.primary : colors.textMuted}
            />
          </View>

          {useReconstitution ? (
            <View style={[styles.subPanel, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
              <NumericInputField
                label="Quantidade total no frasco"
                value={vialAmountText}
                onChangeText={setVialAmountText}
                unitLabel={vialUnit}
                testID="input-vial-amount"
              />
              <View style={styles.chipRow}>
                {(['mg', 'mcg', 'g', 'UI'] as DoseUnit[]).map((u) => {
                  const active = vialUnit === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => handleVialUnitChange(u)}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <NumericInputField
                label="Volume do diluente"
                value={diluentMlText}
                onChangeText={setDiluentMlText}
                unitLabel="mL"
                testID="input-diluent-ml"
              />

              <Text style={[styles.derivedText, { color: colors.primary }]}>
                Concentração resultante:{' '}
                {computedReconstitution
                  ? `${formatLocaleNumber(computedReconstitution.value, 4)} ${computedReconstitution.unit}`
                  : 'Informe valores válidos'}
              </Text>
            </View>
          ) : (
            <>
              <NumericInputField
                label="Concentração do produto"
                value={concentrationText}
                onChangeText={setConcentrationText}
                unitLabel={concentrationUnit}
                testID="input-concentration"
              />
              <View style={styles.chipRow}>
                {CONCENTRATION_UNITS.map((unit) => {
                  const active = concentrationUnit === unit;
                  return (
                    <Pressable
                      key={unit}
                      onPress={() => handleConcentrationUnitChange(unit)}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {unit}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>

        {/* Dose or Volume Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="water-outline" size={18} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                2. Dose ou Volume da Aplicação
              </Text>
            </View>
          </View>

          <SegmentedControl
            options={[
              { value: 'dose', label: 'Por Dose Desejada' },
              { value: 'volume', label: 'Por Volume (mL)' },
            ]}
            value={inputMode}
            onChange={setInputMode}
          />

          <View style={{ marginTop: 12 }}>
            {inputMode === 'dose' ? (
              <>
                <NumericInputField
                  label="Dose a aplicar"
                  value={doseText}
                  onChangeText={setDoseText}
                  unitLabel={doseUnit}
                  helperText="O aplicativo calcula o volume exato em mL e a marcação na seringa."
                  testID="input-dose"
                />
                {availableDoseUnits.length > 1 ? (
                  <View style={styles.chipRow}>
                    {availableDoseUnits.map((unit) => {
                      const active = doseUnit === unit;
                      return (
                        <Pressable
                          key={unit}
                          onPress={() => setDoseUnit(unit)}
                          style={[
                            styles.unitChip,
                            {
                              backgroundColor: active ? colors.primary : colors.surfaceAlt,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.unitChipText,
                              { color: active ? colors.primaryText : colors.textSecondary },
                            ]}
                          >
                            {unit}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : (
              <NumericInputField
                label="Volume da aplicação (mL)"
                value={volumeText}
                onChangeText={setVolumeText}
                unitLabel="mL"
                helperText={`Calcula a dose entregue em ${doseUnit} e a leitura na graduação da seringa.`}
                testID="input-volume"
              />
            )}
          </View>
        </View>

        {/* Syringe & Graduation Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="eyedrop-outline" size={18} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                3. Seringa, Capacidade e Graduação
              </Text>
            </View>
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            Atalhos de seringas comuns
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetRow}
          >
            {SYRINGE_PRESETS.map((preset) => {
              const isSelected =
                syringeType === preset.config.type &&
                Math.abs(currentCapacityMl - preset.config.capacityMl) < 1e-4 &&
                (preset.config.type !== 'insulin' ||
                  insulinScale === preset.config.insulinScale) &&
                Math.abs(currentGradStep - preset.config.graduationStep) < 1e-4;

              return (
                <Pressable
                  key={preset.id}
                  onPress={() => {
                    setSyringeType(preset.config.type);
                    setCapacityText(formatLocaleNumber(preset.config.capacityMl, 2));
                    setInsulinScale(preset.config.insulinScale);
                    setGraduationText(formatLocaleNumber(preset.config.graduationStep, 2));
                  }}
                  style={[
                    styles.presetCard,
                    {
                      backgroundColor: isSelected ? colors.primarySoft : colors.surfaceAlt,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presetTitle,
                      { color: isSelected ? colors.primary : colors.text },
                    ]}
                  >
                    {preset.label}
                  </Text>
                  <Text style={[styles.presetSub, { color: colors.textMuted }]}>
                    {preset.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 12 }]}>
            Tipo de medição da seringa
          </Text>
          <SegmentedControl
            options={[
              { value: 'insulin', label: 'Insulina (U.I.)' },
              { value: 'conventional', label: 'Convencional (mL)' },
            ]}
            value={syringeType}
            onChange={handleSyringeTypeChange}
          />

          {syringeType === 'insulin' ? (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Escala da seringa de insulina
              </Text>
              <SegmentedControl
                options={[
                  { value: 'U-100', label: 'U-100 (100 U.I./mL)' },
                  { value: 'U-40', label: 'U-40 (40 U.I./mL)' },
                ]}
                value={insulinScale}
                onChange={setInsulinScale}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                Capacidade volumétrica da seringa
              </Text>
              <View style={styles.chipRow}>
                {INSULIN_CAPACITY_PRESETS.map((preset) => {
                  const active = Math.abs(currentCapacityMl - preset.capacityMl) < 1e-4;
                  const label = insulinScale === 'U-100' ? preset.labelU100 : preset.labelU40;
                  return (
                    <Pressable
                      key={preset.capacityMl}
                      onPress={() => setCapacityText(formatLocaleNumber(preset.capacityMl, 2))}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <NumericInputField
                label="Capacidade personalizada (mL)"
                value={capacityText}
                onChangeText={setCapacityText}
                unitLabel={`${formatLocaleNumber(insulinCapacityUI, 0)} U.I.`}
                testID="input-syringe-capacity"
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Graduação da seringa (U.I. por traço)
              </Text>
              <View style={styles.chipRow}>
                {INSULIN_GRADUATION_STEPS.map((step) => {
                  const active = Math.abs(currentGradStep - step) < 1e-4;
                  return (
                    <Pressable
                      key={step}
                      onPress={() => setGraduationText(formatLocaleNumber(step, 2))}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {formatLocaleNumber(step, 1)} U.I.
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <NumericInputField
                label="Passo da graduação em U.I."
                value={graduationText}
                onChangeText={setGraduationText}
                unitLabel="U.I. / traço"
                testID="input-syringe-graduation"
              />
            </View>
          ) : (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Capacidade volumétrica (mL)
              </Text>
              <View style={styles.chipRow}>
                {CONVENTIONAL_CAPACITY_PRESETS.map((cap) => {
                  const active = Math.abs(currentCapacityMl - cap) < 1e-4;
                  return (
                    <Pressable
                      key={cap}
                      onPress={() => setCapacityText(String(cap))}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {cap} mL
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <NumericInputField
                label="Capacidade personalizada (mL)"
                value={capacityText}
                onChangeText={setCapacityText}
                unitLabel="mL"
                testID="input-syringe-capacity"
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Graduação da seringa (mL por traço)
              </Text>
              <View style={styles.chipRow}>
                {CONVENTIONAL_GRADUATION_STEPS.map((step) => {
                  const active = Math.abs(currentGradStep - step) < 1e-4;
                  return (
                    <Pressable
                      key={step}
                      onPress={() => setGraduationText(formatLocaleNumber(step, 2))}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {formatLocaleNumber(step, 2)} mL
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <NumericInputField
                label="Passo da graduação em mL"
                value={graduationText}
                onChangeText={setGraduationText}
                unitLabel="mL / traço"
                testID="input-syringe-graduation"
              />
            </View>
          )}
        </View>

        {/* Live Calculation Result Card */}
        <View
          style={[
            styles.card,
            styles.resultCard,
            {
              backgroundColor: colors.surface,
              borderColor: result.exceedsCapacity ? colors.danger : colors.primary,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="analytics-outline" size={19} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Resultado da Medida
              </Text>
            </View>
            {result.valid ? (
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: result.exceedsCapacity
                      ? colors.dangerSoft
                      : colors.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    { color: result.exceedsCapacity ? colors.danger : colors.primary },
                  ]}
                >
                  {result.exceedsCapacity ? 'Excede seringa' : 'Dentro da capacidade'}
                </Text>
              </View>
            ) : null}
          </View>

          {result.valid ? (
            <>
              <View style={styles.metricsGrid}>
                {syringeType === 'insulin' ? (
                  <View
                    style={[
                      styles.metricBox,
                      styles.metricBoxPrimary,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={[styles.metricLabel, { color: colors.primary }]}>
                      MARCA NA SERINGA (U.I.)
                    </Text>
                    <Text style={[styles.metricHeroValue, { color: colors.primary }]}>
                      {formatLocaleNumber(result.syringeReadingUI ?? 0, 1)} U.I.
                    </Text>
                    <Text style={[styles.metricSub, { color: colors.textSecondary }]}>
                      {formatLocaleNumber(result.graduationTicks, 2)} traços de{' '}
                      {formatLocaleNumber(result.graduationStep, 2)} U.I.
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.metricBox,
                      styles.metricBoxPrimary,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={[styles.metricLabel, { color: colors.primary }]}>
                      VOLUME A ASPIRAR
                    </Text>
                    <Text style={[styles.metricHeroValue, { color: colors.primary }]}>
                      {formatLocaleNumber(result.volumeMl, 3)} mL
                    </Text>
                    <Text style={[styles.metricSub, { color: colors.textSecondary }]}>
                      {formatLocaleNumber(result.graduationTicks, 2)} traços de{' '}
                      {formatLocaleNumber(result.graduationStep, 2)} mL
                    </Text>
                  </View>
                )}

                <View style={styles.secondaryMetricsRow}>
                  <View
                    style={[
                      styles.metricSmallBox,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.metricSmallLabel, { color: colors.textMuted }]}>
                      {syringeType === 'insulin' ? 'Volume equivalente' : 'Dose aplicada'}
                    </Text>
                    <Text style={[styles.metricSmallValue, { color: colors.text }]}>
                      {syringeType === 'insulin'
                        ? `${formatLocaleNumber(result.volumeMl, 3)} mL`
                        : `${formatLocaleNumber(result.doseValue, 3)} ${result.doseUnit}`}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.metricSmallBox,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.metricSmallLabel, { color: colors.textMuted }]}>
                      {syringeType === 'insulin' ? 'Dose aplicada' : 'Equiv. U-100'}
                    </Text>
                    <Text style={[styles.metricSmallValue, { color: colors.text }]}>
                      {syringeType === 'insulin'
                        ? `${formatLocaleNumber(result.doseValue, 3)} ${result.doseUnit}`
                        : `${formatLocaleNumber(result.volumeMl * 100, 1)} U.I.`}
                    </Text>
                  </View>
                </View>
              </View>

              <SyringeVisualizer syringe={measurementInput.syringe} result={result} />

              {result.warnings.length > 0 ? (
                <View style={styles.warningsList}>
                  {result.warnings.map((warning, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.warningBox,
                        {
                          backgroundColor: result.exceedsCapacity && idx === 0
                            ? colors.dangerSoft
                            : colors.warningSoft,
                          borderColor: result.exceedsCapacity && idx === 0
                            ? colors.danger
                            : colors.warning,
                        },
                      ]}
                    >
                      <Ionicons
                        name="alert-circle-outline"
                        size={17}
                        color={
                          result.exceedsCapacity && idx === 0 ? colors.danger : colors.warning
                        }
                      />
                      <Text
                        style={[
                          styles.warningText,
                          {
                            color:
                              result.exceedsCapacity && idx === 0
                                ? colors.danger
                                : colors.warning,
                          },
                        ]}
                      >
                        {warning}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => handleSaveRecord('consulted')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    styles.actionBtnOutline,
                    {
                      borderColor: colors.info,
                      backgroundColor: colors.infoSoft,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  testID="btn-save-consulted"
                >
                  <Ionicons name="bookmark-outline" size={18} color={colors.info} />
                  <Text style={[styles.actionBtnText, { color: colors.info }]}>
                    Salvar Consulta
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleSaveRecord('used')}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: colors.success,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  testID="btn-register-used"
                >
                  <Ionicons name="checkmark-done-outline" size={18} color="#FFFFFF" />
                  <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                    Registrar Aplicação
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={[styles.errorState, { backgroundColor: colors.surfaceAlt }]}>
              <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
              <Text style={[styles.errorText, { color: colors.textSecondary }]}>
                {result.errorMessage ?? 'Preencha os campos para calcular.'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionCompact: {
    gap: 6,
  },
  microHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  horizontalChips: {
    gap: 8,
    paddingVertical: 2,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 220,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recentChipTitle: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 120,
  },
  recentChipSub: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  resultCard: {
    borderWidth: 1.5,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 8,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  subPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
  },
  derivedText: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetRow: {
    gap: 10,
    paddingVertical: 2,
  },
  presetCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 146,
  },
  presetTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  presetSub: {
    fontSize: 11,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metricsGrid: {
    gap: 10,
  },
  metricBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  metricBoxPrimary: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  metricHeroValue: {
    fontSize: 32,
    fontWeight: '800',
    marginTop: 4,
  },
  metricSub: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  secondaryMetricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricSmallBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  metricSmallLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  metricSmallValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  warningsList: {
    gap: 8,
    marginTop: 12,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
  },
  actionBtnOutline: {
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
});
