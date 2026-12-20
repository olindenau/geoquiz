import type { Coordinate } from './haversine';
import {
  createRoundPointsWithSettings,
  type RoundPoint,
  type RoundSettings,
} from './round';
import type { QuizQuestion } from '../data/questions';

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';
const REQUEST_DELAY_MS = 1100;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_GENERATION_ATTEMPTS = 3;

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
      'Die Geoprüfung ist gerade nicht erreichbar. Bitte versuche den Rundenstart in einem Moment erneut.',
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
 * Erzeugt eine Runde und prüft die Kandidaten über OpenStreetMap/Nominatim.
 * Die öffentliche Schnittstelle wird sequenziell mit Pause aufgerufen, um ihr
 * Nutzungslimit von höchstens einer Anfrage pro Sekunde einzuhalten.
 */
export async function createGeoValidatedRoundPoints(
  origin: Coordinate,
  settings: RoundSettings,
  questionSet: QuizQuestion[],
  random: () => number = Math.random,
  fetcher: FetchLike = fetch,
): Promise<RoundPoint[]> {
  const originCountryCode = await getOriginCountryCode(origin, fetcher);
  let lastRejection = '';

  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const points = createRoundPointsWithSettings(origin, settings, questionSet, random);
    let rejected = false;

    for (let index = 0; index < points.length; index += 1) {
      await wait(REQUEST_DELAY_MS);
      const decision = await checkPoint(points[index].coordinate, originCountryCode, fetcher);
      if (decision !== 'ok') {
        lastRejection =
          decision === 'water'
            ? 'Ein Fragepunkt lag in Wasser.'
            : 'Ein Fragepunkt lag außerhalb des Startlands.';
        rejected = true;
        break;
      }
    }

    if (!rejected) {
      return points;
    }
  }

  throw new GeoValidationError(
    `${lastRejection} Bitte starte die Runde mit einem anderen Startpunkt oder kleinerem Radius erneut.`,
  );
}
