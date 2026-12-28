/**
 * The two entries `package.json` names, and what each carries.
 *
 * The builder's entry is read here as `js/entry-parts.js`, which is every name
 * `js/index.js` carries bar five: `drawWorld`, `mountBuilder`, `createBuilder`,
 * `BUILDER_NEEDS` and `BUILDER_MODELS`, the names that reach the renderer a
 * host supplies. Nothing can import those on a bare checkout - `three` is an
 * optional peer and no copy ships - and `npm test` running on one is what the
 * README promises. So they are held as text, in the last case of this file and
 * in `test/drawing.test.js`, and loaded for real in a browser by
 * `tools/view-check.mjs`; everything else is imported and read off the module.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as builder from '../js/entry-parts.js';
import * as environment from '../js/environment/index.js';
import { RENDERER_ENTRIES, namesDeclaredIn } from '../tools/public-names.mjs';

const manifest = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
);

const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

test('both entries named in exports resolve', () => {
  assert.equal(typeof builder.VERSION, 'string');
  assert.equal(typeof environment.readsFormat, 'function');
});

/**
 * And the builder's entry carries every name of every module it re-exports, for
 * the reason the runtime entry does: a star export drops a name two modules
 * both declare, and drops it in silence.
 *
 * The panel and the element editor are the case this was written for. The
 * editor republishes eighteen of the panel's names under the names they always
 * had, which is not a collision - both stars resolve to the one binding in the
 * panel - but a name each of them declared of its own would be, and would
 * vanish from the entry with nothing to say it had.
 */
/**
 * Every module the builder's entry carries with a star, read off the entry's own
 * source rather than listed here, so a star written by a later phase is asked
 * this question in the same commit as the line that added it.
 */
const starred = () =>
  [...read('js/entry-parts.js').matchAll(/^export \* from '\.\/([^']+)';$/gm)].map(([, path]) => path);

test('the builder entry carries every name of every module it re-exports', async () => {
  const carried = Object.keys(builder);
  const missing = [];

  for (const path of starred()) {
    const module = await import(`../js/${path}`);
    for (const key of Object.keys(module)) {
      if (!carried.includes(key)) missing.push(`${path}: ${key}`);
    }
  }

  assert.deepEqual(missing, [], `the entry does not carry:\n  ${missing.join('\n  ')}`);
});

/**
 * And the two a game reaches through the mount are carried whole.
 *
 * The entry names some modules rather than starring them, and that is right
 * where the module is the runtime's: a game that reads worlds has the runtime's
 * own entry for the whole of it, and the builder's entry carries the face a
 * mounted builder needs. These two are not the runtime's. A game hands in the
 * kinds its players travel in where it mounts the builder, and reads back what
 * its own tool kept from the world it opened, so both are reached through this
 * entry and nowhere else - and before Phase 20 rehearsed the switch, five of the
 * registry's nineteen names and eleven of the file part's twelve were all a game
 * could reach.
 */
test('the registry and a game\'s own data are carried whole, being reached through the mount', async () => {
  const carried = new Set(Object.keys(builder));
  const starry = starred();
  for (const path of ['vehicles.js', 'host-data.js']) {
    assert.ok(starry.includes(path), `${path} is carried whole, with a star`);
    const module = await import(`../js/${path}`);
    const missing = Object.keys(module).filter((name) => !carried.has(name));
    assert.deepEqual(missing, [], `${path}: the entry does not carry ${missing.join(', ')}`);
  }
});

/**
 * The panel is the builder's and not the runtime's. A game that only reads
 * worlds has no rows to draw and no keys to read, and the layer table says so:
 * the panel is the build layer, which `js/environment/index.js` may not reach.
 */
