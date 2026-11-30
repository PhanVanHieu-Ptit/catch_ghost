import { expect, it } from 'vitest';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { pingSchema } from './index.js';

it('rejects version mismatches, unbounded IDs and client-supplied state', () => {
  const valid = { protocolVersion: PROTOCOL_VERSION, requestId: 'req-1' };
  expect(pingSchema.safeParse(valid).success).toBe(true);
  for (const value of [
    null,
    { ...valid, protocolVersion: 999 },
    { ...valid, requestId: 'a'.repeat(65) },
    { ...valid, position: [1, 2, 3] },
    { ...valid, rewards: 100 },
  ]) {
    expect(pingSchema.safeParse(value).success).toBe(false);
  }
});
