import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as builder from '../js/index.js';
import * as environment from '../js/environment/index.js';

const manifest = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
);

test('both entries named in exports resolve', () => {
  assert.equal(typeof builder.VERSION, 'string');
  assert.equal(typeof environment.readsFormat, 'function');
});

test('the builder entry reports the manifest version', () => {
  assert.equal(builder.VERSION, manifest.version);
  assert.equal(environment.VERSION, manifest.version);
});

test('every path in exports is a file that is there', () => {
  for (const target of Object.values(manifest.exports)) {
    const url = new URL(target, new URL('../', import.meta.url));
    assert.doesNotThrow(
      () => readFileSync(fileURLToPath(url)),
      `${target} is exported but not present`,
    );
  }
});

/**
 * The runtime entry re-exports its modules whole, so a name added to one of
 * them is reachable without the entry being edited. Two things can go wrong
 * quietly with that, and this holds against both: a name excluded because two
 * modules both export it, which a star export drops in silence, and a module
 * brought by a later phase that nobody wired in.
 */
test('the runtime entry carries every name of every module it re-exports', async () => {
  const carried = Object.keys(environment);
  const missing = [];

  for (const name of ['elements', 'footprints', 'footprinted', 'erase', 'sculpt', 'presets']) {
    const module = await import(`../js/environment/${name}.js`);
    for (const key of Object.keys(module)) {
      if (!carried.includes(key)) missing.push(`${name}.${key}`);
    }
  }

  assert.deepEqual(missing, [], `the entry does not carry:\n  ${missing.join('\n  ')}`);
});

test('the runtime reads its own format name and the one Pilot Matter wrote', () => {
  assert.ok(environment.readsFormat(builder.ENVIRONMENT_FORMAT));
  assert.ok(environment.readsFormat('pilot-matter.environment'));
  assert.ok(!environment.readsFormat('something-else'));
  assert.ok(!environment.readsFormat(undefined));
});
