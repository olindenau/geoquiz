import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import {
  MAX_QUESTION_RADIUS_METERS,
  MAX_ROUND_RADIUS_METERS,
  MIN_QUESTION_RADIUS_METERS,
  MIN_ROUND_RADIUS_METERS,
} from '../lib/round';
import { appFontFamily, colors } from '../theme';

type RoundSettingsFieldsProps = {
  radiusInput: string;
  pointCountInput: string;
  questionRadiusInput: string;
  maxPointCount: number;
  pointCountLocked?: boolean;
  disabled?: boolean;
  onRadiusChange: (value: string) => void;
  onPointCountChange?: (value: string) => void;
  onQuestionRadiusChange: (value: string) => void;
};

export function RoundSettingsFields({
  radiusInput,
  pointCountInput,
  questionRadiusInput,
  maxPointCount,
  pointCountLocked = false,
  disabled = false,
  onRadiusChange,
  onPointCountChange,
  onQuestionRadiusChange,
}: RoundSettingsFieldsProps) {
  return (
    <View style={styles.container}>
      <View style={styles.setting}>
        <Text style={styles.label}>
          Spielfeld-Radius ({MIN_ROUND_RADIUS_METERS}–{MAX_ROUND_RADIUS_METERS} m)
        </Text>
        <TextInput
          accessibilityLabel="Spielfeld-Radius in Metern"
          editable={!disabled}
          keyboardType="number-pad"
          onChangeText={onRadiusChange}
          style={styles.input}
          value={radiusInput}
        />
      </View>
      <View style={styles.setting}>
        <Text style={styles.label}>
          {pointCountLocked
            ? 'Fragepunkte (automatisch: eine pro Kategorie)'
            : `Fragepunkte (1–${maxPointCount})`}
        </Text>
        <TextInput
          accessibilityLabel="Anzahl der Fragepunkte"
          accessibilityState={{ disabled: disabled || pointCountLocked }}
          editable={!disabled && !pointCountLocked}
          keyboardType="number-pad"
          onChangeText={onPointCountChange}
          style={[styles.input, pointCountLocked && styles.lockedInput]}
          value={pointCountInput}
        />
      </View>
      <View style={styles.setting}>
        <Text style={styles.label}>
          Fragenradius ({MIN_QUESTION_RADIUS_METERS}–{MAX_QUESTION_RADIUS_METERS} m)
        </Text>
        <TextInput
          accessibilityLabel="Fragenradius in Metern"
          editable={!disabled}
          keyboardType="number-pad"
          onChangeText={onQuestionRadiusChange}
          style={styles.input}
          value={questionRadiusInput}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  setting: {
    gap: 7,
  },
  label: {
    color: colors.text,
    fontFamily: appFontFamily,
    fontSize: 16,
    fontWeight: '700',
  },
  lockedInput: {
    backgroundColor: colors.background,
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: appFontFamily,
    fontSize: 20,
    fontWeight: '700',
  },
});
