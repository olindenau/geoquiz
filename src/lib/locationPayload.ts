import type { Coordinate } from './haversine';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function coordinateFromRecord(record: UnknownRecord): Coordinate | null {
  const coordinates = asRecord(record.coordinates) ?? asRecord(record.coords);
  if (
    coordinates &&
    typeof coordinates.latitude === 'number' &&
    typeof coordinates.longitude === 'number' &&
    Number.isFinite(coordinates.latitude) &&
    Number.isFinite(coordinates.longitude)
  ) {
    return {
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
    };
  }
  return null;
}

/**
 * Liest eine Koordinate aus dem neuen Position-Format oder dem legacy
 * TaskManager-Format `{ locations: [{ coords: ... }] }`.
 */
export function extractCoordinate(payload: unknown): Coordinate | null {
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const coordinate = extractCoordinate(entry);
      if (coordinate) {
        return coordinate;
      }
    }
    return null;
  }

  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const direct = coordinateFromRecord(record);
  if (direct) {
    return direct;
  }

  if (record.data && record.data !== payload) {
    const nested = extractCoordinate(record.data);
    if (nested) {
      return nested;
    }
  }

  if (record.locations && record.locations !== payload) {
    return extractCoordinate(record.locations);
  }
  return null;
}