test('the panel is on the builder entry and not on the runtime entry', () => {
  for (const name of [
    'rangeRows', 'panelRows', 'readTypedKey', 'createEditorState', 'editorEntries',
    // And the tools, which are the build layer for the same reason: a game that
    // only reads worlds has no palette, no lasso and no gumball.
    'paletteTools', 'toolForKey', 'lassoFootprint', 'extrudeStageAction', 'sculptPanelRows', 'dragHandle',
    // And what the pointer does, for the same reason again: a game that only
    // reads worlds has no pointer over one, no outline to draw round what is
    // under it, no view to move and nothing to undo.
    'placementAt', 'pickGround', 'placementOutline', 'createBuildCamera', 'copiedPlacement', 'pushHistory',
    // And the session, for the same reason once more: a game that only reads
    // worlds has no draft in hand, no tool live and nothing to accept.
    'createBuildState', 'openBuildMode', 'acceptDraft', 'chooseBuildTool', 'chooseBuildVehicle',
  ]) {
    assert.equal(typeof builder[name], 'function', `the builder entry does not carry ${name}`);
    assert.equal(name in environment, false, `the runtime entry carries ${name}, which is the panel`);
  }

  // And the row a file carries is the runtime's, because the document is: the
  // panel's own row is this one with the panel's three words on it.
  assert.equal(typeof environment.fileRow, 'function');
  assert.equal(typeof builder.elementRow, 'function');
  assert.equal('fileRow' in builder, false, 'the builder reaches the document through the runtime entry');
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

  const re_exported = [
    'environment/elements.js', 'environment/footprints.js', 'environment/footprinted.js',
    'environment/erase.js', 'environment/sculpt.js', 'environment/presets.js',
    'objects.js', 'templates.js', 'prefabs.js', 'roads.js', 'shapes.js', 'outliner.js',
    'start-point.js', 'vehicles.js', 'asset-fit.js', 'world-conditions.js', 'host-data.js',
    'environment-file.js', 'starter-worlds.js', 'loaded-world.js',
    'support/day-cycle.js', 'support/precipitation.js', 'support/terrain-math.js',
    'support/units.js', 'support/tiles.js', 'support/mountains.js',
  ];
  for (const path of re_exported) {
    const module = await import(`../js/${path}`);
    for (const key of Object.keys(module)) {
      if (!carried.includes(key)) missing.push(`${path}: ${key}`);
    }
  }

  assert.deepEqual(missing, [], `the entry does not carry:\n  ${missing.join('\n  ')}`);
});

/**
 * And the file dialogue is reachable through the builder's entry and through
 * neither entry twice. It opens the browser's own pickers, so a game that only
 * reads worlds - which is what the runtime entry is for - must not be able to
 * reach one: that is the layer rule in `docs/boundary.md`, held here as the
 * shape of the two entries rather than as the shape of the import graph.
 */
test('the file dialogue is on the builder entry and not on the runtime entry', () => {
  for (const name of ['saveEnvironmentText', 'pickEnvironmentFile', 'pickAssetFile', 'environmentFileTypes']) {
    assert.equal(typeof builder[name], 'function', `the builder entry does not carry ${name}`);
    assert.equal(name in environment, false, `the runtime entry carries ${name}, which opens a dialogue`);
  }

  // The document itself is the runtime's, and a host that mounts the builder
  // reaches it through the runtime entry rather than through both.
  assert.equal(typeof environment.readEnvironmentDocument, 'function');
  assert.equal(typeof environment.environmentDocument, 'function');
  assert.equal('readEnvironmentDocument' in builder, false);
});

test('the runtime reads its own format name and the one Pilot Matter wrote', () => {
  assert.ok(environment.readsFormat(builder.ENVIRONMENT_FORMAT));
  assert.ok(environment.readsFormat('pilot-matter.environment'));
  assert.ok(!environment.readsFormat('something-else'));
  assert.ok(!environment.readsFormat(undefined));
});

/**
 * The placements are the runtime's, because a game that only reads worlds draws
 * them: what stands on the ground, the group a template places, the catalogue
 * each is assembled from, the region a gesture drew, where the world is entered
 * from, the models it carries and the conditions it is played in.
 *
 * Two of the names this phase brought would have been dropped in silence by a
 * star export, and both are held here by the check above: `DEFAULT_SEGMENTS`,
 * which the field and a round part both declared, and `STAND_INS`, which the
 * document and the asset's own table both did. The first is two names now; the
 * second is one, the asset's being the module's own and unexported.
 */
