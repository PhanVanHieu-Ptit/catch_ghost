import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
/** Resolve real paths to prevent symlinks escaping the repository. No network assets. */
export async function checkContentAssets(root, assets, manifest, sourcePaths) {
  const errors = [];
  const rootPath = await realpath(root);
  const covered = new Set();
  for (const record of manifest.assets ?? []) {
    if (!record.creator || !record.license || !record.source || !record.licenseEvidence) continue;
    for (const p of record.paths ?? []) covered.add(p);
  }
  async function exists(relative) {
    try {
      if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) return false;
      const resolved = await realpath(path.resolve(rootPath, relative));
      if (!resolved.startsWith(rootPath + path.sep)) return false;
      const info = await stat(resolved);
      return info.isFile() && info.size > 0;
    } catch {
      return false;
    }
  }
  for (const p of sourcePaths) {
    if (!(await exists(p))) errors.push(`Missing content source: ${p}`);
    if (!covered.has(p)) errors.push(`Unlicensed content source: ${p}`);
  }
  for (const asset of assets) {
    if (asset.kind !== 'file') continue;
    if (!(await exists(asset.path)))
      errors.push(`Missing or unsafe asset: ${asset.id} (${asset.path})`);
    if (!covered.has(asset.path)) errors.push(`Unlicensed asset: ${asset.id}`);
  }
  for (const record of manifest.assets ?? []) {
    if (!record.id?.startsWith('dh-content-packs')) continue;
    for (const link of [record.source, record.licenseEvidence]) {
      const [file, anchor] = link.split('#');
      if (!(await exists(file))) {
        errors.push(`Missing provenance: ${link}`);
        continue;
      }
      if (anchor) {
        const headings = (await readFile(path.resolve(rootPath, file), 'utf8'))
          .split('\n')
          .filter((line) => /^#+ /.test(line));
        const anchors = headings.map((line) =>
          line
            .replace(/^#+ /, '')
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s_-]/gu, '')
            .trim()
            .replace(/\s/g, '-'),
        );
        if (!anchors.includes(anchor)) errors.push(`Missing provenance anchor: ${link}`);
      }
    }
  }
  return errors;
}
