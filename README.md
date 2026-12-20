# GeoQuiz MVP

GeoQuiz ist eine Outdoor-Quiz-App mit Expo, React Native und TypeScript. Die App ist für
Sonntagsschulkinder etwa im Alter von 8–10 Jahren und für Erwachsene gedacht, die beim
Spazieren eine kleine Herausforderung suchen.

## Spielprinzip

Auf dem Startbildschirm können Spielfeld-Radius, Fragepunkte und Fragenradius angegeben werden.
Standard sind 1200 Meter Spielfeld-Radius, 5 Fragepunkte und 30 Meter Fragenradius; für kurze
Tests sind auch kleinere Werte möglich. Die Startseite zeigt an, wie viele Fragen für die
gewählte Fragensprache und die aktiven Kategorien insgesamt verfügbar sind. Die gewählte
Anzahl der Fragepunkte darf diese verfügbare Fragenzahl nicht überschreiten. Die Felder haben
gleich große Eingabebereiche und verwenden dasselbe Systemfont-Layout.

Die Runde startet entweder um der aktuellen GPS-Position oder um einem selbst auf der Karte
gewählten Startpunkt. Dazu auf „Startpunkt auf Karte wählen“ tippen, einen Punkt auf der Karte
antippen und „Hier starten“ wählen. Der blaue Kreis zeigt den gewählten Spielfeldradius.

Um den Startpunkt werden zufällige Zielpunkte erzeugt. Auf der Karte sind der eigene Standort,
die Zielpunkte, der Spielfeldkreis und farbige Kreise um die Fragepunkte sichtbar. Jede
Fragekategorie hat eine eigene Farbe. Sobald der Spieler weniger als den konfigurierten
Fragenradius an einen noch offenen Punkt herantritt, öffnet sich eine Multiple-Choice-Frage
mit vier großen Antworten. Nach der Antwort erscheinen sofort Rückmeldung und – bei
Bibelfragen – die Bibelstelle. Eine richtige Antwort gibt einen Punkt.

Die Positionsmarkierung zeigt einen Punkt oder, sofern der Kompass verfügbar ist, einen Pfeil
in Handyorientierung. Standortupdates und Kompassupdates laufen nur im Vordergrund.

## Menü und Spielende

Der Menübutton während des Spiels bietet:

- **Kartenansicht:** Topografisch oder Straßenkarte. Der Wechsel erfolgt sofort und startet
  die aktuelle Runde nicht neu; Punkte und Punktestand bleiben erhalten.
- **Neue Runde:** Übernimmt geänderte Radius- und Fragenradius-Werte sowie die aktuelle
  Kategorieauswahl und startet eine neue Runde um den aktuellen Standort. Der bisherige
  Spielstand wird zurückgesetzt.
- **Fragen & Kategorien:** Öffnet die lokale Fragenverwaltung.
- **Spiel beenden:** Beendet die Runde nach einer Sicherheitsabfrage und zeigt auch bei
  teilweisem Fortschritt das Ergebnis an.

Nach der letzten beantworteten Frage erscheint automatisch der Abschlussbildschirm mit
„Neue Runde“.

## Fragen, Kategorien und Sprachen

Der Bereich **Fragen & Kategorien** ist über den Startbildschirm oder das Spielmenü erreichbar.
Dort können:

- die Fragensprache per ISO-Sprachkürzel (zum Beispiel `de` oder `en`) ausgewählt werden,
- mehrere Kategorien gleichzeitig für kommende Runden ein- oder abgewählt werden,
- eigene Fragen manuell hinzugefügt werden,
- eigene Kategorien nach einer Sicherheitsabfrage gelöscht werden,
- JSON- oder CSV-Dateien importiert werden.

Eine Kategorie-Kachel („Fragen ansehen →“) öffnet eine eigene Seite mit allen Fragen dieser
Kategorie. Dort können Fragen aufgeklappt werden, um Antworten und Bibelstellen in Ruhe
anzusehen. Auf dieser Seite lassen sich Fragen auch einzeln ein- oder abwählen; eigene Fragen
können hier nach einer Sicherheitsabfrage bearbeitet oder gelöscht werden.

