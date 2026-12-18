/**
 * Letter shapes from the app's font (Noto Sans Devanagari), shaped with
 * HarfBuzz so conjuncts and marks are exactly as the app shows them.
 *
 * Every letter is placed in the same 100 x 100 box used by its `strokes`:
 * one common size and one common baseline, centred horizontally. The app
 * draws `outline` as the faint letter you trace over.
 *
 *   npm run shapes     -> fills in "outline" for every letter item
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ContentItem, Lesson } from '../schema/types';
import { abs, listFiles, ROOT } from './lib';

const FONT = path.join(ROOT, 'node_modules/@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf');

/** Font units -> box units. Chosen so the tallest and widest letters fit with a margin. */
export const SCALE = 0.074;
/** Where the baseline sits in the box (y grows downwards). The headline lands at about y = 25. */
export const BASELINE = 71;

// harfbuzzjs is an ES module; load it once.
let hbPromise: Promise<{ hb: any; font: any }> | null = null;
function loadHb() {
  if (!hbPromise) {
    hbPromise = (async () => {
      const hb: any = await import('harfbuzzjs');
      const buf = fs.readFileSync(FONT);
      const face = new hb.Face(new hb.Blob(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)));
      return { hb, font: new hb.Font(face) };
    })();
  }
  return hbPromise;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** The outline of `text` as an SVG path in the 100 x 100 box, plus its bounds. */
export async function outlineOf(text: string): Promise<{ d: string; minX: number; maxX: number; minY: number; maxY: number }> {
  const { hb, font } = await loadHb();
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();

  // Collect every glyph's path commands in font units, shifted by the pen position.
  type Cmd = { c: string; pts: number[] };
  const cmds: Cmd[] = [];
  let pen = 0;
  infos.forEach((g: { codepoint: number }, i: number) => {
    const p = positions[i];
    const d: string = font.glyphToPath(g.codepoint);
    for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const nums = m[2].split(/[ ,]+/).filter(Boolean).map(Number);
      const pts: number[] = [];
      for (let k = 0; k < nums.length; k += 2) pts.push(nums[k] + pen + p.xOffset, nums[k + 1] + p.yOffset);
      cmds.push({ c: m[1], pts });
    }
    pen += p.xAdvance;
  });

  // Centre horizontally on the ink, then map into the box.
  const xs = cmds.flatMap((c) => c.pts.filter((_, k) => k % 2 === 0));
  const ys = cmds.flatMap((c) => c.pts.filter((_, k) => k % 2 === 1));
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const X = (x: number) => round(50 + (x - midX) * SCALE);
  const Y = (y: number) => round(BASELINE - y * SCALE);
  const d = cmds
    .map(({ c, pts }) => c + pts.map((v, k) => (k % 2 === 0 ? X(v) : Y(v))).join(' ').replace(/ (-?\d)/g, ' $1'))
    .join('');
  return {
    d: d.replace(/(\d)([MLQCZ])/g, '$1 $2'),
    minX: X(Math.min(...xs)),
    maxX: X(Math.max(...xs)),
    minY: Y(Math.max(...ys)),
    maxY: Y(Math.min(...ys)),
  };
}

/** Fills `outline` on every letter item, keeping the JSON tidy. */
async function main() {
  let count = 0;
  const bounds: string[] = [];
  for (const file of listFiles('units').filter((p) => p.includes('/lessons/'))) {
    const lesson = JSON.parse(fs.readFileSync(abs(file), 'utf8')) as Lesson;
    let changed = false;
    lesson.items = await Promise.all(
      lesson.items.map(async (item: ContentItem) => {
        if (item.kind !== 'letter') return item;
        const o = await outlineOf(item.hindi);
        bounds.push(`${item.hindi} x ${o.minX}..${o.maxX} y ${o.minY}..${o.maxY}`);
        if (o.minX < 2 || o.maxX > 98 || o.minY < 2 || o.maxY > 98) console.warn(`⚠️  ${item.hindi} does not fit the box`);
        count++;
        if (item.outline === o.d) return item;
        changed = true;
        // Put "outline" just before "strokes".
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(item)) {
          if (k === 'outline') continue;
          if (k === 'strokes') out.outline = o.d;
          out[k] = v;
        }
        if (!('outline' in out)) out.outline = o.d;
        return out as unknown as ContentItem;
      }),
    );
    if (changed) fs.writeFileSync(abs(file), JSON.stringify(lesson, null, 2) + '\n');
  }
  if (process.argv.includes('--bounds')) console.log(bounds.join('\n'));
  console.log(`Outlines up to date for ${count} letters.`);
}

if (require.main === module) main();
