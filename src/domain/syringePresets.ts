import type { InsulinScale, SyringeConfig } from './types';

export interface SyringePreset {
  id: string;
  label: string;
  subtitle: string;
  config: SyringeConfig;
}

export const INSULIN_SCALE_UI_PER_ML: Record<InsulinScale, number> = {
  'U-100': 100,
  'U-40': 40,
};

export const CONVENTIONAL_CAPACITY_PRESETS = [1, 3, 5, 10, 20];

export const CONVENTIONAL_GRADUATION_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1];

export const INSULIN_CAPACITY_PRESETS: { capacityMl: number; labelU100: string; labelU40: string }[] = [
  { capacityMl: 0.3, labelU100: '0,3 mL (30 U.I.)', labelU40: '0,3 mL (12 U.I.)' },
  { capacityMl: 0.5, labelU100: '0,5 mL (50 U.I.)', labelU40: '0,5 mL (20 U.I.)' },
  { capacityMl: 1.0, labelU100: '1,0 mL (100 U.I.)', labelU40: '1,0 mL (40 U.I.)' },
];

export const INSULIN_GRADUATION_STEPS = [0.5, 1, 2];

export const SYRINGE_PRESETS: SyringePreset[] = [
  {
    id: 'ins-100-1ml',
    label: 'Insulina 100 U.I.',
    subtitle: '1,0 mL · U-100 · Grad. 2 U.I.',
    config: {
      type: 'insulin',
      capacityMl: 1,
      insulinScale: 'U-100',
      graduationStep: 2,
    },
  },
  {
    id: 'ins-50-05ml',
    label: 'Insulina 50 U.I.',
    subtitle: '0,5 mL · U-100 · Grad. 1 U.I.',
    config: {
      type: 'insulin',
      capacityMl: 0.5,
      insulinScale: 'U-100',
      graduationStep: 1,
    },
  },
  {
    id: 'ins-30-03ml',
    label: 'Insulina 30 U.I.',
    subtitle: '0,3 mL · U-100 · Grad. 0,5 U.I.',
    config: {
      type: 'insulin',
      capacityMl: 0.3,
      insulinScale: 'U-100',
      graduationStep: 0.5,
    },
  },
  {
    id: 'conv-1ml',
    label: 'Seringa 1 mL',
    subtitle: 'Convencional · Grad. 0,02 mL',
    config: {
      type: 'conventional',
      capacityMl: 1,
      insulinScale: 'U-100',
      graduationStep: 0.02,
    },
  },
  {
    id: 'conv-3ml',
    label: 'Seringa 3 mL',
    subtitle: 'Convencional · Grad. 0,1 mL',
    config: {
      type: 'conventional',
      capacityMl: 3,
      insulinScale: 'U-100',
      graduationStep: 0.1,
    },
  },
  {
    id: 'conv-5ml',
    label: 'Seringa 5 mL',
    subtitle: 'Convencional · Grad. 0,2 mL',
    config: {
      type: 'conventional',
      capacityMl: 5,
      insulinScale: 'U-100',
      graduationStep: 0.2,
    },
  },
];

export const DEFAULT_SYRINGE_CONFIG: SyringeConfig = {
  type: 'insulin',
  capacityMl: 1,
  insulinScale: 'U-100',
  graduationStep: 1,
};
