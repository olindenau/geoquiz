export type Coordinate = {
  latitude: number;
  longitude: number;
};

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Berechnet die Luftlinien-Distanz zwischen zwei Koordinaten in Metern. */
export function haversine(from: Coordinate, to: Coordinate): number {
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);

  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const centralAngle = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * centralAngle;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters)) {
    return 'Standort wird gesucht';
  }

  const roundedMeters = Math.max(0, Math.round(meters));
  if (roundedMeters < 1000) {
    return `noch ${roundedMeters} m`;
  }

  const kilometers = (roundedMeters / 1000).toFixed(1).replace('.', ',');
  return `noch ${kilometers} km`;
}
