import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  RasterSource,
  ViewAnnotation,
} from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { circlePolygon, fromLngLat, toLngLat, zoomForRadius } from '../lib/geo';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { useGame } from '../state/GameContext';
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

export default function ReviewScreen() {
  const { phase, points, settings, origin, movePoint, confirmReview, cancelReview } = useGame();

  useEffect(() => {
    return () => {
      // Verlässt der Spieler die Vorschau ohne zu bestätigen oder abzubrechen
      // (z. B. Hardware-Zurück), wird der Rundenstart sauber beendet,
      // damit Fragenverwaltung und Startseiten nicht gesperrt bleiben.
      cancelReview();
    };
  }, [cancelReview]);

  if (phase !== 'review' || !origin) {
    return <SafeAreaView style={styles.safeArea} />;
  }

  const tile = MAP_TILE_CONFIG.topographic;

  const originCircle: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [circlePolygon(origin, settings.radiusMeters).map(toLngLat)],
        },
      },
    ],
  };

  const start = () => {
    confirmReview();
    router.replace('/game');
  };

  const cancel = () => {
    cancelReview();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Text style={styles.title}>Punkte überprüfen</Text>
      <Text style={styles.description}>
        Alle {points.length} Fragepunkte sind gesetzt. Ziehe einen Punkt mit dem Finger an die
        gewünschte Position – so kannst du Punkte im Wasser an Land verschieben.
      </Text>
      <View style={styles.mapContainer}>
        <Map style={StyleSheet.absoluteFill} mapStyle={blankMapStyle}>
          <Camera
            initialViewState={{
              center: toLngLat(origin),
              zoom: zoomForRadius(settings.radiusMeters, origin.latitude),
            }}
            maxZoom={tile.maxZoom}
          />
          <RasterSource id="tiles" tiles={[tile.url]} tileSize={256} maxzoom={tile.maxZoom}>
            <Layer id="tiles-raster" type="raster" />
          </RasterSource>
          <GeoJSONSource id="origin-circle" data={originCircle}>
            <Layer
              id="origin-circle-fill"
              type="fill"
              paint={{ 'fill-color': colors.primary, 'fill-opacity': 0.06 }}
            />
            <Layer
              id="origin-circle-line"
              type="line"
              paint={{ 'line-color': colors.primary, 'line-width': 2, 'line-opacity': 0.45 }}
            />
          </GeoJSONSource>
          <ViewAnnotation lngLat={toLngLat(origin)}>
            <View style={styles.originDot} />
          </ViewAnnotation>
          {points.map((point, index) => (
            <ViewAnnotation
              key={point.id}
              lngLat={toLngLat(point.coordinate)}
              title={`Punkt ${index + 1}: ${point.question.category}`}
              draggable
              onDragEnd={(event) => movePoint(point.id, fromLngLat(event.nativeEvent.lngLat))}
            >
              <View style={styles.pointMarker}>
                <Text style={styles.pointMarkerText}>{index + 1}</Text>
              </View>
            </ViewAnnotation>
          ))}
        </Map>
        <View style={styles.attribution} pointerEvents="none">
          {tile.attribution.map((line) => (
            <Text key={line} style={styles.attributionText}>{line}</Text>
          ))}
        </View>
      </View>
      <Text style={styles.hint}>
        Prüfe die Punkte besonders auf Wasserflächen und verschiebe sie bei Bedarf an Land. Die
        Verschiebung wird direkt übernommen.
      </Text>
      <View style={styles.actions}>
        <PrimaryButton label="Runde starten" onPress={start} />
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
  title: {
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
  originDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
  },
  pointMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryDark,
    borderWidth: 3,
    borderColor: colors.white,
  },
  pointMarkerText: {
    color: colors.white,
    fontSize: 18,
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
