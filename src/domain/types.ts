export type ConcentrationUnit = 'mg/mL' | 'mcg/mL' | 'g/mL' | 'UI/mL';

export type DoseUnit = 'mg' | 'mcg' | 'g' | 'UI';

export type SyringeType = 'conventional' | 'insulin';

export type InsulinScale = 'U-100' | 'U-40';

export type InputMode = 'dose' | 'volume';

export type MeasurementStatus = 'used' | 'consulted';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SyringeConfig {
  type: SyringeType;
  capacityMl: number;
  insulinScale: InsulinScale;
  /** Graduation step in mL (for conventional) or in U.I. (for insulin). */
  graduationStep: number;
}

export interface ReconstitutionInput {
  enabled: boolean;
  vialAmount: number;
  vialUnit: DoseUnit;
  diluentMl: number;
}

export interface MeasurementInput {
  productName?: string;
  inputMode: InputMode;
  concentrationValue: number;
  concentrationUnit: ConcentrationUnit;
  doseValue: number;
  doseUnit: DoseUnit;
  volumeMl: number;
  syringe: SyringeConfig;
  reconstitution?: ReconstitutionInput;
}

export interface MeasurementResult {
  valid: boolean;
  errorMessage?: string;
  volumeMl: number;
  doseValue: number;
  doseUnit: DoseUnit;
  concentrationValue: number;
  concentrationUnit: ConcentrationUnit;
  syringeCapacityMl: number;
  syringeCapacityUI: number | null;
  syringeReadingUI: number | null;
  graduationStep: number;
  graduationUnit: 'mL' | 'U.I.';
  graduationTicks: number;
  nearestTick: number;
  nearestReadingValue: number;
  isExactTick: boolean;
  fillPercent: number;
  exceedsCapacity: boolean;
  fullSyringes: number;
  remainderMl: number;
  remainderUI: number | null;
  warnings: string[];
}

export interface MeasurementRecord {
  id: string;
  productName: string;
  status: MeasurementStatus;
  isFavorite: boolean;
  input: MeasurementInput;
  result: MeasurementResult;
  createdAt: string;
  lastConsultedAt: string;
  lastUsedAt: string | null;
  consultCount: number;
  useCount: number;
}
