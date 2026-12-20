import * as Location from 'expo-location';
import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';

import { TimeoutError, withTimeout } from '../lib/async';
import type { Coordinate } from '../lib/haversine';
import {
  GeoValidationError,
  createGeoValidatedRoundPoints,
  type WaterPointRequest,
} from '../lib/geoValidation';
import {
  DEFAULT_ROUND_SETTINGS,
  getNearestOpenPoint,
  getRoundSettingsError,
  type RoundPoint,
  type RoundSettings,
} from '../lib/round';
import {
  QuestionSelectionError,
  filterQuestions,
  getRoundCategories,
  selectQuestionsForRound,
} from '../lib/questionSelection';
import { useQuestions } from './QuestionContext';

export type GamePhase = 'idle' | 'locating' | 'review' | 'playing' | 'finished';
export type RoundEndReason = 'completed' | 'manual' | null;
export type StartStep = 'permission' | 'location' | 'questions' | 'geocheck';

const PERMISSION_TIMEOUT_MS = 60_000;
const LOCATION_TIMEOUT_MS = 15_000;

/** Ein Wasserpunkt wartet auf eine manuelle Platzierung durch den Spieler. */
export type WaterPlacementRequest = WaterPointRequest & {
  requestId: number;
  origin: Coordinate;
  radiusMeters: number;
};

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
  waterRequest: WaterPlacementRequest | null;
};

type GameContextValue = GameState & {
  startRound: (settings: RoundSettings, originOverride?: Coordinate) => Promise<boolean>;
  endRound: () => void;
  updateLocation: (coordinate: Coordinate, accuracy?: number | null) => void;
  answerQuestion: (answerIndex: number) => void;
  closeQuestion: () => void;
  reportLocationError: (message: string) => void;
  clearError: () => void;
  /** Manuell platzierten Ersatz für einen Wasserpunkt übermitteln. */
  submitWaterPoint: (coordinate: Coordinate) => void;
  /** Manuelle Platzierung abbrechen; der Rundenstart wird mit einer Meldung beendet. */
  cancelWaterPlacement: () => void;
  /** Verschiebt einen Punkt in der Vorschau (ohne erneute Online-Prüfung). */
  movePoint: (pointId: string, coordinate: Coordinate) => void;
  /** Bestätigt die Vorschau und startet das Spiel. */
  confirmReview: () => void;
  /** Bricht die Vorschau ab und beendet den Rundenstart. */
  cancelReview: () => void;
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
  waterRequest: null,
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
  const { questions, selectedCategories, questionLanguage } = useQuestions();
  const waterResolverRef = useRef<{
    resolve: (coordinate: Coordinate) => void;
    reject: (error: Error) => void;
  } | null>(null);
  const waterRequestIdRef = useRef(0);

  const startRound = useCallback(
    async (settings: RoundSettings, originOverride?: Coordinate): Promise<boolean> => {
      const roundCategories = getRoundCategories(questions, {
        categories: selectedCategories,
        language: questionLanguage,
      });
      const roundSettings: RoundSettings = { ...settings };
      const availableQuestionCount = filterQuestions(questions, {
        categories: selectedCategories,
        language: questionLanguage,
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
        });

        currentStep = 'geocheck';
        setState((previous) => ({ ...previous, startStep: currentStep }));
        // Keine starre Gesamtfrist: Jede Nominatim-Anfrage hat selbst ein
        // Timeout, und bei einem Wasserpunkt pausiert die Prüfung auf die
        // manuelle Platzierung durch den Spieler.
        const points = await createGeoValidatedRoundPoints(
          origin,
          roundSettings,
          selectedQuestions,
          Math.random,
          fetch,
          undefined,
          (request) =>
            new Promise<Coordinate>((resolve, reject) => {
              waterRequestIdRef.current += 1;
              waterResolverRef.current = { resolve, reject };
              setState((previous) => ({
                ...previous,
                waterRequest: {
                  ...request,
                  requestId: waterRequestIdRef.current,
                  origin,
                  radiusMeters: roundSettings.radiusMeters,
                },
              }));
            }),
        );

        setState({
          phase: 'review',
          origin,
          currentLocation: origin,
          settings: roundSettings,
          points,
          activePointId: null,
          selectedAnswerIndex: null,
          correctCount: 0,
          error: null,
          isStarting: false,
          endReason: null,
          startStep: null,
          waterRequest: null,
        });
        return true;
      } catch (error) {
        waterResolverRef.current = null;
        const message =
          error instanceof QuestionSelectionError ||
          error instanceof GeoValidationError ||
          error instanceof TimeoutError
            ? error.message
            : currentStep === 'geocheck'
              ? 'Die Fragepunkte konnten nicht vorbereitet werden. Bitte prüfe die Internetverbindung und versuche es erneut.'
              : currentStep === 'questions'
                ? 'Die Fragen konnten nicht ausgewählt werden. Bitte prüfe Fragen und Kategorien.'
                : locationErrorMessage(error);
        setState((previous) => ({
          ...previous,
          phase: 'idle',
          isStarting: false,
          startStep: null,
          waterRequest: null,
          error: message,
        }));
        Alert.alert('Runde nicht gestartet', message);
        return false;
      }
    },
    [questions, selectedCategories, questionLanguage],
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

      const withLocation = { ...previous, currentLocation: coordinate, error: null };
      if (previous.activePointId !== null || previous.selectedAnswerIndex !== null) {
        return withLocation;
      }

      const nearest = getNearestOpenPoint(previous.points, coordinate);
      const questionRadius = previous.settings.questionRadiusMeters;
      const isAccurateEnough =
        accuracy === null || accuracy === undefined || accuracy <= questionRadius;
      if (nearest && nearest.distance <= questionRadius && isAccurateEnough) {
        return { ...withLocation, activePointId: nearest.point.id };
      }
      return withLocation;
    });
  }, []);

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
      const allAnswered =
        previous.points.length > 0 && previous.points.every((point) => point.answered);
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

  const submitWaterPoint = useCallback((coordinate: Coordinate) => {
    const resolver = waterResolverRef.current;
    waterResolverRef.current = null;
    setState((previous) => ({ ...previous, waterRequest: null }));
    resolver?.resolve(coordinate);
  }, []);

  const cancelWaterPlacement = useCallback(() => {
    const resolver = waterResolverRef.current;
    waterResolverRef.current = null;
    setState((previous) => ({ ...previous, waterRequest: null }));
    resolver?.reject(
      new GeoValidationError(
        'Die manuelle Platzierung des Wasserpunkts wurde abgebrochen. Der Rundenstart wurde beendet.',
      ),
    );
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
      previous.phase === 'review' ? { ...previous, phase: 'playing' } : previous,
    );
  }, []);

  const cancelReview = useCallback(() => {
    setState((previous) =>
      previous.phase === 'review'
        ? { ...initialState, settings: previous.settings }
        : previous,
    );
  }, []);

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
      submitWaterPoint,
      cancelWaterPlacement,
      movePoint,
      confirmReview,
      cancelReview,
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
      submitWaterPoint,
      cancelWaterPlacement,
      movePoint,
      confirmReview,
      cancelReview,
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
