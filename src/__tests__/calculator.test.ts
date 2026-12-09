import {
  calculateConcentrationFromVial,
  calculateMeasurement,
  parseLocaleNumber,
} from '@/domain/calculator';
import type { MeasurementInput } from '@/domain/types';

function makeBaseInput(overrides: Partial<MeasurementInput> = {}): MeasurementInput {
  return {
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
    ...overrides,
  };
}

describe('calculator domain logic', () => {
  it('parses locale numbers with comma and dot separators', () => {
    expect(parseLocaleNumber('2,5')).toBe(2.5);
    expect(parseLocaleNumber('0.25')).toBe(0.25);
    expect(parseLocaleNumber('  10,75 ')).toBe(10.75);
    expect(Number.isNaN(parseLocaleNumber(''))).toBe(true);
  });

  it('calculates concentration from vial mass and diluent volume', () => {
    const conc = calculateConcentrationFromVial(50, 'mg', 5);
    expect(conc).toEqual({ value: 10, unit: 'mg/mL' });
    expect(calculateConcentrationFromVial(50, 'mg', 0)).toBeNull();
  });

  it('calculates volume and U-100 insulin syringe ticks from desired dose', () => {
    const result = calculateMeasurement(
      makeBaseInput({
        concentrationValue: 10,
        concentrationUnit: 'mg/mL',
        doseValue: 2.5,
        doseUnit: 'mg',
        syringe: {
          type: 'insulin',
          capacityMl: 1,
          insulinScale: 'U-100',
          graduationStep: 2,
        },
      })
    );

    expect(result.valid).toBe(true);
    expect(result.volumeMl).toBe(0.25);
    expect(result.syringeReadingUI).toBe(25);
    expect(result.syringeCapacityUI).toBe(100);
    expect(result.graduationUnit).toBe('U.I.');
    expect(result.graduationTicks).toBe(12.5);
    expect(result.isExactTick).toBe(false);
    expect(result.fillPercent).toBe(25);
    expect(result.exceedsCapacity).toBe(false);
  });

  it('handles cross-unit conversion between mg/mL and mcg dose', () => {
    const result = calculateMeasurement(
      makeBaseInput({
        concentrationValue: 5,
        concentrationUnit: 'mg/mL',
        doseValue: 250,
        doseUnit: 'mcg',
        syringe: {
          type: 'insulin',
          capacityMl: 0.3,
          insulinScale: 'U-100',
          graduationStep: 0.5,
        },
      })
    );

    expect(result.valid).toBe(true);
    expect(result.volumeMl).toBe(0.05);
    expect(result.syringeReadingUI).toBe(5);
    expect(result.graduationTicks).toBe(10);
    expect(result.isExactTick).toBe(true);
  });

  it('calculates dose when input mode is volume (mL) on conventional syringe', () => {
    const result = calculateMeasurement(
      makeBaseInput({
        inputMode: 'volume',
        concentrationValue: 20,
        concentrationUnit: 'mg/mL',
        volumeMl: 1.5,
        doseUnit: 'mg',
        syringe: {
          type: 'conventional',
          capacityMl: 3,
          insulinScale: 'U-100',
          graduationStep: 0.1,
        },
      })
    );

    expect(result.valid).toBe(true);
    expect(result.doseValue).toBe(30);
    expect(result.graduationUnit).toBe('mL');
    expect(result.graduationTicks).toBe(15);
    expect(result.isExactTick).toBe(true);
    expect(result.fillPercent).toBe(50);
  });

  it('supports U-40 insulin syringes and flags capacity overflow', () => {
    const result = calculateMeasurement(
      makeBaseInput({
        concentrationValue: 10,
        concentrationUnit: 'mg/mL',
        doseValue: 15,
        doseUnit: 'mg',
        syringe: {
          type: 'insulin',
          capacityMl: 1,
          insulinScale: 'U-40',
          graduationStep: 1,
        },
      })
    );

    expect(result.valid).toBe(true);
    expect(result.volumeMl).toBe(1.5);
    expect(result.syringeReadingUI).toBe(60);
    expect(result.syringeCapacityUI).toBe(40);
    expect(result.exceedsCapacity).toBe(true);
    expect(result.fullSyringes).toBe(1);
    expect(result.remainderMl).toBe(0.5);
    expect(result.remainderUI).toBe(20);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('warns when product concentration in UI/mL differs from insulin syringe scale', () => {
    const result = calculateMeasurement(
      makeBaseInput({
        concentrationValue: 500,
        concentrationUnit: 'UI/mL',
        doseValue: 50,
        doseUnit: 'UI',
        syringe: {
          type: 'insulin',
          capacityMl: 0.5,
          insulinScale: 'U-100',
          graduationStep: 1,
        },
      })
    );

    expect(result.valid).toBe(true);
    expect(result.volumeMl).toBe(0.1);
    expect(result.syringeReadingUI).toBe(10);
    expect(result.warnings.some((w) => w.includes('500 U.I./mL'))).toBe(true);
  });

  it('returns invalid result on incompatible units or non-positive values', () => {
    const incompatible = calculateMeasurement(
      makeBaseInput({
        concentrationUnit: 'UI/mL',
        doseUnit: 'mg',
      })
    );
    expect(incompatible.valid).toBe(false);

    const zeroConc = calculateMeasurement(makeBaseInput({ concentrationValue: 0 }));
    expect(zeroConc.valid).toBe(false);
  });
});
