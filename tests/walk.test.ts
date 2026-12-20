import assert from 'node:assert/strict';
import test from 'node:test';

import type { QuizQuestion } from '../src/data/questions';
import { haversine, type Coordinate } from '../src/lib/haversine';
import { DEFAULT_ROUND_SETTINGS } from '../src/lib/round';
import { coordinateAtDistance, createWalkingRoundPoints, pathLength } from '../src/lib/walk';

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

const start: Coordinate = { latitude: 52.52, longitude: 13.405 };
const end: Coordinate = { latitude: 52.52, longitude: 13.415 };

test('berechnet die Streckenlänge über mehrere Wegpunkte', () => {
  const middle: Coordinate = { latitude: 52.53, longitude: 13.405 };
  const waypoints = [start, middle, end];
  const expected = haversine(start, middle) + haversine(middle, end);
  assert.ok(Math.abs(pathLength(waypoints) - expected) < 0.001);
});

test('interpoliert Koordinaten entlang der Strecke', () => {
  const total = pathLength([start, end]);
  const middle = coordinateAtDistance([start, end], total / 2);
  assert.ok(Math.abs(middle.latitude - start.latitude) < 1e-9);
  assert.ok(Math.abs(middle.longitude - (start.longitude + end.longitude) / 2) < 1e-6);
  assert.deepEqual(coordinateAtDistance([start, end], 0), start);
  assert.deepEqual(coordinateAtDistance([start, end], total * 2), end);
});

test('verteilt Fragepunkte gleichmäßig entlang der Strecke', () => {
  const waypoints = [start, end];
  const total = pathLength(waypoints);
  const settings = { ...DEFAULT_ROUND_SETTINGS, pointCount: 4 };
  const questions = [question('a'), question('b'), question('c'), question('d')];
  const points = createWalkingRoundPoints(waypoints, settings, questions);

  assert.equal(points.length, 4);
  const distances = points.map((point) => haversine(start, point.coordinate));
  // Bei gerader Ost-West-Strecke entspricht die Distanz vom Start der Position entlang der Strecke.
  const expectedDistances = [0.125, 0.375, 0.625, 0.875].map((fraction) => total * fraction);
  distances.forEach((distance, index) => {
    assert.ok(Math.abs(distance - expectedDistances[index]) < 1, `Punkt ${index}`);
  });
  // Abstande zwischen aufeinanderfolgenden Punkten sind gleich (Strecke / Punktzahl).
  for (let index = 1; index < points.length; index += 1) {
    const gap = haversine(points[index - 1].coordinate, points[index].coordinate);
    assert.ok(Math.abs(gap - total / 4) < 1, `Abstand ${index}`);
  }
  assert.equal(points[0].question.id, 'a');
  assert.equal(points[3].question.id, 'd');
  assert.equal(points[0].answered, false);
});

test('platziert Punkte auch auf mehrsegmentigen Strecken', () => {
  const middle: Coordinate = { latitude: 52.53, longitude: 13.405 };
  const waypoints = [start, middle, end];
  const settings = { ...DEFAULT_ROUND_SETTINGS, pointCount: 3 };
  const questions = [question('a'), question('b'), question('c')];
  const points = createWalkingRoundPoints(waypoints, settings, questions);

  assert.equal(points.length, 3);
  const total = pathLength(waypoints);
  for (let index = 0; index < points.length; index += 1) {
    const expected = coordinateAtDistance(waypoints, ((index + 0.5) / 3) * total);
    assert.ok(haversine(points[index].coordinate, expected) < 0.001);
  }
});
