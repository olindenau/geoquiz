import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Location,
  LocationAccuracy,
  LocationProfile,
  LocationScope,
  LocationUpdatesHandle,
  defineLocationTask,
} from 'expo-location/next';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform, Vibration } from 'react-native';

import { haversine, type Coordinate } from './haversine';
import { extractCoordinate } from './locationPayload';
import { ensureNotificationPermission, sendQuestionReachedNotification } from './notifications';

export const BACKGROUND_LOCATION_TASK = 'geoquiz-background-location-v2';
const LEGACY_BACKGROUND_LOCATION_TASK = 'geoquiz-background-location';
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
  /** Optional, damit auch bereits gespeicherte Runden weitergelesen werden können. */
  notificationsEnabled?: boolean;
  /** Unterscheidet Punkt-IDs zwischen verschiedenen Runden. */
  roundId?: string;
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

/** Entfernt eine noch registrierte Task-Registrierung der alten Location-API. */
async function unregisterLegacyTask(): Promise<void> {
  try {
    await TaskManager.unregisterTaskAsync(LEGACY_BACKGROUND_LOCATION_TASK);
    await appendLog('Legacy-Location-Task entfernt.');
  } catch {
    // Eine alte Registrierung ist nicht vorhanden.
  }
}

// Handle für Location-Updates. Ein Handle bleibt auch dann wiederverwendbar,
// wenn die System-Registrierung bereits aus einem früheren App-Start stammt.
let locationHandle: LocationUpdatesHandle | null = null;
let locationStartQueue: Promise<void> = Promise.resolve();
let positionQueue: Promise<void> = Promise.resolve();

function getLocationHandle(): LocationUpdatesHandle {
  if (!locationHandle) {
    locationHandle = new LocationUpdatesHandle(BACKGROUND_LOCATION_TASK);
  }
  return locationHandle;
}

async function processPosition(position: unknown): Promise<void> {
  const coordinate = extractCoordinate(position);
  if (!coordinate) {
    await appendLog(`Ungültiges Location-Payload: ${JSON.stringify(position)}`);
    return;
  }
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
    if (!nearest || nearest.distance > round.questionRadiusMeters) {
      return;
    }

    const notified = await getNotifiedPointIds();
    if (notified.has(nearest.point.id)) {
      await appendLog(`Punkt ${nearest.point.id} bereits benachrichtigt, überspringe.`);
      return;
    }

    await appendLog('Fragepunkt erreicht! Vibriere und benachrichtige...');
    Vibration.vibrate();
    // Erst markieren, dann auslösen: Gleichzeitige GPS-Updates können so nicht
    // denselben Punkt noch einmal auslösen.
    await markPointNotified(nearest.point.id);
    if (round.notificationsEnabled === false) {
      await appendLog(`Notification für Punkt ${nearest.point.id} ist deaktiviert.`);
      return;
    }
    const sent = await sendQuestionReachedNotification(
      nearest.point.id,
      round.roundId ?? 'legacy',
    );
    await appendLog(
      sent
        ? `Notification gesendet für Punkt ${nearest.point.id}.`
        : `Notification für Punkt ${nearest.point.id} konnte nicht gesendet werden.`,
    );
  } catch (error) {
    await appendLog(
      `Fehler im Task: ${error instanceof Error ? error.message : 'unbekannt'}`,
    );
  }
}

function queuePosition(position: unknown): void {
  // TaskManager wartet den asynchronen Callback nicht ab. Die Queue verhindert
  // daher parallele Notifications bei schnell aufeinanderfolgenden Updates.
  positionQueue = positionQueue
    .then(() => processPosition(position))
    .catch(async (error) => {
      await appendLog(
        `Unerwarteter Task-Fehler: ${error instanceof Error ? error.message : 'unbekannt'}`,
      );
    });
}

// Dieser Modulscope wird vom Root-Layout importiert, damit der Task auch nach
// einer Beendigung des App-Prozesses wieder registriert werden kann.
defineLocationTask({
  taskName: BACKGROUND_LOCATION_TASK,
  onPosition: queuePosition,
  onError: (error) => {
    void appendLog(`Task-Fehler: ${error.message}`);
  },
});

