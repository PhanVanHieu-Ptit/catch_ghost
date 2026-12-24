import { rm } from 'node:fs/promises';

const projects = [
  'apps/client',
  'apps/server',
  ...['shared', 'game-core', 'protocol', 'content', 'ui'].map((name) => `packages/${name}`),
];
for (const project of projects) {
  await rm(`${project}/dist`, { recursive: true, force: true });
  await rm(`${project}/tsconfig.tsbuildinfo`, { force: true });
}
await rm('dist/lite', { recursive: true, force: true });
