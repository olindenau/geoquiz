import assert from 'node:assert/strict';
import test from 'node:test';

import { isWaterNominatimResult } from '../src/lib/geoValidation';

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
