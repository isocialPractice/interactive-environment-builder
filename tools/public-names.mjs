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

/**
 * The modules of `.` that reach the renderer, which cannot be imported here,
 * grouped by the subpath each is reachable on its own through.
 *
 * The entry carries two stars over these: `js/world-view.js`, which passes on
 * the nine modules that draw a world, and `js/view/mount.js`, which passes on
 * the three of the view layer a host draws its own panels, walks its own rows
 * and reads its own kept world with. Phase 20 added both, when rehearsing the
 * switch on a copy of the host found that the drawing had promised a host it
 * could reach `Terrain`, `Sky` and the loader and given it no name to reach
 * them by.
 *
 * Read off each module's own `export` lines rather than listed by hand, so a
 * name added to one of them is a name the record is asked for in the same
 * commit. Every one of them declares its names outright - there is no
 * `export { ... }` list among them but the mount's own two - which is what
 * makes reading the text enough; `test/public-names.test.js` holds each name
 * against the entry's source as well.
 */
export const RENDERER_ENTRIES = Object.freeze({
  './drawing': Object.freeze([
    'js/world-view.js',
    // The handle that call hands back, split out of it in Phase 20 so a game
    // that drew its own world can have one around its own three. It names no
    // renderer and so could be imported here; it is read with the rest of the
    // drawing because it is published through the same star and a host reaches
    // it on the same subpath.
    'js/drawn-world.js',
    'js/terrain.js',
    'js/sky.js',
    'js/weather.js',
    'js/object-mesh.js',
    'js/terrain-normals.js',
    'js/ground-material.js',
    'js/world-record.js',
    'js/asset-loader.js',
    'js/water.js'
  ]),
  './mount': Object.freeze([
    'js/view/mount.js',
    'js/view/panel-view.js',
    'js/view/store.js',
    'js/view/list-view.js',
    'js/view/builder.js'
  ])
});

/** The same modules, as the one list `.` carries them all through. */
export const RENDERER_MODULES = Object.freeze(Object.values(RENDERER_ENTRIES).flat());

/** Every name a module declares or passes on by name, read off its source. */
export function namesDeclaredIn(path, root = ROOT) {
  const source = readFileSync(new URL(path, root), 'utf8');
  const found = new Set();
  for (const [, name] of source.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    found.add(name);
  }
  for (const [, listed] of source.matchAll(/^export\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"]/gm)) {
    for (const part of listed.split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop().trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) found.add(name);
    }
  }
  return found;
}

/**
 * The names on `.` that reach the renderer. `js/view/builder.js` is read for
 * `createBuilder` and `BUILDER_NEEDS`, which the mount passes on by name.
 */
export const RENDERER_NAMES = Object.freeze(
  [...new Set(RENDERER_MODULES.flatMap((path) => [...namesDeclaredIn(path)]))].sort()
);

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
