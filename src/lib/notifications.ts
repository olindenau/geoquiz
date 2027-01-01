import { Platform } from 'react-native';

type NotificationsModule = typeof import('expo-notifications');

let module: NotificationsModule | null | undefined;

/**
 * Lädt expo-notifications erst bei Bedarf. In Expo Go kann das Modul auf
 * Android nicht verfügbar sein; dann wird gracefully deaktiviert.
 */
function getNotifications(): NotificationsModule | null {
  if (module === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      module = require('expo-notifications') as NotificationsModule;
    } catch {
      module = null;
    }
  }
  return module;
}

export function notificationsSupported(): boolean {
  return getNotifications() !== null;
}

/** Fordert die Berechtigung an (und legt den Android-Kanal an). */
export async function ensureNotificationPermission(): Promise<boolean> {
  const notifications = getNotifications();
  if (!notifications) {
    return false;
  }
  try {
    if (Platform.OS === 'android') {
      await notifications.setNotificationChannelAsync('default', {
        name: 'Fragepunkte',
        importance: notifications.AndroidImportance.HIGH,
      });
    }
    const current = await notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    const requested = await notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

/** Zeigt sofort eine lokale Benachrichtigung für einen Fragepunkt an. */
export async function sendQuestionReachedNotification(
  pointId: string,
  roundId = 'legacy',
): Promise<boolean> {
  const notifications = getNotifications();
  if (!notifications) {
    return false;
  }
  try {
    await notifications.scheduleNotificationAsync({
      // Ein fester Identifier ersetzt denselben Punkt bei parallelen Aufrufen,
      // statt eine zweite Benachrichtigung zu erzeugen.
      identifier: `geoquiz-question-${roundId}-${pointId}`,
      content: {
        title: 'Fragepunkt erreicht!',
        body: 'Du hast eine neue Frage zu lösen.',
        data: { pointId, roundId },
      },
      trigger: { channelId: 'default' },
    });
    return true;
  } catch {
    // Benachrichtigungen sind optional; ein Fehler darf das Spiel nicht stoppen.
    return false;
  }
}
