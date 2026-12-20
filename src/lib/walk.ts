import type { QuizQuestion } from '../data/questions';
import { haversine, type Coordinate } from './haversine';
import type { RoundPoint, RoundSettings } from './round';

/** Gesamtlänge der Wegstrecke über alle Wegpunkte. */
export function pathLength(waypoints: Coordinate[]): number {
  let total = 0;
  for (let index = 1; index < waypoints.length; index += 1) {
    total += haversine(waypoints[index - 1], waypoints[index]);
  }
  return total;
}

/** Interpoliert eine Koordinate an einer Distanz entlang der Polyline. */
export function coordinateAtDistance(waypoints: Coordinate[], distance: number): Coordinate {
  let remaining = Math.max(0, distance);
  for (let index = 1; index < waypoints.length; index += 1) {
    const start = waypoints[index - 1];
    const end = waypoints[index];
    const segment = haversine(start, end);
    if (remaining <= segment || index === waypoints.length - 1) {
      const ratio = segment === 0 ? 0 : Math.min(1, remaining / segment);
      return {
        latitude: start.latitude + (end.latitude - start.latitude) * ratio,
        longitude: start.longitude + (end.longitude - start.longitude) * ratio,
      };
    }
    remaining -= segment;
  }
  return waypoints[waypoints.length - 1];
}

/**
 * Platziert die Fragepunkte gleichmäßig entlang der Wegstrecke: Die Strecke
 * wird in `pointCount` gleich lange Abschnitte geteilt und pro Abschnitt wird
 * die Frage in seiner Mitte platziert.
 */
export function createWalkingRoundPoints(
  waypoints: Coordinate[],
  settings: RoundSettings,
  questions: QuizQuestion[],
): RoundPoint[] {
  const total = pathLength(waypoints);
  const points: RoundPoint[] = [];
  for (let index = 0; index < settings.pointCount; index += 1) {
    const distance = total > 0 ? ((index + 0.5) / settings.pointCount) * total : 0;
    points.push({
      id: `point-${index + 1}`,
      coordinate: coordinateAtDistance(waypoints, distance),
      question: questions[index],
      answered: false,
      selectedAnswerIndex: null,
      isCorrect: null,
    });
  }
  return points;
}
