import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function ContinuousScreen() {
  const { startContinuousRound, isStarting } = useGame();
  const [distanceInput, setDistanceInput] = useState('100');
  const [questionRadiusInput, setQuestionRadiusInput] = useState('30');
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    setError(null);
    const distanceMeters = Number(distanceInput.replace(',', '.'));
    const questionRadiusMeters = Number(questionRadiusInput.replace(',', '.'));

    if (!Number.isFinite(distanceMeters) || distanceMeters < 10) {
      setError('Der Abstand muss mindestens 10 Meter betragen.');
      return;
    }
    if (!Number.isFinite(questionRadiusMeters) || questionRadiusMeters < 10 || questionRadiusMeters > 200) {
      setError('Der Fragenradius muss zwischen 10 und 200 Metern liegen.');
      return;
    }

    const started = await startContinuousRound({ distanceMeters, questionRadiusMeters });
    if (started) {
      router.replace('/game');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Fortlaufendes Quiz</Text>
        <Text style={styles.description}>
          Alle x Meter kommt eine neue Frage. Das Spiel endet, wenn du es manuell beendest.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Abstand zwischen Fragen (Meter)</Text>
          <TextInput
            accessibilityLabel="Abstand in Metern"
            keyboardType="number-pad"
            style={styles.input}
            value={distanceInput}
            onChangeText={(value) => {
              setDistanceInput(value);
              setError(null);
            }}
          />
          <Text style={styles.hint}>Empfohlen: 50–200 Meter</Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Fragenradius (10–200 m)</Text>
          <TextInput
            accessibilityLabel="Fragenradius in Metern"
            keyboardType="number-pad"
            style={styles.input}
            value={questionRadiusInput}
            onChangeText={(value) => {
              setQuestionRadiusInput(value);
              setError(null);
            }}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <PrimaryButton
          label={isStarting ? 'Wird gestartet …' : 'Quiz starten'}
          onPress={() => void handleStart()}
          disabled={isStarting}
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
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  title: {
    color: colors.primaryDark,
    fontSize: 34,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  field: {
    gap: 8,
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
    fontSize: 14,
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerBackground,
    padding: 10,
    borderRadius: 8,
    fontSize: 16,
  },
});
