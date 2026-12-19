import { questions as exampleQuestions, type QuizQuestion } from '../data/questions';
import { haversine, type Coordinate } from './haversine';

export const POINT_COUNT = 5;
export const ROUND_RADIUS_METERS = 1200;
export const MIN_POINT_RADIUS_METERS = 350;
export const MIN_POINT_SEPARATION_METERS = 120;
export const QUESTION_RADIUS_METERS = 30;

export type RoundPoint = {
  id: string;
  coordinate: Coordinate;
  question: QuizQuestion;
  answered: boolean;
  selectedAnswerIndex: number | null;
  isCorrect: boolean | null;
};

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function destination(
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

function shuffledQuestions(questions: QuizQuestion[], random: () => number): QuizQuestion[] {
  const result = [...questions];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(random() * (index + 1));
    [result[index], result[otherIndex]] = [result[otherIndex], result[index]];
  }
  return result;
}

/** Erzeugt fünf eindeutige Ziele und mischt die Fragen für diese Runde. */
export function createRoundPoints(
  origin: Coordinate,
  questionSet: QuizQuestion[] = exampleQuestions,
  random: () => number = Math.random,
): RoundPoint[] {
  if (questionSet.length < POINT_COUNT) {
    throw new Error(`Für eine Runde werden mindestens ${POINT_COUNT} Fragen benötigt.`);
  }

  const selectedQuestions = shuffledQuestions(questionSet, random).slice(0, POINT_COUNT);
  const points: RoundPoint[] = [];

  for (let index = 0; index < POINT_COUNT; index += 1) {
    let coordinate = destination(origin, MIN_POINT_RADIUS_METERS, random() * Math.PI * 2);

    // Versuche, sehr nah beieinanderliegende Ziele zu vermeiden.
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const distance =
        MIN_POINT_RADIUS_METERS +
        random() * (ROUND_RADIUS_METERS - MIN_POINT_RADIUS_METERS);
      const candidate = destination(origin, distance, random() * Math.PI * 2);
      coordinate = candidate;
      if (
        points.every(
          (point) => haversine(candidate, point.coordinate) >= MIN_POINT_SEPARATION_METERS,
        )
      ) {
        break;
      }
    }

    points.push({
      id: `point-${index + 1}`,
      coordinate,
      question: selectedQuestions[index],
      answered: false,
      selectedAnswerIndex: null,
      isCorrect: null,
    });
  }

  return points;
}

export function getNearestOpenPoint(
  points: RoundPoint[],
  location: Coordinate,
): { point: RoundPoint; distance: number } | null {
  let nearest: { point: RoundPoint; distance: number } | null = null;

  for (const point of points) {
    if (point.answered) {
      continue;
    }
    const distance = haversine(location, point.coordinate);
    if (nearest === null || distance < nearest.distance) {
      nearest = { point, distance };
    }
  }

  return nearest;
}
