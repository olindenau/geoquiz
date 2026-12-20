import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function SummaryScreen() {
  const { points, correctCount, endReason } = useGame();
  const total = points.length;
  const answeredCount = points.filter((point) => point.answered).length;
  const completed = endReason === 'completed' || (total > 0 && answeredCount === total);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={[styles.title, !completed && styles.manualTitle]}>
          {completed ? 'Runde geschafft!' : 'Runde beendet'}
        </Text>
        <Text style={styles.score}>
          Richtig: {correctCount} von {total}
        </Text>
        <Text style={styles.description}>
          {completed
            ? 'Du hast alle Quizpunkte abgearbeitet.'
            : `Du hast ${answeredCount} von ${total} Fragen beantwortet.`}
        </Text>
        <PrimaryButton label="Neue Runde" onPress={() => router.replace('/')} />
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
  manualTitle: {
    color: colors.primaryDark,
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
});
