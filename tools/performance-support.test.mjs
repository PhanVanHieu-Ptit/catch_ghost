import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distribution, TransferLedger } from './performance-support.mjs';

test('nearest-rank tails retain startup outliers and reject invalid measurements', () => {
  assert.equal(distribution([]), null);
  assert.deepEqual(distribution([100, 20, 30, 40, 50]), {
    samples: 5,
    mean: 48,
    p50: 40,
    p75: 50,
    p95: 100,
    max: 100,
  });
  assert.throws(() => distribution([1, NaN]));
});

test('completed transfer reconciles partial bytes without double counting; pending/errors are visible', () => {
  const ledger = new TransferLedger();
  ledger.request('script', '/script.js');
  ledger.response('script', {
    status: 200,
    mimeType: 'text/javascript',
    headers: { 'Content-Encoding': 'gzip' },
  });
  ledger.data('script', 100, 300);
  const before = ledger.snapshot();
  ledger.finish('script', 150);
  ledger.request('image', '/image.png');
  ledger.data('image', 10, 10);
  ledger.request('bad', '/bad.js');
  ledger.fail('bad', 'net::ERR_FAILED');
  const after = ledger.snapshot();
  assert.equal(before.encodedTransferBytes, 100);
  assert.equal(before.pendingCount, 1);
  assert.equal(after.encodedTransferBytes, 160);
  assert.equal(after.decodedBodyBytes, 310);
  assert.equal(after.pendingCount, 1);
  assert.equal(after.compressionObserved, true);
  assert.equal(after.requests[2].error, 'net::ERR_FAILED');
  assert.equal(before.requests[0].finished, false);
});

test('memory/disk cache is reported separately from encoded transfer', () => {
  const ledger = new TransferLedger();
  ledger.request('cached', '/cached.js');
  ledger.cached('cached');
  ledger.response('cached', { status: 200, mimeType: 'text/javascript', headers: {} });
  ledger.finish('cached', 0);
  assert.equal(ledger.snapshot().requests[0].fromCache, true);
  assert.equal(ledger.snapshot().encodedTransferBytes, 0);
});
