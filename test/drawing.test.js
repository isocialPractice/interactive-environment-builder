/**
 * The drawing layer, read rather than imported.
 *
 * Six of its modules name `three`, which is the host's to supply and not this
 * package's to install, so nothing here can load them: `npm test` runs with
 * nothing installed, which is what the README promises and what the Pages
 * workflow does. They are checked two ways instead.
 *
 * **Here**, as text: every export the host's own module had is still declared,
 * nothing but the renderer is named, the renames the port made are made
 * everywhere, and the one call hands back what `docs/host.md` says it does.
 * That is the whole of the failure a copy has - a name that did not come
 * across, or a rename made in one place and not another - and it is a failure
 * reading the source catches.
 *
 * **In a browser**, by `tools/draw-check.mjs`, which serves a scratch page,
 * loads the real modules against `three` from a CDN, draws the sample world
 * and takes a picture of it. That is the half no amount of reading can do, and
 * it is run by hand rather than by the suite, for the reason the art sync tool
 * is: it needs a browser and a network, and neither is a thing `npm test` may
 * need.
 *
 * The three modules of the layer that name no renderer - the held ground
 * colour, the normals band and the swell - are imported and exercised in full,
 * in `test/ground-color.test.js`, `test/terrain-normals.test.js` and
 * `test/water.test.js`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FLAT_LAYERS, PEERS, DRAWS, specifiersOf } from '../tools/check-boundary.mjs';
// The handle itself, which names no renderer and so can be driven here. The
// three it wires are read as text below, as the rest of this file reads them.
import { drawnWorld } from '../js/drawn-world.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8');

/** Every name a module declares at the top of itself with `export`. */
function exportsOf(source) {
    const found = [];
    for (const match of source.matchAll(/^export\s+(?:async\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
        found.push(match[1]);
    }
    return found;
}

/**
 * What each module that names the renderer declares, held against the host's
 * own module at the commit `port-map.json` records - read there with:
 *
 *     node -e "import('./js/sky.js').then(m => console.log(Object.keys(m).length))"
 *
 * The names rather than the count, which `test/ported-surface.test.js` holds
 * for the modules it can import: a count is enough where the module is loaded
 * and every name in it is reachable, and here nothing loads, so what is held is
 * the names themselves.
 */
const DECLARED = {
    'js/terrain.js': ['Terrain'],
    'js/object-mesh.js': ['objectGroup', 'PLINTH_COLOR', 'PLINTH_DEPTH', 'disposeObjectGroup'],
    'js/asset-loader.js': [
        'AssetRefused', 'embeddedAddress', 'countTriangles', 'readModel', 'placedModel',
        'registerAsset', 'keepModel', 'forgetModel', 'hasAssetModel', 'assetModel',
    ],
    'js/sky.js': ['SKY_COLOR', 'FOG_DENSITY', 'applyDepth', 'applyDaylight', 'Sky'],
    'js/weather.js': ['DECK_COLOR', 'RAIN_COLOR', 'RAIN_OPACITY', 'Weather'],
    // Written new here: the host does this wiring inside its own main.js.
    'js/world-view.js': ['drawWorld'],
    // And the wiring on its own, which names none of the three: the handle a
    // game gets back, made either around three this package built or around
    // three the game already had.
    'js/drawn-world.js': ['drawnWorld', 'seaLevelled'],
};

test('every export the host module had is still declared', () => {
    for (const [path, names] of Object.entries(DECLARED)) {
        assert.deepEqual(exportsOf(read(path)), names, `${path} is not the surface it was`);
    }
});

test('the drawing is the layer the boundary table says it is', () => {
    for (const path of Object.keys(DECLARED)) {
        const file = path.slice('js/'.length);
        assert.equal(FLAT_LAYERS[file], 'draw', `${path} should be in the drawing layer`);
    }
    assert.ok(DRAWS.includes('draw'), 'which is a layer allowed to name the renderer');
});

/**
 * The one thing the package asks a host for that it cannot default: the
 * renderer. Named by its bare name and nothing else, so an import map or an
 * install resolves it and the package ships no copy.
 */
test('nothing in the drawing names anything but the renderer the host supplies', () => {
    const named = new Set();
    for (const path of Object.keys(DECLARED)) {
        // Read with the boundary check's own reader, so this and the check
        // cannot disagree about what an import is.
        for (const { specifier } of specifiersOf(read(path))) {
            if (specifier.startsWith('.')) continue;
            named.add(specifier);
            assert.equal(specifier.split('/')[0], PEERS[0],
                `${path} names ${specifier}, which is not the peer this package may name`);
        }
    }

    assert.ok(named.has('three'), 'the renderer itself');
    for (const specifier of named) {
        assert.match(specifier, /^three(\/addons\/.+)?$/,
            `${specifier} is not the renderer or one of its own loaders`);
    }
});

test('the renderer is a peer the host supplies, optional, and no copy is shipped', () => {
    const manifest = JSON.parse(read('package.json'));

    assert.ok(manifest.peerDependencies?.three, 'three should be a peer dependency');
    assert.equal(manifest.peerDependenciesMeta?.three?.optional, true,
        'and optional, because the pure entries run without it');
    assert.equal(manifest.dependencies, undefined, 'and no runtime dependency at all');
    assert.equal(manifest.devDependencies, undefined, 'and nothing to install to run the tests');
});

// --- What the port renamed, everywhere it was named ------------------------

/**
 * The strip. `runway` is the element's own id and stays, because every world
 * file already written carries it; everything a reader sees is a strip. These
 * are the names the drawing reads and writes, and the one place a rename made
 * in the runtime and not here would show is a world drawn with no strip on it.
 */
test('the drawing asks a field for its strips and a world for its strip', () => {
    const terrain = read('js/terrain.js');

    assert.match(terrain, /startingStrip/, 'the strip a world opens on');
    assert.doesNotMatch(terrain, /flightStrip/, 'under the name the package gave it');
    assert.match(terrain, /\.field\.strips/, 'a field carries strips');
    assert.doesNotMatch(terrain, /\.runways\b/, 'and nothing carries runways');

    assert.match(terrain, /strip: world\.strip \?\? false/, 'a world asks for a strip by that name');
    assert.match(terrain, /strip: home \? this\.built\.strip : false/,
        'and only the middle tile is given one');

    // The one `runway` left is the element's id, which the file carries.
    const said = terrain.match(/\brunways?\b/g) ?? [];
    assert.equal(said.length, 2, 'the id, named once in prose and once in the filter that reads it');
    assert.match(terrain, /placement\.type !== 'runway'/, 'which is where it is read');
});

test('the two methods named for flight are named for what they answer', () => {
    const terrain = read('js/terrain.js');

    assert.match(terrain, /\n    strips\(\) \{/, 'the strips a world carries');
    assert.match(terrain, /\n    openingStrip\(\) \{/, 'and the one it opens on');
    for (const gone of ['getRunways', 'getRunway']) {
        assert.doesNotMatch(terrain, new RegExp(gone), `${gone} is the name this package left behind`);
    }
});

test('the record the terrain keeps compares the strip under that name', () => {
    const record = read('js/world-record.js');
    assert.match(record, /built\.strip\b/);
    assert.doesNotMatch(record, /\brunway\b/);
});

// --- The one call ----------------------------------------------------------

/**
 * `docs/host.md` says a host hands over a scene and a world and gets back what
 * it needs to keep the picture up to date and to give it all back. The handle
 * is built out of three objects that each name the renderer, so what is held
 * here is that the call declares every one of those things - and the browser
 * check is what proves they work.
 */
test('the one call hands back what the host contract says it does', () => {
    const view = read('js/drawn-world.js');

    for (const name of ['terrain', 'sky', 'weather']) {
        assert.match(view, new RegExp(`\\n        ${name}`), `the handle carries its ${name}`);
    }
    for (const call of ['setWorld', 'setCanvas', 'setConditions', 'focusOn', 'update', 'dispose']) {
        assert.match(view, new RegExp(`\\n        ${call}\\(`), `the handle answers ${call}`);
    }
    assert.match(view, /get canvas\(\)/, 'and says whether it is drawing one tile or a grid');
});

test('the one call gives back everything the three put in the scene', () => {
    assert.match(read('js/drawn-world.js'), /terrain\.release\(\);\s*\n\s*weather\?\.dispose\(\);\s*\n\s*sky\.dispose\(\);/,
        'all three, and not only the ground');
    for (const path of ['js/sky.js', 'js/weather.js']) {
        assert.match(read(path), /\n    dispose\(\) \{/, `${path} has a dispose for the mount to call`);
    }
});

/**
 * And a handle made around three a game already has gives nothing back, because
 * it built nothing. `owns` is the one difference between the two ways in, and
 * it is the difference that matters most: a game that handed its own ground
 * over and then disposed the builder would otherwise have its world taken out
 * of its scene by a call it made about the builder.
 */
test('a handle made around a game\'s own three takes none of them out of the scene', () => {
    const made = [];
    const terrain = { canvas: false, environment: { id: 'highlands' }, release: () => made.push('terrain') };
    const sky = { getPhase: () => 0, getDaylight: () => 1, dispose: () => made.push('sky') };
    const weather = { dispose: () => made.push('weather') };

    const theirs = drawnWorld({ terrain, sky, weather });
    assert.equal(theirs.dispose(), false, 'it says it gave nothing back');
    assert.deepEqual(made, [], 'and gave nothing back');

    assert.equal(drawnWorld({ terrain, sky, weather, owns: true }).dispose(), true);
    assert.deepEqual(made, ['terrain', 'weather', 'sky'], 'where it made them, all three');
});

/** The two the handle cannot be made without, each refused by name. */
test('a drawn world needs a terrain and a sky, and says which is missing', () => {
    assert.throws(() => drawnWorld({ sky: {} }), /needs a terrain/);
    assert.throws(() => drawnWorld({ terrain: {} }), /needs a sky/);
    assert.throws(() => drawnWorld(), /needs a terrain/);
});

/**
 * A game with no weather layer at all. The builder never asks for one - what it
 * asks of a world is `setWorld`, `setCanvas`, `terrain` and `sky` - so a handle
 * without one still mounts, and the two calls that drive the weather do nothing
 * rather than fail on a frame.
 */
test('a drawn world with no weather layer still answers every call', () => {
    let fog = null;
    let framed = 0;
    const terrain = {
        canvas: false,
        environment: { id: 'highlands' },
        setEnvironment: () => true,
        setCanvas: () => true,
        focusOn: () => true,
        updateWater: () => { framed += 1; }
    };
    const sky = {
        setFogDensity: (density) => { fog = density; },
        setDay: () => {},
        getPhase: () => 0,
        getDaylight: () => 1,
        update: () => 'light'
    };

    const world = drawnWorld({ terrain, sky });
    assert.equal(world.weather, null, 'it carries no weather');
    assert.equal(world.setConditions(null), null, 'and still puts the conditions in force');
    assert.ok(fog > 0, 'the fog among them');
    assert.equal(world.update(0.016, null), 'light');
    assert.equal(framed, 1, 'and still drives the water on a frame');
    assert.equal(world.setWorld(), true, 'and still draws the world it is on');
});

/**
 * A world's own conditions outrank a host's settings, and the day among them is
 * applied once rather than on every call - which is the half of the host's own
 * `applyWorldDay` that moves, and the defect it was written against: a row
 * touched for any other reason putting the sun back where the world started.
 */
test('a world naming no hour leaves the day where it is', () => {
    const view = read('js/drawn-world.js');

    assert.match(view, /playedDay|playedFog|playedWeather/, 'the three a world may name');
    assert.match(view, /Object\.hasOwn\(named, 'hour'\)/, 'read as named or not, each on its own');
    assert.match(view, /Object\.hasOwn\(named, 'dayTurns'\)/);
    assert.match(view, /if \(day === key\) return;/, 'and applied once for the world that named it');
});

/**
 * The day on its own, which Phase 20 found a game needs and the handle did not
 * offer.
 *
 * A game that keeps a build canvas open looks at it through the builder's own
 * haze, so a setting applied over an open canvas puts the weather and the day
 * back and leaves the fog where the canvas set it. `setConditions` is all three
 * together and sets the fog; the once-only decision that is the whole of the
 * day's behaviour is held inside the handle, so a game reaching for the halves
 * separately had no way to the second one and no way to write it itself.
 */
test('the day a world names can be put back on its own, with the fog left alone', () => {
    const days = [];
    let fog = null;
    const terrain = { canvas: false, environment: { id: 'highlands' }, updateWater: () => {} };
    const sky = {
        setFogDensity: (density) => { fog = density; },
        setDay: (day) => days.push(day),
        getPhase: () => 3,
        getDaylight: () => 1
    };

    const world = drawnWorld({ terrain, sky });

    world.applyDay({ hour: 6 });
    assert.equal(days.length, 1, 'the hour a world names is set');
    assert.equal(fog, null, 'and the fog is not touched');

    world.applyDay({ hour: 6 });
    assert.equal(days.length, 1, 'the same world again sets nothing: the day runs on from where it was put');

    world.applyDay(null);
    assert.equal(days.length, 2, 'a world naming none puts the running day back');
    assert.deepEqual(days[1], { length: days[1].length, phase: 3 }, 'from the phase the sky is on');

    world.applyDay(null);
    assert.equal(days.length, 2, 'and once only: nothing was holding the day the second time');
    assert.equal(fog, null, 'the fog untouched by any of it');
});

/**
 * And the sea, which is the one condition that is a value in the ground's own
 * description rather than a setting over it - so it is applied to the
 * placements a world is drawn from, and only where there are placements to
 * apply it to.
 */
test('a world drawn from its preset is handed no empty list of placements', () => {
    const view = read('js/drawn-world.js');
    assert.match(view, /withSeaLevel\(world\.elements, conditions\)/, 'the sea goes on the placements');
    assert.match(view, /if \(world\?\.elements == null\) return world \?\? \{\};/,
        'and a world described by no placements is passed straight back');
});

// --- Where the drawing is reached from, and where it is not ----------------

/**
 * The builder's entry reaches the drawing, and it is the only thing in this
 * package that does so outside the drawing and the view.
 *
 * `js/index.js` is three lines: the star over `js/entry-parts.js`, `drawWorld`
 * and the mount. That shape is what keeps the promise the README makes - `npm
 * test` on a bare checkout, with nothing installed - while a host still opens
 * the builder with one import. The two halves are held apart here: the entry
 * names exactly the two modules that reach the renderer, and the parts name
 * none of them.
 *
 * `package.json` says the same thing in the one way a manifest can: `three` is
 * a peer the host supplies, and `./drawing` and `./mount` are entries of their
 * own, so a game that wants one of the two without the editor - or the editor
 * without a renderer, through `./environment` - names the entry that suits it.
 */
test('the builder entry reaches the drawing, and its parts reach none of it', async () => {
    const drawing = Object.keys(DECLARED).map((path) => `./${path.slice('js/'.length)}`);
    const entry = read('js/index.js');

    const reached = drawing.filter((specifier) => entry.includes(`from '${specifier}'`));
    assert.deepEqual(reached, ['./world-view.js'],
        'the entry reaches the drawing through the one call that draws a world');
    assert.match(entry, /from '\.\/view\/mount\.js'/, 'and the mount, which is the other half of opening it');

    // The parts, and the runtime entry, reach neither - which is what lets
    // both be imported below.
    for (const parts of ['js/entry-parts.js', 'js/environment/index.js']) {
        const source = read(parts);
        for (const specifier of [...drawing, './view/mount.js']) {
            assert.ok(!source.includes(`from '${specifier}'`), `${parts} should not reach ${specifier}`);
        }
    }

    // And both really do load, which is the claim the reading above stands for.
    for (const parts of ['../js/entry-parts.js', '../js/environment/index.js']) {
        assert.ok(Object.keys(await import(parts)).length > 0, parts);
    }

    // The manifest's half of it.
    const manifest = JSON.parse(read('package.json'));
    assert.deepEqual(Object.keys(manifest.peerDependencies), ['three']);
    assert.equal(manifest.exports['.'], './js/index.js');
    assert.equal(manifest.exports['./drawing'], './js/world-view.js');
    assert.equal(manifest.exports['./mount'], './js/view/mount.js');
    assert.equal(manifest.exports['./environment'], './js/environment/index.js');
});
