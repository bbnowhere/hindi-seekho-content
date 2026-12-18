/**
 * Checks the whole content repository. Run it with: npm run validate
 *
 * ERRORS stop a release (and fail the GitHub Action):
 *   - invalid JSON, missing required fields, wrong types
 *   - duplicate ids (units, lessons, items, activities, cards)
 *   - activities pointing at item ids that don't exist
 *   - trace activities using letters without an outline and strokes
 *   - outline / stroke paths that are not valid
 *   - Pronunciation Guide problems (guide/pronunciation.json)
 *   - image files that don't exist
 *   - manifest.json checksums or file list out of date
 * WARNINGS are printed but don't stop anything (e.g. letters without stroke data yet).
 * At the end it lists every item marked "needsReview": true.
 */
import fs from 'node:fs';
import type {
  Activity,
  ContentItem,
  InfoCard,
  Lesson,
  Manifest,
  MinimalPair,
  PronunciationGuide,
  Unit,
} from '../schema/types';
import { SCHEMA_VERSION } from '../schema/types';
import { contentFiles } from './build-manifest';
import { abs, sha256 } from './lib';

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`);
const warn = (where: string, msg: string) => warnings.push(`${where}: ${msg}`);
/** Collected separately so one line reports them all (stroke data arrives in Phase 2). */
const lettersWithoutStrokes: string[] = [];

const DEVANAGARI = /[\u0900-\u097F]/;
const LATIN_ONLY = /^[A-Za-z0-9 .,'?!()\-–:;/"]*$/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const ITEM_KINDS = ['letter', 'matra', 'word', 'phrase'];
/** Outline: an SVG path in the 100 x 100 box (only M, L, Q, C, Z commands, as shapes.ts writes them). */
const OUTLINE = /^(\s*[MLQCZ](\s*-?\d+(\.\d+)?)*)+\s*$/;
/** Stroke: "M x y" then any number of "L x y"; a single "M x y" is a dot. */
const STROKE = /^M ?-?\d+(\.\d+)? -?\d+(\.\d+)?( L ?-?\d+(\.\d+)? -?\d+(\.\d+)?)*$/;
const MODES = ['roman-to-hindi', 'hindi-to-roman', 'english-to-hindi', 'hindi-to-english', 'sound-to-hindi'];

/** Reads and parses a JSON file, reporting problems instead of crashing. */
function loadJson<T>(p: string): T | undefined {
  if (!fs.existsSync(abs(p))) {
    err(p, 'file does not exist');
    return undefined;
  }
  const raw = fs.readFileSync(abs(p), 'utf8');
  if (raw.charCodeAt(0) === 0xfeff) err(p, 'file starts with a BOM; save it as plain UTF-8');
  if (raw.includes('\r\n')) warn(p, 'Windows line endings (CRLF); .gitattributes should convert these');
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    err(p, `invalid JSON: ${(e as Error).message}`);
    return undefined;
  }
}

const isStr = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

function requireStrings(where: string, obj: Record<string, unknown>, fields: string[]) {
  for (const f of fields) if (!isStr(obj[f])) err(where, `"${f}" is missing or empty`);
}

/** Registers an id and reports duplicates across the whole repository. */
const seenIds = new Map<string, string>();
function claimId(where: string, id: unknown) {
  if (!isStr(id)) return err(where, '"id" is missing');
  const s = id as string;
  if (!ID.test(s)) err(where, `id "${s}" should use only lowercase letters, digits and dashes`);
  const prev = seenIds.get(s);
  if (prev) err(where, `duplicate id "${s}" (also used in ${prev})`);
  else seenIds.set(s, where);
}

function checkImage(where: string, image: unknown) {
  if (image === undefined) return;
  if (!isStr(image)) return err(where, '"image" must be a path like "images/kamal.png"');
  if (!(image as string).startsWith('images/')) err(where, `image "${image}" must be inside the images/ folder`);
  if (!fs.existsSync(abs(image as string))) err(where, `image file "${image}" does not exist`);
}

function checkItem(where: string, item: ContentItem) {
  claimId(where, item.id);
  const w = `${where} > ${item.id}`;
  requireStrings(w, item as unknown as Record<string, unknown>, ['hindi', 'roman', 'pronunciation', 'english']);
  if (!ITEM_KINDS.includes(item.kind)) err(w, `"kind" must be one of ${ITEM_KINDS.join(', ')}`);
  if (isStr(item.hindi) && !DEVANAGARI.test(item.hindi)) err(w, '"hindi" contains no Devanagari');
  if (isStr(item.roman) && !LATIN_ONLY.test(item.roman))
    err(w, `"roman" should use plain English letters only (got "${item.roman}")`);
  if (typeof item.needsReview !== 'boolean') err(w, '"needsReview" must be true or false');
  if (item.kind === 'letter') {
    if (!isStr(item.soundsLike)) err(w, 'letters need "soundsLike"');
    if (!Array.isArray(item.strokes) || item.strokes.length === 0) lettersWithoutStrokes.push(item.hindi);
  }
  if (item.outline !== undefined && (!isStr(item.outline) || !OUTLINE.test(item.outline)))
    err(w, '"outline" is not a valid path; regenerate it with "npm run shapes"');
  if (item.strokes !== undefined) {
    if (!Array.isArray(item.strokes)) err(w, '"strokes" must be a list');
    else
      item.strokes.forEach((st, i) => {
        if (!st || !isStr(st.path) || !STROKE.test(st.path)) return err(w, `stroke ${i + 1} must look like "M10 20 L30 40"`);
        const nums = st.path.match(/-?\d+(\.\d+)?/g)!.map(Number);
        if (nums.some((n) => n < 0 || n > 100)) err(w, `stroke ${i + 1} goes outside the 0..100 box`);
      });
  }
  if (item.example) {
    requireStrings(`${w} > example`, item.example as unknown as Record<string, unknown>, ['hindi', 'roman', 'english']);
    if (isStr(item.example.roman) && !LATIN_ONLY.test(item.example.roman))
      err(w, `example "roman" should use plain English letters only (got "${item.example.roman}")`);
  }
  if (item.audio !== undefined && !isStr(item.audio)) err(w, '"audio" must be a path');
  checkImage(w, item.image);
}

function checkCard(where: string, card: InfoCard) {
  claimId(where, card.id);
  requireStrings(`${where} > ${card.id}`, card as unknown as Record<string, unknown>, ['title', 'body']);
  checkImage(`${where} > ${card.id}`, card.image);
}

/** Units and lessons may have a tile: a short Hindi `symbol` and/or an `image`. */
function checkTile(where: string, x: { symbol?: unknown; image?: unknown }) {
  if (x.symbol !== undefined && (!isStr(x.symbol) || (x.symbol as string).length > 8))
    err(where, '"symbol" must be short Hindi text (at most 8 characters), e.g. "अ आ"');
  checkImage(where, x.image);
}

// ------------------------------------------------------------------ main

const manifest = loadJson<Manifest>('manifest.json');
const allItems = new Map<string, ContentItem>();
const activityRefs: { where: string; activity: Activity }[] = [];
const pairRefs: { where: string; pairs: MinimalPair[] }[] = [];
const referencedFiles = new Set<string>();

if (manifest) {
  if (manifest.schemaVersion !== SCHEMA_VERSION) err('manifest.json', `schemaVersion should be ${SCHEMA_VERSION}`);
  if (!Number.isInteger(manifest.contentVersion) || manifest.contentVersion < 1)
    err('manifest.json', '"contentVersion" must be a whole number, 1 or more');
  if (!VERSION.test(manifest.minAppVersion ?? '')) err('manifest.json', '"minAppVersion" must look like 1.0.0');
  if (!Array.isArray(manifest.units) || manifest.units.length === 0) err('manifest.json', 'no units listed');

  const orders = new Set<number>();
  for (const ref of manifest.units ?? []) {
    const unit = loadJson<Unit>(ref.path);
    referencedFiles.add(ref.path);
    if (!unit) continue;
    claimId(ref.path, unit.id);
    if (unit.id !== ref.id) err('manifest.json', `unit id "${ref.id}" does not match ${ref.path} ("${unit.id}")`);
    requireStrings(ref.path, unit as unknown as Record<string, unknown>, ['title', 'description']);
    if (typeof unit.free !== 'boolean') err(ref.path, '"free" must be true or false');
    checkTile(ref.path, unit);
    if (!Number.isInteger(unit.order)) err(ref.path, '"order" must be a whole number');
    else if (orders.has(unit.order)) err(ref.path, `another unit already has order ${unit.order}`);
    orders.add(unit.order);
    if (!Array.isArray(unit.lessons) || unit.lessons.length === 0) err(ref.path, 'unit has no lessons');

    for (const lref of unit.lessons ?? []) {
      const lesson = loadJson<Lesson>(lref.path);
      referencedFiles.add(lref.path);
      if (!lesson) continue;
      const where = lref.path;
      claimId(where, lesson.id);
      if (lesson.id !== lref.id) err(ref.path, `lesson id "${lref.id}" does not match ${lref.path} ("${lesson.id}")`);
      requireStrings(where, lesson as unknown as Record<string, unknown>, ['title']);
      checkTile(where, lesson);
      if (typeof lesson.estimatedMinutes !== 'number') err(where, '"estimatedMinutes" must be a number');
      if (!Array.isArray(lesson.items)) err(where, '"items" must be a list (it can be empty)');
      if (!Array.isArray(lesson.pronunciationNotes)) err(where, '"pronunciationNotes" must be a list (it can be empty)');
      if (!Array.isArray(lesson.activities) || lesson.activities.length === 0) err(where, 'lesson has no activities');

      for (const item of lesson.items ?? []) {
        checkItem(where, item);
        if (isStr(item.id)) allItems.set(item.id, item);
      }
      for (const card of lesson.pronunciationNotes ?? []) checkCard(where, card);
      for (const activity of lesson.activities ?? []) {
        claimId(where, activity.id);
        if (!isStr(activity.title)) err(`${where} > ${activity.id}`, '"title" is missing');
        if (activity.type === 'info') {
          if (!Array.isArray(activity.cards) || activity.cards.length === 0) err(`${where} > ${activity.id}`, 'no cards');
          for (const card of activity.cards ?? []) checkCard(where, card);
        } else if (activity.type === 'learn' || activity.type === 'readPick' || activity.type === 'trace') {
          activityRefs.push({ where: `${where} > ${activity.id}`, activity });
        } else if (activity.type === 'minimalPair') {
          if (!Array.isArray(activity.pairs) || activity.pairs.length === 0) err(`${where} > ${activity.id}`, 'no pairs');
          else pairRefs.push({ where: `${where} > ${activity.id}`, pairs: activity.pairs });
        } else {
          err(`${where} > ${(activity as Activity).id}`, `unknown activity type "${(activity as { type: string }).type}"`);
        }
      }
    }
  }

  // Item references are checked after loading everything, so a review lesson
  // can use items taught in earlier lessons.
  // The Pronunciation Guide: topics with cards, their own words, and practice pairs.
  if (manifest.guide !== undefined) {
    const gp = manifest.guide;
    referencedFiles.add(gp);
    const guide = loadJson<PronunciationGuide>(gp);
    if (guide) {
      claimId(gp, guide.id);
      requireStrings(gp, guide as unknown as Record<string, unknown>, ['title', 'intro']);
      if (!Array.isArray(guide.topics) || guide.topics.length === 0) err(gp, 'no topics');
      for (const topic of guide.topics ?? []) {
        const tw = `${gp} > ${topic.id}`;
        claimId(gp, topic.id);
        requireStrings(tw, topic as unknown as Record<string, unknown>, ['title', 'summary']);
        checkImage(tw, topic.image);
        if (!Array.isArray(topic.cards) || topic.cards.length === 0) err(tw, 'topic has no cards');
        for (const card of topic.cards ?? []) checkCard(tw, card);
        if (!Array.isArray(topic.items)) err(tw, '"items" must be a list (it can be empty)');
        for (const item of topic.items ?? []) {
          checkItem(tw, item);
          if (isStr(item.id)) allItems.set(item.id, item);
        }
        if (topic.practice !== undefined) pairRefs.push({ where: `${tw} > practice`, pairs: topic.practice });
      }
    }
  }

  // Minimal pairs may use words from any lesson or guide topic.
  for (const { where, pairs } of pairRefs) {
    pairs.forEach((p, i) => {
      const pw = `${where} > pair ${i + 1}`;
      requireStrings(pw, p as unknown as Record<string, unknown>, ['a', 'b', 'question']);
      if (p.answer !== 'a' && p.answer !== 'b') err(pw, '"answer" must be "a" or "b"');
      for (const id of [p.a, p.b]) if (isStr(id) && !allItems.has(id)) err(pw, `item "${id}" does not exist`);
      if (p.a === p.b) err(pw, 'a and b are the same item');
    });
  }

  for (const { where, activity } of activityRefs) {
    if (activity.type === 'info' || activity.type === 'minimalPair') continue;
    if (!Array.isArray(activity.itemIds) || activity.itemIds.length === 0) err(where, 'no itemIds');
    const ids = [...(activity.itemIds ?? []), ...(activity.type === 'readPick' ? activity.distractorIds ?? [] : [])];
    for (const id of ids) if (!allItems.has(id)) err(where, `item "${id}" does not exist`);
    if (activity.type === 'readPick') {
      if (!Array.isArray(activity.modes) || activity.modes.length === 0) err(where, 'no modes');
      for (const mode of activity.modes ?? []) if (!MODES.includes(mode)) err(where, `unknown mode "${mode}"`);
      const items = ids.map((id) => allItems.get(id)).filter(Boolean) as ContentItem[];
      if (new Set(items.map((i) => i.hindi)).size < 2) err(where, 'needs at least 2 different items so there is a wrong answer');
      if (activity.modes?.includes('sound-to-hindi')) {
        for (const i of items) if (!i.soundsLike) err(where, `mode "sound-to-hindi" needs "soundsLike" on ${i.id}`);
      }
    }
    if (activity.type === 'trace') {
      for (const id of activity.itemIds ?? []) {
        const i = allItems.get(id);
        if (!i) continue;
        if (i.kind !== 'letter') err(where, `trace can only use letters (${id} is a ${i.kind})`);
        if (!i.outline || !i.strokes?.length) err(where, `${id} needs "outline" and "strokes" to be traced`);
      }
    }
  }

  // Manifest file list and checksums must match the files on disk.
  const onDisk = contentFiles();
  const listed = new Map((manifest.files ?? []).map((f) => [f.path, f]));
  for (const p of onDisk) {
    const entry = listed.get(p);
    if (!entry) err('manifest.json', `${p} is not listed; run "npm run build-manifest"`);
    else if (entry.sha256 !== sha256(p)) err('manifest.json', `checksum for ${p} is out of date; run "npm run build-manifest"`);
    if ((p.startsWith('units/') || p.startsWith('guide/')) && !referencedFiles.has(p)) warn(p, 'not used by any unit or the guide (orphan file)');
  }
  for (const p of listed.keys()) if (!onDisk.includes(p)) err('manifest.json', `${p} is listed but does not exist`);
}

// ------------------------------------------------------------------ report

if (lettersWithoutStrokes.length)
  warn('letters', `no stroke data yet for tracing: ${lettersWithoutStrokes.join(' ')}`);
const review = [...allItems.values()].filter((i) => i.needsReview);
if (warnings.length) {
  console.log(`\n⚠️  ${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`   - ${w}`);
}
if (review.length) {
  console.log(`\n🔎 ${review.length} item(s) marked needsReview (ask a Hindi teacher to check):`);
  for (const i of review) console.log(`   - ${i.id}: ${i.hindi} (${i.roman}) = ${i.english}`);
}
if (errors.length) {
  console.log(`\n❌ ${errors.length} error(s):`);
  for (const e of errors) console.log(`   - ${e}`);
  process.exit(1);
}
console.log(`\n✅ Content is valid: ${allItems.size} items, ${seenIds.size} ids checked.`);
