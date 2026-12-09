import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

export function ThemeToggleButton() {
  const { isDark, colors, toggleQuickTheme } = useAppTheme();

  return (
    <Pressable
      onPress={toggleQuickTheme}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surfaceAlt,
          borderColor: colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
      testID="theme-toggle-button"
    >
      <Ionicons
        name={isDark ? 'sunny' : 'moon'}
        size={16}
        color={colors.primary}
      />
      <Text style={[styles.label, { color: colors.text }]}>
        {isDark ? 'Escuro' : 'Claro'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
