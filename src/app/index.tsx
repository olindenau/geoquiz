import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { questions } from '../data/questions';
import {
  DEFAULT_ROUND_SETTINGS,
  getRoundSettingsError,
  MAX_ROUND_RADIUS_METERS,
  MIN_ROUND_RADIUS_METERS,
  type RoundSettings,
} from '../lib/round';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function StartScreen() {
  const { startRound, isStarting, error, clearError } = useGame();
  const [radiusInput, setRadiusInput] = useState(String(DEFAULT_ROUND_SETTINGS.radiusMeters));
  const [pointCountInput, setPointCountInput] = useState(
    String(DEFAULT_ROUND_SETTINGS.pointCount),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleStart = async () => {
    clearError();
    setValidationError(null);

    const settings: RoundSettings = {
      radiusMeters: Number(radiusInput.replace(',', '.')),
      pointCount: Number(pointCountInput),
    };
    const settingsError = getRoundSettingsError(settings, questions.length);
    if (settingsError) {
      setValidationError(settingsError);
      return;
    }

    const started = await startRound(settings);
    if (started) {
      router.push('/game');
    }
  };

  const updateRadius = (value: string) => {
    setRadiusInput(value);
    setValidationError(null);
    clearError();
  };

  const updatePointCount = (value: string) => {
    setPointCountInput(value);
    setValidationError(null);
    clearError();
  };

  const displayedError = validationError ?? error;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>GeoQuiz</Text>
        <Text style={styles.description}>
          Laufe zu geheimen Punkten auf der Karte und beantworte an jedem Punkt eine Bibelfrage.
        </Text>
        <View style={styles.settingsRow}>
          <View style={styles.setting}>
            <Text style={styles.label}>
              Radius ({MIN_ROUND_RADIUS_METERS}–{MAX_ROUND_RADIUS_METERS} m)
            </Text>
            <TextInput
              accessibilityLabel="Radius in Metern"
              editable={!isStarting}
              keyboardType="number-pad"
              onChangeText={updateRadius}
              style={styles.input}
              value={radiusInput}
            />
          </View>
          <View style={styles.setting}>
            <Text style={styles.label}>Fragepunkte (1–{questions.length})</Text>
            <TextInput
              accessibilityLabel="Anzahl der Fragepunkte"
              editable={!isStarting}
              keyboardType="number-pad"
              onChangeText={updatePointCount}
              style={styles.input}
              value={pointCountInput}
            />
          </View>
        </View>
        <Text style={styles.hint}>Für kurze Tests zum Beispiel 100 m und 1–3 Punkte.</Text>
        <PrimaryButton
          label={isStarting ? 'Standort wird gesucht …' : 'Runde starten'}
          onPress={handleStart}
          disabled={isStarting}
        />
        {displayedError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {displayedError}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 20,
  },
  title: {
    color: colors.primaryDark,
    fontSize: 52,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.text,
    fontSize: 21,
    lineHeight: 30,
    textAlign: 'center',
  },
  settingsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  setting: {
    flex: 1,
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
  hint: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  error: {
    color: colors.danger,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    backgroundColor: colors.dangerBackground,
    padding: 12,
    borderRadius: 10,
  },
});
