import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function SummaryScreen() {
  const { points, correctCount, startRound, isStarting, error, clearError } = useGame();
  const total = points.length || 5;

  const handleNewRound = async () => {
    clearError();
    const started = await startRound();
    if (started) {
      router.replace('/game');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.title}>Runde geschafft!</Text>
        <Text style={styles.score}>Richtig: {correctCount} von {total}</Text>
        <Text style={styles.description}>Du hast alle fünf Quizpunkte abgearbeitet.</Text>
        <PrimaryButton
          label={isStarting ? 'Standort wird gesucht …' : 'Neue Runde'}
          onPress={handleNewRound}
          disabled={isStarting}
        />
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 22,
  },
  title: {
    color: colors.success,
    fontSize: 42,
    fontWeight: '900',
    textAlign: 'center',
  },
  score: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontSize: 20,
    lineHeight: 28,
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
