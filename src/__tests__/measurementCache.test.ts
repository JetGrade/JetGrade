import AsyncStorage from '@react-native-async-storage/async-storage';

import { calculateMeasurement } from '@/domain/calculator';
import type { MeasurementInput } from '@/domain/types';
import {
  clearMeasurementHistory,
  deleteMeasurementRecord,
  loadCalculatorDraft,
  loadMeasurementHistory,
  markMeasurementConsulted,
  markMeasurementUsed,
  saveCalculatorDraft,
  toggleMeasurementFavorite,
  upsertMeasurementRecord,
} from '@/storage/measurementCache';

const sampleInput: MeasurementInput = {
  productName: 'Vitamina B12',
  inputMode: 'dose',
  concentrationValue: 10,
  concentrationUnit: 'mg/mL',
  doseValue: 2.5,
  doseUnit: 'mg',
  volumeMl: 0.25,
  syringe: {
    type: 'insulin',
    capacityMl: 1,
    insulinScale: 'U-100',
    graduationStep: 1,
  },
};

describe('measurementCache local storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('caches consulted and used measurements and upgrades consulted -> used cleanly', async () => {
    const result = calculateMeasurement(sampleInput);

    let list = await upsertMeasurementRecord(sampleInput, result, 'consulted');
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('consulted');
    expect(list[0].consultCount).toBe(1);
    expect(list[0].useCount).toBe(0);

    // Consulting the same measurement again increments consultCount without duplicating
    list = await upsertMeasurementRecord(sampleInput, result, 'consulted');
    expect(list).toHaveLength(1);
    expect(list[0].consultCount).toBe(2);

    // Registering usage upgrades status to 'used'
    list = await upsertMeasurementRecord(sampleInput, result, 'used');
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('used');
    expect(list[0].useCount).toBe(1);
    expect(list[0].lastUsedAt).not.toBeNull();
  });

  it('updates consultation, usage, favorite, and deletion states', async () => {
    const result = calculateMeasurement(sampleInput);
    const list = await upsertMeasurementRecord(sampleInput, result, 'consulted');
    const id = list[0].id;

    const afterConsult = await markMeasurementConsulted(id);
    expect(afterConsult[0].consultCount).toBe(2);

    const afterUse = await markMeasurementUsed(id);
    expect(afterUse[0].status).toBe('used');
    expect(afterUse[0].useCount).toBe(1);

    const afterFav = await toggleMeasurementFavorite(id);
    expect(afterFav[0].isFavorite).toBe(true);

    const afterDelete = await deleteMeasurementRecord(id);
    expect(afterDelete).toHaveLength(0);
  });

  it('clears only consulted records when scope is consulted', async () => {
    const res1 = calculateMeasurement(sampleInput);
    const input2: MeasurementInput = {
      ...sampleInput,
      productName: 'Produto Teste 2',
      doseValue: 5,
    };
    const res2 = calculateMeasurement(input2);

    await upsertMeasurementRecord(sampleInput, res1, 'used');
    await upsertMeasurementRecord(input2, res2, 'consulted');

    const remaining = await clearMeasurementHistory('consulted');
    expect(remaining).toHaveLength(1);
    expect(remaining[0].productName).toBe('Vitamina B12');

    const loaded = await loadMeasurementHistory();
    expect(loaded).toHaveLength(1);
  });

  it('persists and restores active calculator draft', async () => {
    await saveCalculatorDraft(sampleInput);
    const restored = await loadCalculatorDraft();
    expect(restored?.productName).toBe('Vitamina B12');
    expect(restored?.doseValue).toBe(2.5);
  });
});
