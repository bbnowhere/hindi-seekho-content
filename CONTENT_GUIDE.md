# Content guide: how to add and publish lessons

This repository holds **only lessons** (JSON files and images). The Hindi Seekho app downloads them from here, so you can fix or add lessons **without publishing a new app version**.

## The short version

```bash
# 1. edit files (see below), then check them:
npm run check

# 2. save your work in git:
git add -A
git commit -m "Fix spelling of इमली"

# 3. publish:
npm run release
```

That's it. Learners get the change the next time they open the app (or pull down on the home screen).

---

## One-time setup (on a new computer)

1. Install **Node.js 22** or newer from https://nodejs.org.
2. Get the repository and install the checking tools:
   ```bash
   git clone git@github.com:bbnowhere/hindi-seekho-content.git
   cd hindi-seekho-content
   npm install
   ```

## How the files are organised

```
manifest.json                 ← list of all files + checksums (made by a script, never edit by hand*)
units/
  01-script-intro/
    unit.json                 ← the unit: title, order, free or paid, list of lessons
    lessons/
      script-01-devanagari.json
  02-vowels/
    unit.json
    lessons/
      vowels-01-a-aa.json     ← one lesson: its items, pronunciation notes and activities
  03-consonants/
guide/
  pronunciation.json          ← the Pronunciation Guide (topics, cards, minimal-pair practice)
images/                       ← pictures, referenced as "images/kamal.png"
schema/types.ts               ← the exact format of every file (for reference)
scripts/                      ← the checking and publishing scripts
```

\* The only fields in `manifest.json` you may change by hand are `minAppVersion` (see "Advanced" below).

## Rules that keep learners' progress safe

- **Never change an `id`** once it has been published. The app stores each learner's progress by id. If you rename `word-aam` to `word-mango`, everyone loses their progress for that word.
- You **can** freely change everything else: spelling, meaning, tips, order of lessons, which lesson an item lives in.
- To remove something, delete it. Progress for its id is simply no longer shown.
- ids use only lowercase letters, numbers and dashes: `word-kamal`, `letter-aa`, `vowels-03-u-oo`.

## Writing style for Hindi items

Every item shows three lines plus the meaning:

| Field | What to write | Example |
|---|---|---|
| `hindi` | Standard (NCERT-style) Devanagari spelling | `कमल` |
| `roman` | Simple romanisation (rules below) | `kamal` |
| `pronunciation` | English-friendly sound-it-out, stressed part in CAPITALS | `KUH-mul` |
| `english` | Meaning | `lotus` |

**Romanisation rules** (plain English letters only, no accents; the checker refuses `ā`, `ṭ`, etc.):

| Sound | Write | Example |
|---|---|---|
| अ (short) | a | kamal |
| आ / ा | aa | aam |
| इ / ि | i | imlee |
| ई / ी | ee | imlee |
| उ / ु | u | ulloo |
| ऊ / ू | oo | oon |
| ए / े | e | ek |
| ऐ / ै | ai | ainak |
| ओ / ो | o | okhlee |
| औ / ौ | au | aurat |
| ऋ / ृ | ri | rishi |
| ं (anusvaar) | n (or m before p/b) | angoor |
| ः (visarg) | h | duhkh |
| breathy letters | add h: kh gh ch jh th dh ph bh | khaana |
| **curled-tongue** ट ठ ड ढ ण | **capital** T Th D Dh N | meeThaa, Dibbaa |
| ड़ ढ़ | R Rh | laRkaa |
| dental त थ द ध न | small t th d dh n | taal |
| silent ending 'a' | leave it out | kamal (not kamala) |

**If you are not 100% sure** about a spelling, meaning or pronunciation, set `"needsReview": true`. `npm run check` lists all such items so a Hindi teacher can go through them. Set it back to `false` once checked.

---

## Add a new word to an existing lesson

1. Open the lesson file, e.g. `units/02-vowels/lessons/vowels-01-a-aa.json`.
2. In `"items"`, copy an existing word and change it. Give it a **new, unique id**:
   ```json
   {
     "id": "word-aadmee",
     "kind": "word",
     "hindi": "आदमी",
     "roman": "aadmee",
     "pronunciation": "AAD-mee",
     "pronunciationTip": "Long 'aa' at the start, long 'ee' at the end.",
     "english": "man",
     "partOfSpeech": "noun (masculine)",
     "example": { "hindi": "वह आदमी लंबा है।", "roman": "vah aadmee lambaa hai.", "english": "That man is tall." },
     "needsReview": false
   }
   ```
   Don't forget the comma between items.
3. Add its id to the activities that should use it, e.g. the `"itemIds"` of the `learn` activity and the `readPick` activity.
4. Run `npm run check`. Fix anything it reports.
5. Commit and release (see "The short version").

**Optional fields:** `pronunciationTip`, `partOfSpeech`, `example`, `image` (see "Pictures" below), `audio` (reserved for later, leave it out).
**Letters** also need `soundsLike` (e.g. `"the 'a' in 'father'"`) and `strokes` (tracing data, added in Phase 2; use `[]` for now).

## Pictures

- Put the file in `images/` and reference it as `"image": "images/mango.png"` on an item, card, lesson or unit.
- Use **PNG, 256 × 256, transparent background**, ideally under 40 KB. The app shows them on light and dark backgrounds.
- Only use pictures you are allowed to use in a paid app, and note the source in `IMAGE_CREDITS.md`.
  The current pictures are Microsoft Fluent Emoji (MIT licence), "Color" style. Their set has thousands more:
  https://github.com/microsoft/fluentui-emoji/tree/main/assets
- Letters show the picture of their example word (अ → अनार shows a pomegranate).

