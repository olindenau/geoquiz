import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  RasterSource,
  ViewAnnotation,
} from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Line, Polygon, Svg } from 'react-native-svg';

import { getCategoryColor } from '../lib/categories';
import { circlePolygon, toLngLat, zoomForRadius } from '../lib/geo';
import { formatDistance, type Coordinate } from '../lib/haversine';
import { MAP_TILE_CONFIG, type MapViewMode } from '../lib/mapView';
import { getNearestOpenPoint, type RoundPoint, type RoundSettings } from '../lib/round';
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
  const tile = MAP_TILE_CONFIG[mapView];
  const playColor = isDark ? '#93BDFD' : '#0B5FFF';

  const circleFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [
    {
      type: 'Feature',
      properties: {
        color: playColor,
        fillOpacity: isDark ? 0.2 : 0.1,
        lineColor: playColor,
        lineOpacity: 0.9,
        lineWidth: 3,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [circlePolygon(origin, settings.radiusMeters).map(toLngLat)],
      },
    },
    ...points.map((point) => {
      const categoryColor = getCategoryColor(point.question.category);
      const isWrong = point.answered && point.isCorrect === false;
      return {
        type: 'Feature' as const,
        properties: {
          color: isWrong ? colors.danger : categoryColor,
          fillOpacity: point.answered ? 0.07 : isDark ? 0.24 : 0.15,
          lineColor: isWrong ? colors.danger : categoryColor,
          lineOpacity: point.answered ? (isWrong ? 0.9 : 0.45) : isDark ? 1 : 0.85,
          lineWidth: point.answered ? 2 : 3,
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [circlePolygon(point.coordinate, settings.questionRadiusMeters).map(toLngLat)],
        },
      };
    }),
  ];
  const circlesData: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
    type: 'FeatureCollection',
    features: circleFeatures,
  };

  return (
    <View style={styles.container}>
      <Map style={StyleSheet.absoluteFill} mapStyle={blankMapStyle}>
        <Camera
          initialViewState={{
            center: toLngLat(origin),
            zoom: zoomForRadius(settings.radiusMeters, origin.latitude),
          }}
          maxZoom={tile.maxZoom}
        />
        <RasterSource key={mapView} id="tiles" tiles={[tile.url]} tileSize={256} maxzoom={tile.maxZoom}>
          <Layer id="tiles-raster" type="raster" />
        </RasterSource>
        <GeoJSONSource id="circles" data={circlesData}>
          <Layer
            id="circles-fill"
            type="fill"
            paint={{
              'fill-color': ['get', 'color'],
              'fill-opacity': ['get', 'fillOpacity'],
            }}
          />
          <Layer
            id="circles-line"
            type="line"
            paint={{
              'line-color': ['get', 'lineColor'],
              'line-opacity': ['get', 'lineOpacity'],
              'line-width': ['get', 'lineWidth'],
            }}
          />
        </GeoJSONSource>
        {points.map((point) => {
          const categoryColor = getCategoryColor(point.question.category);
          const isCorrect = point.answered && point.isCorrect === true;
          const isWrong = point.answered && point.isCorrect === false;
          return (
            <ViewAnnotation
              key={`${point.id}-${point.answered}-${point.isCorrect}`}
              lngLat={toLngLat(point.coordinate)}
            >
              <View
                style={[
                  styles.marker,
                  isCorrect
                    ? styles.markerDone
                    : isWrong
                      ? styles.markerWrong
                      : { backgroundColor: categoryColor },
                ]}
              >
                <Text style={[styles.markerText, isWrong && styles.markerTextWrong]}>
                  {point.answered ? '✓' : '?'}
                </Text>
              </View>
            </ViewAnnotation>
          );
        })}
        <ViewAnnotation lngLat={toLngLat(currentLocation)}>
          <View style={styles.userLocationContainer}>
            {heading === null || heading === undefined ? (
              <View style={styles.userLocation} />
            ) : (
              <Svg
                width={44}
                height={44}
                viewBox="0 0 100 100"
                accessibilityLabel={`Handyorientierung ${Math.round(heading)} Grad`}
                style={{ transform: [{ rotate: `${heading}deg` }] }}
              >
                <Line
                  x1="50"
                  y1="85"
                  x2="50"
                  y2="35"
                  stroke={colors.primaryDark}
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <Polygon
                  points="50,8 74,42 26,42"
                  fill={colors.primaryDark}
                  stroke={colors.white}
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
              </Svg>
            )}
          </View>
        </ViewAnnotation>
      </Map>
      <View style={styles.distanceBadge} pointerEvents="none">
        <Text style={styles.distanceText}>
          {nearest ? formatDistance(nearest.distance) : 'Alle Punkte geschafft'}
        </Text>
      </View>
      <View style={styles.attribution} pointerEvents="none">
        {tile.attribution.map((line) => (
          <Text key={line} style={[styles.attributionText, isDark && styles.attributionTextDark]}>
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
  markerWrong: {
    backgroundColor: colors.surface,
    borderColor: colors.danger,
  },
  markerTextWrong: {
    color: colors.danger,
    textDecorationLine: 'line-through',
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
