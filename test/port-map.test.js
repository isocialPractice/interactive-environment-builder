import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const map = JSON.parse(readFileSync(join(ROOT, 'port-map.json'), 'utf8'));

/**
 * The folders every arrival lands in. A file under one of them with no row is
 * a thing that arrived unrecorded, which is the one failure this holds against:
 * the switch is worked from the port map, and a file it does not know about is
 * a file nobody decided the fate of.
 */
const RECORDED = ['js', 'css', 'host', 'assets/builder'];

const slash = (p) => p.split(sep).join('/');

/**
 * The file a row lands in, which is its `to` up to the `#`. A row may name the
 * part of a file it brought, where several rows land in one file: the three
 * primitives gathered into the support layer do, and every method of the
 * host's own main.js will.
 */
const fileOf = (to) => to.split('#')[0];

function filesUnder(folder) {
  const base = join(ROOT, folder);
  let entries;
  try {
    entries = readdirSync(base);
  } catch {
    return [];
  }
  const found = [];
  for (const entry of entries) {
    const path = join(base, entry);
    if (statSync(path).isDirectory()) found.push(...filesUnder(slash(relative(ROOT, path))));
    else found.push(slash(relative(ROOT, path)));
  }
  return found;
}

test('the port map parses and names its own shape', () => {
  assert.equal(map.format, 'interactive-environment-builder.port-map');
  assert.equal(typeof map.formatVersion, 'number');
  assert.ok(Array.isArray(map.rows));
  for (const field of ['from', 'to', 'kind', 'phase', 'version', 'disposition']) {
    assert.ok(Object.hasOwn(map.rowShape, field), `rowShape says nothing about \`${field}\``);
  }
});

test('every row is the shape the map describes', () => {
  for (const row of map.rows) {
    const where = row.to ?? JSON.stringify(row);
    assert.ok(Object.hasOwn(map.kinds, row.kind), `${where}: \`${row.kind}\` is not a kind`);
    assert.ok(
      Object.hasOwn(map.dispositions, row.disposition),
      `${where}: \`${row.disposition}\` is not a disposition`,
    );
    assert.equal(typeof row.to, 'string', `${where}: no \`to\``);
    assert.equal(typeof row.phase, 'number', `${where}: no \`phase\``);
    if (row.disposition === 'new') {
      assert.equal(row.from, null, `${where}: written new here, so \`from\` is null`);
      assert.equal(row.version, null, `${where}: written new here, so \`version\` is null`);
    } else {
      assert.equal(typeof row.from, 'string', `${where}: taken from the simulator, so \`from\` is a path`);
      assert.match(row.version ?? '', /^[0-9a-f]{40}$/, `${where}: \`version\` is the blob hash it was copied at`);
    }
  }
});

test('no two rows claim the same place', () => {
  const seen = new Set();
  for (const row of map.rows) {
    assert.ok(!seen.has(row.to), `two rows for ${row.to}`);
    seen.add(row.to);
  }
});

/**
 * And a row that names a part of a file names which part, so two rows landing
 * in one file are told apart by what each brought rather than by their order.
 */
test('a row that shares a file with another says which part of it is its own', () => {
  const files = new Map();
  for (const row of map.rows) {
    const file = fileOf(row.to);
    files.set(file, (files.get(file) ?? 0) + 1);
  }
  for (const [file, count] of files) {
    if (count === 1) continue;
    for (const row of map.rows.filter((entry) => fileOf(entry.to) === file)) {
      assert.match(row.to, /#.+/, `${file} has ${count} rows, so ${row.to} should name its part`);
    }
  }
});

test('every file the port map covers has a row', () => {
  const rows = new Set(map.rows.map((row) => fileOf(row.to)));
  const missing = [];
  for (const folder of RECORDED) {
    for (const file of filesUnder(folder)) if (!rows.has(file)) missing.push(file);
  }
  assert.deepEqual(missing, [], `no row in port-map.json for:\n  ${missing.join('\n  ')}`);
});

test('every row that names a file in this repository points at one that is there', () => {
  for (const row of map.rows) {
    const file = fileOf(row.to);
    if (!RECORDED.some((folder) => file === folder || file.startsWith(`${folder}/`))) continue;
    assert.doesNotThrow(
      () => statSync(join(ROOT, file)),
      `port-map.json has a row for ${row.to}, which is not there`,
    );
  }
});

test('the commit the boundary was read at is recorded', () => {
  assert.match(map.source.readAt, /^[0-9a-f]{40}$/);
  assert.equal(typeof map.source.repository, 'string');
});
