import { expect, it } from 'vitest';
import { parseServerEnv } from './env.js';

it('validates server configuration before binding a socket', () => {
  expect(parseServerEnv({}).PORT).toBe(2567);
  expect(parseServerEnv({ PORT: '3000', NODE_ENV: 'production' }).PORT).toBe(3000);
  for (const PORT of ['', '0', '-1', '65536', 'not-a-port'])
    expect(() => parseServerEnv({ PORT })).toThrow('PORT');
  expect(() => parseServerEnv({ LOG_LEVEL: 'sensitive-value' })).toThrow('LOG_LEVEL');
  expect(() => parseServerEnv({ LOG_LEVEL: 'sensitive-value' })).not.toThrow('sensitive-value');
});
