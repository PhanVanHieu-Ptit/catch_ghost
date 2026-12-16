import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

// Reads the resolved dependency tree rather than pnpm's optional store index.
const trees = JSON.parse(
  execFileSync('pnpm', ['list', '-r', '--depth', 'Infinity', '--json'], { encoding: 'utf8' }),
);
const dependencies = new Map();
function visit(node, optional = false) {
  if (node.path && !node.name?.startsWith('@da-hanh/') && node.resolved)
    dependencies.set(node.path, {
      ...node,
      optional: optional && dependencies.get(node.path)?.optional !== false,
    });
  let optionalNames = [];
  try {
    optionalNames = Object.keys(
      JSON.parse(readFileSync(path.join(node.path, 'package.json'), 'utf8')).optionalDependencies ??
        {},
    );
  } catch {
    /* Absent platform package. */
  }
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies'])
    for (const [name, child] of Object.entries(node[group] ?? {}))
      visit(
        { ...child, name },
        optional || group === 'optionalDependencies' || optionalNames.includes(name),
      );
}
for (const tree of trees) visit(tree);
const packages = [];
const skippedOptional = [];
for (const [directory, dep] of dependencies) {
  try {
    const manifest = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
    const declared = manifest.license ?? manifest.licenses;
    let license =
      typeof declared === 'string'
        ? declared
        : Array.isArray(declared)
          ? declared.map((l) => (typeof l === 'string' ? l : l.type)).join(' OR ')
          : (declared?.type ?? null);
    let licenseSource = 'package.json';
    const licenseFiles = (await readdir(directory))
      .filter((name) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(name))
      .sort();
    if (!license) {
      for (const file of licenseFiles) {
        const text = await readFile(path.join(directory, file), 'utf8');
        if (
          text.startsWith('MIT License\n') &&
          text.includes('Permission is hereby granted, free of charge') &&
          text.includes('THE SOFTWARE IS PROVIDED "AS IS"')
        ) {
          license = 'MIT';
          licenseSource = file;
          break;
        }
      }
    }
    packages.push({
      name: manifest.name,
      version: manifest.version,
      license,
      licenseSource,
      licenseFiles,
    });
  } catch {
    if (dep.optional) {
      skippedOptional.push({
        name: dep.name,
        version: dep.version,
        reason: 'Not installed on this platform; license not verified here',
      });
      continue;
    }
    packages.push({
      name: dep.name,
      version: dep.version,
      license: null,
      licenseFiles: [],
      unavailable: true,
    });
  }
}
packages.sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));
const missing = packages.filter((p) => !p.license);
const copyleft = packages.filter((p) =>
  /(^|[^A-Z])(AGPL|GPL|LGPL|MPL|EPL|CDDL)/.test(p.license ?? ''),
);
console.log(
  JSON.stringify(
    {
      scope:
        'Installed workspace dependency tree; metadata and bundled license-file presence, not legal clearance',
      lockfileSha256: createHash('sha256')
        .update(await readFile('pnpm-lock.yaml'))
        .digest('hex'),
      summary: {
        inspected: packages.length,
        missingDeclaration: missing.length,
        copyleftReview: copyleft.length,
        unavailableOptional: skippedOptional.length,
      },
      review: { missing, copyleft },
      skippedOptional,
      packages,
    },
    null,
    2,
  ),
);
if (missing.length) process.exitCode = 1;
