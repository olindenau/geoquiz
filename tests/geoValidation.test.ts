import assert from 'node:assert/strict';
import test from 'node:test';

import type { QuizQuestion } from '../src/data/questions';
import { createGeoValidatedRoundPoints, isWaterNominatimResult } from '../src/lib/geoValidation';
import { haversine, type Coordinate } from '../src/lib/haversine';
import { DEFAULT_ROUND_SETTINGS } from '../src/lib/round';

function question(id: string): QuizQuestion {
  return {
    id,
    question: `Frage ${id}`,
    answers: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
    category: 'Test',
    language: 'de',
  };
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('erkennt Natur-Wasser als Wasser', () => {
  assert.equal(isWaterNominatimResult({ category: 'natural', type: 'water' }), true);
  assert.equal(isWaterNominatimResult({ category: 'waterway', type: 'river' }), true);
});

test('erkennt normale Straßen nicht als Wasser', () => {
  assert.equal(
    isWaterNominatimResult({
      category: 'highway',
      type: 'secondary',
      display_name: 'Spandauer Straße, Berlin',
    }),
    false,
  );
});

test('ersetzt nur den Wasserpunkt und behält den gültigen Punkt', async () => {
  const origin: Coordinate = { latitude: 52.52, longitude: 13.405 };
  const candidateCoordinates: Coordinate[] = [];
  let candidateRequest = 0;
  let seed = 42;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  const fetcher = async (input: string): Promise<Response> => {
    const url = new URL(input);
    if (url.searchParams.get('zoom') === '3') {
      return jsonResponse({ address: { country_code: 'de' } });
    }

    candidateRequest += 1;
    candidateCoordinates.push({
      latitude: Number(url.searchParams.get('lat')),
      longitude: Number(url.searchParams.get('lon')),
    });
    if (candidateRequest === 2) {
      return jsonResponse({
        category: 'natural',
        type: 'water',
        address: { country_code: 'de' },
      });
    }
    return jsonResponse({
      category: 'highway',
      type: 'secondary',
      display_name: 'Testweg',
      address: { country_code: 'de' },
    });
  };

  const points = await createGeoValidatedRoundPoints(
    origin,
    { ...DEFAULT_ROUND_SETTINGS, pointCount: 2 },
    [question('one'), question('two')],
    random,
    fetcher,
    0,
  );

  assert.equal(points.length, 2);
  assert.equal(candidateCoordinates.length, 3);
  assert.deepEqual(points[0].coordinate, candidateCoordinates[0]);
  assert.notDeepEqual(points[1].coordinate, candidateCoordinates[1]);
  assert.deepEqual(points[1].coordinate, candidateCoordinates[2]);
  assert.ok(haversine(points[0].coordinate, points[1].coordinate) >= 120);
});

test('kleiner 50-m-Umkreis ersetzt einen Wasserpunkt innerhalb des Radius', async () => {
  const origin: Coordinate = { latitude: 52.52, longitude: 13.405 };
  let candidateRequest = 0;
  let naturalRequest = 0;
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const fetcher = async (input: string): Promise<Response> => {
    const url = new URL(input);
    if (url.searchParams.get('zoom') === '3') {
      return jsonResponse({ address: { country_code: 'de' } });
    }
    if (url.searchParams.get('layer') === 'natural') {
      naturalRequest += 1;
      return jsonResponse({
        category: 'natural',
        type: 'lake',
        address: { country_code: 'de' },
      });
    }
    candidateRequest += 1;
    if (candidateRequest === 1) {
      return jsonResponse({
        category: 'boundary',
        type: 'administrative',
        address: { country_code: 'de' },
      });
    }
    return jsonResponse({
      category: 'highway',
      type: 'secondary',
      display_name: 'Testweg',
      address: { country_code: 'de' },
    });
  };

  const points = await createGeoValidatedRoundPoints(
    origin,
    { ...DEFAULT_ROUND_SETTINGS, radiusMeters: 50, pointCount: 1 },
    [question('small')],
    random,
    fetcher,
    0,
  );

  assert.equal(points.length, 1);
  assert.equal(naturalRequest, 1);
  assert.ok(haversine(origin, points[0].coordinate) <= 50.001);
});

test('nahe gelegener Bach führt bei Straßenposition nicht zur Ablehnung', async () => {
  const origin: Coordinate = { latitude: 52.52, longitude: 13.405 };
  let naturalRequest = 0;
  const fetcher = async (input: string): Promise<Response> => {
    const url = new URL(input);
    if (url.searchParams.get('zoom') === '3') {
      return jsonResponse({ address: { country_code: 'de' } });
    }
    if (url.searchParams.get('layer') === 'natural') {
      naturalRequest += 1;
      return jsonResponse({
        category: 'waterway',
        type: 'stream',
        address: { country_code: 'de' },
      });
    }
    return jsonResponse({
      category: 'highway',
      type: 'secondary',
      display_name: 'Testweg',
      address: { country_code: 'de' },
    });
  };

  const points = await createGeoValidatedRoundPoints(
    origin,
    { ...DEFAULT_ROUND_SETTINGS, radiusMeters: 50, pointCount: 1 },
    [question('street')],
    Math.random,
    fetcher,
    0,
  );

  assert.equal(points.length, 1);
  assert.equal(naturalRequest, 0);
});
