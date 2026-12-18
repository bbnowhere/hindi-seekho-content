/** Small helpers shared by the content scripts. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Manifest } from '../schema/types';

/** Repository root (the folder that holds manifest.json). */
export const ROOT = path.resolve(__dirname, '..');

export const abs = (p: string) => path.join(ROOT, p);

export function sha256(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(abs(filePath))).digest('hex');
}

export function readJson<T>(p: string): T {
  return JSON.parse(fs.readFileSync(abs(p), 'utf8')) as T;
}

export function writeJson(p: string, value: unknown) {
  fs.writeFileSync(abs(p), JSON.stringify(value, null, 2) + '\n');
}

export function readManifest(): Manifest {
  return readJson<Manifest>('manifest.json');
}

/** All files (repo-relative, forward slashes) under a folder, recursively. */
export function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string) => {
    if (!fs.existsSync(abs(rel))) return;
    for (const entry of fs.readdirSync(abs(rel), { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else out.push(child);
    }
  };
  walk(dir);
  return out.sort();
}

/** The git tag for a release: major = schema version, minor = content version. */
export const tagFor = (m: Manifest) => `v${m.schemaVersion}.${m.contentVersion}.0`;
