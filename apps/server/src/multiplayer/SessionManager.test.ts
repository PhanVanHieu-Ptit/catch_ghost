import { expect, it, vi } from 'vitest';
import { PROTOCOL_VERSION } from '@da-hanh/shared';
import { MULTIPLAYER_VERSION } from '@da-hanh/protocol';
import { SessionManager } from './SessionManager.js';
const request = {
  protocolVersion: PROTOCOL_VERSION,
  multiplayerVersion: MULTIPLAYER_VERSION,
  name: 'Lan',
};
it('rejects expired, altered and foreign-process credentials without accepting client-selected identity', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(10000);
  const sessions = new SessionManager(1),
    credential = sessions.issue(request);
  expect(sessions.authenticate(credential.token)).toEqual(credential);
  const [payload, signature] = credential.token.split('.');
  const forged = Buffer.from(
    JSON.stringify({ id: credential.id, name: 'Other', expiresAt: 999999 }),
  ).toString('base64url');
  expect(() => sessions.authenticate(`${forged}.${signature}`)).toThrow();
  expect(() => sessions.authenticate(`${payload}.wrong`)).toThrow();
  expect(() => new SessionManager(1).authenticate(credential.token)).toThrow();
  expect(() => sessions.issue({ ...request, id: credential.id })).toThrow();
  clock.mockReturnValue(11000);
  expect(() => sessions.authenticate(credential.token)).toThrow('expired');
  expect(() => sessions.issue({ ...request, token: credential.token })).toThrow('expired');
});
it('only releases a binding for its owning room/player', () => {
  const sessions = new SessionManager(10),
    credential = sessions.issue(request);
  sessions.bind(credential.id, 'room-a', 'player-a');
  sessions.release(credential.id, 'room-b', 'player-a');
  expect(() => sessions.bind(credential.id, 'room-b', 'player-b')).toThrow();
  sessions.release(credential.id, 'room-a', 'other-player');
  expect(() => sessions.bind(credential.id, 'room-a', 'player-a')).toThrow();
  sessions.release(credential.id, 'room-a', 'player-a');
  expect(() => sessions.bind(credential.id, 'room-b', 'player-b')).not.toThrow();
});
