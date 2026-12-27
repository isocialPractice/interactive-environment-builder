#!/usr/bin/env node
/**
 * Every name the package publishes, read off its entries.
 *
 * From Phase 17 a game may write a tool of its own out of the parts the
 * builder's own tools are made of, which makes those parts a promise: a name
 * dropped or renamed is a game's tool that stops loading. So the names are
 * recorded - `docs/api/names.json`, written by this - and
 * `test/public-names.test.js` compares what the entries export now with what is
 * recorded, failing when one is gone or renamed.
 *
 * Run it to record the list again, after a phase that adds names on purpose:
 *
 *     node tools/public-names.mjs --write
 *
 * Without the flag it prints what is there and what is recorded, and says
 * nothing about whether either is right - the test is what judges that.
 *
 * The renderer's half of the entry is left out, and that is not a hole in the
 * list: `js/index.js` is `js/entry-parts.js` plus `drawWorld`, `mountBuilder`,
 * `createBuilder`, `BUILDER_NEEDS` and `BUILDER_MODELS`, none of which can be
 * imported where `three` is not installed. Those five are written into the
 * record by hand, under `renderer`, and `test/drawing.test.js` is what holds
 * the entry's own three lines against the two files they name.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);

/** Where the list is kept, and what a page links to. */
export const RECORD = 'docs/api/names.json';

/**
 * The entries read, by the subpath a host imports them under. The renderer's
 * five are named rather than imported, for the reason at the top of this file.
 */
export const ENTRIES = Object.freeze({
  '.': 'js/entry-parts.js',
  './environment': 'js/environment/index.js'
});

/** The five that reach the renderer, which are on `.` and cannot be imported here. */
export const RENDERER_NAMES = Object.freeze([
  'BUILDER_MODELS', 'BUILDER_NEEDS', 'createBuilder', 'drawWorld', 'mountBuilder'
]);

/** What each entry exports now, sorted, with the renderer's five added to `.`. */
export async function publicNames() {
  const names = {};
  for (const [subpath, module] of Object.entries(ENTRIES)) {
    const loaded = await import(new URL(module, ROOT).href);
    const found = Object.keys(loaded).filter((name) => name !== 'default');
    names[subpath] = [...new Set([...found, ...(subpath === '.' ? RENDERER_NAMES : [])])].sort();
  }
  return names;
}

/** What is recorded. */
export function recordedNames(root = ROOT) {
  return JSON.parse(readFileSync(new URL(RECORD, root), 'utf8')).names;
}

/** The record written again, for a phase that adds names on purpose. */
export function writeNames(names, root = ROOT) {
  const record = {
    note: 'Every name the package publishes, by the subpath it is on. Written by tools/public-names.mjs and held by test/public-names.test.js: from Phase 17 a public name is dropped or renamed only with a major version, because a game writes its own tools out of these.',
    counted: Object.fromEntries(Object.entries(names).map(([subpath, list]) => [subpath, list.length])),
    names
  };
  writeFileSync(new URL(RECORD, root), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

const runDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (runDirectly) {
  const names = await publicNames();
  if (process.argv.includes('--write')) {
    const record = writeNames(names);
    console.log(`public names: ${Object.entries(record.counted).map(([at, n]) => `${n} on ${at}`).join(', ')}, written to ${RECORD}`);
  } else {
    for (const [subpath, list] of Object.entries(names)) console.log(`${subpath}: ${list.length} names`);
  }
}