test('the placements are on the runtime entry, and the mode vocabulary on the builder entry', () => {
  for (const name of [
    'standingObjects', 'expandGroups', 'prefabById', 'snapRoad', 'shapeFootprint',
    'placementLocked', 'cleanStartPoint', 'readAsset', 'cleanWorldConditions',
  ]) {
    assert.equal(typeof environment[name], 'function', `the runtime entry does not carry ${name}`);
  }

  // The field's grid and a round part's sides are two names, so the entry
  // carries both rather than silently dropping one.
  assert.equal(environment.DEFAULT_SEGMENTS, 200);
  assert.equal(environment.DEFAULT_PART_SEGMENTS, 12);

  // What a tool's section does is the builder's vocabulary, and a host writing a
  // tool of its own says what its section does in it.
  for (const name of ['mode', 'modeIs', 'modeType', 'parseModeType', 'isModeType']) {
    assert.equal(typeof builder[name], 'function', `the builder entry does not carry ${name}`);
    assert.equal(name in environment, false, `the runtime entry carries ${name}, which is the builder's`);
  }
  assert.deepEqual([...builder.MODE_VERBS], ['insert', 'load', 'save', 'sculpt']);
});

/**
 * The day a world is played on and the weather it is played in are the support
 * layer's, because the runtime names them and the drawing will draw them. The
 * runtime entry carries both, so a host reading a world needs nothing else to
 * know what `stormy` means.
 */
test('the clock and the weather vocabulary are on the runtime entry', () => {
  assert.equal(environment.CYCLE_LENGTH, 900);
  assert.equal(typeof environment.clockAt, 'function');
  assert.deepEqual([...environment.PRECIPITATION_IDS], ['clear', 'cloudy', 'stormy']);
  assert.equal(environment.isPrecipitationId('stormy'), true);
  assert.equal(environment.isPrecipitationId('drizzle'), false);
  assert.equal(environment.DEFAULT_PRECIPITATION, 'clear');
});

/**
 * The dock, the picker, the builder's own settings, the control list and the
 * cursor they are walked with are the builder's and not the runtime's - a game
 * that only reads worlds has no screen to draw - and the list of worlds a game
 * ships is the other way round: it is the environment layer, so it is on the
 * runtime entry, where such a game can reach it without pulling the builder in.
 */
test('what the person sees is on the builder entry, and the shipped worlds on the runtime', () => {
  for (const name of [
    'dockContent', 'dockBar', 'pickerEntries', 'choosePickerEntry',
    'createBuilderSettingsState', 'builderToolKeys', 'buildHelpLines', 'reservedBuildKeys',
    'createListState', 'applyListKey',
  ]) {
    assert.ok(name in builder, `the builder entry does not carry ${name}`);
    assert.equal(name in environment, false, `the runtime entry should not carry ${name}`);
  }

  for (const name of ['readStarterWorlds', 'starterWorld', 'starterWorldPath', 'STARTER_WORLDS_FORMAT']) {
    assert.ok(name in environment, `the runtime entry does not carry ${name}`);
    assert.equal(name in builder, false, `the builder entry should not carry ${name}`);
  }
});

/**
 * One word two of the builder's screens declared separately, found by putting
 * them both on one entry: a name two modules export is dropped from a star
 * re-export in silence, so a row kind the picker and the settings both
 * published would have been on neither entry. It is declared once now, in the
 * support layer, and both publish it from there.
 */
test('a row that does something is one declaration, published from both screens', async () => {
  const fields = await import('../js/support/panel-fields.js');
  const picker = await import('../js/build-picker.js');
  const settings = await import('../js/builder-settings.js');

  assert.equal(fields.ACTION_ENTRY, 'action');
  assert.equal(picker.ACTION_ENTRY, fields.ACTION_ENTRY, 'the picker publishes the one declaration');
  assert.equal(settings.ACTION_ENTRY, fields.ACTION_ENTRY, 'and so does the settings screen');
  assert.equal(builder.ACTION_ENTRY, fields.ACTION_ENTRY, 'so the entry carries it rather than dropping it');
});

