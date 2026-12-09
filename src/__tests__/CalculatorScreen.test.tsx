import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import CalculatorScreen from '@/app/(tabs)/index';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { HistoryProvider } from '@/context/HistoryContext';
import { ThemeProvider } from '@/context/ThemeContext';

describe('CalculatorScreen and Theme integration', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('renders live measurement results and saves consulted/used measurements to local cache', async () => {
    await render(
      <ThemeProvider>
        <HistoryProvider>
          <ThemeToggleButton />
          <CalculatorScreen />
        </HistoryProvider>
      </ThemeProvider>
    );

    // Default values: 10 mg/mL, 2,5 mg, U-100 1mL 1 U.I. => 25 U.I. and 0,25 mL
    await waitFor(() => {
      expect(screen.getAllByText(/25 U\.I\./).length).toBeGreaterThan(0);
    });
    expect(screen.getByText('0,25 mL')).toBeTruthy();

    // Toggle theme between light and dark
    const toggleBtn = screen.getByTestId('theme-toggle-button');
    await fireEvent.press(toggleBtn);
    await waitFor(() => {
      expect(screen.getByText('Escuro')).toBeTruthy();
    });

    // Save consultation into cache
    await fireEvent.press(screen.getByTestId('btn-save-consulted'));
    await waitFor(() => {
      expect(screen.getByText('Medida salva como consultada no cache local.')).toBeTruthy();
    });

    // Register usage into cache
    await fireEvent.press(screen.getByTestId('btn-register-used'));
    await waitFor(() => {
      expect(
        screen.getByText('Aplicação registrada como utilizada no cache local.')
      ).toBeTruthy();
    });
  });
});
