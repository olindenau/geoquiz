import React from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import MapView, { Circle, Marker, UrlTile } from 'react-native-maps';

import { getCategoryColor, withAlpha } from '../lib/categories';
import { formatDistance, type Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG, type MapViewMode } from '../lib/mapView';
import { getNearestOpenPoint, type RoundPoint, type RoundSettings } from '../lib/round';
import { colors } from '../theme';

type QuizMapProps = {
  origin: Coordinate | null;
  currentLocation: Coordinate | null;
  points: RoundPoint[];
  settings: RoundSettings;
  mapView: MapViewMode;
  /** Himmelsrichtung in Grad aus Location.watchHeadingAsync. */
  heading?: number | null;
};

export function QuizMap({
  origin,
  currentLocation,
  points,
  settings,
  mapView,
  heading = null,
}: QuizMapProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  if (!origin || !currentLocation) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.placeholderText}>Standort wird gesucht …</Text>
      </View>
    );
  }

  const nearest = getNearestOpenPoint(points, currentLocation);
  const latitudeDelta = Math.max(0.035, (settings.radiusMeters * 2.5) / 111_320);
  const longitudeDelta = Math.max(
    0.035,
    (settings.radiusMeters * 2.5) /
      (111_320 * Math.max(0.2, Math.cos((origin.latitude * Math.PI) / 180))),
  );
  const initialRegion = {
    latitude: origin.latitude,
    longitude: origin.longitude,
    latitudeDelta,
    longitudeDelta,
  };
  const mapType = Platform.OS === 'android' ? 'none' : 'standard';
  const tile = MAP_TILE_CONFIG[mapView];
  const playStroke = isDark ? 'rgba(147, 197, 253, 0.95)' : 'rgba(11, 95, 255, 0.72)';
  const playFill = isDark ? 'rgba(96, 165, 250, 0.20)' : 'rgba(11, 95, 255, 0.10)';

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        mapType={mapType}
        showsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        <UrlTile
          key={mapView}
          urlTemplate={tile.url}
          maximumNativeZ={17}
          maximumZ={20}
          zIndex={0}
        />
        <Circle
          center={origin}
          radius={settings.radiusMeters}
          fillColor={playFill}
          strokeColor={playStroke}
          strokeWidth={3}
          zIndex={1}
        />
        {points.map((point) => {
          const categoryColor = getCategoryColor(point.question.category);
          return (
            <Circle
              key={`question-circle-${point.id}`}
              center={point.coordinate}
              radius={settings.questionRadiusMeters}
              fillColor={withAlpha(categoryColor, point.answered ? 0.07 : isDark ? 0.24 : 0.15)}
              strokeColor={withAlpha(categoryColor, point.answered ? 0.45 : isDark ? 1 : 0.85)}
              strokeWidth={point.answered ? 2 : 3}
              zIndex={1}
            />
          );
        })}
        <Marker
          coordinate={currentLocation}
          title="Dein Standort"
          anchor={{ x: 0.5, y: 0.5 }}
          zIndex={2}
        >
          <View collapsable={false} style={styles.userLocationContainer}>
            {heading === null || heading === undefined ? (
              <View style={styles.userLocation} />
            ) : (
              <Text
                accessibilityLabel={`Handyorientierung ${Math.round(heading)} Grad`}
                style={[styles.headingArrow, { transform: [{ rotate: `${heading}deg` }] }]}
              >
                ▲
              </Text>
            )}
          </View>
        </Marker>
        {points.map((point) => {
          const categoryColor = getCategoryColor(point.question.category);
          return (
            <Marker
              key={`${point.id}-${point.answered}`}
              coordinate={point.coordinate}
              title={point.answered ? 'Punkt geschafft' : point.question.category}
              anchor={{ x: 0.5, y: 0.5 }}
              zIndex={2}
            >
              <View
                collapsable={false}
                style={[
                  styles.marker,
                  point.answered ? styles.markerDone : { backgroundColor: categoryColor },
                ]}
              >
                <Text style={styles.markerText}>{point.answered ? '✓' : '?'}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>
      <View style={styles.distanceBadge} pointerEvents="none">
        <Text style={styles.distanceText}>
          {nearest ? formatDistance(nearest.distance) : 'Alle Punkte geschafft'}
        </Text>
      </View>
      <View style={styles.attribution} pointerEvents="none">
        {tile.attribution.map((line) => (
          <Text
            key={line}
            style={[
              styles.attributionText,
              isDark && styles.attributionTextDark,
            ]}
          >
            {line}
          </Text>
        ))}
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
  userLocationContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  userLocation: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.white,
  },
  headingArrow: {
    color: colors.primaryDark,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '900',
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
  attributionTextDark: {
    color: colors.white,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
  },
});