async function startLocationUpdates(): Promise<void> {
  const handle = getLocationHandle();
  if (await handle.hasStarted()) {
    await appendLog('Location-Updates sind bereits registriert.');
    return;
  }
  handle.withProfile(LocationProfile.FITNESS);
  await handle.start();
  await appendLog('Location-Updates gestartet (FITNESS profile).');
}

function queueLocationStart(): Promise<void> {
  const result = locationStartQueue.then(startLocationUpdates);
  locationStartQueue = result.catch(() => undefined);
  return result;
}

/** Speichert die Runde und startet die Hintergrund-Standortupdates. */
export async function startBackgroundRound(round: ActiveBackgroundRound): Promise<boolean> {
  try {
    const previousRaw = await AsyncStorage.getItem(ACTIVE_ROUND_KEY);
    let previousRoundId: string | null = null;
    if (previousRaw) {
      try {
        previousRoundId = (JSON.parse(previousRaw) as ActiveBackgroundRound).roundId ?? null;
      } catch {
        // Eine beschädigte alte Runde gilt als neue Runde.
      }
    }
    await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
    // Nur eine wirklich neue Runde setzt die Deduplizierung zurück. Ein erneuter
    // Start desselben Spielstands löscht sie nicht.
    const roundId = round.roundId ?? 'legacy';
    if (previousRoundId !== roundId) {
      await clearNotifiedPoints();
    }
    await appendLog('startBackgroundRound aufgerufen (expo-location/next).');
    await unregisterLegacyTask();

    let fgResult = await Location.getForegroundPermissions();
    if (!fgResult.granted || fgResult.accuracy === LocationAccuracy.REDUCED) {
      fgResult = await Location.requestForegroundPermissions();
    }
    await appendLog(
      `Foreground-Permission: ${fgResult.granted ? 'granted' : 'denied'} (${fgResult.accuracy})`,
    );
    if (!fgResult.granted || fgResult.accuracy === LocationAccuracy.REDUCED) {
      await appendLog('FEHLER: Foreground-Permission mit genauer Ortung nicht erteilt!');
      return false;
    }

    if (Platform.OS === 'android') {
      let bgResult = await Location.getBackgroundPermissions();
      if (bgResult.scope !== LocationScope.ALWAYS) {
        bgResult = await Location.requestBackgroundPermissions();
      }
      await appendLog(`Background-Permission: ${bgResult.scope}`);
      if (bgResult.scope !== LocationScope.ALWAYS) {
        await appendLog('FEHLER: Background-Permission ist nicht auf „Immer“ gestellt!');
        return false;
      }
    }

    if (round.notificationsEnabled !== false) {
      const notificationGranted = await ensureNotificationPermission();
      await appendLog(
        `Notification-Permission: ${notificationGranted ? 'granted' : 'denied'}`,
      );
    }

    if (Platform.OS === 'android') {
      await Location.ensureBackgroundSessionStarted({
        notificationTitle: 'GeoQuiz läuft im Hintergrund',
        notificationBody: 'GeoQuiz verfolgt deinen Standort für Fragepunkte.',
      });
      await appendLog('Background-Session gestartet (Foreground-Service).');
    }

    await queueLocationStart();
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
  // Auch ein Start, der noch läuft, muss vor dem Stoppen abgeschlossen werden.
  await locationStartQueue.catch(() => undefined);
  try {
    const handle = locationHandle ?? new LocationUpdatesHandle(BACKGROUND_LOCATION_TASK);
    await handle.stop();
  } catch {
    // Keine aktiven Updates – nichts zu tun.
  }
  await unregisterLegacyTask();
  locationHandle = null;
  if (Platform.OS === 'android') {
    try {
      await Location.stopBackgroundSession();
    } catch {
      // Der Dienst war möglicherweise bereits gestoppt.
    }
  }
  try {
    await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
  } catch {
    // Ignorieren.
  }
}
