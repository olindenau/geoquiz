import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, UrlTile } from 'react-native-maps';

import { formatDistance, type Coordinate } from '../lib/haversine';
import { getNearestOpenPoint, type RoundPoint } from '../lib/round';
import { colors } from '../theme';

type QuizMapProps = {
  currentLocation: Coordinate | null;
  points: RoundPoint[];
};

// OpenTopoMap nutzt OSM- und SRTM-Daten. Die offizielle OSM-Standardquelle
// blockt generische Android-UrlTile-User-Agents nach ihrer aktuellen Richtlinie.
const MAP_TILE_URL = 'https://tile.opentopomap.org/{z}/{x}/{y}.png';

export function QuizMap({ currentLocation, points }: QuizMapProps) {
  if (!currentLocation) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.placeholderText}>Standort wird gesucht …</Text>
      </View>
    );
  }

  const nearest = getNearestOpenPoint(points, currentLocation);
  const initialRegion = {
    latitude: currentLocation.latitude,
    longitude: currentLocation.longitude,
    latitudeDelta: 0.035,
    longitudeDelta: 0.035,
  };

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        mapType={Platform.OS === 'android' ? 'none' : 'standard'}
        showsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        <UrlTile urlTemplate={MAP_TILE_URL} maximumZ={17} />
        <Marker coordinate={currentLocation} title="Dein Standort" anchor={{ x: 0.5, y: 0.5 }}>
          <View collapsable={false} style={styles.userLocation} />
        </Marker>
        {points.map((point) => (
          <Marker
            key={`${point.id}-${point.answered}`}
            coordinate={point.coordinate}
            title={point.answered ? 'Punkt geschafft' : 'Quizpunkt'}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View
              collapsable={false}
              style={[styles.marker, point.answered ? styles.markerDone : styles.markerOpen]}
            >
              <Text style={styles.markerText}>{point.answered ? '✓' : '?'}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
      <View style={styles.distanceBadge} pointerEvents="none">
        <Text style={styles.distanceText}>
          {nearest ? formatDistance(nearest.distance) : 'Alle Punkte geschafft'}
        </Text>
      </View>
      <View style={styles.attribution} pointerEvents="none">
        <Text style={styles.attributionText}>
          Kartendaten: © OpenStreetMap-Mitwirkende, SRTM
        </Text>
        <Text style={styles.attributionText}>
          Kartendarstellung: © OpenTopoMap (CC-BY-SA)
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 260,
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  placeholder: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderText: {
    color: colors.muted,
    fontSize: 17,
  },
  userLocation: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
  },
  marker: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
  },
  markerOpen: {
    backgroundColor: colors.danger,
  },
  markerDone: {
    backgroundColor: colors.success,
  },
  markerText: {
    color: colors.white,
    fontSize: 27,
    fontWeight: '900',
    lineHeight: 31,
  },
  distanceBadge: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  distanceText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    left: 6,
    alignItems: 'flex-end',
    gap: 2,
  },
  attributionText: {
    color: colors.text,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
});
