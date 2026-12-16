import { expect, it, vi } from 'vitest';
import { SafetyService } from './SafetyService.js';
import { RateLimiter } from './RateLimiter.js';
import { safetyCommandSchema } from '@da-hanh/protocol';

it('defaults to no communication, enforces directional mute and mutual block across rooms', () => {
  const safety = new SafetyService();
  safety.register('a', Date.now() + 10000);
  safety.register('b', Date.now() + 10000);
  expect(safety.receives('a', 'b')).toBe(false);
  for (const id of ['a', 'b'])
    safety.update(id, {
      type: 'settings',
      settings: { communication: 'preset', discoverable: false },
    });
  expect(safety.receives('a', 'b')).toBe(true);
  safety.update('a', { type: 'mute', targetId: 'b', enabled: true }, 'b');
  expect(safety.receives('a', 'b')).toBe(false);
  expect(safety.receives('b', 'a')).toBe(true);
  safety.update('a', { type: 'block', targetId: 'b', enabled: true }, 'b');
  expect(safety.conflicts('b', 'a')).toBe(true);
  expect(safety.receives('b', 'a')).toBe(false);
  safety.update('a', { type: 'block', targetId: 'b', enabled: false }, 'b');
  expect(safety.conflicts('b', 'a')).toBe(false);
  safety.update('a', { type: 'block', targetId: 'b', enabled: true }, 'b');
  safety.update('a', { type: 'clearBlocks' });
  expect(safety.conflicts('b', 'a')).toBe(false);
});

it('keeps reports private to the room host, deduplicates, limits and expires them', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  const safety = new SafetyService();
  safety.register('a', 8 * 86400000);
  safety.register('b', 8 * 86400000);
  const roster = new Map([
    ['actor-a', 'a'],
    ['actor-b', 'b'],
  ]);
  for (const reason of ['griefing', 'cheating', 'harassment'] as const)
    expect(safety.update('a', { type: 'report', targetId: 'actor-b', reason }, 'b', 'room')).toBe(
      true,
    );
  expect(
    safety.update('a', { type: 'report', targetId: 'actor-b', reason: 'cheating' }, 'b', 'room'),
  ).toBe(true);
  expect(
    safety.update(
      'a',
      { type: 'report', targetId: 'actor-b', reason: 'inappropriateName' },
      'b',
      'room',
    ),
  ).toBe(false);
  expect(safety.view('b', roster, 'room', false).reports).toEqual([]);
  expect(safety.view('b', roster, 'other', true).reports).toEqual([]);
  expect(safety.view('b', roster, 'room', true).reports).toHaveLength(3);
  expect(JSON.stringify(safety.view('b', roster, 'room', true))).not.toContain('reporter');
  clock.mockReturnValue(1000 + 7 * 86400000);
  expect(safety.view('b', roster, 'room', true).reports).toEqual([]);
  clock.mockReturnValue(9 * 86400000);
  expect(safety.settings('a').communication).toBe('off');
});

it('rejects injected actor identity, free text, arbitrary communication modes and malformed targets', () => {
  const command = {
    roomId: 'room',
    sequence: 1,
    action: { type: 'report', targetId: 'peer', reason: 'cheating' },
  };
  expect(safetyCommandSchema.safeParse(command).success).toBe(true);
  expect(safetyCommandSchema.safeParse({ ...command, actorId: 'host' }).success).toBe(false);
  expect(
    safetyCommandSchema.safeParse({
      ...command,
      action: { ...command.action, text: 'personal data' },
    }).success,
  ).toBe(false);
  expect(
    safetyCommandSchema.safeParse({
      ...command,
      action: { type: 'settings', settings: { communication: 'voice', discoverable: true } },
    }).success,
  ).toBe(false);
});

it('bounds floods and memory, replenishes by server time, and does not reset an exhausted key', () => {
  let now = 0;
  const limiter = new RateLimiter(2, 1, 2, () => now);
  expect(limiter.accept('a')).toBe(true);
  expect(limiter.accept('a')).toBe(true);
  expect(limiter.accept('a')).toBe(false);
  expect(limiter.accept('b')).toBe(true);
  expect(limiter.accept('c')).toBe(false);
  now = 1000;
  expect(limiter.accept('a')).toBe(true);
  expect(limiter.accept('a')).toBe(false);
  now = 4000;
  expect(limiter.accept('c')).toBe(true);
});
