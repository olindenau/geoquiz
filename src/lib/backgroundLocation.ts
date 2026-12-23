import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Vibration } from 'react-native';

import { sendQuestionReachedNotification } from './notifications';

export const BACKGROUND_GEOFENCE_TASK = 'geoquiz-background-geofence';
const ACTIVE_ROUND_KEY = 'geoquiz-active-round-v1';

// Android limitiert Geofences pro App (typisch: 100). Wir setzen nur die
// nächsten offenen Punkte als Geofences.
const MAX_GEOFENCES = 50;

export type BackgroundRoundPoint = {
  id: string;
  coordinate: { latitude: number; longitude: number };
  answered: boolean;
};

export type ActiveBackgroundRound = {
  points: BackgroundRoundPoint[];
  questionRadiusMeters: number;
};

if (!TaskManager.isTaskDefined(BACKGROUND_GEOFENCE_TASK)) {
  TaskManager.defineTask(BACKGROUND_GEOFENCE_TASK, async ({ data, error }) => {
    if (error || !data) {
      return;
    }
    const { eventType, region } = data as {
      eventType?: number;
      region?: {
        identifier: string;
        latitude: number;
        longitude: number;
        radius: number;
      };
    };
    // eventType: 0 = Enter, 1 = Exit, 2 = Dwell
    if (eventType !== 0 || !region) {
      return;
    }
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_ROUND_KEY);
      if (!raw) {
        return;
      }
      const round = JSON.parse(raw) as ActiveBackgroundRound;
      const point = round.points.find(
        (p) => p.id === region.identifier && !p.answered,
      );
      if (point) {
        Vibration.vibrate();
        await sendQuestionReachedNotification();
      }
    } catch {
      // Fehler im Hintergrund dürfen den Task nicht zum Absturz bringen.
    }
  });
}

/** Erstellt Geofence-Regionen für die nächsten offenen Punkte. */
async function setupGeofences(round: ActiveBackgroundRound): Promise<void> {
  const openPoints = round.points
    .filter((p) => !p.answered)
    .slice(0, MAX_GEOFENCES);

  const regions = openPoints.map((point) => ({
    identifier: point.id,
    latitude: point.coordinate.latitude,
    longitude: point.coordinate.longitude,
    radius: round.questionRadiusMeters,
    notifyOnEnter: true,
    notifyOnExit: false,
    notifyOnDwell: false,
  }));

  if (regions.length === 0) {
    return;
  }

  await Location.startGeofencingAsync(BACKGROUND_GEOFENCE_TASK, regions);
}

/** Speichert die Runde und startet die Hintergrund-Geofences. */
export async function startBackgroundRound(round: ActiveBackgroundRound): Promise<boolean> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
  let { status } = await Location.getBackgroundPermissionsAsync();
  if (status !== 'granted') {
    const requested = await Location.requestBackgroundPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return false;
  }
  await setupGeofences(round);
  return true;
}

/** Hält die gespeicherte Runde (insb. beantwortete Punkte) aktuell.
 *  Aktualisiert auch die Geofences, damit beantwortete Punkte entfernt werden. */
export async function updateBackgroundRound(round: ActiveBackgroundRound): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
  // Geofences neu setzen (entfernt beantwortete Punkte)
  try {
    await Location.stopGeofencingAsync(BACKGROUND_GEOFENCE_TASK);
  } catch {
    // Keine aktiven Geofences
  }
  await setupGeofences(round);
}

/** Stoppt die Hintergrund-Geofences und entfernt die gespeicherte Runde. */
export async function stopBackgroundRound(): Promise<void> {
  try {
    await Location.stopGeofencingAsync(BACKGROUND_GEOFENCE_TASK);
  } catch {
    // Keine aktiven Geofences – nichts zu tun.
  }
  await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
}
