import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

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
  rendering: ['networking', 'ui', 'app', 'physics', 'input'],
  physics: ['rendering', 'networking', 'ui', 'app', 'input'],
  input: ['rendering', 'networking', 'ui', 'app', 'physics'],
  networking: ['rendering', 'ui', 'app', 'physics', 'input'],
  ui: ['rendering', 'networking', 'physics', 'input', 'runtime', 'app'],
};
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
for (const [name, allowed] of Object.entries(graph)) {
  const directory = path.resolve(
    `${['client', 'server'].includes(name) ? 'apps' : 'packages'}/${name}`,
  );
  const manifest = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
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
    const layer = path.relative(path.join(directory, 'src'), filename).split(path.sep)[0];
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
          const dependency = target.slice(9);
          if (!allowed.includes(dependency)) fail(`${filename}: forbidden import ${target}`);
          if (!manifest.dependencies?.[target] && !manifest.peerDependencies?.[target])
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
if (failures) process.exitCode = 1;
else console.log('Workspace dependency and client layer boundaries passed.');
