/**
 * Hindi Seekho content format (schema version 1).
 *
 * This file is the single source of truth for the shape of every JSON file
 * in this repository. The app keeps an identical copy in
 * `hindi-seekho-app/src/content/types.ts`: if you change one, change both
 * (and bump SCHEMA_VERSION if old apps could not read the new shape).
 */

export const SCHEMA_VERSION = 1;

/** A Hindi sentence (or phrase) shown with its romanisation and meaning. */
export interface Example {
  hindi: string;
  roman: string;
  english: string;
  /** Optional sound-it-out guide for the whole example, e.g. "AAM MEE-thaa hai". */
  pronunciation?: string;
}

/**
 * One learnable thing: a letter, a matra, a word or a phrase.
 * `id` must never change once published: the learner's progress is stored by id.
 */
export interface ContentItem {
  id: string;
  kind: 'letter' | 'matra' | 'word' | 'phrase';
  /** Hindi in Devanagari, written as a whole string (never stitched by hand). */
  hindi: string;
  /** Simple romanisation: aa ee oo for long vowels, T D Th Dh N for curled-tongue sounds. */
  roman: string;
  /** English-friendly sound-it-out, stressed syllable in CAPITALS, e.g. "KUH-mul". */
  pronunciation: string;
  /** One or two plain-English sentences about how to say it. */
  pronunciationTip?: string;
  /** English meaning (for letters: a short description such as "short vowel 'a'"). */
  english: string;
  partOfSpeech?: string;
  example?: Example;
  /** Path inside this repo, e.g. "images/kamal.png". */
  image?: string;
  /** Reserved for a future version with recordings. Not used yet. */
  audio?: string;
  /** Letters only: an English comparison, e.g. "the 'u' in cup". */
  soundsLike?: string;
  /** Letters only: stroke-order paths for tracing (added in Phase 2). */
  strokes?: Stroke[];
  /** true = a Hindi teacher should check this item. */
  needsReview: boolean;
}

/** One pen stroke: an SVG path in a 100 x 100 box, drawn in order. */
export interface Stroke {
  path: string;
}

/** An explanation card used for teaching ideas (script intro, pronunciation notes). */
export interface InfoCard {
  id: string;
  title: string;
  /** Plain text. Use \n\n for a new paragraph. */
  body: string;
  /** Optional Hindi sample shown big on the card. */
  hindi?: string;
  roman?: string;
  pronunciation?: string;
  english?: string;
  image?: string;
}

/** Read & pick question directions. */
export type ReadPickMode =
  | 'roman-to-hindi' // see "aa", pick आ
  | 'hindi-to-roman' // see आ, pick "aa"
  | 'english-to-hindi' // see "mango", pick आम
  | 'hindi-to-english' // see आम, pick "mango"
  | 'sound-to-hindi'; // see "like the 'a' in father", pick आ

export type Activity =
  | { id: string; type: 'info'; title: string; cards: InfoCard[] }
  | { id: string; type: 'learn'; title: string; itemIds: string[] }
  | {
      id: string;
      type: 'readPick';
      title: string;
      /** Items the questions are about. */
      itemIds: string[];
      /** Question directions to mix. */
      modes: ReadPickMode[];
      /** How many questions to ask (default: one per item). */
      questionCount?: number;
      /** Extra item ids from earlier lessons to use as wrong answers. */
      distractorIds?: string[];
    };

export interface Lesson {
  id: string;
  title: string;
  /** Short Hindi shown on the lesson's tile, e.g. "अ आ". Use this or `image`. */
  symbol?: string;
  /** Picture shown on the lesson's tile, e.g. "images/lotus.png". */
  image?: string;
  titleHindi?: string;
  description?: string;
  estimatedMinutes: number;
  /** All items this lesson teaches (letters and words). */
  items: ContentItem[];
  /** Shown on the lesson's Pronunciation tab. */
  pronunciationNotes: InfoCard[];
  activities: Activity[];
}

export interface Unit {
  id: string;
  order: number;
  title: string;
  titleHindi?: string;
  /** Short Hindi shown on the unit's tile, e.g. "अ". Use this or `image`. */
  symbol?: string;
  /** Picture shown on the unit's tile. */
  image?: string;
  description: string;
  /** Free units are open to everyone; others need the unlock (Phase 5). */
  free: boolean;
  lessons: { id: string; path: string }[];
}

export interface ManifestFile {
  path: string;
  sha256: string;
  bytes: number;
}

export interface Manifest {
  schemaVersion: number;
  /** Goes up by one with every release. The app downloads when this is newer. */
  contentVersion: number;
  /** Oldest app version that can read this content, e.g. "1.0.0". */
  minAppVersion: string;
  units: { id: string; path: string }[];
  /** Every unit, lesson and image file with its checksum. */
  files: ManifestFile[];
}
