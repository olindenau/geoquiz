import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Alert } from 'react-native';

import { TimeoutError, withTimeout } from '../lib/async';
import type { Coordinate } from '../lib/haversine';
import { haversine } from '../lib/haversine';
import {
  ensureNotificationPermission,
  notificationsSupported,
} from '../lib/notifications';
import {
  DEFAULT_ROUND_SETTINGS,
  MAX_ROUND_RADIUS_METERS,
  MIN_ROUND_RADIUS_METERS,
  QUESTION_RADIUS_BUFFER_METERS,
  createRoundPointsWithSettings,
  getNearestOpenPoint,
  getRoundSettingsError,
  type RoundPoint,
  type RoundSettings,
} from '../lib/round';
import { createWalkingRoundPoints } from '../lib/walk';
import {
  QuestionSelectionError,
  filterQuestions,
  getRoundCategories,
  selectQuestionsForRound,
} from '../lib/questionSelection';
import { useQuestions } from './QuestionContext';

export type GamePhase = 'idle' | 'locating' | 'review' | 'playing' | 'finished';
export type RoundEndReason = 'completed' | 'manual' | null;
export type StartStep = 'permission' | 'location' | 'questions';

const PERMISSION_TIMEOUT_MS = 60_000;
const LOCATION_TIMEOUT_MS = 15_000;

type GameState = {
  phase: GamePhase;
  origin: Coordinate | null;
  currentLocation: Coordinate | null;
  settings: RoundSettings;
  points: RoundPoint[];
  activePointId: string | null;
  selectedAnswerIndex: number | null;
  correctCount: number;
  error: string | null;
  isStarting: boolean;
  endReason: RoundEndReason;
  startStep: StartStep | null;
  /** Timestamp des Spielstarts (für die Gesamtzeit). */
  startedAt: number | null;
  /** Zurückgelegte Distanz in Metern während der laufenden Runde. */
  traveledDistanceMeters: number;
  /** Spielmodus: 'standard' oder 'continuous' (fortlaufende Fragen alle x Meter). */
  gameMode: 'standard' | 'continuous';
  /** Abstand in Metern für fortlaufende Fragen (nur im continuous Modus). */
  continuousDistanceMeters: number;
  /** Distanz bei der der nächste Punkt im continuous Modus entsteht. */
  nextContinuousPointAt: number;
};

type GameContextValue = GameState & {
  startRound: (settings: RoundSettings, originOverride?: Coordinate) => Promise<boolean>;
  endRound: () => void;
  updateLocation: (coordinate: Coordinate, accuracy?: number | null) => void;
  answerQuestion: (answerIndex: number) => void;
  closeQuestion: () => void;
  reportLocationError: (message: string) => void;
  clearError: () => void;
  /** Verschiebt einen Punkt in der Vorschau (ohne erneute Online-Prüfung). */
  movePoint: (pointId: string, coordinate: Coordinate) => void;
  /** Bestätigt die Vorschau und startet das Spiel. */
  confirmReview: () => void;
  /** Bricht die Vorschau ab und beendet den Rundenstart. */
  cancelReview: () => void;
  /** Startet ein Spaziergeh-Quiz entlang einer selbst markierten Wegstrecke. */
  startWalkRound: (input: {
    waypoints: Coordinate[];
    pointCount: number;
    questionRadiusMeters: number;
  }) => Promise<boolean>;
  /** Startet ein fortlaufendes Quiz: neue Frage alle x Meter, Ende manuell. */
  startContinuousRound: (input: {
    distanceMeters: number;
    questionRadiusMeters: number;
  }) => Promise<boolean>;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
};

const initialState: GameState = {
  phase: 'idle',
  origin: null,
  currentLocation: null,
  settings: DEFAULT_ROUND_SETTINGS,
  points: [],
  activePointId: null,
  selectedAnswerIndex: null,
  correctCount: 0,
  error: null,
  isStarting: false,
  endReason: null,
  startStep: null,
  startedAt: null,
  traveledDistanceMeters: 0,
  gameMode: 'standard',
  continuousDistanceMeters: 100,
  nextContinuousPointAt: 100,
};

const GameContext = createContext<GameContextValue | undefined>(undefined);

const locationPermissionReason =
  'GeoQuiz verwendet deinen Standort, um deine Position auf der Karte anzuzeigen, nahe Zielpunkte zu finden und Distanzen zu berechnen. Die Daten bleiben nur auf diesem Gerät.';

