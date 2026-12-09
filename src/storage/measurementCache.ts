import AsyncStorage from '@react-native-async-storage/async-storage';

import { formatLocaleNumber } from '@/domain/calculator';
import { DEFAULT_SYRINGE_CONFIG } from '@/domain/syringePresets';
import type {
  MeasurementInput,
  MeasurementRecord,
  MeasurementResult,
  MeasurementStatus,
  SyringeConfig,
} from '@/domain/types';

export const HISTORY_STORAGE_KEY = '@jetgrad/measurement_history_v1';
export const DRAFT_STORAGE_KEY = '@jetgrad/calculator_draft_v1';
export const DEFAULT_SYRINGE_KEY = '@jetgrad/default_syringe_v1';
const MAX_HISTORY_RECORDS = 200;

export function buildDefaultProductName(input: MeasurementInput, result: MeasurementResult): string {
  const custom = input.productName?.trim();
  if (custom) return custom;
  return `Aplicação ${formatLocaleNumber(result.concentrationValue, 2)} ${result.concentrationUnit}`;
}

function buildRecordSignature(input: MeasurementInput, result: MeasurementResult): string {
  const name = (input.productName ?? '').trim().toLowerCase();
  const s = input.syringe;
  return [
    name,
    input.inputMode,
    result.concentrationValue,
    result.concentrationUnit,
    result.volumeMl,
    result.doseValue,
    result.doseUnit,
    s.type,
    s.capacityMl,
    s.insulinScale,
    s.graduationStep,
  ].join('|');
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function loadMeasurementHistory(): Promise<MeasurementRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MeasurementRecord[]) : [];
  } catch {
    return [];
  }
}

export async function saveMeasurementHistory(records: MeasurementRecord[]): Promise<void> {
  const trimmed = records.slice(0, MAX_HISTORY_RECORDS);
  await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
}

export async function upsertMeasurementRecord(
  input: MeasurementInput,
  result: MeasurementResult,
  status: MeasurementStatus
): Promise<MeasurementRecord[]> {
  if (!result.valid) {
    return loadMeasurementHistory();
  }

  const existing = await loadMeasurementHistory();
  const signature = buildRecordSignature(input, result);
  const now = new Date().toISOString();
  const productName = buildDefaultProductName(input, result);

  const matchIndex = existing.findIndex(
    (item) => buildRecordSignature(item.input, item.result) === signature
  );

  let nextRecords: MeasurementRecord[];

  if (matchIndex >= 0) {
    const current = existing[matchIndex];
    const updated: MeasurementRecord = {
      ...current,
      productName,
      status: status === 'used' || current.status === 'used' ? 'used' : 'consulted',
      input: { ...input, productName },
      result,
      lastConsultedAt: now,
      lastUsedAt: status === 'used' ? now : current.lastUsedAt,
      consultCount: status === 'consulted' ? current.consultCount + 1 : current.consultCount,
      useCount: status === 'used' ? current.useCount + 1 : current.useCount,
    };
    nextRecords = [updated, ...existing.filter((_, idx) => idx !== matchIndex)];
  } else {
    const created: MeasurementRecord = {
      id: generateId(),
      productName,
      status,
      isFavorite: false,
      input: { ...input, productName },
      result,
      createdAt: now,
      lastConsultedAt: now,
      lastUsedAt: status === 'used' ? now : null,
      consultCount: 1,
      useCount: status === 'used' ? 1 : 0,
    };
    nextRecords = [created, ...existing];
  }

  await saveMeasurementHistory(nextRecords);
  return nextRecords.slice(0, MAX_HISTORY_RECORDS);
}

export async function markMeasurementConsulted(id: string): Promise<MeasurementRecord[]> {
  const existing = await loadMeasurementHistory();
  const now = new Date().toISOString();
  const next = existing.map((item) =>
    item.id === id
      ? {
          ...item,
          lastConsultedAt: now,
          consultCount: item.consultCount + 1,
        }
      : item
  );
  await saveMeasurementHistory(next);
  return next;
}

export async function markMeasurementUsed(id: string): Promise<MeasurementRecord[]> {
  const existing = await loadMeasurementHistory();
  const now = new Date().toISOString();
  const next = existing.map((item) =>
    item.id === id
      ? {
          ...item,
          status: 'used' as const,
          lastUsedAt: now,
          useCount: item.useCount + 1,
        }
      : item
  );
  await saveMeasurementHistory(next);
  return next;
}

export async function toggleMeasurementFavorite(id: string): Promise<MeasurementRecord[]> {
  const existing = await loadMeasurementHistory();
  const next = existing.map((item) =>
    item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
  );
  await saveMeasurementHistory(next);
  return next;
}

export async function deleteMeasurementRecord(id: string): Promise<MeasurementRecord[]> {
  const existing = await loadMeasurementHistory();
  const next = existing.filter((item) => item.id !== id);
  await saveMeasurementHistory(next);
  return next;
}

export async function clearMeasurementHistory(
  scope: 'all' | 'consulted' | 'used' = 'all'
): Promise<MeasurementRecord[]> {
  if (scope === 'all') {
    await AsyncStorage.removeItem(HISTORY_STORAGE_KEY);
    return [];
  }
  const existing = await loadMeasurementHistory();
  const next = existing.filter((item) => item.status !== scope);
  await saveMeasurementHistory(next);
  return next;
}

export async function loadCalculatorDraft(): Promise<MeasurementInput | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MeasurementInput;
  } catch {
    return null;
  }
}

export async function saveCalculatorDraft(input: MeasurementInput): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(input));
  } catch {
    // Non-fatal
  }
}

export async function loadDefaultSyringe(): Promise<SyringeConfig> {
  try {
    const raw = await AsyncStorage.getItem(DEFAULT_SYRINGE_KEY);
    if (!raw) return DEFAULT_SYRINGE_CONFIG;
    return JSON.parse(raw) as SyringeConfig;
  } catch {
    return DEFAULT_SYRINGE_CONFIG;
  }
}

export async function saveDefaultSyringe(config: SyringeConfig): Promise<void> {
  await AsyncStorage.setItem(DEFAULT_SYRINGE_KEY, JSON.stringify(config));
}
