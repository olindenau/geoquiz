# GeoQuiz MVP

GeoQuiz ist ein Android-MVP einer Outdoor-Quiz-App mit Expo, React Native und TypeScript.
Die App ist für Sonntagsschulkinder etwa im Alter von 8–10 Jahren und für Erwachsene gedacht,
die beim Spazieren eine kleine Herausforderung suchen.

## Spielprinzip

Vor „Runde starten“ können Spielfeld-Radius, Anzahl der Fragepunkte und Fragenradius angegeben
werden. Standard sind 1200 Meter, fünf Punkte und 30 Meter; für kurze Tests sind auch kleinere
Werte möglich. Danach wird die aktuelle Position ermittelt und die konfigurierte Anzahl zufälliger
Zielpunkte im Umkreis erzeugt. Auf der Karte sind der eigene Standort, die Zielpunkte, ein blauer
Spielfeldkreis um den Startpunkt und farbige Kreise um die Fragepunkte sichtbar. Sobald der
Spieler weniger als den konfigurierten Fragenradius an einen noch offenen Punkt herantritt, öffnet
sich eine Multiple-Choice-Frage mit vier Antworten. Eine richtige Antwort gibt einen Punkt. Nach
der letzten beantworteten Frage erscheint das Ergebnis mit der Option „Neue Runde“, die zurück zum
Startbildschirm führt.

Während des Spiels öffnet der Menübutton die Rundeneinstellungen. Dort können alle drei Werte
angepasst und die Kartenansicht zwischen Topografisch, Straßenkarte und Satellit gewechselt werden.
Das Übernehmen der Rundeneinstellungen startet eine neue Runde um den aktuellen Standort und setzt
den aktuellen Spielstand zurück. Der Wechsel der Kartenansicht erfolgt sofort und setzt die Runde
nicht zurück.

Die Runde bleibt bewusst schlicht: kein Backend, kein Highscore und keine
Hintergrund-Standortverfolgung.

## Technik

- Expo SDK 58 mit TypeScript und Expo Router
- `react-native-maps` mit wählbaren Kartenansichten
- Topografisch: OpenTopoMap-Kacheln (OSM- und SRTM-Daten): `https://tile.opentopomap.org/{z}/{x}/{y}.png`
- Straßenkarte und Satellit: native Google-/Apple-Kartenansicht
- `expo-location` für Vordergrund-Standortupdates
- React Context für den lokalen Spielstand

In der topografischen Ansicht müssen die sichtbaren Attributionen „Kartendaten: ©
OpenStreetMap-Mitwirkende, SRTM“ und „Kartendarstellung: © OpenTopoMap (CC-BY-SA)“ auf der Karte
bleiben. OpenTopoMap darf in Apps eingebunden werden, verlangt aber diese Namensnennung.
Massendownloads sind nicht erlaubt. Bei den nativen Ansichten wird der jeweilige Provider-Hinweis
angezeigt. Alle Karten benötigen eine Internetverbindung.

Die ursprüngliche OSM-Standardquelle `tile.openstreetmap.org` blockt bei Android-
`UrlTile` generische Bibliotheks-User-Agents. OpenTopoMap ist daher die für dieses
Expo-Go-MVP gewählte Alternative. Die Kartendaten bleiben OpenStreetMap-/SRTM-Daten;
der Kartendarstellungsstil ist OpenTopoMap.

## Setup

