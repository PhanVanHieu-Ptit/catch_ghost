import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkContentAssets } from './check-content-assets.mjs';

test('asset preflight rejects missing, unlicensed, empty, escaping and symlinked files', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'da-hanh-content-'));
  const outside = await mkdtemp(path.join(tmpdir(), 'da-hanh-outside-'));
  try {
    await mkdir(path.join(root, 'assets'));
    await writeFile(path.join(root, 'assets/good.svg'), '<svg/>');
    await writeFile(path.join(root, 'assets/empty.svg'), '');
    await writeFile(path.join(outside, 'outside.svg'), '<svg/>');
    await symlink(path.join(outside, 'outside.svg'), path.join(root, 'assets/link.svg'));
    const manifest = {
      assets: [
        {
          creator: 'Project',
          license: 'Internal original',
          source: 'record.md',
          licenseEvidence: 'record.md',
          paths: ['assets/good.svg', 'assets/empty.svg', 'assets/link.svg'],
        },
      ],
    };
    assert.deepEqual(
      await checkContentAssets(
        root,
        [{ id: 'good', kind: 'file', path: 'assets/good.svg' }],
        manifest,
        [],
      ),
      [],
    );
    const errors = await checkContentAssets(
      root,
      [
        { id: 'missing', kind: 'file', path: 'assets/missing.svg' },
        { id: 'empty', kind: 'file', path: 'assets/empty.svg' },
        { id: 'escape', kind: 'file', path: '../outside.svg' },
        { id: 'link', kind: 'file', path: 'assets/link.svg' },
      ],
      manifest,
      ['missing-source.json'],
    );
    assert(errors.some((e) => e.includes('Unlicensed asset: missing')));
    for (const id of ['missing', 'empty', 'escape', 'link'])
      assert(errors.some((e) => e.startsWith(`Missing or unsafe asset: ${id} `)));
    assert(errors.some((e) => e.includes('Missing content source: missing-source.json')));
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('asset preflight requires real provenance documents and anchors', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'da-hanh-provenance-'));
  try {
    await writeFile(path.join(root, 'original.md'), '# Content packs — DH-DES-CONTENT-001\n');
    const manifest = {
      assets: [
        {
          id: 'dh-content-packs-test',
          creator: 'Project',
          license: 'Internal',
          source: 'original.md#content-packs--dh-des-content-001',
          licenseEvidence: 'original.md#missing',
          paths: [],
        },
      ],
    };
    const errors = await checkContentAssets(root, [], manifest, []);
    assert.deepEqual(errors, ['Missing provenance anchor: original.md#missing']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
