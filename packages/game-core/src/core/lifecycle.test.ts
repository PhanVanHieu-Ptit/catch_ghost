import { describe, it, expect } from 'vitest';
import { ResourceScope } from './lifecycle.js';
import { EventBus } from './events.js';
import { GameLoop } from './loop.js';

describe('owned module lifecycle', () => {
  it('destroys partial acquisitions in reverse order, once, even if a cleanup fails', () => {
    const order: string[] = [];
    const scope = new ResourceScope();
    scope.own({
      dispose: () => {
        order.push('physics');
      },
    });
    scope.defer(() => {
      order.push('simulation');
      throw new Error('cleanup');
    });
    scope.defer(() => {
      order.push('clock');
      scope.dispose();
    });
    expect(() => scope.dispose()).toThrow(AggregateError);
    scope.dispose();
    scope.own({
      dispose: () => {
        order.push('late');
      },
    });
    expect(order).toEqual(['clock', 'simulation', 'physics', 'late']);
    expect(scope.disposed).toBe(true);
  });
  it('ignores stale frame callbacks and cannot resume after destruction', () => {
    let ticks = 0;
    const loop = new GameLoop({ fixedStepHz: 30, maxCatchupSteps: 5 }, () => ticks++);
    loop.advance(1 / 30);
    loop.dispose();
    loop.setPaused(false);
    loop.advance(1);
    expect(ticks).toBe(1);
    expect(loop.paused).toBe(true);
  });
});

describe('local typed events', () => {
  it('preserves dispatch order, excludes removed listeners and defers new subscribers', () => {
    const bus = new EventBus<{ notice: number }>();
    const received: string[] = [];
    const late = (n: number) => {
      received.push(`late:${n}`);
    };
    let stop = () => {};
    bus.on('notice', (n) => {
      received.push(`first:${n}`);
      stop();
      bus.on('notice', late);
    });
    stop = bus.on('notice', (n) => {
      received.push(`removed:${n}`);
    });
    bus.emit('notice', 1);
    bus.emit('notice', 2);
    expect(received).toEqual(['first:1', 'first:2', 'late:2']);
    bus.dispose();
    bus.on('notice', late);
    bus.emit('notice', 3);
    expect(received).toHaveLength(3);
  });
  it('keeps two sessions isolated and unsubscribes idempotently', () => {
    const a = new EventBus<{ finished: string }>(),
      b = new EventBus<{ finished: string }>();
    const received: string[] = [];
    const stop = a.on('finished', (result) => {
      received.push(result);
    });
    b.emit('finished', 'foreign');
    a.emit('finished', 'local');
    stop();
    stop();
    a.emit('finished', 'late');
    expect(received).toEqual(['local']);
  });
});
