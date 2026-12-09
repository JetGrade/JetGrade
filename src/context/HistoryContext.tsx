import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { DEFAULT_SYRINGE_CONFIG } from '@/domain/syringePresets';
import type {
  MeasurementInput,
  MeasurementRecord,
  MeasurementResult,
  MeasurementStatus,
  SyringeConfig,
} from '@/domain/types';
import {
  clearMeasurementHistory,
  deleteMeasurementRecord,
  loadDefaultSyringe,
  loadMeasurementHistory,
  markMeasurementConsulted,
  markMeasurementUsed,
  saveDefaultSyringe,
  toggleMeasurementFavorite,
  upsertMeasurementRecord,
} from '@/storage/measurementCache';

interface HistoryContextValue {
  records: MeasurementRecord[];
  isLoading: boolean;
  defaultSyringe: SyringeConfig;
  recordMeasurement: (
    input: MeasurementInput,
    result: MeasurementResult,
    status: MeasurementStatus
  ) => Promise<void>;
  consultRecord: (record: MeasurementRecord) => Promise<void>;
  registerInputLoader: (handler: (input: MeasurementInput) => void) => () => void;
  markUsed: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  removeRecord: (id: string) => Promise<void>;
  clearRecords: (scope?: 'all' | 'consulted' | 'used') => Promise<void>;
  updateDefaultSyringe: (config: SyringeConfig) => Promise<void>;
}

const HistoryContext = createContext<HistoryContextValue | null>(null);

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const [records, setRecords] = useState<MeasurementRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [defaultSyringe, setDefaultSyringe] = useState<SyringeConfig>(DEFAULT_SYRINGE_CONFIG);
  const inputLoaderRef = useRef<((input: MeasurementInput) => void) | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadMeasurementHistory(), loadDefaultSyringe()])
      .then(([history, syringe]) => {
        if (!active) return;
        setRecords(history);
        setDefaultSyringe(syringe);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const recordMeasurement = useCallback(
    async (input: MeasurementInput, result: MeasurementResult, status: MeasurementStatus) => {
      const next = await upsertMeasurementRecord(input, result, status);
      setRecords(next);
    },
    []
  );

  const registerInputLoader = useCallback((handler: (input: MeasurementInput) => void) => {
    inputLoaderRef.current = handler;
    return () => {
      if (inputLoaderRef.current === handler) {
        inputLoaderRef.current = null;
      }
    };
  }, []);

  const consultRecord = useCallback(async (record: MeasurementRecord) => {
    const next = await markMeasurementConsulted(record.id);
    setRecords(next);
    inputLoaderRef.current?.(record.input);
  }, []);

  const markUsed = useCallback(async (id: string) => {
    const next = await markMeasurementUsed(id);
    setRecords(next);
  }, []);

  const toggleFavorite = useCallback(async (id: string) => {
    const next = await toggleMeasurementFavorite(id);
    setRecords(next);
  }, []);

  const removeRecord = useCallback(async (id: string) => {
    const next = await deleteMeasurementRecord(id);
    setRecords(next);
  }, []);

  const clearRecords = useCallback(async (scope: 'all' | 'consulted' | 'used' = 'all') => {
    const next = await clearMeasurementHistory(scope);
    setRecords(next);
  }, []);

  const updateDefaultSyringe = useCallback(async (config: SyringeConfig) => {
    setDefaultSyringe(config);
    await saveDefaultSyringe(config);
  }, []);

  const value = useMemo<HistoryContextValue>(
    () => ({
      records,
      isLoading,
      defaultSyringe,
      recordMeasurement,
      consultRecord,
      registerInputLoader,
      markUsed,
      toggleFavorite,
      removeRecord,
      clearRecords,
      updateDefaultSyringe,
    }),
    [
      records,
      isLoading,
      defaultSyringe,
      recordMeasurement,
      consultRecord,
      registerInputLoader,
      markUsed,
      toggleFavorite,
      removeRecord,
      clearRecords,
      updateDefaultSyringe,
    ]
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useMeasurementHistory(): HistoryContextValue {
  const ctx = useContext(HistoryContext);
  if (!ctx) {
    throw new Error('useMeasurementHistory must be used within a HistoryProvider');
  }
  return ctx;
}
