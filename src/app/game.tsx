import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { QuestionDialog } from '../components/QuestionDialog';
import { QuizMap } from '../components/QuizMap';
import { ScoreHeader } from '../components/ScoreHeader';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function GameScreen() {
  const router = useRouter();
  const [watchAttempt, setWatchAttempt] = useState(0);
  const {
    phase,
    points,
    currentLocation,
    activePointId,
    selectedAnswerIndex,
    correctCount,
    error,
    updateLocation,
    answerQuestion,
    closeQuestion,
    reportLocationError,
    clearError,
  } = useGame();

  const activePoint = activePointId
    ? points.find((point) => point.id === activePointId) ?? null
    : null;
  const answeredCount = points.filter((point) => point.answered).length;

  useEffect(() => {
    if (phase === 'finished') {
      router.replace('/summary');
    }
  }, [phase, router]);

  useEffect(() => {
    if (phase !== 'playing' || points.length === 0) {
      return;
    }

    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    const startUpdates = async () => {
      try {
        const nextSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 2500,
            distanceInterval: 1,
          },
          (location) => {
            if (!cancelled) {
              updateLocation(
                {
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude,
                },
                location.coords.accuracy,
              );
            }
          },
          () => {
            if (!cancelled) {
              reportLocationError(
                'Die Standortupdates wurden unterbrochen. Bitte versuche es erneut.',
              );
            }
          },
        );

        if (cancelled) {
          nextSubscription.remove();
        } else {
          subscription = nextSubscription;
        }
      } catch {
        if (!cancelled) {
          reportLocationError(
            'Die Standortupdates konnten nicht gestartet werden. Bitte versuche es erneut.',
          );
        }
      }
    };

    void startUpdates();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [phase, points.length, updateLocation, reportLocationError, watchAttempt]);

  const retryUpdates = () => {
    clearError();
    setWatchAttempt((attempt) => attempt + 1);
  };

  if (phase === 'idle') {
    return (
      <SafeAreaView style={styles.messageScreen}>
        <Text style={styles.messageTitle}>Keine Runde aktiv</Text>
        <Text style={styles.messageText}>Starte zuerst eine neue Runde.</Text>
        <PrimaryButton label="Zum Start" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  if (phase === 'locating') {
    return (
      <SafeAreaView style={styles.messageScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.messageText}>Dein Standort wird gesucht …</Text>
      </SafeAreaView>
    );
  }

  if (phase === 'finished') {
    return (
      <SafeAreaView style={styles.messageScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.messageText}>Dein Ergebnis wird geladen …</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScoreHeader answeredCount={answeredCount} correctCount={correctCount} total={points.length} />
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <PrimaryButton label="Erneut versuchen" variant="secondary" onPress={retryUpdates} />
        </View>
      )}
      <View style={styles.mapContainer}>
        <QuizMap currentLocation={currentLocation} points={points} />
      </View>
      <Text style={styles.hint}>
        Gehe zu einem roten ?-Punkt. Unter 30 m öffnet sich die Frage.
      </Text>
      {activePoint && (
        <QuestionDialog
          point={activePoint}
          selectedAnswerIndex={selectedAnswerIndex}
          onAnswer={answerQuestion}
          onClose={closeQuestion}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  mapContainer: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  hint: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  errorBanner: {
    marginHorizontal: 12,
    marginTop: 10,
    padding: 12,
    gap: 10,
    borderRadius: 10,
    backgroundColor: colors.warningBackground,
  },
  errorText: {
    color: colors.warningText,
    fontSize: 16,
    lineHeight: 22,
  },
  messageScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    padding: 24,
    backgroundColor: colors.background,
  },
  messageTitle: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  messageText: {
    color: colors.muted,
    fontSize: 19,
    lineHeight: 27,
    textAlign: 'center',
  },
});
