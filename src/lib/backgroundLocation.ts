import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Vibration } from 'react-native';

import { haversine, type Coordinate } from './haversine';
import { sendQuestionReachedNotification } from './notifications';

export const BACKGROUND_LOCATION_TASK = 'geoquiz-background-location';
const ACTIVE_ROUND_KEY = 'geoquiz-active-round-v1';

export type BackgroundRoundPoint = {
  id: string;
  coordinate: Coordinate;
  answered: boolean;
};

export type ActiveBackgroundRound = {
  points: BackgroundRoundPoint[];
  questionRadiusMeters: number;
};

if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) {
      return;
    }
    const { locations } = data as { locations?: Location.LocationObject[] };
    const location = locations?.[0];
    if (!location) {
      return;
    }
    const coordinate: Coordinate = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_ROUND_KEY);
      if (!raw) {
        return;
      }
      const round = JSON.parse(raw) as ActiveBackgroundRound;
      const nearest = round.points
        .filter((point) => !point.answered)
        .map((point) => ({ point, distance: haversine(coordinate, point.coordinate) }))
        .sort((a, b) => a.distance - b.distance)[0];
      if (nearest && nearest.distance <= round.questionRadiusMeters) {
        Vibration.vibrate();
        // Nur Notification senden wenn App im Hintergrund ist.
        // Im Vordergrund sendet game.tsx die Notification.
        if (AppState.currentState !== 'active') {
          await sendQuestionReachedNotification();
        }
      }
    } catch {
      // Fehler im Hintergrund dürfen den Task nicht zum Absturz bringen.
    }
  });
}

/** Speichert die Runde und startet die Hintergrund-Standortupdates.
 *  Läuft als Foreground-Service auf Android (mit Notification). */
export async function startBackgroundRound(round: ActiveBackgroundRound): Promise<boolean> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));

  // Foreground-Permission zuerst
  let { status: fgStatus } = await Location.getForegroundPermissionsAsync();
  if (fgStatus !== 'granted') {
    const requested = await Location.requestForegroundPermissionsAsync();
    fgStatus = requested.status;
  }
  if (fgStatus !== 'granted') {
    return false;
  }

  // Dann Background-Permission
  let { status } = await Location.getBackgroundPermissionsAsync();
  if (status !== 'granted') {
    const requested = await Location.requestBackgroundPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return false;
  }

  // Startet Location-Updates als Foreground-Service auf Android
  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 3000,
    distanceInterval: 2,
  });
  return true;
}

/** Hält die gespeicherte Runde (insb. beantwortete Punkte) aktuell. */
export async function updateBackgroundRound(round: ActiveBackgroundRound): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
}

/** Stoppt die Hintergrundupdates und entfernt die gespeicherte Runde. */
export async function stopBackgroundRound(): Promise<void> {
  try {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  } catch {
    // Keine aktiven Updates – nichts zu tun.
  }
  await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
}
