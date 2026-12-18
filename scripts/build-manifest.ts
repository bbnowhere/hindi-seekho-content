/**
 * Rebuilds manifest.json from the files on disk:
 *  - the list of units (sorted by their "order")
 *  - the Pronunciation Guide file (guide/pronunciation.json), if it exists
 *  - every unit, lesson, guide and image file with its size and SHA-256 checksum
 *
 * It keeps contentVersion and minAppVersion as they are (release.ts bumps
 * contentVersion). Run it with: npm run build-manifest
 */
import fs from 'node:fs';
import type { Manifest, Unit } from '../schema/types';
import { SCHEMA_VERSION } from '../schema/types';
import { abs, listFiles, readJson, sha256, writeJson } from './lib';

export const GUIDE_PATH = 'guide/pronunciation.json';

/** Every file the app downloads, in a stable order. */
export function contentFiles(): string[] {
  return [...listFiles('units'), ...listFiles('guide'), ...listFiles('images')];
}

export function buildManifest(): Manifest {
  const previous: Partial<Manifest> = fs.existsSync(abs('manifest.json')) ? readJson<Manifest>('manifest.json') : {};

  const unitPaths = listFiles('units').filter((p) => p.endsWith('/unit.json'));
  const units = unitPaths
    .map((p) => ({ path: p, unit: readJson<Unit>(p) }))
    .sort((a, b) => a.unit.order - b.unit.order)
    .map(({ path, unit }) => ({ id: unit.id, path }));

  const files = contentFiles().map((p) => ({
    path: p,
    sha256: sha256(p),
    bytes: fs.statSync(abs(p)).size,
  }));

  const manifest: Manifest = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion: previous.contentVersion ?? 1,
    minAppVersion: previous.minAppVersion ?? '1.0.0',
    units,
    ...(fs.existsSync(abs(GUIDE_PATH)) ? { guide: GUIDE_PATH } : {}),
    files,
  };
  writeJson('manifest.json', manifest);
  return manifest;
}

if (require.main === module) {
  const m = buildManifest();
  console.log(`manifest.json updated: ${m.units.length} units, ${m.files.length} files, contentVersion ${m.contentVersion}`);
}
