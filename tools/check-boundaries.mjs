import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import { runtimeImports, dependencyCycles } from './dependency-graph.mjs';

// Public package dependencies are an acyclic, explicitly reviewed graph.
const graph = {
  shared: [],
  'game-core': ['shared'],
  protocol: ['shared'],
  content: ['shared'],
  ui: [],
  client: ['shared', 'game-core', 'protocol', 'content', 'ui'],
  server: ['shared', 'game-core', 'protocol', 'content'],
};
const pure = new Set(['shared', 'game-core', 'protocol', 'content']);
const forbiddenLayers = {
  world: ['rendering', 'networking', 'ui', 'app', 'input'],
  runtime: ['ui', 'app'],
  rendering: ['networking', 'ui', 'app', 'physics', 'input'],
  physics: ['rendering', 'networking', 'ui', 'app', 'input'],
  input: ['rendering', 'networking', 'ui', 'app', 'physics'],
  networking: ['rendering', 'ui', 'app', 'physics', 'input'],
  ui: ['rendering', 'networking', 'physics', 'input', 'runtime', 'app'],
};
const runtimeGraph = new Map();
const sources = new Map();
let failures = 0;
function fail(message) {
  console.error(message);
  failures += 1;
}
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? files(path.join(directory, entry.name))
          : [path.join(directory, entry.name)],
      ),
    )
  ).flat();
}
const manifests = new Map(
  await Promise.all(
    Object.keys(graph).map(async (name) => {
      const folder = ['client', 'server'].includes(name) ? 'apps' : 'packages';
      return [name, JSON.parse(await readFile(path.resolve(folder, name, 'package.json'), 'utf8'))];
    }),
  ),
);
for (const [name, allowed] of Object.entries(graph)) {
  const directory = path.resolve(
    `${['client', 'server'].includes(name) ? 'apps' : 'packages'}/${name}`,
  );
  const manifest = manifests.get(name);
  for (const dependency of Object.keys({
    ...manifest.dependencies,
    ...manifest.peerDependencies,
  })) {
    if (dependency.startsWith('@da-hanh/') && !allowed.includes(dependency.slice(9)))
      fail(`${name}: forbidden dependency ${dependency}`);
    if (pure.has(name) && !dependency.startsWith('@da-hanh/') && dependency !== 'zod')
      fail(`${name}: platform dependency ${dependency}`);
  }
  for (const filename of (await files(path.join(directory, 'src'))).filter((file) =>
    /\.[cm]?[jt]sx?$/.test(file),
  )) {
    const source = ts.createSourceFile(
      filename,
      await readFile(filename, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    if (!/\.(test|spec)\.[cm]?[jt]sx?$/.test(filename)) sources.set(filename, source.text);
    const layer = path.relative(path.join(directory, 'src'), filename).split(path.sep)[0];
    if (name === 'client' && layer === 'contracts' && runtimeImports(source.text, filename).length)
      fail(`${filename}: contracts must use erased type imports only`);
    function inspect(node) {
      let specifier;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
        specifier = node.moduleSpecifier;
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          node.expression.getText(source) === 'require')
      )
        specifier = node.arguments[0];
      if (specifier && ts.isStringLiteralLike(specifier)) {
        const target = specifier.text;
        if (target.startsWith('@da-hanh/')) {
          const [dependency, ...subpath] = target.slice(9).split('/');
          const packageName = `@da-hanh/${dependency}`;
          const exportKey = subpath.length ? `./${subpath.join('/')}` : '.';
          if (!manifests.get(dependency)?.exports?.[exportKey])
            fail(`${filename}: unexported workspace path ${target}`);
          if (!allowed.includes(dependency)) fail(`${filename}: forbidden import ${target}`);
          if (!manifest.dependencies?.[packageName] && !manifest.peerDependencies?.[packageName])
            fail(`${filename}: undeclared workspace import ${target}`);
        } else if (target.startsWith('.') || target.startsWith('@/')) {
          const resolved = target.startsWith('@/')
            ? path.join(directory, 'src', target.slice(2))
            : path.resolve(path.dirname(filename), target);
          if (!resolved.startsWith(directory + path.sep))
            fail(`${filename}: cross-package relative import ${target}`);
          const targetLayer = path
            .relative(path.join(directory, 'src'), resolved)
            .split(path.sep)[0];
          if (name === 'client' && forbiddenLayers[layer]?.includes(targetLayer))
            fail(`${filename}: ${layer} must not import ${targetLayer}`);
        } else if (
          pure.has(name) &&
          target !== 'zod' &&
          !(filename.endsWith('.test.ts') && target === 'vitest')
        ) {
          fail(`${filename}: platform import ${target}`);
        }
      }
      ts.forEachChild(node, inspect);
    }
    inspect(source);
  }
}
// Resolve source files rather than built dist files so this check also works before build.
function resolveSource(filename, target) {
  let base;
  if (target.startsWith('.')) base = path.resolve(path.dirname(filename), target);
  else if (target.startsWith('@/')) base = path.resolve('apps/client/src', target.slice(2));
  else if (target.startsWith('@da-hanh/')) {
    const [name, ...parts] = target.slice(9).split('/');
    const entry = manifests.get(name)?.exports?.[parts.length ? `./${parts.join('/')}` : '.'];
    const exported = typeof entry === 'string' ? entry : entry?.import;
    if (exported) base = path.resolve('packages', name, exported.replace('./dist/', './src/'));
  }
  if (!base) return undefined;
  const withoutExtension = base.replace(/\.[cm]?js$/, '');
  return [
    base,
    `${withoutExtension}.ts`,
    `${withoutExtension}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ].find((candidate) => sources.has(candidate));
}
for (const [filename, source] of sources)
  runtimeGraph.set(
    filename,
    runtimeImports(source, filename)
      .map((target) => resolveSource(filename, target))
      .filter(Boolean),
  );
for (const cycle of dependencyCycles(runtimeGraph))
  fail(
    `Runtime circular dependency: ${cycle.map((file) => path.relative(process.cwd(), file)).join(' <-> ')}`,
  );
if (failures) process.exitCode = 1;
else
  console.log('Workspace dependencies, client layer boundaries and runtime cycle checks passed.');
