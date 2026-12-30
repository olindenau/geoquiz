import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Location,
  LocationUpdatesHandle,
  defineLocationTask,
  LocationProfile,
} from 'expo-location/next';
import { AppState, Vibration } from 'react-native';

import { haversine, type Coordinate } from './haversine';

export const BACKGROUND_LOCATION_TASK = 'geoquiz-background-location';
const ACTIVE_ROUND_KEY = 'geoquiz-active-round-v1';
const LOG_KEY = 'geoquiz-background-log-v1';
const NOTIFIED_POINTS_KEY = 'geoquiz-notified-points-v1';
const MAX_LOG_ENTRIES = 100;

export type BackgroundRoundPoint = {
  id: string;
  coordinate: Coordinate;
  answered: boolean;
};

export type ActiveBackgroundRound = {
  points: BackgroundRoundPoint[];
  questionRadiusMeters: number;
};

/** Speichert einen Log-Eintrag für die Diagnose. */
export async function appendLog(message: string): Promise<void> {
  try {
    const timestamp = new Date().toISOString();
    const entry = `${timestamp} [${AppState.currentState}] ${message}`;
    const raw = await AsyncStorage.getItem(LOG_KEY);
    const logs: string[] = raw ? JSON.parse(raw) : [];
    logs.push(entry);
    if (logs.length > MAX_LOG_ENTRIES) {
      logs.splice(0, logs.length - MAX_LOG_ENTRIES);
    }
    await AsyncStorage.setItem(LOG_KEY, JSON.stringify(logs));
  } catch {
    // Logging darf die App nicht stören.
  }
}

/** Liest die gespeicherten Logs aus. */
export async function readLogs(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Löscht die gespeicherten Logs. */
export async function clearLogs(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LOG_KEY);
  } catch {
    // Ignorieren.
  }
}

/** Liest die IDs der bereits benachrichtigten Punkte. */
async function getNotifiedPointIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFIED_POINTS_KEY);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    return new Set(ids);
  } catch {
    return new Set();
  }
}

/** Markiert einen Punkt als benachrichtigt. */
async function markPointNotified(pointId: string): Promise<void> {
  try {
    const notified = await getNotifiedPointIds();
    notified.add(pointId);
    await AsyncStorage.setItem(NOTIFIED_POINTS_KEY, JSON.stringify([...notified]));
  } catch {
    // Ignorieren.
  }
}

/** Löscht die Liste der benachrichtigten Punkte (beim neuen Spiel). */
export async function clearNotifiedPoints(): Promise<void> {
  try {
    await AsyncStorage.removeItem(NOTIFIED_POINTS_KEY);
  } catch {
    // Ignorieren.
  }
}

// Handle für Location-Updates (wird bei startBackgroundRound initialisiert)
let locationHandle: LocationUpdatesHandle | null = null;

// Definiert den Location-Task mit Callbacks (muss im global scope sein)
defineLocationTask({
  taskName: BACKGROUND_LOCATION_TASK,
  onPosition: async (position) => {
    const coordinate: Coordinate = {
      latitude: position.coordinates.latitude,
      longitude: position.coordinates.longitude,
    };
    await appendLog(
      `Location-Update: ${coordinate.latitude.toFixed(5)}, ${coordinate.longitude.toFixed(5)}`,
    );
    try {
      const raw = await AsyncStorage.getItem(ACTIVE_ROUND_KEY);
      if (!raw) {
        await appendLog('Keine aktive Runde gefunden.');
        return;
      }
      const round = JSON.parse(raw) as ActiveBackgroundRound;
      const nearest = round.points
        .filter((point) => !point.answered)
        .map((point) => ({ point, distance: haversine(coordinate, point.coordinate) }))
        .sort((a, b) => a.distance - b.distance)[0];
      if (nearest) {
        await appendLog(
          `Nächster Punkt: ${nearest.point.id}, Distanz: ${nearest.distance.toFixed(1)}m`,
        );
      }
      if (nearest && nearest.distance <= round.questionRadiusMeters) {
        const notified = await getNotifiedPointIds();
        if (notified.has(nearest.point.id)) {
          await appendLog(
            `Punkt ${nearest.point.id} bereits benachrichtigt, überspringe.`,
          );
          return;
        }
        await appendLog('Fragepunkt erreicht! Vibriere...');
        Vibration.vibrate();
        await markPointNotified(nearest.point.id);
        await appendLog(`Punkt ${nearest.point.id} als benachrichtigt markiert.`);
      }
    } catch (logError) {
      await appendLog(
        `Fehler im Task: ${logError instanceof Error ? logError.message : 'unbekannt'}`,
      );
    }
  },
  onError: (error) => {
    void appendLog(`Task-Fehler: ${error.message}`);
  },
});

/** Speichert die Runde und startet die Hintergrund-Standortupdates.
 *  Verwendet expo-location/next mit ensureBackgroundSessionStarted für
 *  zuverlässigen Foreground-Service im Hintergrund. */
export async function startBackgroundRound(round: ActiveBackgroundRound): Promise<boolean> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
  await clearNotifiedPoints();
  await appendLog('startBackgroundRound aufgerufen (expo-location/next).');

  try {
    // Foreground-Permission
    const fgResult = await Location.requestForegroundPermissions();
    await appendLog(`Foreground-Permission: ${fgResult.granted ? 'granted' : 'denied'}`);
    if (!fgResult.granted) {
      await appendLog('FEHLER: Foreground-Permission nicht erteilt!');
      return false;
    }

    // Background-Permission
    const bgResult = await Location.requestBackgroundPermissions();
    await appendLog(`Background-Permission: ${bgResult.granted ? 'granted' : 'denied'}`);
    if (!bgResult.granted) {
      await appendLog('FEHLER: Background-Permission nicht erteilt!');
      return false;
    }

    // Notification-Permission (für Foreground-Service)
    const notifResult = await Location.requestNotificationPermissions();
    await appendLog(`Notification-Permission: ${notifResult.granted ? 'granted' : 'denied'}`);

    // Background-Session mit Foreground-Service starten
    await Location.ensureBackgroundSessionStarted({
      notificationTitle: 'GeoQuiz läuft im Hintergrund',
      notificationBody: 'GeoQuiz verfolgt deinen Standort für Fragepunkte.',
    });
    await appendLog('Background-Session gestartet (Foreground-Service).');

    // Location-Updates Handle erstellen und starten
    locationHandle = new LocationUpdatesHandle(BACKGROUND_LOCATION_TASK);
    locationHandle.withProfile(LocationProfile.FITNESS);
    await locationHandle.start();
    await appendLog('Location-Updates gestartet (FITNESS profile).');
    return true;
  } catch (error) {
    await appendLog(
      `FEHLER beim Starten: ${error instanceof Error ? error.message : 'unbekannt'}`,
    );
    return false;
  }
}

/** Hält die gespeicherte Runde (insb. beantwortete Punkte) aktuell. */
export async function updateBackgroundRound(round: ActiveBackgroundRound): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
}

/** Stoppt die Hintergrundupdates und entfernt die gespeicherte Runde. */
export async function stopBackgroundRound(): Promise<void> {
  await appendLog('stopBackgroundRound aufgerufen.');
  try {
    if (locationHandle) {
      await locationHandle.stop();
      locationHandle = null;
    }
    await Location.stopBackgroundSession();
  } catch {
    // Keine aktiven Updates – nichts zu tun.
  }
  await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
}
