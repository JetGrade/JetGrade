import { INSULIN_SCALE_UI_PER_ML } from './syringePresets';
import type {
  ConcentrationUnit,
  DoseUnit,
  MeasurementInput,
  MeasurementResult,
} from './types';

const MASS_TO_MCG: Record<Exclude<DoseUnit, 'UI'>, number> = {
  mcg: 1,
  mg: 1_000,
  g: 1_000_000,
};

export function cleanFloat(value: number, decimals = 6): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Parses numbers written with either comma or dot decimal separators. */
export function parseLocaleNumber(raw: string): number {
  const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return NaN;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function formatLocaleNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  const cleaned = cleanFloat(value, maxDecimals);
  return cleaned.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function concentrationUnitToDoseUnit(unit: ConcentrationUnit): DoseUnit {
  switch (unit) {
    case 'mg/mL':
      return 'mg';
    case 'mcg/mL':
      return 'mcg';
    case 'g/mL':
      return 'g';
    case 'UI/mL':
      return 'UI';
  }
}

export function doseUnitToConcentrationUnit(unit: DoseUnit): ConcentrationUnit {
  return `${unit}/mL` as ConcentrationUnit;
}

export function areUnitsCompatible(
  concentrationUnit: ConcentrationUnit,
  doseUnit: DoseUnit
): boolean {
  if (concentrationUnit === 'UI/mL') {
    return doseUnit === 'UI';
  }
  return doseUnit !== 'UI';
}

export function convertDoseValue(
  value: number,
  fromUnit: DoseUnit,
  toUnit: DoseUnit
): number {
  if (fromUnit === toUnit) return value;
  if (fromUnit === 'UI' || toUnit === 'UI') {
    throw new Error(`Unidades incompatíveis: ${fromUnit} e ${toUnit}`);
  }
  const inMcg = value * MASS_TO_MCG[fromUnit];
  return inMcg / MASS_TO_MCG[toUnit];
}

export function calculateConcentrationFromVial(
  vialAmount: number,
  vialUnit: DoseUnit,
  diluentMl: number
): { value: number; unit: ConcentrationUnit } | null {
  if (!Number.isFinite(vialAmount) || vialAmount <= 0) return null;
  if (!Number.isFinite(diluentMl) || diluentMl <= 0) return null;
  return {
    value: cleanFloat(vialAmount / diluentMl, 6),
    unit: doseUnitToConcentrationUnit(vialUnit),
  };
}

function invalidResult(
  input: MeasurementInput,
  errorMessage: string
): MeasurementResult {
  const isInsulin = input.syringe.type === 'insulin';
  return {
    valid: false,
    errorMessage,
    volumeMl: 0,
    doseValue: 0,
    doseUnit: input.doseUnit,
    concentrationValue: input.concentrationValue || 0,
    concentrationUnit: input.concentrationUnit,
    syringeCapacityMl: input.syringe.capacityMl || 0,
    syringeCapacityUI: isInsulin
      ? cleanFloat(
          (input.syringe.capacityMl || 0) *
            INSULIN_SCALE_UI_PER_ML[input.syringe.insulinScale],
          2
        )
      : null,
    syringeReadingUI: isInsulin ? 0 : null,
    graduationStep: input.syringe.graduationStep || 0,
    graduationUnit: isInsulin ? 'U.I.' : 'mL',
    graduationTicks: 0,
    nearestTick: 0,
    nearestReadingValue: 0,
    isExactTick: false,
    fillPercent: 0,
    exceedsCapacity: false,
    fullSyringes: 0,
    remainderMl: 0,
    remainderUI: isInsulin ? 0 : null,
    warnings: [],
  };
}

export function calculateMeasurement(input: MeasurementInput): MeasurementResult {
  const { syringe } = input;
  if (!Number.isFinite(input.concentrationValue) || input.concentrationValue <= 0) {
    return invalidResult(input, 'Informe uma concentração maior que zero.');
  }
  if (!Number.isFinite(syringe.capacityMl) || syringe.capacityMl <= 0) {
    return invalidResult(input, 'Informe a capacidade volumétrica da seringa.');
  }
  if (!Number.isFinite(syringe.graduationStep) || syringe.graduationStep <= 0) {
    return invalidResult(input, 'Informe uma graduação válida para a seringa.');
  }
  if (!areUnitsCompatible(input.concentrationUnit, input.doseUnit)) {
    return invalidResult(
      input,
      `A unidade da dose (${input.doseUnit}) é incompatível com a concentração (${input.concentrationUnit}).`
    );
  }

  const concDoseUnit = concentrationUnitToDoseUnit(input.concentrationUnit);
  let volumeMl = 0;
  let doseValue = 0;

  if (input.inputMode === 'dose') {
    if (!Number.isFinite(input.doseValue) || input.doseValue <= 0) {
      return invalidResult(input, 'Informe uma dose desejada maior que zero.');
    }
    doseValue = input.doseValue;
    const doseInConcUnit = convertDoseValue(doseValue, input.doseUnit, concDoseUnit);
    volumeMl = doseInConcUnit / input.concentrationValue;
  } else {
    if (!Number.isFinite(input.volumeMl) || input.volumeMl <= 0) {
      return invalidResult(input, 'Informe um volume a aspirar maior que zero.');
    }
    volumeMl = input.volumeMl;
    const doseInConcUnit = volumeMl * input.concentrationValue;
    doseValue = convertDoseValue(doseInConcUnit, concDoseUnit, input.doseUnit);
  }

  volumeMl = cleanFloat(volumeMl, 4);
  doseValue = cleanFloat(doseValue, 4);

  const isInsulin = syringe.type === 'insulin';
  const uiPerMl = INSULIN_SCALE_UI_PER_ML[syringe.insulinScale];
  const syringeCapacityUI = isInsulin
    ? cleanFloat(syringe.capacityMl * uiPerMl, 2)
    : null;
  const syringeReadingUI = isInsulin ? cleanFloat(volumeMl * uiPerMl, 2) : null;

  const graduationUnit: 'mL' | 'U.I.' = isInsulin ? 'U.I.' : 'mL';
  const targetInGradUnit = isInsulin ? (syringeReadingUI ?? 0) : volumeMl;

  const rawTicks = targetInGradUnit / syringe.graduationStep;
  const graduationTicks = cleanFloat(rawTicks, 2);
  const nearestTick = Math.round(rawTicks);
  const nearestReadingValue = cleanFloat(nearestTick * syringe.graduationStep, 3);
  const isExactTick = Math.abs(rawTicks - nearestTick) < 1e-3;

  const fillPercent = cleanFloat((volumeMl / syringe.capacityMl) * 100, 1);
  const exceedsCapacity = volumeMl - syringe.capacityMl > 1e-4;

  const fullSyringes = exceedsCapacity ? Math.floor(volumeMl / syringe.capacityMl) : 0;
  const remainderMl = exceedsCapacity
    ? cleanFloat(volumeMl - fullSyringes * syringe.capacityMl, 4)
    : 0;
  const remainderUI =
    isInsulin && exceedsCapacity ? cleanFloat(remainderMl * uiPerMl, 2) : isInsulin ? 0 : null;

  const warnings: string[] = [];

  if (exceedsCapacity) {
    const restText = isInsulin
      ? `${formatLocaleNumber(remainderMl, 3)} mL (${formatLocaleNumber(remainderUI ?? 0, 1)} U.I.)`
      : `${formatLocaleNumber(remainderMl, 3)} mL`;
    warnings.push(
      `O volume necessário (${formatLocaleNumber(volumeMl, 3)} mL) excede a capacidade de ${formatLocaleNumber(syringe.capacityMl, 2)} mL da seringa (${fullSyringes} seringa(s) cheia(s) + ${restText}).`
    );
  }

  if (!isExactTick && targetInGradUnit > 0) {
    warnings.push(
      `Não coincide exatamente com a graduação de ${formatLocaleNumber(syringe.graduationStep, 2)} ${graduationUnit}. Marca mais próxima: ${nearestTick} traço(s) (${formatLocaleNumber(nearestReadingValue, 2)} ${graduationUnit}).`
    );
  }

  if (
    isInsulin &&
    input.concentrationUnit === 'UI/mL' &&
    Math.abs(input.concentrationValue - uiPerMl) > 1e-3
  ) {
    warnings.push(
      `Atenção: o produto tem ${formatLocaleNumber(input.concentrationValue, 2)} U.I./mL, enquanto a seringa ${syringe.insulinScale} é graduada para ${uiPerMl} U.I./mL. Aspire até a marca ${formatLocaleNumber(syringeReadingUI ?? 0, 1)} U.I. na seringa para obter ${formatLocaleNumber(doseValue, 2)} U.I. do produto.`
    );
  }

  if (isInsulin && syringe.graduationStep > (syringeCapacityUI ?? 0)) {
    warnings.push(
      `A graduação (${formatLocaleNumber(syringe.graduationStep, 2)} U.I.) é maior que a capacidade total da seringa (${formatLocaleNumber(syringeCapacityUI ?? 0, 1)} U.I.).`
    );
  } else if (!isInsulin && syringe.graduationStep > syringe.capacityMl) {
    warnings.push(
      `A graduação (${formatLocaleNumber(syringe.graduationStep, 2)} mL) é maior que a capacidade da seringa (${formatLocaleNumber(syringe.capacityMl, 2)} mL).`
    );
  }

  return {
    valid: true,
    volumeMl,
    doseValue,
    doseUnit: input.doseUnit,
    concentrationValue: cleanFloat(input.concentrationValue, 6),
    concentrationUnit: input.concentrationUnit,
    syringeCapacityMl: cleanFloat(syringe.capacityMl, 4),
    syringeCapacityUI,
    syringeReadingUI,
    graduationStep: syringe.graduationStep,
    graduationUnit,
    graduationTicks,
    nearestTick,
    nearestReadingValue,
    isExactTick,
    fillPercent,
    exceedsCapacity,
    fullSyringes,
    remainderMl,
    remainderUI,
    warnings,
  };
}
