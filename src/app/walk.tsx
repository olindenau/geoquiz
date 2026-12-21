import * as Location from 'expo-location';
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  RasterSource,
  ViewAnnotation,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { fromLngLat, toLngLat, type LngLat } from '../lib/geo';
import type { Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { DEFAULT_ROUND_SETTINGS, getRoundSettingsError } from '../lib/round';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
import { filterQuestions } from '../lib/questionSelection';
import { colors } from '../theme';

const blankMapStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#e8e6e1' },
    },
  ],
};

const DEFAULT_CENTER: LngLat = [10.4515, 51.1657];

export default function WalkScreen() {
  const { startWalkRound, isStarting } = useGame();
  const { questions, selectedCategories, questionLanguage, isLoaded } = useQuestions();
  const mapCameraRef = useRef<CameraRef>(null);
  const [step, setStep] = useState<'map' | 'settings'>('map');
  const [waypoints, setWaypoints] = useState<Coordinate[]>([]);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [pointCountInput, setPointCountInput] = useState(
    String(DEFAULT_ROUND_SETTINGS.pointCount),
  );
  const [questionRadiusInput, setQuestionRadiusInput] = useState(
    String(DEFAULT_ROUND_SETTINGS.questionRadiusMeters),
  );
  const [error, setError] = useState<string | null>(null);

  const tile = MAP_TILE_CONFIG.topographic;
  const first = waypoints[0];

  const loadCurrentLocation = useCallback(async (requestPermission: boolean) => {
    setError(null);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && requestPermission) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        if (requestPermission) {
          setError(
            'Ohne Standortfreigabe kann der aktuelle Standort nicht geladen werden. Du kannst Wegpunkte auch direkt auf der Karte setzen.',
          );
        }
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coordinate = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCurrentLocation(coordinate);
      // Der aktuelle Standort ist der Ausgangspunkt der Strecke, solange noch
      // kein eigener Wegpunkt gesetzt wurde.
      setWaypoints((previous) => (previous.length === 0 ? [coordinate] : previous));
      mapCameraRef.current?.easeTo({ center: toLngLat(coordinate), zoom: 16, duration: 400 });
    } catch {
      if (requestPermission) {
        setError('Der aktuelle Standort konnte nicht ermittelt werden. Tippe stattdessen auf die Karte.');
      }
    }
  }, []);

  useEffect(() => {
    // Der asynchrone Standortload darf den ersten Render nicht blockieren.
    void Promise.resolve().then(() => loadCurrentLocation(false));
  }, [loadCurrentLocation]);

  const addWaypoint = (coordinate: Coordinate) => {
    setError(null);
    setWaypoints((previous) => [...previous, coordinate]);
  };

  const undoWaypoint = () => {
    setError(null);
    setWaypoints((previous) => previous.slice(0, -1));
  };

  const prepareRound = async () => {
    setError(null);
    const pointCount = Number(pointCountInput);
    const questionRadiusMeters = Number(questionRadiusInput.replace(',', '.'));
    const availableQuestionCount = filterQuestions(questions, {
      categories: selectedCategories,
      language: questionLanguage,
    }).length;
    // Der Spielfeld-Radius wird nur für die Kartenanzeige benötigt und aus der
    // Strecke abgeleitet; die Validierung prüft ihn mit.
    const radiusMeters = Math.max(50, questionRadiusMeters * 2 + 100);
    const settingsError = getRoundSettingsError(
      { radiusMeters, pointCount, questionRadiusMeters },
      availableQuestionCount,
    );
    if (settingsError) {
      setError(settingsError);
      return;
    }
    const started = await startWalkRound({
      waypoints,
      pointCount,
      questionRadiusMeters,
    });
    if (started) {
      router.replace('/review');
    }
  };

  if (step === 'settings') {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Spaziergeh-Quiz</Text>
          <Text style={styles.description}>
            {waypoints.length} Wegpunkte gesetzt. Wie viele Fragen sollen entlang der Strecke
            platziert werden?
          </Text>
          <Text style={styles.label}>Anzahl der Fragen (1–verfügbar)</Text>
          <TextInput
            accessibilityLabel="Anzahl der Fragen"
            keyboardType="number-pad"
            style={styles.input}
            value={pointCountInput}
            onChangeText={(value) => {
              setPointCountInput(value);
              setError(null);
            }}
          />
          <Text style={styles.label}>Umkreis / Fragenradius (10–200 m)</Text>
          <TextInput
            accessibilityLabel="Umkreis in Metern"
            keyboardType="number-pad"
            style={styles.input}
            value={questionRadiusInput}
            onChangeText={(value) => {
              setQuestionRadiusInput(value);
              setError(null);
            }}
          />
          <Text style={styles.hint}>
            Die Fragepunkte werden gleichmäßig entlang der Wegstrecke platziert. Die Frage öffnet
            sich, sobald du dich dem Umkreis von einem Punkt näherst.
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <PrimaryButton
            label={isStarting ? 'Runde wird vorbereitet …' : 'Punkte setzen und überprüfen'}
            onPress={() => void prepareRound()}
            disabled={isStarting || !isLoaded}
          />
          <PrimaryButton
            label="Zurück zur Strecke"
            variant="secondary"
            onPress={() => setStep('map')}
            disabled={isStarting}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const routeData: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
    type: 'FeatureCollection',
    features:
      waypoints.length > 1
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: waypoints.map(toLngLat) },
            },
          ]
        : [],
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <PrimaryButton label="Abbrechen" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Spaziergeh-Quiz</Text>
      </View>
      <Text style={styles.description}>
        Tippe auf die Karte, um Wegpunkte für deine Strecke zu setzen ({waypoints.length}{' '}
        gesetzt).
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.mapContainer}>
        <Map
          style={StyleSheet.absoluteFill}
          mapStyle={blankMapStyle}
          onPress={(event) => addWaypoint(fromLngLat(event.nativeEvent.lngLat))}
        >
          <Camera
            ref={mapCameraRef}
            maxZoom={tile.maxZoom}
            initialViewState={
              first
                ? { center: toLngLat(first), zoom: 16 }
                : { center: DEFAULT_CENTER, zoom: 5 }
            }
          />
          <RasterSource id="tiles" tiles={[tile.url]} tileSize={256} maxzoom={tile.maxZoom}>
            <Layer id="tiles-raster" type="raster" />
          </RasterSource>
          <GeoJSONSource id="route" data={routeData}>
            <Layer
              id="route-line"
              type="line"
              paint={{ 'line-color': colors.primary, 'line-width': 4 }}
            />
          </GeoJSONSource>
          {waypoints.map((waypoint, index) => (
            <ViewAnnotation key={`waypoint-${index}`} lngLat={toLngLat(waypoint)}>
              <View style={styles.waypointMarker}>
                <Text style={styles.waypointText}>{index + 1}</Text>
              </View>
            </ViewAnnotation>
          ))}
          {currentLocation && waypoints[0] !== currentLocation && (
            <ViewAnnotation lngLat={toLngLat(currentLocation)}>
              <View style={styles.currentLocationDot} />
            </ViewAnnotation>
          )}
        </Map>
        <View style={styles.attribution} pointerEvents="none">
          {tile.attribution.map((line) => (
            <Text key={line} style={styles.attributionText}>{line}</Text>
          ))}
        </View>
      </View>
      <View style={styles.actions}>
        <PrimaryButton
          label="Aktuellen Standort verwenden"
          variant="secondary"
          onPress={() => void loadCurrentLocation(true)}
        />
        <PrimaryButton
          label="Wegpunkt rückgängig"
          variant="secondary"
          onPress={undoWaypoint}
          disabled={waypoints.length === 0}
        />
        <PrimaryButton
          label="Alle Wegpunkte gesetzt"
          onPress={() => {
            if (waypoints.length < 2) {
              setError('Bitte setze mindestens zwei Wegpunkte.');
              return;
            }
            setError(null);
            setStep('settings');
          }}
          disabled={waypoints.length < 2}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 27,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.text,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  mapContainer: {
    flex: 1,
    minHeight: 280,
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  waypointMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryDark,
    borderWidth: 3,
    borderColor: colors.white,
  },
  waypointText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '900',
  },
  currentLocationDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
  },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    left: 6,
    alignItems: 'flex-end',
  },
  attributionText: {
    color: colors.text,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  actions: {
    gap: 10,
  },
  formContent: {
    gap: 14,
    paddingBottom: 40,
  },
  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  hint: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerBackground,
    padding: 10,
    borderRadius: 8,
    fontSize: 16,
    lineHeight: 22,
  },
});