Voraussetzungen: Node.js, npm und die [Expo Go](https://expo.dev/go)-App auf dem Handy.

```bash
npm install
npx expo start
```

Danach den QR-Code mit Expo Go scannen. Handy und Computer müssen im selben WLAN sein.
Falls das nicht möglich ist, kann der Tunnel-Modus verwendet werden:

```bash
npx expo start --tunnel
```

Für einen Android-Emulator oder ein verbundenes Android-Gerät:

```bash
npm run android
```

## Fragen ändern

Die Beispiel Fragen stehen in [`src/data/questions.ts`](src/data/questions.ts).
Jede Frage hat diese Struktur:

```ts
{
  id: 'eindeutige-id',
  question: 'Die Frage in einem Satz',
  answers: ['Antwort A', 'Antwort B', 'Antwort C', 'Antwort D'],
  correctIndex: 0, // Nullbasiert: 0 = A, 1 = B, 2 = C, 3 = D
  bibleRef: 'Buch Kapitel, Verse',
}
```

Für die Standardrunde werden fünf Fragen benötigt. Die wählbare Punktanzahl ist auf die Anzahl
der vorhandenen Fragen begrenzt (aktuell fünf). Die Fragen werden pro Runde gemischt. Die vier
Antworten müssen als Tupel mit genau vier Einträgen vorliegen; TypeScript prüft das.

## Konfiguration

Vor jeder Runde können im Startbildschirm beziehungsweise im Menü während des Spiels alle Werte
geändert werden:

- Spielfeld-Radius: 50–5000 Meter, Standard 1200 Meter
- Fragepunkte: 1 bis zur Anzahl der vorhandenen Fragen, Standard 5
- Fragenradius: 10–200 Meter, Standard 30 Meter
- Der Fragenradius muss mindestens 10 Meter kleiner als der Spielfeld-Radius sein.
- Für besonders kurze Tests eignen sich zum Beispiel 100 Meter und 1–3 Punkte.

Die wichtigsten Konstanten stehen in [`src/lib/round.ts`](src/lib/round.ts):

- `ROUND_RADIUS_METERS`: Standard-Radius (1200 m)
- `MIN_ROUND_RADIUS_METERS` und `MAX_ROUND_RADIUS_METERS`: zulässiger Radiusbereich
- `MIN_POINT_RADIUS_METERS`: standardmäßiger minimaler Abstand; bei kleinen Radien wird er reduziert
- `QUESTION_RADIUS_METERS`: Standard-Fragenradius (30 m)
- `MIN_QUESTION_RADIUS_METERS` und `MAX_QUESTION_RADIUS_METERS`: zulässiger Fragenradiusbereich
- `QUESTION_RADIUS_BUFFER_METERS`: notwendige Distanz zwischen Fragenradius und Spielfeld-Radius
- `MIN_POINT_SEPARATION_METERS`: ungefährer Mindestabstand zwischen zwei Zielen

Die Standortupdates werden in [`src/app/game.tsx`](src/app/game.tsx) mit
`timeInterval: 2500` und `distanceInterval: 1` konfiguriert. Es werden nur Vordergrundupdates
verwendet. Bei einer GPS-Genauigkeit von mehr als dem konfigurierten Fragenradius wird keine
Frage ausgelöst, damit eine ungenaue Position nicht versehentlich einen Quizpunkt auslöst.

## Projektstruktur

```text
src/
  app/                 Expo-Router-Screens: Start, Spiel und Ergebnis
  components/          Karte, Score, Buttons, Fragen-Dialog und Rundeneinstellungen
  data/questions.ts    Fragen und Bibelstellen
  lib/haversine.ts     Haversine-Distanz und Distanzformatierung
  lib/round.ts         Rundenerzeugung und nächster offener Punkt
  state/               React-Context und Spiellogik
```

## Qualitätsprüfungen

```bash
npm run typecheck
npm run lint
npx expo-doctor
```

Ein Android-Bundle lässt sich zusätzlich so prüfen:

```bash
npx expo export --platform android
```

## Bekannte Einschränkungen von Expo Go

- Expo Go enthält nur seine mitgelieferten nativen Module. Falls eine Expo-Go-Version
  `react-native-maps` oder `expo-location` nicht mitbringt, ist ein Development Build
  nötig, beispielsweise mit `npx expo run:android` oder EAS Build.
- Für einen eigenständigen Android-Build mit nativer Google-Kartenansicht wird ein
  Google-Maps-API-Key benötigt. In Expo Go ist dafür keine zusätzliche Einrichtung nötig.
- Native Einstellungen aus `app.json` werden in Expo Go nicht wie in einem eigenen
  Build angewendet. Die App zeigt vor der Standortanfrage zusätzlich eine eigene
  Erklärung an; der System-Dialog kann je nach Expo-Go-Version abweichenden Text haben.
- Kartenkacheln und Standortupdates brauchen eine aktive Internet- beziehungsweise
  Mobilfunkverbindung. Offline-Karten sind in V1 nicht enthalten.
- OpenTopoMap ist ein Freiwilligenprojekt ohne Ausfallsicherheitsgarantie. Für einen
  produktiven Betrieb mit höheren Zugriffszahlen sollte ein geeigneter Provider oder
  ein eigener Kachelserver geprüft werden.
- GPS kann ungenau sein oder einen Fix verzögern. Die App zeigt dann einen Hinweis,
  statt abzustürzen; eine Frage öffnet erst mit ausreichend genauer Position.
- Zufällige Punkte können im Wasser, auf privatem Grund oder an nicht erreichbaren
  Orten liegen. V1 enthält keine Wegführung oder Erreichbarkeitsprüfung.
- Es gibt bewusst kein Backend, keinen Highscore, keinen Frage-Editor und keine
  Hintergrundverfolgung. Das gehört zum Backlog für eine spätere Version.
