import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function StartScreen() {
  const { startRound, isStarting, error, clearError } = useGame();

  const handleStart = async () => {
    clearError();
    const started = await startRound();
    if (started) {
      router.push('/game');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.title}>GeoQuiz</Text>
        <Text style={styles.description}>
          Laufe zu fünf geheimen Punkten auf der Karte und beantworte an jedem Punkt eine Bibelfrage.
        </Text>
        <PrimaryButton
          label={isStarting ? 'Standort wird gesucht …' : 'Runde starten'}
          onPress={handleStart}
          disabled={isStarting}
        />
        {error && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        )}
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
    gap: 24,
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
