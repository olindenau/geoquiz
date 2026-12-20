import type { Coordinate } from './haversine';
import {
  createRoundPoint,
  getRoundSettingsError,
  type RoundPoint,
  type RoundSettings,
} from './round';
import { shuffleItems } from './questionSelection';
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

/** Ein Punkt lag im Wasser; die Platzierung kann manuell übernommen werden. */
export type WaterPointRequest = {
  pointIndex: number;
  question: QuizQuestion;
  candidate: Coordinate;
  validatedPoints: RoundPoint[];
};

/**
 * Wird aufgerufen, wenn ein Kandidatenpunkt im Wasser liegt. Der Rückgabewert
 * ist die manuell gewählte Ersatzkoordinate, die erneut geprüft wird.
 */
export type WaterPointHandler = (request: WaterPointRequest) => Promise<Coordinate>;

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
  naturalLayer = false,
): Promise<NominatimResult> {
  const parameters = new URLSearchParams({
    format: 'jsonv2',
    lat: String(coordinate.latitude),
    lon: String(coordinate.longitude),
    zoom: String(zoom),
    addressdetails: '1',
    extratags: '1',
  });
  if (naturalLayer) {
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
    if (response.status === 429 || response.status === 403) {
      throw new GeoValidationError(
        `Der Geodienst hat die Anfrage vorübergehend abgelehnt (HTTP ${response.status}). Bitte warte einen Moment und versuche es erneut.`,
      );
    }
    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }
    return (await response.json()) as NominatimResult;
  } catch (error) {
    if (error instanceof GeoValidationError) {
      throw error;
    }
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
  requestDelayMs: number,
): Promise<PointDecision> {
  const result = await fetchNominatim(coordinate, 18, fetcher);
  if (isWaterNominatimResult(result)) {
    return 'water';
  }

  // Nominatim kann bei Seen auch eine Verwaltungsrelation zurückgeben. In diesem
  // Fall prüft der Natur-Layer erneut. Bei Straßen wird ein nahe gelegener Bach
  // dagegen nicht fälschlich als Wasserpunkt behandelt.
  let naturalResult: NominatimResult | null = null;
  if (result.category === 'boundary') {
    if (requestDelayMs > 0) {
      await wait(requestDelayMs);
    }
    naturalResult = await fetchNominatim(coordinate, 18, fetcher, true);
    if (isWaterNominatimResult(naturalResult)) {
      return 'water';
    }
  }

  const code = countryCode(result) ?? (naturalResult ? countryCode(naturalResult) : null);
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
 * Erzeugt Punkte nacheinander und prüft jeden Kandidaten über Nominatim.
 * Gültig geprüfte Punkte bleiben unverändert. Ein abgelehnter Punkt wird einzeln
 * neu erzeugt; akzeptierte Punkte und der abgelehnte Kandidat dienen dabei als
 * Abstandreferenz. So bleibt auch bei kleinen Radien genug Platz für Ersatzpunkte.
 *
 * Liegt ein Kandidat im Wasser und wird `onWaterPoint` übergeben, pausiert die
 * Prüfung und der Handler darf eine manuelle Ersatzkoordinate liefern. Diese wird
 * erneut geprüft; liegt sie wieder im Wasser, wird der Handler erneut aufgerufen.
 */
export async function createGeoValidatedRoundPoints(
  origin: Coordinate,
  settings: RoundSettings,
  questionSet: QuizQuestion[],
  random: () => number = Math.random,
  fetcher: FetchLike = fetch,
  requestDelayMs: number = REQUEST_DELAY_MS,
  onWaterPoint?: WaterPointHandler,
): Promise<RoundPoint[]> {
  const settingsError = getRoundSettingsError(settings, questionSet.length);
  if (settingsError) {
    throw new Error(settingsError);
  }

  const originCountryCode = await getOriginCountryCode(origin, fetcher);
  const questionOrder = shuffleItems(questionSet, random).slice(0, settings.pointCount);
  const validatedPoints: RoundPoint[] = [];

  for (let pointIndex = 0; pointIndex < settings.pointCount; pointIndex += 1) {
    let candidate = createRoundPoint(
      origin,
      settings,
      pointIndex,
      questionOrder[pointIndex],
      validatedPoints.map((point) => point.coordinate),
      random,
    );
    let lastRejection = '';
    let accepted = false;
    let attempts = 0;

    while (!accepted) {
      if (requestDelayMs > 0) {
        await wait(requestDelayMs);
      }
      const decision = await checkPoint(
        candidate.coordinate,
        originCountryCode,
        fetcher,
        requestDelayMs,
      );
      if (decision === 'ok') {
        validatedPoints.push(candidate);
        accepted = true;
        break;
      }

      if (decision === 'water' && onWaterPoint) {
        const manual = await onWaterPoint({
          pointIndex,
          question: candidate.question,
          candidate: candidate.coordinate,
          validatedPoints: [...validatedPoints],
        });
        candidate = { ...candidate, coordinate: manual };
        continue;
      }

      lastRejection =
        decision === 'water'
          ? 'Ein Fragepunkt lag in Wasser.'
          : 'Ein Fragepunkt lag außerhalb des Startlands.';
      attempts += 1;
      if (attempts >= MAX_POINT_ATTEMPTS) {
        break;
      }
      candidate = createRoundPoint(
        origin,
        settings,
        pointIndex,
        candidate.question,
        [
          ...validatedPoints.map((point) => point.coordinate),
          candidate.coordinate,
        ],
        random,
      );
    }

    if (!accepted) {
      const smallRadiusHint =
        settings.radiusMeters <= 100
          ? ' Der gewählte Umkreis ist sehr klein. Wähle einen Startpunkt weiter vom Wasser entfernt oder einen größeren Umkreis.'
          : '';
      throw new GeoValidationError(
        `${lastRejection} Der Fragepunkt ${pointIndex + 1} konnte nach mehreren Versuchen nicht sicher ersetzt werden.${smallRadiusHint}`,
      );
    }
  }

  return validatedPoints;
}