Die mit der App gelieferten Basisfragen können **nicht gelöscht oder verändert** werden; sie
können nur einzeln oder als Kategorie abgewählt werden. Eigene Fragen und Kategorien werden
lokal mit AsyncStorage auf dem Gerät gespeichert. Es gibt kein Backend und keine Synchronisation.

Während einer laufenden Runde sind Import, Bearbeiten und Löschen gesperrt. Das verhindert, dass
eine aktive Runde durch nachträglich geänderte Daten beeinflusst wird.

### Fragenanzahl pro Runde

Für eine Runde werden nur Fragen der gewählten Fragensprache und aktiven Kategorien verwendet.
Kategorien ohne Fragen in dieser Sprache werden nicht mitgezählt. Die Startseite zeigt die
Summe der verfügbaren Fragen an; die gewünschte Anzahl der Fragepunkte kann frei gewählt
werden, darf aber diese verfügbare Fragenzahl nicht überschreiten. Die Fragen werden gleichmäßig
auf die verfügbaren Kategorien verteilt und innerhalb der Kategorien gemischt. Beispielsweise
können bei zwei verfügbaren Kategorien und 200 Fragen in „Altes Testament“ bis zu 200
Fragepunkte gewählt werden.

### Manuelle Fragen

Im Formular werden Frage, Kategorie, Sprachkürzel, vier Antworten, die richtige Antwort (A–D)
und optional eine Bibelstelle erfasst. Nichtbibelsche Themen können die Bibelstelle leer
lassen.

### JSON-Import

Eine JSON-Datei enthält entweder ein Array von Fragen oder ein Objekt mit einem `questions`-Array:

```json
[
  {
    "id": "eigene-id-1",
    "question": "Wer baute die Arche?",
    "answers": ["Noah", "Abraham", "Mose", "David"],
    "correctIndex": 0,
    "bibleRef": "1. Mose 6–9",
    "category": "Altes Testament",
    "language": "de"
  }
]
```

Pflichtfelder sind `question`, `answers`, `correctIndex`, `category` und `language`.
`id` und `bibleRef` sind optional. `answers` muss genau vier nichtleere Strings enthalten;
`correctIndex` ist nullbasiert: `0` = A, `1` = B, `2` = C, `3` = D. Importierte Fragen werden
als eigene, lokal speicherbare Fragen übernommen.

### CSV-Import

Die Kopfzeile muss diese Felder enthalten:

```text
question,answers,correctIndex,category,language
```

Optional sind `id` und `bibleRef`. Mehrere Antworten in `answers` werden mit `|` getrennt:

```csv
question,answers,correctIndex,category,language,bibleRef
"Wer baute ""die"" Arche?",Noah|Abraham|Mose|David,0,Altes Testament,de,1. Mose 6–9
```

Alternativ können die Spalten `answerA`, `answerB`, `answerC` und `answerD` statt `answers`
verwendet werden. Komma, Semikolon oder Tabulator als Trennzeichen werden erkannt;
Anführungszeichen und Zeilenumbrüche in Feldern werden unterstützt. Ungültige Einträge werden
mit Zeilennummer übersprungen und nach dem Import angezeigt.

Die 200 deutschen Fragen aus dem lokalen Bible-Quiz-Projekt stehen in
[`src/data/bibleQuizQuestions.ts`](src/data/bibleQuizQuestions.ts) und sind der Kategorie
„Altes Testament“ zugeordnet. Die Antwortpositionen wurden deterministisch verteilt, damit nicht
durchgehend Antwort A richtig ist. [`src/data/questions.ts`](src/data/questions.ts) kombiniert sie
mit der vorhandenen Beispielfrage zum Neuen Testament.

## Karten und attributionen

In dieser Expo-Go-Version werden **keine Google- oder Apple-nativen Kartenansichten** verwendet.
Es gibt bewusst keine Satellitenansicht ohne einen geeigneten, gegebenenfalls kostenpflichtigen
Provider.

- **Topografisch:** OpenTopoMap-Kacheln
  `https://tile.opentopomap.org/{z}/{x}/{y}.png`.
- **Straßenkarte:** CyclOSM-Kacheln von OpenStreetMap France
  `https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png`.

Die erforderlichen Quellenangaben werden sichtbar auf der Karte eingeblendet:

