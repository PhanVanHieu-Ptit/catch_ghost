import { expect, it } from 'vitest';
import { parseServerEnv } from './env.js';

it('validates server configuration before binding a socket', () => {
  expect(parseServerEnv({}).PORT).toBe(2567);
  expect(
    parseServerEnv({
      PORT: '3000',
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://localhost/da_hanh',
    }).PORT,
  ).toBe(3000);
  for (const PORT of ['', '0', '-1', '65536', 'not-a-port'])
    expect(() => parseServerEnv({ PORT })).toThrow('PORT');
  expect(() => parseServerEnv({ LOG_LEVEL: 'sensitive-value' })).toThrow('LOG_LEVEL');
  expect(() => parseServerEnv({ LOG_LEVEL: 'sensitive-value' })).not.toThrow('sensitive-value');
});

it('requires PostgreSQL for production without exposing the connection string in validation errors', () => {
  expect(() => parseServerEnv({ NODE_ENV: 'production' })).toThrow('DATABASE_URL');
  expect(() => parseServerEnv({ DATABASE_URL: 'https://secret-value@example.com/db' })).toThrow(
    'DATABASE_URL',
  );
  expect(() => parseServerEnv({ DATABASE_URL: 'https://secret-value@example.com/db' })).not.toThrow(
    'secret-value',
  );
});
