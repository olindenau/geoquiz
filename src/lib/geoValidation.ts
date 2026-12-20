import type { Coordinate } from './haversine';
import {
  createRoundPointCoordinate,
  createRoundPointsWithSettings,
  type RoundPoint,
  type RoundSettings,
} from './round';
import type { QuizQuestion } from '../data/questions';

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';
const REQUEST_DELAY_MS = 1100;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_POINT_ATTEMPTS = 5;

export class GeoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeoValidationError';
  }
}

type NominatimResult = {
  category?: string;
  type?: string;
  display_name?: string;
  address?: Record<string, unknown>;
  extratags?: Record<string, unknown>;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const WATER_WORDS = /\b(wasser|water|lake|see|meer|sea|ocean|river|fluss|canal|kanal|reservoir|teich|pond|wetland|Sumpf|Sümpfe)\b/i;

function lower(value: unknown): string {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

/** Konservative Erkennung anhand der Nominatim-Kategorie und -Tags. */
export function isWaterNominatimResult(result: NominatimResult): boolean {
  const category = lower(result.category);
  const type = lower(result.type);
  if (category === 'waterway' || category === 'natural' && /water|wetland/.test(type)) {
    return true;
  }
  if (['water', 'lake', 'reservoir', 'basin', 'sea', 'ocean', 'river', 'canal', 'stream'].includes(type)) {
    return true;
  }

  const tags = [result.display_name, ...(Object.values(result.address ?? {})), ...(Object.values(result.extratags ?? {}))]
    .filter((value): value is string => typeof value === 'string')
    .join(' ');
  return WATER_WORDS.test(tags);
}

function countryCode(result: NominatimResult): string | null {
  const code = result.address?.['country_code'];
  return typeof code === 'string' && code.length > 0 ? code.toLowerCase() : null;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function fetchNominatim(
  coordinate: Coordinate,
  zoom: number,
  fetcher: FetchLike,
): Promise<NominatimResult> {
  const parameters = new URLSearchParams({
    format: 'jsonv2',
    lat: String(coordinate.latitude),
    lon: String(coordinate.longitude),
    zoom: String(zoom),
    addressdetails: '1',
    extratags: '1',
  });
  if (zoom === 18) {
    parameters.set('layer', 'natural');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetcher(`${NOMINATIM_ENDPOINT}?${parameters.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GeoQuiz/1.0 (https://github.com/olindenau/geoquiz)',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }
    return (await response.json()) as NominatimResult;
  } catch {
    throw new GeoValidationError(
      'Die Online-Geoprüfung ist nicht erreichbar. Prüfe die Internetverbindung und versuche den Rundenstart erneut.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function getOriginCountryCode(
  origin: Coordinate,
  fetcher: FetchLike,
): Promise<string> {
  const result = await fetchNominatim(origin, 3, fetcher);
  const code = countryCode(result);
  if (!code) {
    throw new GeoValidationError(
      'Der Startpunkt konnte nicht einer Ländergrenze zugeordnet werden. Bitte wähle einen anderen Startpunkt.',
    );
  }
  return code;
}

type PointDecision = 'ok' | 'water' | 'border';

async function checkPoint(
  coordinate: Coordinate,
  originCountryCode: string,
  fetcher: FetchLike,
): Promise<PointDecision> {
  const result = await fetchNominatim(coordinate, 18, fetcher);
  if (isWaterNominatimResult(result)) {
    return 'water';
  }
  const code = countryCode(result);
  if (!code) {
    throw new GeoValidationError(
      'Ein Fragepunkt konnte nicht einer Ländergrenze zugeordnet werden. Bitte versuche es erneut.',
    );
  }
  if (code !== originCountryCode) {
    return 'border';
  }
  return 'ok';
}

/**
 * Erzeugt eine Runde und prüft jeden Kandidaten über OpenStreetMap/Nominatim.
 * Gültig geprüfte Punkte bleiben unverändert. Ein abgelehnter Punkt wird einzeln
 * neu erzeugt; dabei werden die bereits akzeptierten und übrigen Punkte für den
 * Mindestabstand berücksichtigt. Die öffentliche Schnittstelle wird sequenziell
 * mit Pause aufgerufen, um ihr Nutzungslimit einzuhalten.
 */
export async function createGeoValidatedRoundPoints(
  origin: Coordinate,
  settings: RoundSettings,
  questionSet: QuizQuestion[],
  random: () => number = Math.random,
  fetcher: FetchLike = fetch,
  requestDelayMs: number = REQUEST_DELAY_MS,
): Promise<RoundPoint[]> {
  const originCountryCode = await getOriginCountryCode(origin, fetcher);
  const candidates = createRoundPointsWithSettings(origin, settings, questionSet, random);
  const validatedPoints: RoundPoint[] = [];

  for (let pointIndex = 0; pointIndex < candidates.length; pointIndex += 1) {
    let candidate = { ...candidates[pointIndex] };
    let lastRejection = '';
    let accepted = false;

    for (let attempt = 0; attempt < MAX_POINT_ATTEMPTS; attempt += 1) {
      if (requestDelayMs > 0) {
        await wait(requestDelayMs);
      }
      const decision = await checkPoint(candidate.coordinate, originCountryCode, fetcher);
      if (decision === 'ok') {
        validatedPoints.push(candidate);
        accepted = true;
        break;
      }

      lastRejection =
        decision === 'water'
          ? 'Ein Fragepunkt lag in Wasser.'
          : 'Ein Fragepunkt lag außerhalb des Startlands.';

      if (attempt + 1 < MAX_POINT_ATTEMPTS) {
        const referenceCoordinates = [
          ...validatedPoints.map((point) => point.coordinate),
          candidate.coordinate,
          ...candidates.slice(pointIndex + 1).map((point) => point.coordinate),
        ];
        candidate = {
          ...candidate,
          coordinate: createRoundPointCoordinate(
            origin,
            settings,
            referenceCoordinates,
            random,
          ),
        };
      }
    }

    if (!accepted) {
      throw new GeoValidationError(
        `${lastRejection} Der Fragepunkt ${pointIndex + 1} konnte nach mehreren Versuchen nicht sicher ersetzt werden. Bitte versuche den Rundenstart erneut.`,
      );
    }
  }

  return validatedPoints;
}
