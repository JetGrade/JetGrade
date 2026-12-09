import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

interface NumericInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  unitLabel?: string;
  keyboardType?: KeyboardTypeOptions;
  helperText?: string;
  testID?: string;
}

export function NumericInputField({
  label,
  value,
  onChangeText,
  placeholder = '0',
  unitLabel,
  keyboardType = 'decimal-pad',
  helperText,
  testID,
}: NumericInputFieldProps) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: focused ? colors.primary : colors.border,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, { color: colors.text }]}
          testID={testID}
        />
        {unitLabel ? (
          <View style={[styles.unitBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.unitText, { color: colors.textSecondary }]}>{unitLabel}</Text>
          </View>
        ) : null}
      </View>
      {helperText ? (
        <Text style={[styles.helperText, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 10,
  },
  unitBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: 8,
  },
  unitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 11,
    marginTop: 4,
  },
});
