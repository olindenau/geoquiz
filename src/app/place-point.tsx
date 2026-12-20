import * as Location from 'expo-location';
import { router } from 'expo-router';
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
import type { Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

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

export default function PlacePointScreen() {
  const { waterRequest, submitWaterPoint, cancelWaterPlacement } = useGame();
  const mapRef = useRef<MapView>(null);
  const [selected, setSelected] = useState<Coordinate | null>(null);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);

  useEffect(() => {
    if (!waterRequest) {
      router.back();
    }
  }, [waterRequest]);

  useEffect(() => {
    void Promise.resolve().then(async () => {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted) {
          return;
        }
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setCurrentLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      } catch {
        // Ohne aktuellen Standort bleibt die Karte auf dem Wasserpunkt zentriert.
      }
    });
  }, []);

  if (!waterRequest) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  const tile = MAP_TILE_CONFIG.topographic;

  const confirm = () => {
    if (!selected) {
      return;
    }
    submitWaterPoint(selected);
  };

  const cancel = () => {
    cancelWaterPlacement();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Wasserpunkt platzieren</Text>
      </View>
      <Text style={styles.description}>
        Punkt {waterRequest.pointIndex + 1} lag im Wasser. Tippe auf die Karte, um einen neuen Punkt
        für diese Frage zu wählen:
      </Text>
      <Text style={styles.question}>{waterRequest.question.question}</Text>
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={regionFor(waterRequest.candidate, waterRequest.radiusMeters)}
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
            zIndex={0}
          />
          <Circle
            center={waterRequest.origin}
            radius={waterRequest.radiusMeters}
            fillColor="rgba(11, 95, 255, 0.06)"
            strokeColor="rgba(11, 95, 255, 0.45)"
            strokeWidth={2}
            zIndex={1}
          />
          <Marker coordinate={waterRequest.candidate} title="Wasserpunkt" zIndex={2}>
            <View style={styles.waterMarker}>
              <Text style={styles.markerText}>≈</Text>
            </View>
          </Marker>
          {waterRequest.validatedPoints.map((point) => (
            <Marker
              key={point.id}
              coordinate={point.coordinate}
              title="Bereits platziert"
              zIndex={2}
            >
              <View style={styles.placedMarker} />
            </Marker>
          ))}
          {currentLocation && (
            <Marker coordinate={currentLocation} title="Aktueller Standort" zIndex={2}>
              <View style={styles.currentLocationDot} />
            </Marker>
          )}
          {selected && (
            <Marker coordinate={selected} title="Neuer Punkt" anchor={{ x: 0.5, y: 0.5 }} zIndex={3}>
              <View style={styles.selectedMarker}>
                <Text style={styles.markerText}>?</Text>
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
      <Text style={styles.hint}>
        Der orange ≈-Marker ist der abgelehnte Wasserpunkt. Blaue Punkte sind bereits platziert.
        Tippe auf die Karte für deinen neuen Punkt.
      </Text>
      <View style={styles.actions}>
        <PrimaryButton
          label="Punkt verwenden"
          onPress={confirm}
          disabled={!selected}
        />
        <PrimaryButton label="Abbrechen" variant="danger" onPress={cancel} />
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
  question: {
    color: colors.primaryDark,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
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
  waterMarker: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningText,
    borderWidth: 3,
    borderColor: colors.white,
  },
  placedMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.white,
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
  markerText: {
    color: colors.white,
    fontSize: 27,
    fontWeight: '900',
    lineHeight: 31,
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
  hint: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: {
    gap: 10,
  },
});
