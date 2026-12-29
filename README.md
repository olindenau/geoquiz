# GeoQuiz

GeoQuiz ist eine Outdoor-Quiz-App mit Expo, React Native und TypeScript. Die App ist für
Sonntagsschulkinder etwa im Alter von 8–10 Jahren und für Erwachsene gedacht, die beim
Spazieren eine kleine Herausforderung suchen.

**Aktuelle Version: 1.3.1**

## Spielvarianten

GeoQuiz bietet drei Spielvarianten, erreichbar über den Button **„Weitere Spielvarianten"** auf der Startseite:

### Klassisches Quiz (Standard)

Laufe zu zufällig platzierten Fragepunkten innerhalb des Spielfeld-Radius. Die Anzahl der
Fragen, der Spielfeld-Radius und der Fragenradius sind konfigurierbar.

### Spaziergeh-Quiz

Markiere eine Wegstrecke direkt auf der Karte. Fragepunkte werden gleichmäßig entlang der
Strecke platziert. Der aktuelle Standort wird automatisch als Ausgangspunkt gesetzt.

### Fortlaufendes Quiz

Alle **x Meter** kommt eine neue Frage. Das Spiel endet, wenn du es manuell über das Menü
beendest. Ideal für lange Spaziergänge ohne feste Punkteanzahl.

## Spielprinzip

Auf dem Startbildschirm kannst du:

- **Schwierigkeitsgrad filtern:** Leicht, Mittel oder Schwer (mehrfach auswählbar)
- Spielfeld-Radius (50–5000 m, Standard 1200 m)
- Anzahl der Fragepunkte (1 bis verfügbare Fragen, Standard 5)
- Fragenradius (10–200 m, Standard 30 m)

Die Startseite zeigt an, wie viele Fragen für die gewählte Fragensprache, aktionellen
Kategorien und Schwierigkeitsgrade verfügbar sind.

Die Runde startet um der aktuellen GPS-Position. Um den Startpunkt werden zufällige
Zielpunkte erzeugt. Auf der Karte sind der eigene Standort, die Zielpunkte, der
Spielfeldkreis und farbige Kreise um die Fragepunkte sichtbar. Jede Fragekategorie hat
eine eigene Farbe.

Sobald der Spieler weniger als den konfigurierten Fragenradius an einen noch offenen Punkt
herantritt, öffnet sich eine Multiple-Choice-Frage mit vier großen Antworten. Nach der
Antwort erscheinen sofort Rückmeldung und – bei Bibelfragen – die Bibelstelle. Eine
richige Antwort gibt einen Punkt.

Die Positionsmarkierung zeigt einen Pfeil in Handyorientierung (Variante C als SVG), sofern
der Kompass verfügbar ist.

## Statistik während des Spiels

Im Spiel werden angezeigt:

- **Gesamtzeit** seit Rundenstart
- **Zurückgelegte Distanz** (GPS-Sprünge >500 m werden gefiltert)
- **Richtige Antworten** / Gesamt

## Hintergrund-Betrieb

GeoQuiz läuft auch im Hintergrund dank **Foreground-Service**:

- **Dauerhafte Notification:** „GeoQuiz läuft im Hintergrund" zeigt an, dass die App aktiv ist
- **Automatische Erkennung:** Bei Annäherung an einen Fragepunkt vibriert das Handy und
  eine lokale Benachrichtigung erscheint – auch bei **gesperrtem Bildschirm**
- **Distanz-Tracking:** Die zurückgelegte Strecke wird auch im Hintergrund gezählt

**Voraussetzungen:**
- Standort-Berechtigung auf **„Immer erlauben"** gestellt
- Battery-Optimierung für GeoQuiz **deaktiviert** (Android-Einstellungen)

## Visuelles Feedback

- **Richtig beantwortet:** Grüner Marker mit ✓
- **Falsch beantwortet:** Rot umrandeter Marker mit durchgestrichenem ✓ plus roter Kreis
- Die Marker aktualisieren sich sofort nach der Antwort

## Vorschaukarte

Nach Setzen aller Punkte öffnet sich eine **Vorschaukarte**, in der du jeden Punkt per
Drag & Drop verschieben kannst. So lassen sich Punkte im Wasser oder an ungünstigen
Positionen korrigieren. Erst mit **„Runde starten"** beginnt das Spiel.

## Ergebnis-Seite

Nach Spielende erscheint eine Zusammenfassung mit:

- Richtige Antworten / Gesamt
- Beantwortete Fragen
- Option zum Starten einer neuen Runde

## Fragen, Kategorien und Sprachen

Der Bereich **Fragen & Kategorien** ist über die Startseite erreichbar. Dort können:

- die Fragensprache per ISO-Sprachkürzel (z. B. `de` oder `en`) ausgewählt werden
- mehrere Kategorien gleichzeitig ein- oder abgewählt werden
- eigene Fragen manuell hinzugefügt werden
- eigene Kategorien gelöscht werden
- JSON- oder CSV-Dateien importiert werden

### Schwierigkeitsgrade

Jede Frage hat einen Schwierigkeitsgrad:
- **1 = Leicht**
- **2 = Mittel** (Standard für Fragen ohne Angabe)
- **3 = Schwer**

Die eingebauten Bible-Quiz-Fragen haben bereits Schwierigkeitsgrade. Du kannst auf der
Startseite filtern, welche Grade in der Runde verwendet werden.

### Manuelle Fragen