/**
 * And the entry itself, read as text, because it is the one module of the two
 * that nothing here can load.
 *
 * It is five lines over `js/entry-parts.js`: the star that carries every name
 * above, the five names that reach the renderer, and - from Phase 20 - a star
 * over each of the two modules those five come from, which is what carries the
 * sixty parts under them. The failure this holds against is the quiet one - a
 * name added to the entry's renderer half that nothing says is there, or the
 * star dropped so that a host importing the package gets the drawing and none
 * of the editor.
 */
test('the entry is its parts, the drawing and the mount, and nothing else', () => {
  const entry = read('js/index.js');
  const lines = entry.split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('export'));

  assert.deepEqual(lines, [
    "export * from './entry-parts.js';",
    "export { drawWorld } from './world-view.js';",
    "export { mountBuilder, createBuilder, BUILDER_NEEDS, BUILDER_MODELS } from './view/mount.js';",
    "export * from './world-view.js';",
    "export * from './view/mount.js';",
  ], 'the entry is its parts and the two modules that name the renderer');

  // Each of the five is declared by the module the entry takes it from. Read
  // off the source for the same reason the lines are: these two modules are
  // the ones that cannot be imported here.
  const declares = (path, name) => new RegExp(`export\\s+(?:async\\s+)?(?:function|const|class)\\s+${name}\\b`)
    .test(read(path));
  assert.ok(declares('js/world-view.js', 'drawWorld'), 'the drawing declares drawWorld');
  for (const name of ['mountBuilder', 'BUILDER_MODELS']) {
    assert.ok(declares('js/view/mount.js', name), `the mount declares ${name}`);
  }
  // The other two are the mount's own re-export of the builder it wraps, which
  // is how a host with a model pipeline of its own reaches `createBuilder`
  // without the one import that names the renderer.
  assert.match(read('js/view/mount.js'), /export \{ createBuilder, BUILDER_NEEDS \} from '\.\/builder\.js';/);
  for (const name of ['createBuilder', 'BUILDER_NEEDS']) {
    assert.ok(declares('js/view/builder.js', name), `the builder declares ${name}`);
  }

  // And none of the five is a name `js/entry-parts.js` already carries, which a
  // named re-export would refuse at the import rather than drop in silence.
  for (const name of ['drawWorld', 'mountBuilder', 'createBuilder', 'BUILDER_NEEDS', 'BUILDER_MODELS']) {
    assert.equal(name in builder, false, `${name} is on the entry's renderer half alone`);
  }
});

/**
 * And nor is any of the sixty parts the two stars carry, which is the one thing
 * a star cannot say for itself. A module of the drawing or of the view layer
 * that came to declare a name `js/entry-parts.js` already carries would have
 * that name quietly dropped from the entry, and a host importing the package
 * would get the editor's binding where it asked for the drawing's.
 *
 * Read as text, as the entry is, because these are the modules `npm test`
 * cannot load: the names are taken from each module's own `export` lines.
 */
test('no part the two stars carry is a name the editor already carries', () => {
  const starred = [
    'js/terrain.js', 'js/sky.js', 'js/weather.js', 'js/object-mesh.js', 'js/terrain-normals.js',
    'js/ground-material.js', 'js/world-record.js', 'js/asset-loader.js', 'js/water.js',
    'js/view/panel-view.js', 'js/view/store.js', 'js/view/list-view.js',
  ];
  const declared = new Map();
  const clashes = [];
  for (const path of starred) {
    const source = read(path);
    const declares = /^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;
    for (const [, name] of source.matchAll(declares)) {
      if (declared.has(name)) clashes.push(`${name}: ${declared.get(name)} and ${path}`);
      else declared.set(name, path);
      if (name in builder) clashes.push(`${name}: ${path} and js/entry-parts.js`);
    }
  }
  assert.deepEqual(clashes, [], `two modules declare one name, so the entry drops it: ${clashes.join('; ')}`);
  assert.ok(declared.size > 30, `and the stars carry something: ${declared.size} names`);
});

