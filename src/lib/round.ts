import { questions as exampleQuestions, type QuizQuestion } from '../data/questions';
import { haversine, type Coordinate } from './haversine';

export const POINT_COUNT = 5;
export const ROUND_RADIUS_METERS = 1200;
export const MIN_ROUND_RADIUS_METERS = 50;
export const MAX_ROUND_RADIUS_METERS = 5000;
export const MIN_POINT_RADIUS_METERS = 350;
export const MIN_POINT_SEPARATION_METERS = 120;
export const QUESTION_RADIUS_METERS = 30;
export const MIN_QUESTION_RADIUS_METERS = 10;
export const MAX_QUESTION_RADIUS_METERS = 200;
export const QUESTION_RADIUS_BUFFER_METERS = 10;

export type RoundSettings = {
  radiusMeters: number;
  pointCount: number;
  questionRadiusMeters: number;
};

export const DEFAULT_ROUND_SETTINGS: RoundSettings = {
  radiusMeters: ROUND_RADIUS_METERS,
  pointCount: POINT_COUNT,
  questionRadiusMeters: QUESTION_RADIUS_METERS,
};

export type RoundPoint = {
  id: string;
  coordinate: Coordinate;
  question: QuizQuestion;
  answered: boolean;
  selectedAnswerIndex: number | null;
  isCorrect: boolean | null;
};

export function parseRoundSettings(
  radiusInput: string,
  pointCountInput: string,
  questionRadiusInput: string,
): RoundSettings {
  return {
    radiusMeters: Number(radiusInput.replace(',', '.')),
    pointCount: Number(pointCountInput),
    questionRadiusMeters: Number(questionRadiusInput.replace(',', '.')),
  };
}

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

export function getRoundSettingsError(
  settings: RoundSettings,
  availableQuestions: number = exampleQuestions.length,
): string | null {
  if (
    !Number.isFinite(settings.radiusMeters) ||
    settings.radiusMeters < MIN_ROUND_RADIUS_METERS ||
    settings.radiusMeters > MAX_ROUND_RADIUS_METERS
  ) {
    return `Der Spielfeld-Radius muss zwischen ${MIN_ROUND_RADIUS_METERS} und ${MAX_ROUND_RADIUS_METERS} Metern liegen.`;
  }

  if (availableQuestions < 1) {
    return 'Für diese Sprache und Kategorieauswahl sind keine Fragen vorhanden.';
  }

  if (
    !Number.isInteger(settings.pointCount) ||
    settings.pointCount < 1 ||
    settings.pointCount > availableQuestions
  ) {
    return `Die Anzahl der Fragepunkte muss eine ganze Zahl von 1 bis ${availableQuestions} sein.`;
  }

  if (
    !Number.isFinite(settings.questionRadiusMeters) ||
    settings.questionRadiusMeters < MIN_QUESTION_RADIUS_METERS ||
    settings.questionRadiusMeters > MAX_QUESTION_RADIUS_METERS
  ) {
    return `Der Fragenradius muss zwischen ${MIN_QUESTION_RADIUS_METERS} und ${MAX_QUESTION_RADIUS_METERS} Metern liegen.`;
  }

  if (settings.questionRadiusMeters + QUESTION_RADIUS_BUFFER_METERS > settings.radiusMeters) {
    return `Der Fragenradius muss mindestens ${QUESTION_RADIUS_BUFFER_METERS} Meter kleiner als der Spielfeld-Radius sein.`;
  }

  return null;
}

/**
 * Erzeugt eine einzelne Zielkoordinate innerhalb des Spielfelds.
 * Bereits akzeptierte Koordinaten werden für den Mindestabstand berücksichtigt.
 */
export function createRoundPointCoordinate(
  origin: Coordinate,
  settings: RoundSettings,
  existingCoordinates: Coordinate[] = [],
  random: () => number = Math.random,
): Coordinate {
  const { radiusMeters, questionRadiusMeters } = settings;
  // Bei kleinen Radien Punkte näher am Startpunkt platzieren und den
  // Mindestabstand ebenfalls verkleinern, damit überhaupt ein Landpunkt gefunden werden kann.
  const minimumDistance = Math.min(
    MIN_POINT_RADIUS_METERS,
    Math.max(questionRadiusMeters + QUESTION_RADIUS_BUFFER_METERS, radiusMeters * 0.5),
    radiusMeters * 0.5,
  );
  const minimumSeparation = Math.min(
    MIN_POINT_SEPARATION_METERS,
    Math.max(questionRadiusMeters + 5, radiusMeters * 0.2),
    radiusMeters * 0.5,
  );
  const separationFrom = (candidate: Coordinate): number => {
    if (existingCoordinates.length === 0) {
      return Number.POSITIVE_INFINITY;
    }
    return Math.min(...existingCoordinates.map((existing) => haversine(candidate, existing)));
  };

  let bestCoordinate = destination(origin, minimumDistance, random() * Math.PI * 2);
  let bestSeparation = separationFrom(bestCoordinate);

  // Versuche, sehr nah beieinanderliegende Ziele zu vermeiden.
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const distance =
      minimumDistance + random() * Math.max(0, radiusMeters - minimumDistance);
    const candidate = destination(origin, distance, random() * Math.PI * 2);
    const separation = separationFrom(candidate);
    if (separation >= minimumSeparation) {
      return candidate;
    }
    if (separation > bestSeparation) {
      bestCoordinate = candidate;
      bestSeparation = separation;
    }
  }

  return bestCoordinate;
}

/** Erzeugt einen einzelnen Rundepunkt mit unveränderter Fragenzuordnung. */
export function createRoundPoint(
  origin: Coordinate,
  settings: RoundSettings,
  index: number,
  question: QuizQuestion,
  existingCoordinates: Coordinate[] = [],
  random: () => number = Math.random,
): RoundPoint {
  return {
    id: `point-${index + 1}`,
    coordinate: createRoundPointCoordinate(origin, settings, existingCoordinates, random),
    question,
    answered: false,
    selectedAnswerIndex: null,
    isCorrect: null,
  };
}

/** Erzeugt die konfigurierte Anzahl eindeutiger Ziele und mischt die Fragen. */
export function createRoundPointsWithSettings(
  origin: Coordinate,
  settings: RoundSettings,
  questionSet: QuizQuestion[] = exampleQuestions,
  random: () => number = Math.random,
): RoundPoint[] {
  const settingsError = getRoundSettingsError(settings, questionSet.length);
  if (settingsError) {
    throw new Error(settingsError);
  }

  const { pointCount } = settings;
  const selectedQuestions = shuffledQuestions(questionSet, random).slice(0, pointCount);
  const points: RoundPoint[] = [];

  for (let index = 0; index < pointCount; index += 1) {
    points.push(
      createRoundPoint(
        origin,
        settings,
        index,
        selectedQuestions[index],
        points.map((point) => point.coordinate),
        random,
      ),
    );
  }

  return points;
}

/** Behält die ursprüngliche Standard-Runde bei. */
export function createRoundPoints(
  origin: Coordinate,
  questionSet: QuizQuestion[] = exampleQuestions,
  random: () => number = Math.random,
): RoundPoint[] {
  return createRoundPointsWithSettings(origin, DEFAULT_ROUND_SETTINGS, questionSet, random);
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