- Topografisch: © OpenStreetMap-Mitwirkende, SRTM und © OpenTopoMap (CC-BY-SA)
- Straßenkarte: © OpenStreetMap-Mitwirkende sowie © CyclOSM / OSM France

OpenStreetMap-/OpenTopoMap-/CyclOSM-Daten und -Darstellungen unterliegen ihren jeweiligen
Lizenz- und Nutzungsbedingungen. Massendownloads sind nicht erlaubt. Die ursprüngliche OSM-
Standardkachelquelle `tile.openstreetmap.org` blockt generische Android-`UrlTile`-User-Agents;
daher werden die genannten Alternativquellen verwendet. Alle Karten benötigen Internet.

OpenFreeMap/MapLibre ist für einen späteren Preview-Build mit Development Build vorgesehen und
ist nicht Bestandteil dieser Expo-Go-Version.

## Punkte setzen und Vorschau

Nach Startpunkt und Fragenauswahl werden die Fragepunkte direkt zufällig innerhalb des
Spielfelds erzeugt (mit Mindestabständen; bei kleinen Radien werden die Abstände angepasst).
Es findet **keine Online-Geoprüfung** mehr statt – der Start funktioniert daher auch ohne
Internet für die Punktbildung und ohne Time-out-Probleme bei großen Runden.

Anschließend öffnet sich eine **Vorschaukarte** („Punkte überprüfen“), in der du jeden Punkt
per Drag & Drop verschieben kannst. So lassen sich Punkte im Wasser oder an ungünstigen
Positionen an Land verschieben. Die Verschiebung wird direkt übernommen. Erst mit
„Runde starten“ beginnt das Spiel; „Abbrechen“ beendet den Start.

**Wichtige Einschränkung:** Da keine geometrische Prüfung mehr stattfindet, liegt ein Punkt
auch im Wasser, auf privatem Grund oder außerhalb des Startlands. Die Vorschau ist daher der
zentrale Korrekturschritt. Eine Wegführung und Erreichbarkeitsprüfung ist nicht Teil des MVP.

Der Rundenstart zeigt den aktuellen Schritt an; hängende Standortanfragen haben eigene
Time-outs. Startfehler erscheinen zusätzlich als Alarm und als sichtbarer Hinweis. Ein
manuell gewählter Startpunkt kann auch starten, wenn aktuell kein GPS-Fix verfügbar ist;
die Standortupdates werden während des Spiels weiterhin versucht.

## Spaziergeh-Quiz

Über den Button **Spaziergeh-Quiz** auf der Startseite markierst du eine Wegstrecke direkt auf der
Karte: Tippe nacheinander auf die Karte, um Wegpunkte zu setzen (die Strecke wird als Linie
angezeigt). Der **aktuelle Standort ist der Ausgangspunkt** der Strecke und wird beim Öffnen
automatisch als erster Wegpunkt gesetzt; über den Button „Aktuellen Standort verwenden“ kannst du
die Karte jederzeit auf deine Position zoomen. Mit „Alle Wegpunkte gesetzt" öffnest du das Formular, in dem du die **Anzahl der
Fragen** und den **Umkreis (Fragenradius)** angibst. Die Fragepunkte werden dann gleichmäßig
entlang der Strecke platziert – die Strecke wird in gleich lange Abschnitte geteilt und pro
Abschnitt wird die Frage in seiner Mitte gesetzt. Danach folgt wie bei der normalen Runde die
Vorschaukarte zum Korrigieren per Drag & Drop.

## Benachrichtigungen

Über den Schalter **Benachrichtigung bei Fragepunkt** auf der Startseite und im Spielmenü kannst
du lokale Benachrichtigungen ein- oder ausschalten. Beim Erreichen eines Fragepunkts erscheint
dann eine Benachrichtigung. Die Einstellung wird lokal gespeichert. Für die zuverlässige
Funktion in Expo Go ist ein **Development Build** nötig; ohne Berechtigung oder ohne
Unterstützung zeigt die App einen Hinweis statt abzustürzen.

## Technik

- Expo SDK 58 mit TypeScript und Expo Router
- `react-native-maps` mit OpenTopoMap- und CyclOSM-`UrlTile`
- `expo-location` für Vordergrund-Position und `watchHeadingAsync` für den Kompass
- React Context für Spielstand und Fragenverwaltung
- AsyncStorage für eigene Fragen, Abwahlen und Spracheinstellungen
- `expo-document-picker` und `expo-file-system` für JSON/CSV-Import