/**
 * The reason the two stars are there at all, which is the fault Phase 20 found
 * by rehearsing the switch on a copy of the host this package was lifted out
 * of: the drawing has said since Phase 13 that each of its three is a host's own
 * to reach and that a host with a scene full of its own uses whichever it wants,
 * and no entry gave a host the names. A game whose flight lays ground tiles
 * under an aeroplane needs `Terrain`; one that draws its own sky needs `Sky`;
 * one that reads its own models needs the loader; and a game that draws its own
 * settings panel needs the rows it always drew them with.
 */
test('the parts a host was told it could reach are reachable', () => {
  const entry = read('js/index.js');
  for (const path of ['./world-view.js', './view/mount.js']) {
    assert.ok(entry.includes(`export * from '${path}';`), `the entry stars ${path}`);
  }
  const drawing = read('js/world-view.js');
  for (const path of [
    './terrain.js', './sky.js', './weather.js', './object-mesh.js', './terrain-normals.js',
    './ground-material.js', './world-record.js', './asset-loader.js', './water.js',
  ]) {
    assert.ok(drawing.includes(`export * from '${path}';`), `the drawing passes on ${path}`);
  }
  const mount = read('js/view/mount.js');
  for (const path of ['./panel-view.js', './store.js', './list-view.js']) {
    assert.ok(mount.includes(`export * from '${path}';`), `the mount passes on ${path}`);
  }
});

/**
 * And the promise the port map makes on the host's behalf, which is a different
 * promise from the two above: a row marked `re-export` says the host keeps a
 * file of its own at that path and that the file only passes this package's
 * names on. Every name such a row names has to be a name some entry gives, or
 * the host cannot keep the file and has to keep its own copy of the code behind
 * it - which is the redundant source the whole switch is for removing.
 *
 * Phase 20 found sixty names across eight of those files that no entry gave. The
 * reading the switch is worked from reads the rows marked `remove`, because
 * those are the imports that have to be pointed somewhere; a `re-export` row
 * looks like nothing to do and is a promise all the same. This case is that
 * blind spot closed, read off the map rather than off a list here, so a row
 * added in a later phase is asked the same question in the same commit.
 *
 * The two entries that reach the renderer are read off their modules' own
 * `export` lines, for the reason the head of this file gives: `three` is an
 * optional peer and nothing can import them on a bare checkout.
 */
test('every name the port map says the host passes on is a name an entry gives', async () => {
  const map = JSON.parse(read('port-map.json'));

  const given = new Map([
    ['./editor', new Set(Object.keys(builder))],
    ['./environment', new Set(Object.keys(environment))],
  ]);
  for (const [subpath, modules] of Object.entries(RENDERER_ENTRIES)) {
    given.set(subpath, new Set(modules.flatMap((path) => [...namesDeclaredIn(path)])));
  }

  /** What one row promises: the names after its `#`, or every name the module it lands in declares. */
  const promised = async (row) => {
    const [path, part] = row.to.split('#');
    if (part) return part.split(',').map((name) => name.trim()).filter((name) => /^[A-Za-z_$][\w$]*$/.test(name));
    if (RENDERER_ENTRIES['./drawing'].includes(path) || RENDERER_ENTRIES['./mount'].includes(path)) {
      return [...namesDeclaredIn(path)];
    }
    return Object.keys(await import(`../${path}`)).filter((name) => name !== 'default');
  };

  const wanted = new Map();
  for (const row of map.rows) {
    if (row.disposition !== 're-export' || !row.from) continue;
    const file = row.from.split('#')[0];
    const names = wanted.get(file) ?? new Set();
    for (const name of await promised(row)) names.add(name);
    wanted.set(file, names);
  }

  assert.ok(wanted.size > 5, `the map has re-export rows to read: ${wanted.size}`);

  const unreachable = [];
  for (const [file, names] of [...wanted].sort()) {
    const list = [...names];
    const entry = [...given].find(([, has]) => list.every((name) => has.has(name)));
    if (entry) continue;
    const nowhere = list.filter((name) => ![...given.values()].some((has) => has.has(name)));
    unreachable.push(`${file}: ${nowhere.length ? `no entry gives ${nowhere.join(', ')}` : 'its names are spread across entries'}`);
  }

  assert.deepEqual(unreachable, [],
    `the map says the host passes these on and no one entry gives them: ${unreachable.join('; ')}`);
});
