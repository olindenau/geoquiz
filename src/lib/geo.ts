import type { Coordinate } from './haversine';

/** MapLibre-Koordinate: [Längengrad, Breitengrad]. */
export type LngLat = [number, number];

export function toLngLat(coordinate: Coordinate): LngLat {
  return [coordinate.longitude, coordinate.latitude];
}

export function fromLngLat(lngLat: LngLat): Coordinate {
  return { longitude: lngLat[0], latitude: lngLat[1] };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

/** Zielkoordinate aus Start, Distanz und Peilung ( wie in der Runden-Erzeugung ). */
export function destination(
  origin: Coordinate,
  distanceMeters: number,
  bearingRadians: number,
): Coordinate {
  const earthRadius = 6_371_000;
  const angularDistance = distanceMeters / earthRadius;
  const originLatitude = toRadians(origin.latitude);
  const originLongitude = toRadians(origin.longitude);

  const latitude = Math.asin(
    Math.sin(originLatitude) * Math.cos(angularDistance) +
      Math.cos(originLatitude) * Math.sin(angularDistance) * Math.cos(bearingRadians),
  );
  const longitude =
    originLongitude +
    Math.atan2(
      Math.sin(bearingRadians) * Math.sin(angularDistance) * Math.cos(originLatitude),
      Math.cos(angularDistance) - Math.sin(originLatitude) * Math.sin(latitude),
    );

  return {
    latitude: toDegrees(latitude),
    longitude: ((toDegrees(longitude) + 540) % 360) - 180,
  };
}

/** Geschlossener Kreis als Polygon-Koordinaten (für GeoJSON-Flächen). */
export function circlePolygon(
  center: Coordinate,
  radiusMeters: number,
  segments = 64,
): Coordinate[] {
  const coordinates: Coordinate[] = [];
  for (let index = 0; index < segments; index += 1) {
    coordinates.push(destination(center, radiusMeters, (index / segments) * Math.PI * 2));
  }
  coordinates.push(coordinates[0]);
  return coordinates;
}

/** Zoom-Stufe, damit ein Kreis mit gegebenem Radius gut in die Karte passt. */
export function zoomForRadius(radiusMeters: number, latitude: number): number {
  const metersPerPixel = radiusMeters / 150;
  const worldWidth = 40_075_016.686 * Math.cos(toRadians(latitude));
  const zoom = Math.log2(worldWidth / (256 * metersPerPixel));
  return Math.min(19, Math.max(10, zoom));
}
