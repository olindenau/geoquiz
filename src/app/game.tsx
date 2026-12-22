import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { QuestionDialog } from '../components/QuestionDialog';
import { QuizMap } from '../components/QuizMap';
import { RoundSettingsModal } from '../components/RoundSettingsModal';
import { ScoreHeader } from '../components/ScoreHeader';
import { StartStatusText } from '../components/StartStatusText';
import type { MapViewMode } from '../lib/mapView';
import {
  startBackgroundRound,
  stopBackgroundRound,
  updateBackgroundRound,
} from '../lib/backgroundLocation';
import { sendQuestionReachedNotification } from '../lib/notifications';
import { filterQuestions } from '../lib/questionSelection';
import type { RoundSettings } from '../lib/round';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
import { colors } from '../theme';

function formatElapsed(startedAt: number, now: number): string {
  const totalSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatTraveled(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export default function GameScreen() {
  const router = useRouter();
  const [watchAttempt, setWatchAttempt] = useState(0);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [mapView, setMapView] = useState<MapViewMode>('topographic');
  const [heading, setHeading] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const {
    phase,
    origin,
    points,
    currentLocation,
    settings,
    activePointId,
    selectedAnswerIndex,
    correctCount,
    error,
    startedAt,
    traveledDistanceMeters,
    gameMode,
    continuousDistanceMeters,
    nextContinuousPointAt,
    startRound,
    endRound,
    updateLocation,
    answerQuestion,
    closeQuestion,
    reportLocationError,
    clearError,
    notificationsEnabled,
    setNotificationsEnabled,
  } = useGame();
  const { questions, selectedCategories, questionLanguage } = useQuestions();

  const activePoint = activePointId
    ? points.find((point) => point.id === activePointId) ?? null
    : null;
  const answeredCount = points.filter((point) => point.answered).length;
  const selectionOptions = {
    categories: selectedCategories,
    language: questionLanguage,
  };
  const availableQuestionCount = filterQuestions(questions, selectionOptions).length;
  const mapKey = origin
    ? `${origin.latitude}-${origin.longitude}-${settings.radiusMeters}-${settings.pointCount}-${settings.questionRadiusMeters}-${mapView}`
    : 'map-placeholder';

  useEffect(() => {
    if (phase === 'finished') {
      router.replace('/summary');
    }
  }, [phase, router]);

  useEffect(() => {
    if (phase !== 'playing') {
      return;
    }
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (activePointId && notificationsEnabled) {
      void sendQuestionReachedNotification();
    }
  }, [activePointId, notificationsEnabled]);

  useEffect(() => {
    if (phase === 'playing' && points.length > 0) {
      void startBackgroundRound({
        points: points.map((point) => ({
          id: point.id,
          coordinate: point.coordinate,
          answered: point.answered,
        })),
        questionRadiusMeters: settings.questionRadiusMeters,
      }).catch(() => undefined);
    } else if (phase === 'finished' || phase === 'idle') {
      void stopBackgroundRound();
    }
    // Hintergrundupdates nur beim Phasenwechsel starten/beenden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (phase === 'playing') {
      void updateBackgroundRound({
        points: points.map((point) => ({
          id: point.id,
          coordinate: point.coordinate,
          answered: point.answered,
        })),
        questionRadiusMeters: settings.questionRadiusMeters,
      }).catch(() => undefined);
    }
  }, [points, phase, settings.questionRadiusMeters]);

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
            accuracy: Location.Accuracy.High,
            timeInterval: 1000,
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

  useEffect(() => {
    if (phase !== 'playing') {
      return;
    }

    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    void Location.watchHeadingAsync((reading) => {
      if (cancelled) {
        return;
      }
      const value = reading.trueHeading >= 0 ? reading.trueHeading : reading.magHeading;
      setHeading(value >= 0 ? value : null);
    })
      .then((nextSubscription) => {
        if (cancelled) {
          nextSubscription.remove();
        } else {
          subscription = nextSubscription;
        }
      })
      .catch(() => {
        if (!cancelled) {
          // Ohne Kompass bleibt die einfache Positionsmarkierung sichtbar.
          setHeading(null);
        }
      });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [phase]);

  const retryUpdates = () => {
    clearError();
    setWatchAttempt((attempt) => attempt + 1);
  };

  const applySettings = async (nextSettings: RoundSettings) => {
    setSettingsVisible(false);
    const started = await startRound(nextSettings);
    if (started) {
      router.push('/review');
    } else {
      router.replace('/');
    }
  };

  const changeMapView = (value: MapViewMode) => {
    setMapView(value);
    // Die Runde und ihr Spielstand bleiben unverändert.
    setSettingsVisible(false);
  };

  const confirmEndRound = () => {
    Alert.alert(
      'Spiel beenden?',
      'Das aktuelle Ergebnis wird angezeigt. Du kannst danach eine neue Runde starten.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Spiel beenden',
          style: 'destructive',
          onPress: () => {
            setSettingsVisible(false);
            endRound();
          },
        },
      ],
    );
  };

  if (phase === 'idle') {
    return (
      <SafeAreaView style={styles.messageScreen}>
        <Text style={styles.messageTitle}>Keine Runde aktiv</Text>
        <Text style={styles.messageText}>Starte zuerst eine neue Runde.</Text>
        {error && <Text style={styles.messageError}>{error}</Text>}
        <PrimaryButton label="Zum Start" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  if (phase === 'locating' || phase === 'review') {
    return (
      <SafeAreaView style={styles.messageScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
        <StartStatusText />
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

  const isContinuous = gameMode === 'continuous';
  const metersToNextPoint = isContinuous
    ? Math.max(0, Math.ceil(nextContinuousPointAt - traveledDistanceMeters))
    : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScoreHeader
        answeredCount={answeredCount}
        correctCount={correctCount}
        total={isContinuous ? answeredCount : points.length}
        onOpenSettings={() => setSettingsVisible(true)}
      />
      {startedAt && (
        <Text style={styles.statsText}>
          Zeit: {formatElapsed(startedAt, now)} · Strecke: {formatTraveled(traveledDistanceMeters)}
          {isContinuous && ` · Nächste Frage in ~${metersToNextPoint} m`}
        </Text>
      )}
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <PrimaryButton label="Erneut versuchen" variant="secondary" onPress={retryUpdates} />
        </View>
      )}
      <View style={styles.mapContainer}>
        <QuizMap
          key={mapKey}
          origin={origin}
          currentLocation={currentLocation}
          points={points}
          settings={settings}
          mapView={mapView}
          heading={phase === 'playing' ? heading : null}
        />
      </View>
      <Text style={styles.hint}>
        {isContinuous
          ? `Fortlaufendes Quiz: Neue Frage alle ${continuousDistanceMeters} m. Tippe auf Menü → Spiel beenden, wenn du aufhören willst.`
          : `Gehe zu einem farbigen ?-Punkt. Unter ${settings.questionRadiusMeters} m öffnet sich die Frage.`}
      </Text>
      {activePoint && (
        <QuestionDialog
          point={activePoint}
          selectedAnswerIndex={selectedAnswerIndex}
          onAnswer={answerQuestion}
          onClose={closeQuestion}
        />
      )}
      {settingsVisible && (
        <RoundSettingsModal
          visible
          settings={settings}
          maxPointCount={availableQuestionCount}
          mapView={mapView}
          onMapViewChange={changeMapView}
          onClose={() => setSettingsVisible(false)}
          onApply={applySettings}
          onEndRound={confirmEndRound}
          onOpenQuestions={() => {
            setSettingsVisible(false);
            router.push('/questions');
          }}
          notificationsEnabled={notificationsEnabled}
          onNotificationsChange={(value) => void setNotificationsEnabled(value)}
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
  statsText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 4,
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
  messageError: {
    color: colors.danger,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
});