**Tiles:** units and lessons can have a `"symbol"` (short Hindi such as `"अ आ"`, at most 8 characters) and/or an `"image"`. These appear on the coloured tiles on the home screen and the unit map.

## Add a new lesson

1. Copy an existing lesson file in the same unit's `lessons/` folder and rename it, e.g. `vowels-08-extra.json`.
2. Change its `"id"` to match the file name (`"vowels-08-extra"`), and change the title, items, notes and activities. **Every id inside it must be new.**
3. Open the unit's `unit.json` and add the lesson to `"lessons"` where you want it to appear:
   ```json
   { "id": "vowels-08-extra", "path": "units/02-vowels/lessons/vowels-08-extra.json" }
   ```
4. `npm run check`, commit, release.

### Activity types you can use in a lesson

```json
{ "id": "x-info", "type": "info", "title": "...", "cards": [ { "id": "card-x", "title": "...", "body": "..." } ] }
{ "id": "x-learn", "type": "learn", "title": "Meet the letters", "itemIds": ["letter-a", "letter-aa"] }
{ "id": "x-pick", "type": "readPick", "title": "Practice", "itemIds": ["letter-a", "letter-aa"],
  "modes": ["roman-to-hindi", "hindi-to-roman", "sound-to-hindi"], "questionCount": 6, "distractorIds": [] }
{ "id": "x-trace", "type": "trace", "title": "Write the letters", "itemIds": ["letter-a", "letter-aa"] }
{ "id": "x-pairs", "type": "minimalPair", "title": "Hear the difference", "pairs": [
  { "a": "word-kaal", "b": "word-khaal", "question": "Which one has the breathy sound?", "answer": "b",
    "explanation": "खाल starts with ख: k with a puff of air." } ] }
```

Read & pick modes: `roman-to-hindi`, `hindi-to-roman`, `english-to-hindi`, `hindi-to-english`, `sound-to-hindi` (uses `soundsLike`, so only for letters).
`distractorIds` are extra items (usually from earlier lessons) used as wrong answers.

`trace` only works for letters that have `outline` and `strokes` (see "Letter shapes and strokes" below).

`minimalPair` shows two words and asks a question; `answer` is `"a"` or `"b"`. The words can come from any lesson or guide topic.

`pronunciationNotes` (shown on the lesson's Pronunciation tab) use the same card format as `info` cards; `hindi`, `roman`, `pronunciation`, `english` on a card are optional.

## Letter shapes and strokes (for tracing)

Every letter item has two drawing fields, both in a 100 × 100 box (x to the right, y downwards, the top line at y ≈ 27):

- `outline`: the letter's exact shape from the Noto Sans Devanagari font. **Never edit it by hand**: run `npm run shapes`, which fills in (or updates) the outline of every letter item from its `hindi` text. `npm run shapes -- --bounds` prints each letter's size.
- `strokes`: the pen movements, in writing order: `{ "path": "M40 30 L42 50 L55 52" }` = start at (40, 30), draw to (42, 50), then to (55, 52). A stroke with only one point after `M` and a tiny `L` is a dot (e.g. the dot under ड़).

Writing order used so far: the body of the letter first, then the vertical bar, then the top line (शिरोरेखा), then dots and marks. Stroke order is marked for teacher review: if a teacher prefers a different order, just reorder the strokes.

## The Pronunciation Guide

`guide/pronunciation.json` holds the standalone Pronunciation Guide (Home → Pronunciation Guide). Each topic has `cards` (same format as info cards), its own `items` (words used only by the guide; ids must still be unique across all content) and optional `practice` minimal pairs, which may also use words from lessons.

## Add a new unit

1. Make a folder: `units/03-consonants/` with a `lessons/` folder inside.
2. Create `units/03-consonants/unit.json`:
   ```json
   {
     "id": "unit-03-consonants",
     "order": 3,
     "title": "Consonants",
     "titleHindi": "व्यंजन",
     "description": "क to ज्ञ, group by group.",
     "free": true,
     "lessons": [
       { "id": "consonants-01-ka-varg", "path": "units/03-consonants/lessons/consonants-01-ka-varg.json" }
     ]
   }
   ```
   `order` decides where it appears in the app. `free: false` will lock it behind the purchase (from Phase 5).
3. Add its lessons, then `npm run check` (this also adds the unit to `manifest.json` automatically), commit, release.

## Publishing: what `npm run release` does

1. Stops if you have uncommitted changes.
2. Adds 1 to `contentVersion` and rebuilds `manifest.json` (checksums of every file).
3. Runs all checks. **If anything is wrong, nothing is published.**
4. Commits, creates a tag such as `v1.4.0`, and pushes both to GitHub.

The app looks for the newest `v1.x.0` tag through jsDelivr (a free CDN for GitHub). A tag never changes after it is published, so learners always get exactly what you tested, never a half-finished edit on `main`. It can take **a few minutes** for jsDelivr to notice a new tag.

Then on the phone: open the app, or pull down on the home screen. You'll see "Updated lessons available" and the new content.

The GitHub Action (`.github/workflows/validate.yml`) runs the same checks on every push. A red ❌ on GitHub means: look at the log, fix, push again. Don't release while it is red.

## Fixing a mistake after release

Just fix the file, commit, and `npm run release` again. Never delete or move an old tag: old app installs may still be reading it.

## Advanced

- **`minAppVersion`** in `manifest.json`: if new content needs features that only a newer app version has (for example a new activity type), set this to that app version (e.g. `"1.1.0"`). Older apps will skip this content and keep what they have.
- **Changing the file format** in a way old apps can't read: bump `SCHEMA_VERSION` in `schema/types.ts` (tags become `v2.x.0`) and release a new app version that understands it. Old apps keep reading `v1.x.0` tags.
- `npm run validate` only checks; `npm run build-manifest` only rebuilds the manifest; `npm run check` does both.
