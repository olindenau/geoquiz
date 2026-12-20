import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import {
  MAX_QUESTION_RADIUS_METERS,
  MAX_ROUND_RADIUS_METERS,
  MIN_QUESTION_RADIUS_METERS,
  MIN_ROUND_RADIUS_METERS,
} from '../lib/round';
import { colors } from '../theme';

type RoundSettingsFieldsProps = {
  radiusInput: string;
  pointCountInput: string;
  questionRadiusInput: string;
  maxPointCount: number;
  disabled?: boolean;
  onRadiusChange: (value: string) => void;
  onPointCountChange: (value: string) => void;
  onQuestionRadiusChange: (value: string) => void;
};

export function RoundSettingsFields({
  radiusInput,
  pointCountInput,
  questionRadiusInput,
  maxPointCount,
  disabled = false,
  onRadiusChange,
  onPointCountChange,
  onQuestionRadiusChange,
}: RoundSettingsFieldsProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.rowSetting}>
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
        <View style={styles.rowSetting}>
          <Text style={styles.label}>Fragepunkte (1–{maxPointCount})</Text>
          <TextInput
            accessibilityLabel="Anzahl der Fragepunkte"
            editable={!disabled}
            keyboardType="number-pad"
            onChangeText={onPointCountChange}
            style={styles.input}
            value={pointCountInput}
          />
        </View>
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
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowSetting: {
    flex: 1,
    gap: 7,
  },
  setting: {
    gap: 7,
  },
  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
});
