import { expect, it } from 'vitest';
import { parseClientEnv } from './env.js';

it('only accepts a public HTTP origin without embedded credentials', () => {
  expect(parseClientEnv({}).VITE_SERVER_URL).toBe('http://localhost:2567');
  expect(parseClientEnv({ VITE_SERVER_URL: 'https://game.example' }).VITE_SERVER_URL).toBe(
    'https://game.example',
  );
  for (const url of [
    'ws://localhost:2567',
    'javascript:alert(1)',
    'https://user:secret@example.com',
    'https://example.com/path',
  ]) {
    expect(() => parseClientEnv({ VITE_SERVER_URL: url })).toThrow('VITE_SERVER_URL');
  }
});
