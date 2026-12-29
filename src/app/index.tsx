import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { RoundSettingsFields } from '../components/RoundSettingsFields';
import { StartStatusText } from '../components/StartStatusText';
import {
  DEFAULT_ROUND_SETTINGS,
  getRoundSettingsError,
  parseRoundSettings,
} from '../lib/round';
import { filterQuestions, getRoundCategories, type QuestionDifficulty } from '../lib/questionSelection';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
import { colors } from '../theme';

const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  1: 'Leicht',
  2: 'Mittel',
  3: 'Schwer',
};

export default function StartScreen() {
  const { startRound, isStarting, error, clearError, notificationsEnabled, setNotificationsEnabled } =
    useGame();
  const {
    questions,
    selectedCategories,
    questionLanguage,
    selectedDifficulties,
    toggleDifficulty,
    isLoaded,
  } = useQuestions();
  const [radiusInput, setRadiusInput] = useState(String(DEFAULT_ROUND_SETTINGS.radiusMeters));
  const [pointCountInput, setPointCountInput] = useState(String(DEFAULT_ROUND_SETTINGS.pointCount));
  const [questionRadiusInput, setQuestionRadiusInput] = useState(
    String(DEFAULT_ROUND_SETTINGS.questionRadiusMeters),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectionOptions = {
    categories: selectedCategories,
    language: questionLanguage,
    difficulties: selectedDifficulties,
  };
  const availableQuestionCount = filterQuestions(questions, selectionOptions).length;
  const categoryQuestionCount = getRoundCategories(questions, selectionOptions).length;

  const readSettings = () => {
    const settings = parseRoundSettings(
      radiusInput,
      pointCountInput,
      questionRadiusInput,
    );
    const settingsError = getRoundSettingsError(settings, availableQuestionCount);
    if (settingsError) {
      setValidationError(settingsError);
      return null;
    }
    return settings;
  };

  const handleStart = async () => {
    clearError();
    setValidationError(null);
    const settings = readSettings();
    if (!settings) {
      return;
    }

    const started = await startRound(settings);
    if (started) {
      router.push('/review');
    }
  };

  const updateValue = (setter: (value: string) => void, value: string) => {
    setter(value);
    setValidationError(null);
    clearError();
  };

  const displayedError = validationError ?? error;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>GeoQuiz</Text>
        <Text style={styles.versionText}>
          Version {Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
        <Text style={styles.description}>
          Laufe zu geheimen Punkten auf der Karte und beantworte an jedem Punkt eine Frage.
        </Text>
        <StartStatusText />
        {displayedError && (
          <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.error}>
            {displayedError}
          </Text>
        )}

        <Text style={styles.sectionTitle}>Schwierigkeitsgrade</Text>
        <View style={styles.difficultyRow}>
          {([1, 2, 3] as QuestionDifficulty[]).map((difficulty) => {
            const selected = selectedDifficulties.includes(difficulty);
            return (
              <Pressable
                key={difficulty}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => toggleDifficulty(difficulty)}
                style={[styles.difficultyButton, selected && styles.selectedDifficulty]}
              >
                <Text style={[styles.difficultyText, selected && styles.selectedDifficultyText]}>
                  {DIFFICULTY_LABELS[difficulty]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <RoundSettingsFields
          radiusInput={radiusInput}
          pointCountInput={pointCountInput}
          questionRadiusInput={questionRadiusInput}
          maxPointCount={availableQuestionCount}
          disabled={isStarting || !isLoaded}
          onRadiusChange={(value) => updateValue(setRadiusInput, value)}
          onPointCountChange={(value) => updateValue(setPointCountInput, value)}
          onQuestionRadiusChange={(value) => updateValue(setQuestionRadiusInput, value)}
        />
        <Text style={styles.hint}>
          Fragensprache: {questionLanguage} · {categoryQuestionCount} Kategorien ·{' '}
          {availableQuestionCount} Fragen verfügbar
        </Text>
        <View style={styles.notificationRow}>
          <Text style={styles.notificationLabel}>Benachrichtigung bei Fragepunkt</Text>
          <Switch
            accessibilityLabel="Benachrichtigung bei Fragepunkt aktivieren"
            value={notificationsEnabled}
            onValueChange={(value) => void setNotificationsEnabled(value)}
          />
        </View>
        <PrimaryButton
          label={isStarting ? 'Runde wird vorbereitet …' : 'Runde starten'}
          onPress={handleStart}
          disabled={isStarting || !isLoaded}
        />
        <PrimaryButton
          label="Weitere Spielvarianten"
          variant="secondary"
          onPress={() => router.push('/modes')}
          disabled={isStarting || !isLoaded}
        />
        <PrimaryButton
          label="Fragen & Kategorien"
          variant="secondary"
          onPress={() => router.push('/questions')}
          disabled={!isLoaded}
        />
        <PrimaryButton
          label="Hintergrund-Logs (Diagnose)"
          variant="secondary"
          onPress={() => router.push('/logs')}
        />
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
    gap: 16,
  },
  title: {
    color: colors.primaryDark,
    fontSize: 52,
    fontWeight: '900',
    textAlign: 'center',
  },
  versionText: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
    marginTop: -8,
  },
  description: {
    color: colors.text,
    fontSize: 21,
    lineHeight: 30,
    textAlign: 'center',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  difficultyButton: {
    minWidth: 80,
    minHeight: 48,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedDifficulty: {
    backgroundColor: colors.primary,
  },
  difficultyText: {
    color: colors.primaryDark,
    fontSize: 16,
    fontWeight: '700',
  },
  selectedDifficultyText: {
    color: colors.white,
  },
  hint: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
  },
  notificationLabel: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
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
