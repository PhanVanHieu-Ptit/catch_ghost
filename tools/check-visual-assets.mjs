import { readFile } from 'node:fs/promises';
import { checkContentAssets } from './check-content-assets.mjs';
const root = new URL('../', import.meta.url).pathname;
const manifest = JSON.parse(
  await readFile(new URL('../assets/licenses.json', import.meta.url), 'utf8'),
);
const records = manifest.assets.filter((a) => a.id.startsWith('dh-visual-'));
const errors = [];
if (records.length !== 2) errors.push('Expected original kit and decoder records');
for (const record of records) {
  for (const field of [
    'creator',
    'source',
    'license',
    'licenseEvidence',
    'status',
    'usageScope',
    'provenanceNotes',
  ]) {
    if (!record[field]) errors.push(`${record.id}: missing ${field}`);
  }
}
errors.push(
  ...(await checkContentAssets(
    root,
    [],
    manifest,
    records.flatMap((a) => a.paths),
  )),
);
const original = records.find((a) => a.id === 'dh-visual-kit-001');
if (original) {
  const [file, anchor] = original.source.split('#');
  const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
  if (
    !source.includes('## Visual kit — DH-VISUAL-KIT-001') ||
    anchor !== 'visual-kit--dh-visual-kit-001'
  )
    errors.push('Missing visual design record');
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log('Visual provenance, license files and usage status verified.');
