import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Circle, Marker, UrlTile } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { StartStatusText } from '../components/StartStatusText';
import type { Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { filterQuestions, getRoundCategories } from '../lib/questionSelection';
import {
  DEFAULT_ROUND_SETTINGS,
  getRoundSettingsError,
  parseRoundSettings,
} from '../lib/round';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
import { colors } from '../theme';

const DEFAULT_REGION = {
  latitude: 51.1657,
  longitude: 10.4515,
  latitudeDelta: 5,
  longitudeDelta: 5,
};

function regionFor(coordinate: Coordinate, radiusMeters: number) {
  return {
    latitude: coordinate.latitude,
    longitude: coordinate.longitude,
    latitudeDelta: Math.max(0.035, (radiusMeters * 2.5) / 111_320),
    longitudeDelta: Math.max(
      0.035,
      (radiusMeters * 2.5) /
        (111_320 * Math.max(0.2, Math.cos((coordinate.latitude * Math.PI) / 180))),
    ),
  };
}

export default function LocationPickerScreen() {
  const params = useLocalSearchParams<{
    radius?: string;
    pointCount?: string;
    questionRadius?: string;
  }>();
  const mapRef = useRef<MapView>(null);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [selected, setSelected] = useState<Coordinate | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const { startRound, isStarting, error, clearError } = useGame();
  const { questions, selectedCategories, questionLanguage, isLoaded } = useQuestions();

  const selectionOptions = {
    categories: selectedCategories,
    language: questionLanguage,
  };
  const categoryQuestionCount = getRoundCategories(questions, selectionOptions).length;
  const settings = {
    ...parseRoundSettings(
      String(params.radius ?? DEFAULT_ROUND_SETTINGS.radiusMeters),
      String(params.pointCount ?? DEFAULT_ROUND_SETTINGS.pointCount),
      String(params.questionRadius ?? DEFAULT_ROUND_SETTINGS.questionRadiusMeters),
    ),
    pointCount: categoryQuestionCount,
  };
  const availableQuestionCount = filterQuestions(questions, selectionOptions).length;
  const settingsError = getRoundSettingsError(settings, availableQuestionCount);
  const initialCoordinate = selected ?? currentLocation;
  const tile = MAP_TILE_CONFIG.topographic;

  const loadCurrentLocation = async (requestPermission: boolean) => {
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
    } catch {
      setLocalError('Der aktuelle Standort konnte nicht ermittelt werden. Tippe stattdessen auf die Karte.');
    }
  };

  useEffect(() => {
    // Der asynchrone Standortload darf den ersten Render nicht blockieren.
    void Promise.resolve().then(() => loadCurrentLocation(false));
  }, []);

  useEffect(() => {
    if (currentLocation && !selected) {
      void mapRef.current?.animateToRegion(regionFor(currentLocation, settings.radiusMeters), 400);
    }
  }, [currentLocation, selected, settings.radiusMeters]);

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
      router.replace('/game');
    }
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
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={initialCoordinate ? regionFor(initialCoordinate, settings.radiusMeters) : DEFAULT_REGION}
          mapType={Platform.OS === 'android' ? 'none' : 'standard'}
          showsUserLocation={false}
          showsMyLocationButton={false}
          toolbarEnabled={false}
          onPress={(event) => setSelected(event.nativeEvent.coordinate)}
        >
          <UrlTile
            urlTemplate={tile.url}
            maximumNativeZ={17}
            maximumZ={20}
          />
          {selected && (
            <Circle
              center={selected}
              radius={settings.radiusMeters}
              fillColor="rgba(11, 95, 255, 0.10)"
              strokeColor="rgba(11, 95, 255, 0.72)"
              strokeWidth={3}
            />
          )}
          {currentLocation && (
            <Marker coordinate={currentLocation} title="Aktueller Standort">
              <View style={styles.currentLocationDot} />
            </Marker>
          )}
          {selected && (
            <Marker coordinate={selected} title="Startpunkt" anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.selectedMarker}>
                <Text style={styles.selectedMarkerText}>?</Text>
              </View>
            </Marker>
          )}
        </MapView>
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