## Setup

Voraussetzungen: Node.js, npm und die [Expo Go](https://expo.dev/go)-App auf dem Handy.

```bash
npm install
npx expo start
```

Danach den QR-Code mit Expo Go scannen. Handy und Computer müssen im selben WLAN sein. Falls
das nicht möglich ist, kann der Tunnel-Modus verwendet werden:

```bash
npx expo start --tunnel
```

Für einen Android-Emulator oder ein verbundenes Android-Gerät:

```bash
npm run android
```

## Konfiguration

Vor jeder Runde können im Startbildschirm beziehungsweise im Menü alle Werte geändert werden:

- Spielfeld-Radius: 50–5000 Meter, Standard 1200 Meter
- Fragepunkte: 1 bis zur Anzahl der verfügbaren Fragen für Sprache und aktive Kategorien, Standard 5
- Fragenradius: 10–200 Meter, Standard 30 Meter
- Der Fragenradius muss mindestens 10 Meter kleiner als der Spielfeld-Radius sein.

Die wichtigsten Konstanten stehen in [`src/lib/round.ts`](src/lib/round.ts). Standortupdates
werden in [`src/app/game.tsx`](src/app/game.tsx) mit `timeInterval: 2500` und
`distanceInterval: 1` konfiguriert. Bei einer GPS-Genauigkeit von mehr als dem konfigurierten
Fragenradius wird keine Frage ausgelöst.

## Projektstruktur

```text
src/
  app/                     Expo-Router-Screens: Start, Karte, Ergebnis, Fragen, Kategorie, Startpunkt
  components/              Karte, Formular, Score, Buttons, Dialoge und Einstellungen
  data/questions.ts        Kombinierte Beispielfragen
  data/bibleQuizQuestions.ts 200 importierte Fragen aus dem Bible-Quiz
  lib/                     Haversine, Rundenerzeugung, Auswahl, Import, Geoprüfung
  state/                   React-Context für Spiel und lokale Fragenverwaltung
tests/                     Logiktests für Import, Kategorien und Geoklassifikation
```

## Qualitätsprüfungen

```bash
npm test
npm run typecheck
npm run lint
npx expo-doctor
```

Ein Android-Bundle lässt sich zusätzlich so prüfen:

```bash
npx expo export --platform android
```

## Bekannte Einschränkungen von Expo Go

- Falls eine Expo-Go-Version `react-native-maps`, `expo-location` oder ein anderes natives Modul
  nicht mitbringt, ist ein Development Build nötig, beispielsweise mit `npx expo run:android`
  oder EAS Build.
- Native Einstellungen aus `app.json` werden in Expo Go nicht wie in einem eigenen Build
  angewendet. Vor der Standortanfrage zeigt die App zusätzlich eine eigene Erklärung an.
- Kartenkacheln und Standortupdates brauchen eine aktive Internetverbindung für die Kartendarstellung.
  Offline-Karten sind nicht enthalten. Die Punkte werden lokal erzeugt und benötigen kein Internet.
- Lokale Benachrichtigungen bei Fragepunkten werden in Expo Go auf Android nicht zuverlässig
  unterstützt; für dieses Feature ist ein Development Build vorgesehen.
- OpenTopoMap und CyclOSM/OSM France sind Freiwilligenprojekte ohne Ausfallsicherheitsgarantie. Für
  höhere Zugriffszahlen sollte ein geeigneter Provider oder ein eigener Kachelserver geprüft
  werden.
- GPS und Kompass können ungenau sein oder ausfallen. Die App zeigt Hinweise statt abzustürzen;
  ohne Kompass bleibt die einfache Positionsmarkierung sichtbar.
- Es gibt bewusst kein Backend, keinen Highscore, keine Synchronisation und keine
  Hintergrundverfolgung. OpenFreeMap/Satellitenbilder gehören zu späteren Ausbaustufen. Eine
  automatische Wasser-/Grenzprüfung ist bewusst nicht enthalten; die Korrektur erfolgt manuell
  über die Vorschaukarte.