Im Formular werden Frage, Kategorie, Sprachkürzel, Schwierigkeitsgrad, vier Antworten,
die richtige Antwort (A–D) und optional eine Bibelstelle erfasst.

### JSON/CSV-Import

Die App unterstützt JSON und CSV für den Import. Eine **Prompt-Vorlage** für LLM-generierte
Fragen und eine **Import/Export-Vorlage** sind auf der Fragen-Seite verfügbar – zum
Kopieren markieren und verwenden.

### Prompt-Vorlagen

Auf der Seite **Fragen & Kategorien** findest du zwei kopierbare Textblöcke:

1. **LLM-Prompt:** Format für die Erstellung von Fragen via LLM (JSON mit difficulty-Feld)
2. **Import/Export-Prompt:** Format für JSON/CSV-Import und -Export

## Karten

Die App verwendet **MapLibre** (`@maplibre/maplibre-react-native`) als Karten-Engine – ohne
Google- oder Apple-nativen Karten und ohne Google-API-Key.

- **Topografisch:** OpenTopoMap-Kacheln
- **Straßenkarte:** CyclOSM-Kacheln

Der Kartenwechsel (Topografisch/CyclOSM) ist im Spielmenü verfügbar. Die required
Quellenangaben werden sichtbar auf der Karte eingeblendet.

**Wichtig:** MapLibre ist ein natives Modul – die App läuft **nicht in Expo Go**, sondern nur
in Development-/Preview-Builds.

## OTA-Updates

GeoQuiz verwendet **expo-updates** für Over-the-Air-Updates:

- JS-Änderungen werden per OTA ausgerollt (kein neues Build nötig)
- Native Änderungen (Permissions, Dependencies) brauchen ein neues Build
- **Channel:** `preview` (für Preview-Builds)
- **Runtime-Version:** `appVersion` Policy (OTA funktioniert bei gleicher App-Version)

**Versionierung:** Die App-Version wird bei jedem Release erhöht und auf der Startseite
angezeigt. So siehst du immer, welche Version installiert ist.

## Diagnose

Bei Problemen mit dem Hintergrund-Betrieb kannst du die **Diagnose-Logs** aufrufen:

1. Button **„Hintergrund-Logs (Diagnose)"** auf der Startseite antippen
2. Logs zeigen Location-Updates, AppState, Distanz-Berechnungen und Fehler
3. Logs können aktualisiert oder gelöscht werden

## Technik

- Expo SDK 58 mit TypeScript und Expo Router
- `@maplibre/maplibre-react-native` (MapLibre) mit OpenTopoMap- und CyclOSM-Raster-Kacheln
- `expo-location` für Vordergrund- und Hintergrund-Position (Foreground-Service)
- `expo-task-manager` für Hintergrund-Tasks
- `expo-notifications` für lokale Benachrichtigungen
- `expo-updates` für OTA-Updates
- `react-native-svg` für den Richtungs-Pfeil
- React Context für Spielstand und Fragenverwaltung
- AsyncStorage für eigene Fragen, Einstellungen und Logs

## Setup

Voraussetzungen: Node.js und npm.

```bash
npm install
npx eas-cli build --platform android --profile preview
```

Die fertige APK kann von der EAS-Build-Seite geladen und auf dem Handy installiert werden.

Für die Entwicklung mit Log-Übertragung:

```bash
npx expo start
```

## Konfiguration

Die wichtigsten Konstanten stehen in [`src/lib/round.ts`](src/lib/round.ts).

Hintergrund-Location wird in [`src/lib/backgroundLocation.ts`](src/lib/backgroundLocation.ts)
konfiguriert:
- Accuracy: `High`
- timeInterval: 3000 ms
- distanceInterval: 2 m

## Projektstruktur

```text
src/
  app/                     Expo-Router-Screens
    index.tsx              Startseite (mit difficulty-Filter, Versionsanzeige)
    modes.tsx              Spielvarianten-Übersicht
    continuous.tsx         Fortlaufendes Quiz (Setup)
    game.tsx               Spiel-Screen
    walk.tsx               Spaziergeh-Quiz
    review.tsx             Vorschaukarte
    summary.tsx            Ergebnis-Seite
    questions.tsx          Fragenverwaltung (mit Prompt-Vorlagen)
    logs.tsx               Diagnose-Logs
    category.tsx           Kategorie-Detailseite
    location-picker.tsx    Startpunkt-Wähler
  components/              Karte, Formular, Buttons, Dialoge
  data/                    Fragen (Bible-Quiz + Beispiels)
  lib/                     Haversine, Rundenerzeugung, Hintergrund-Location, Import
  state/                   React-Context für Spiel und Fragen
tests/                     Logiktests
```

## Qualitätsprüfungen

```bash
npm test
npm run typecheck
npm run lint
npx expo export --platform android
```

## Builds

- **Preview:** APK für interne Verteilung (mit Channel `preview` für OTA)
- **Development:** Mit Development Client für Log-Diagnose
- **Production:** Mit Auto-Increment

## Einschränkungen

- Die App läuft **nicht in Expo Go** (MapLibre ist natives Modul)
- Hintergrund-Location braucht Foreground-Service und Background-Permission
- Battery-Optimierung muss für GeoQuiz deaktiviert sein (Android)
- Kartenkacheln brauchen Internetverbindung
- OTA-Updates funktionieren nur bei gleicher App-Version (appVersion Policy)
