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
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { StartStatusText } from '../components/StartStatusText';
import { circlePolygon, fromLngLat, toLngLat, zoomForRadius, type LngLat } from '../lib/geo';
import type { Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { filterQuestions } from '../lib/questionSelection';
import {
  DEFAULT_ROUND_SETTINGS,
  getRoundSettingsError,
  parseRoundSettings,
} from '../lib/round';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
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
const DEFAULT_ZOOM = 5;

export default function LocationPickerScreen() {
  const params = useLocalSearchParams<{
    radius?: string;
    pointCount?: string;
    questionRadius?: string;
  }>();
  const cameraRef = useRef<CameraRef>(null);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [selected, setSelected] = useState<Coordinate | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const { startRound, isStarting, error, clearError } = useGame();
  const { questions, selectedCategories, questionLanguage, isLoaded } = useQuestions();

  const selectionOptions = {
    categories: selectedCategories,
    language: questionLanguage,
  };
  const settings = parseRoundSettings(
    String(params.radius ?? DEFAULT_ROUND_SETTINGS.radiusMeters),
    String(params.pointCount ?? DEFAULT_ROUND_SETTINGS.pointCount),
    String(params.questionRadius ?? DEFAULT_ROUND_SETTINGS.questionRadiusMeters),
  );
  const availableQuestionCount = filterQuestions(questions, selectionOptions).length;
  const settingsError = getRoundSettingsError(settings, availableQuestionCount);
  const tile = MAP_TILE_CONFIG.topographic;

  const loadCurrentLocation = useCallback(async (requestPermission: boolean) => {
    setLocalError(null);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && requestPermission) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        setLocalError(
          'Ohne Standortfreigabe kann der aktuelle Standort nicht geladen werden. Du kannst auch direkt auf die Karte tippen.',
        );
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
      setSelected((previous) => previous ?? coordinate);
      cameraRef.current?.easeTo({
        center: toLngLat(coordinate),
        zoom: zoomForRadius(settings.radiusMeters, coordinate.latitude),
        duration: 400,
      });
    } catch {
      setLocalError('Der aktuelle Standort konnte nicht ermittelt werden. Tippe stattdessen auf die Karte.');
    }
  }, [settings.radiusMeters]);

  useEffect(() => {
    // Der asynchrone Standortload darf den ersten Render nicht blockieren.
    void Promise.resolve().then(() => loadCurrentLocation(false));
  }, [loadCurrentLocation]);

  const startAtSelectedPoint = async () => {
    clearError();
    setLocalError(null);
    if (!selected) {
      setLocalError('Tippe zuerst auf die Karte, um einen Startpunkt auszuwählen.');
      return;
    }
    if (settingsError) {
      setLocalError(settingsError);
      return;
    }
    const started = await startRound(settings, selected);
    if (started) {
      router.replace('/review');
    }
  };

  const initialCenter = selected ?? currentLocation;
  const selectedCircle: GeoJSON.Feature<GeoJSON.Polygon> | null = selected
    ? {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [circlePolygon(selected, settings.radiusMeters).map(toLngLat)],
        },
      }
    : null;
  const selectedCircleData: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
    type: 'FeatureCollection',
    features: selectedCircle ? [selectedCircle] : [],
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Startpunkt wählen</Text>
      </View>
      <Text style={styles.description}>
        Tippe auf die Karte. Von diesem Punkt aus werden die Fragepunkte erzeugt.
      </Text>
      <StartStatusText />
      {(localError || error || settingsError) && (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.error}>
          {localError ?? error ?? settingsError}
        </Text>
      )}
      <View style={styles.mapContainer}>
        <Map
          style={StyleSheet.absoluteFill}
          mapStyle={blankMapStyle}
          onPress={(event) => setSelected(fromLngLat(event.nativeEvent.lngLat))}
        >
          <Camera
            ref={cameraRef}
            maxZoom={tile.maxZoom}
            initialViewState={
              initialCenter
                ? {
                    center: toLngLat(initialCenter),
                    zoom: zoomForRadius(settings.radiusMeters, initialCenter.latitude),
                  }
                : { center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM }
            }
          />
          <RasterSource id="tiles" tiles={[tile.url]} tileSize={256} maxzoom={tile.maxZoom}>
            <Layer id="tiles-raster" type="raster" />
          </RasterSource>
          <GeoJSONSource id="selected-circle" data={selectedCircleData}>
            <Layer
              id="selected-circle-fill"
              type="fill"
              paint={{ 'fill-color': colors.primary, 'fill-opacity': 0.1 }}
            />
            <Layer
              id="selected-circle-line"
              type="line"
              paint={{ 'line-color': colors.primary, 'line-width': 2, 'line-opacity': 0.7 }}
            />
          </GeoJSONSource>
          {currentLocation && (
            <ViewAnnotation lngLat={toLngLat(currentLocation)}>
              <View style={styles.currentLocationDot} />
            </ViewAnnotation>
          )}
          {selected && (
            <ViewAnnotation lngLat={toLngLat(selected)}>
              <View style={styles.selectedMarker}>
                <Text style={styles.selectedMarkerText}>?</Text>
              </View>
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
          disabled={isStarting}
        />
        <PrimaryButton
          label={isStarting ? 'Runde wird vorbereitet …' : 'Hier starten'}
          onPress={() => void startAtSelectedPoint()}
          disabled={!selected || isStarting || !isLoaded}
        />
      </View>
      {isStarting && <ActivityIndicator size="large" color={colors.primary} />}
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
    color: colors.muted,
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
  currentLocationDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
  },
  selectedMarker: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryDark,
    borderWidth: 3,
    borderColor: colors.white,
  },
  selectedMarkerText: {
    color: colors.white,
    fontSize: 27,
    fontWeight: '900',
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
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerBackground,
    padding: 10,
    borderRadius: 8,
    fontSize: 16,
    lineHeight: 22,
  },
  actions: {
    gap: 10,
  },
});
