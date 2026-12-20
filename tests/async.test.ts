import assert from 'node:assert/strict';
import test from 'node:test';

import { TimeoutError, withTimeout } from '../src/lib/async';

test('gibt das Ergebnis einer rechtzeitig abgeschlossenen Operation zurück', async () => {
  assert.equal(await withTimeout(Promise.resolve('ok'), 100, 'Zeitüberschreitung'), 'ok');
});

test('bricht eine hängende Operation mit verständlicher Meldung ab', async () => {
  await assert.rejects(
    withTimeout(new Promise(() => undefined), 5, 'Zeitüberschreitung'),
    (error: unknown) => error instanceof TimeoutError && error.message === 'Zeitüberschreitung',
  );
});
