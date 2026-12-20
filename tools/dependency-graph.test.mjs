import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runtimeImports, dependencyCycles } from './dependency-graph.mjs';

test('follows runtime exports, side effects, mixed imports and lazy/require edges; erases type edges', () => {
  assert.deepEqual(
    runtimeImports(`
    import type { A } from './types.js';
    import { type B } from './erased.js';
    export type { C } from './other-types.js';
    export { type D } from './also-erased.js';
    import './side-effect.js';
    import { type E, F } from './mixed.js';
    export * from './barrel.js';
    import('./scene.js');
    require('./legacy.js');
  `),
    ['./side-effect.js', './mixed.js', './barrel.js', './scene.js', './legacy.js'],
  );
});
test('detects barrel cycles and self imports, but permits shared dependencies in a DAG', () => {
  assert.deepEqual(
    dependencyCycles(
      new Map([
        ['app', ['a', 'b']],
        ['a', ['shared']],
        ['b', ['shared']],
        ['shared', []],
      ]),
    ),
    [],
  );
  const cycles = dependencyCycles(
    new Map([
      ['index', ['engine']],
      ['engine', ['index', 'shared']],
      ['shared', []],
      ['self', ['self']],
    ]),
  );
  assert.deepEqual(
    cycles.sort((a, b) => a[0].localeCompare(b[0])),
    [['engine', 'index'], ['self']],
  );
});

test('parses TS generics and TSX scenes with their actual syntax before collecting lazy edges', () => {
  assert.deepEqual(
    runtimeImports("const load = <T>(x: T) => import('./generic.js');", 'module.ts'),
    ['./generic.js'],
  );
  assert.deepEqual(
    runtimeImports("const scene = <div />; const load = () => import('./view.js');", 'scene.tsx'),
    ['./view.js'],
  );
});
