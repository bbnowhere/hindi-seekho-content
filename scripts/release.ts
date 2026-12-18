/**
 * Publishes a new content version in one step:  npm run release
 *
 *  1. refuses to run if you have uncommitted changes (commit your edits first)
 *  2. adds 1 to contentVersion and rebuilds manifest.json
 *  3. validates everything; stops if there is any error (nothing is published)
 *  4. commits manifest.json, creates the tag (e.g. v1.4.0) and pushes both to GitHub
 *
 * The app picks up the new tag on its next start or pull-to-refresh.
 */
import { execSync } from 'node:child_process';
import { buildManifest } from './build-manifest';
import { readManifest, ROOT, tagFor, writeJson } from './lib';

const run = (cmd: string) => execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
const out = (cmd: string) => execSync(cmd, { cwd: ROOT }).toString().trim();

if (out('git status --porcelain')) {
  console.error('You have changes that are not committed yet. Commit them first:\n  git add -A\n  git commit -m "Describe your change"');
  process.exit(1);
}

const before = readManifest();
writeJson('manifest.json', { ...before, contentVersion: before.contentVersion + 1 });
const manifest = buildManifest();
const tag = tagFor(manifest);

try {
  run('npx tsx scripts/validate-content.ts');
} catch {
  writeJson('manifest.json', before); // put things back as they were
  console.error('\nValidation failed, nothing was published. Fix the errors above and try again.');
  process.exit(1);
}

run('git add manifest.json');
run(`git commit -m "Release content ${tag}"`);
run(`git tag ${tag}`);
run('git push origin HEAD');
run(`git push origin ${tag}`);
console.log(`\n🚀 Published ${tag}. The app will see it on its next start (jsDelivr can take a few minutes).`);
