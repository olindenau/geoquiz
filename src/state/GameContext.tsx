import * as Location from 'expo-location';
import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { Alert } from 'react-native';

import type { Coordinate } from '../lib/haversine';
import {
  DEFAULT_ROUND_SETTINGS,
  createRoundPointsWithSettings,
  getNearestOpenPoint,
  getRoundSettingsError,
  type RoundPoint,
  type RoundSettings,
} from '../lib/round';

export type GamePhase = 'idle' | 'locating' | 'playing' | 'finished';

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
};

type GameContextValue = GameState & {
  startRound: (settings: RoundSettings) => Promise<boolean>;
  updateLocation: (coordinate: Coordinate, accuracy?: number | null) => void;
  answerQuestion: (answerIndex: number) => void;
  closeQuestion: () => void;
  reportLocationError: (message: string) => void;
  clearError: () => void;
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

  const confirmed = await askForPermissionRationale();
  if (!confirmed) {
    return false;
  }

  const requestedPermission = await Location.requestForegroundPermissionsAsync();
  return requestedPermission.granted;
}

function locationErrorMessage(error: unknown): string {
  // Der technische Fehler wird nicht an Kinder oder Spieler weitergereicht.
  if (error instanceof Error) {
    return 'Der Standort konnte nicht ermittelt werden. Bitte aktiviere die Ortungsdienste und versuche es erneut.';
  }
  return 'Der Standort konnte nicht ermittelt werden. Bitte versuche es erneut.';
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(initialState);

  const startRound = useCallback(async (settings: RoundSettings): Promise<boolean> => {
    const settingsError = getRoundSettingsError(settings);
    if (settingsError) {
      setState({ ...initialState, error: settingsError });
      return false;
    }

    setState({ ...initialState, phase: 'locating', isStarting: true, settings });

    try {
      const granted = await requestLocationAccess();
      if (!granted) {
        setState({
          ...initialState,
          settings,
          error:
            'Ohne Standortfreigabe kann GeoQuiz nicht starten. Erlaube die Standortnutzung und versuche es erneut.',
        });
        return false;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const origin: Coordinate = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      const points = createRoundPointsWithSettings(origin, settings);

      setState({
        phase: 'playing',
        origin,
        currentLocation: origin,
        settings,
        points,
        activePointId: null,
        selectedAnswerIndex: null,
        correctCount: 0,
        error: null,
        isStarting: false,
      });
      return true;
    } catch (error) {
      setState((previous) => ({
        ...previous,
        phase: 'idle',
        isStarting: false,
        error: locationErrorMessage(error),
      }));
      return false;
    }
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
      };
    });
  }, []);

  const reportLocationError = useCallback((message: string) => {
    setState((previous) => ({ ...previous, error: message }));
  }, []);

  const clearError = useCallback(() => {
    setState((previous) => ({ ...previous, error: null }));
  }, []);

  const value = useMemo<GameContextValue>(
    () => ({
      ...state,
      startRound,
      updateLocation,
      answerQuestion,
      closeQuestion,
      reportLocationError,
      clearError,
    }),
    [state, startRound, updateLocation, answerQuestion, closeQuestion, reportLocationError, clearError],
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