function askForPermissionRationale(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Standort für GeoQuiz',
      locationPermissionReason,
      [
        {
          text: 'Abbrechen',
          style: 'cancel',
          onPress: () => resolve(false),
        },
        {
          text: 'Standort freigeben',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

async function requestLocationAccess(): Promise<boolean> {
  const currentPermission = await Location.getForegroundPermissionsAsync();
  if (currentPermission.granted) {
    return true;
  }

  const confirmed = await withTimeout(
    askForPermissionRationale(),
    PERMISSION_TIMEOUT_MS,
    'Die Standortfreigabe wurde nicht rechtzeitig bestätigt. Bitte versuche es erneut.',
  );
  if (!confirmed) {
    return false;
  }

  const requestedPermission = await withTimeout(
    Location.requestForegroundPermissionsAsync(),
    PERMISSION_TIMEOUT_MS,
    'Die Standortfreigabe wurde nicht rechtzeitig bestätigt. Bitte versuche es erneut.',
  );
  return requestedPermission.granted;
}

function locationErrorMessage(error: unknown): string {
  if (error instanceof TimeoutError) {
    return error.message;
  }
  if (error instanceof Error) {
    return 'Der Standort konnte nicht ermittelt werden. Bitte aktiviere die Ortungsdienste und versuche es erneut.';
  }
  return 'Der Standort konnte nicht ermittelt werden. Bitte versuche es erneut.';
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(initialState);
  const { questions, selectedCategories, questionLanguage, selectedDifficulties } = useQuestions();
  const [notificationsEnabled, setNotificationsEnabledState] = useState(false);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem('geoquiz-game-settings-v1')
      .then((raw) => {
        if (!active || !raw) {
          return;
        }
        try {
          const stored = JSON.parse(raw) as { notificationsEnabled?: boolean };
          if (typeof stored.notificationsEnabled === 'boolean') {
            setNotificationsEnabledState(stored.notificationsEnabled);
          }
        } catch {
          // Beschädigter lokaler Speicher verhindert den App-Start nicht.
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setNotificationsLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notificationsLoaded) {
      return;
    }
    void AsyncStorage.setItem(
      'geoquiz-game-settings-v1',
      JSON.stringify({ notificationsEnabled }),
    ).catch(() => undefined);
  }, [notificationsEnabled, notificationsLoaded]);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    if (enabled) {
      if (!notificationsSupported()) {
        Alert.alert(
          'Benachrichtigungen nicht verfügbar',
          'Lokale Benachrichtigungen werden in dieser Expo-Go-Version nicht unterstützt. Bitte verwende einen Development Build.',
        );
        return;
      }
      const granted = await ensureNotificationPermission();
      if (!granted) {
        Alert.alert(
          'Benachrichtigungen nicht erlaubt',
          'Ohne Benachrichtigungsberechtigung kann die Erinnerung bei Fragepunkten nicht aktiviert werden.',
        );
        return;
      }
    }
    setNotificationsEnabledState(enabled);
  }, []);

  const startRound = useCallback(
    async (settings: RoundSettings, originOverride?: Coordinate): Promise<boolean> => {
      const roundCategories = getRoundCategories(questions, {
        categories: selectedCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      });
      const roundSettings: RoundSettings = { ...settings };
      const availableQuestionCount = filterQuestions(questions, {
        categories: selectedCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      }).length;

      if (roundCategories.length === 0) {
        const message =
          'Für die ausgewählte Fragensprache sind keine Kategorien mit Fragen aktiv. Bitte wähle eine Sprache und Kategorie mit Fragen aus.';
        setState({ ...initialState, settings: roundSettings, error: message });
        Alert.alert('Runde nicht gestartet', message);
        return false;
      }

      const settingsError = getRoundSettingsError(roundSettings, availableQuestionCount);
      if (settingsError) {
        setState({ ...initialState, settings: roundSettings, error: settingsError });
        Alert.alert('Runde nicht gestartet', settingsError);
        return false;
      }

      let currentStep: StartStep = 'permission';
      setState({
        ...initialState,
        phase: 'locating',
        isStarting: true,
        settings: roundSettings,
        startStep: currentStep,
      });

      try {
        const granted = await requestLocationAccess();
        if (!granted && !originOverride) {
          const message =
            'Ohne Standortfreigabe kann GeoQuiz nicht starten. Erlaube die Standortnutzung und versuche es erneut.';
          setState({ ...initialState, settings: roundSettings, error: message });
          Alert.alert('Runde nicht gestartet', message);
          return false;
        }

        let currentPosition = originOverride ?? null;
        if (granted) {
          currentStep = 'location';
          setState((previous) => ({ ...previous, startStep: currentStep }));
          try {
            const position = await withTimeout(
              Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              }),
              LOCATION_TIMEOUT_MS,
              'Der Standort konnte nicht rechtzeitig ermittelt werden. Prüfe die Ortungsdienste und versuche es erneut.',
            );
            currentPosition = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            };
          } catch (error) {
            if (!originOverride) {
              throw error;
            }
            // Ein manuell gewählter Startpunkt darf auch ohne sofortigen GPS-Fix starten.
          }
        }

        if (!currentPosition) {
          const message = 'Es konnte kein Startpunkt ermittelt werden. Bitte versuche es erneut.';
          setState({ ...initialState, settings: roundSettings, error: message });
          Alert.alert('Runde nicht gestartet', message);
          return false;
        }

        const origin = originOverride ?? currentPosition;
        currentStep = 'questions';
        setState((previous) => ({ ...previous, startStep: currentStep }));
        const selectedQuestions = selectQuestionsForRound(questions, roundSettings.pointCount, {
          categories: roundCategories,
          language: questionLanguage,
          difficulties: selectedDifficulties,
        });
        const points = createRoundPointsWithSettings(origin, roundSettings, selectedQuestions);

        setState({
          ...initialState,
          phase: 'review',
          origin,
          currentLocation: origin,
          settings: roundSettings,
          points,
          activePointId: null,
          selectedAnswerIndex: null,
          correctCount: 0,
          startedAt: null,
          traveledDistanceMeters: 0,
          error: null,
          isStarting: false,
          endReason: null,
          startStep: null,
        });
        return true;
      } catch (error) {
        const message =
          error instanceof QuestionSelectionError
            ? error.message
            : currentStep === 'questions'
              ? 'Die Fragen konnten nicht ausgewählt werden. Bitte prüfe Fragen und Kategorien.'
              : locationErrorMessage(error);
        setState((previous) => ({
          ...previous,
          phase: 'idle',
          isStarting: false,
          startStep: null,
          error: message,
        }));
        Alert.alert('Runde nicht gestartet', message);
        return false;
      }
    },
    [questions, selectedCategories, questionLanguage, selectedDifficulties],
  );

  const endRound = useCallback(() => {
    setState((previous) => {
      if (previous.phase !== 'playing') {
        return previous;
      }
      return {
        ...previous,
        phase: 'finished',
        activePointId: null,
        selectedAnswerIndex: null,
        endReason: 'manual',
      };
    });
  }, []);

  const updateLocation = useCallback((coordinate: Coordinate, accuracy?: number | null) => {
    setState((previous) => {
      if (previous.phase !== 'playing') {
        return previous;
      }

      // Zurückgelegte Distanz aufsummieren; unrealistische GPS-Sprünge filtern.
      let traveledDistanceMeters = previous.traveledDistanceMeters;
      if (previous.currentLocation) {
        const step = haversine(previous.currentLocation, coordinate);
        if (step > 0 && step < 500) {
          traveledDistanceMeters += step;
        }
      }

      let withLocation = {
        ...previous,
        currentLocation: coordinate,
        traveledDistanceMeters,
        error: null,
      };

      // Im continuous Modus: neuen Punkt generieren wenn Distanz erreicht
      if (
        previous.gameMode === 'continuous' &&
        traveledDistanceMeters >= previous.nextContinuousPointAt &&
        previous.activePointId === null &&
        previous.selectedAnswerIndex === null
      ) {
        const roundCategories = getRoundCategories(questions, {
          categories: selectedCategories,
          language: questionLanguage,
          difficulties: selectedDifficulties,
        });
        if (roundCategories.length > 0) {
          try {
            const selectedQuestions = selectQuestionsForRound(questions, 1, {
              categories: roundCategories,
              language: questionLanguage,
              difficulties: selectedDifficulties,
            });
            const newPoint: RoundPoint = {
              id: `point-${previous.points.length + 1}`,
              coordinate,
              question: selectedQuestions[0],
              answered: false,
              selectedAnswerIndex: null,
              isCorrect: null,
            };
            withLocation = {
              ...withLocation,
              points: [...previous.points, newPoint],
              nextContinuousPointAt: previous.nextContinuousPointAt + previous.continuousDistanceMeters,
            };
          } catch {
            // Fehler beim Auswählen einer Frage ignorieren
          }
        }
      }

      if (previous.activePointId !== null || previous.selectedAnswerIndex !== null) {
        return withLocation;
      }

      const nearest = getNearestOpenPoint(withLocation.points, coordinate);
      const questionRadius = previous.settings.questionRadiusMeters;
      const isAccurateEnough =
        accuracy === null || accuracy === undefined || accuracy <= questionRadius;
      if (nearest && nearest.distance <= questionRadius && isAccurateEnough) {
        return { ...withLocation, activePointId: nearest.point.id };
      }
      return withLocation;
    });
  }, [questions, selectedCategories, questionLanguage, selectedDifficulties]);

  const answerQuestion = useCallback((answerIndex: number) => {
    setState((previous) => {
      if (
        previous.activePointId === null ||
        previous.selectedAnswerIndex !== null ||
        answerIndex < 0 ||
        answerIndex > 3
      ) {
        return previous;
      }

      const activePoint = previous.points.find((point) => point.id === previous.activePointId);
      if (!activePoint || activePoint.answered) {
        return previous;
      }

      const isCorrect = answerIndex === activePoint.question.correctIndex;
      return {
        ...previous,
        selectedAnswerIndex: answerIndex,
        correctCount: previous.correctCount + (isCorrect ? 1 : 0),
        points: previous.points.map((point) =>
          point.id === activePoint.id
            ? {
                ...point,
                answered: true,
                selectedAnswerIndex: answerIndex,
                isCorrect,
              }
            : point,
        ),
      };
    });
  }, []);

  const closeQuestion = useCallback(() => {
    setState((previous) => {
      if (previous.selectedAnswerIndex === null) {
        return previous;
      }
      // Im continuous Modus endet das Spiel nie automatisch
      const allAnswered =
        previous.gameMode !== 'continuous' &&
        previous.points.length > 0 &&
        previous.points.every((point) => point.answered);
      return {
        ...previous,
        activePointId: null,
        selectedAnswerIndex: null,
        phase: allAnswered ? 'finished' : 'playing',
        endReason: allAnswered ? 'completed' : previous.endReason,
      };
    });
  }, []);

  const reportLocationError = useCallback((message: string) => {
    setState((previous) => ({ ...previous, error: message }));
  }, []);

  const clearError = useCallback(() => {
    setState((previous) => ({ ...previous, error: null }));
  }, []);

  const movePoint = useCallback((pointId: string, coordinate: Coordinate) => {
    setState((previous) => {
      if (previous.phase !== 'review') {
        return previous;
      }
      return {
        ...previous,
        points: previous.points.map((point) =>
          point.id === pointId ? { ...point, coordinate } : point,
        ),
      };
    });
  }, []);

  const confirmReview = useCallback(() => {
    setState((previous) =>
      previous.phase === 'review'
        ? { ...previous, phase: 'playing', startedAt: Date.now(), traveledDistanceMeters: 0 }
        : previous,
    );
  }, []);

  const cancelReview = useCallback(() => {
    setState((previous) =>
      previous.phase === 'review'
        ? { ...initialState, settings: previous.settings }
        : previous,
    );
  }, []);

  const startWalkRound = useCallback(
    async (input: {
      waypoints: Coordinate[];
      pointCount: number;
      questionRadiusMeters: number;
    }): Promise<boolean> => {
      const { waypoints, pointCount, questionRadiusMeters } = input;
      const origin = waypoints[0] ?? null;
      if (!origin || waypoints.length < 2) {
        Alert.alert('Strecke zu kurz', 'Bitte setze mindestens zwei Wegpunkte auf der Karte.');
        return false;
      }

      const roundCategories = getRoundCategories(questions, {
        categories: selectedCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      });
      const maxDistance = Math.max(...waypoints.map((point) => haversine(origin, point)));
      const roundSettings: RoundSettings = {
        radiusMeters: Math.min(
          MAX_ROUND_RADIUS_METERS,
          Math.max(MIN_ROUND_RADIUS_METERS, maxDistance + questionRadiusMeters + QUESTION_RADIUS_BUFFER_METERS),
        ),
        pointCount,
        questionRadiusMeters,
      };
      const availableQuestionCount = filterQuestions(questions, {
        categories: selectedCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      }).length;

      if (roundCategories.length === 0) {
        Alert.alert(
          'Runde nicht gestartet',
          'Für die ausgewählte Fragensprache sind keine Kategorien mit Fragen aktiv.',
        );
        return false;
      }
      const settingsError = getRoundSettingsError(roundSettings, availableQuestionCount);
      if (settingsError) {
        Alert.alert('Runde nicht gestartet', settingsError);
        return false;
      }

      let currentPosition = origin;
      const granted = await requestLocationAccess();
      if (granted) {
        try {
          const position = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            LOCATION_TIMEOUT_MS,
            'Der Standort konnte nicht rechtzeitig ermittelt werden.',
          );
          currentPosition = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
        } catch {
          // Der Startpunkt der Strecke bleibt als Ausgangspunkt erhalten.
        }
      }

      const selectedQuestions = selectQuestionsForRound(questions, pointCount, {
        categories: roundCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      });
      const points = createWalkingRoundPoints(waypoints, roundSettings, selectedQuestions);

      setState({
        ...initialState,
        phase: 'review',
        origin,
        currentLocation: currentPosition,
        settings: roundSettings,
        points,
      });
      return true;
    },
    [questions, selectedCategories, questionLanguage, selectedDifficulties],
  );

  const startContinuousRound = useCallback(
    async (input: {
      distanceMeters: number;
      questionRadiusMeters: number;
    }): Promise<boolean> => {
      const { distanceMeters, questionRadiusMeters } = input;
      if (!Number.isFinite(distanceMeters) || distanceMeters < 10) {
        Alert.alert('Ungültiger Abstand', 'Der Abstand muss mindestens 10 Meter betragen.');
        return false;
      }

      const roundCategories = getRoundCategories(questions, {
        categories: selectedCategories,
        language: questionLanguage,
        difficulties: selectedDifficulties,
      });
      if (roundCategories.length === 0) {
        Alert.alert(
          'Runde nicht gestartet',
          'Für die ausgewählte Fragensprache sind keine Kategorien mit Fragen aktiv.',
        );
        return false;
      }

      const granted = await requestLocationAccess();
      if (!granted) {
        Alert.alert(
          'Standort erforderlich',
          'Ohne Standortfreigabe kann das fortlaufende Quiz nicht starten.',
        );
        return false;
      }

      try {
        const position = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
          LOCATION_TIMEOUT_MS,
          'Der Standort konnte nicht ermittelt werden.',
        );
        const origin: Coordinate = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        // Erste Frage direkt am Startpunkt
        const selectedQuestions = selectQuestionsForRound(questions, 1, {
          categories: roundCategories,
          language: questionLanguage,
          difficulties: selectedDifficulties,
        });
        const firstPoint: RoundPoint = {
          id: 'point-1',
          coordinate: origin,
          question: selectedQuestions[0],
          answered: false,
          selectedAnswerIndex: null,
          isCorrect: null,
        };

        const roundSettings: RoundSettings = {
          radiusMeters: 5000, // Groß genug für die Karte
          pointCount: 1,
          questionRadiusMeters,
        };

        setState({
          ...initialState,
          phase: 'playing',
          origin,
          currentLocation: origin,
          settings: roundSettings,
          points: [firstPoint],
          gameMode: 'continuous',
          continuousDistanceMeters: distanceMeters,
          nextContinuousPointAt: distanceMeters,
          startedAt: Date.now(),
          traveledDistanceMeters: 0,
        });
        return true;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Der Standort konnte nicht ermittelt werden.';
        Alert.alert('Runde nicht gestartet', message);
        return false;
      }
    },
    [questions, selectedCategories, questionLanguage, selectedDifficulties],
  );

  const value = useMemo<GameContextValue>(
    () => ({
      ...state,
      startRound,
      endRound,
      updateLocation,
      answerQuestion,
      closeQuestion,
      reportLocationError,
      clearError,
      movePoint,
      confirmReview,
      cancelReview,
      startWalkRound,
      startContinuousRound,
      notificationsEnabled,
      setNotificationsEnabled,
    }),
    [
      state,
      startRound,
      endRound,
      updateLocation,
      answerQuestion,
      closeQuestion,
      reportLocationError,
      clearError,
      movePoint,
      confirmReview,
      cancelReview,
      startWalkRound,
      startContinuousRound,
      notificationsEnabled,
      setNotificationsEnabled,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame muss innerhalb von GameProvider verwendet werden.');
  }
  return context;
}
