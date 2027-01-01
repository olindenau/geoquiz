import assert from 'node:assert/strict';
import test from 'node:test';

import { extractCoordinate } from '../src/lib/locationPayload';

test('liest die neue Position mit coordinates', () => {
  assert.deepEqual(
    extractCoordinate({ coordinates: { latitude: 48.1, longitude: 16.2 } }),
    { latitude: 48.1, longitude: 16.2 },
  );
});

test('liest das legacy Location-Task-Format mit locations und coords', () => {
  assert.deepEqual(
    extractCoordinate({ locations: [{ coords: { latitude: 48.2, longitude: 16.3 } }] }),
    { latitude: 48.2, longitude: 16.3 },
  );
});

test('liest verschachtelte Task-Daten und Arrays', () => {
  assert.deepEqual(
    extractCoordinate({ data: [{ coordinates: { latitude: 48.3, longitude: 16.4 } }] }),
    { latitude: 48.3, longitude: 16.4 },
  );
});

test('verwirft fehlende oder ungültige Koordinaten', () => {
  assert.equal(extractCoordinate({ coordinates: undefined }), null);
  assert.equal(extractCoordinate({ locations: [] }), null);
  assert.equal(
    extractCoordinate({ coordinates: { latitude: '48.1', longitude: 16.2 } }),
    null,
  );
});
