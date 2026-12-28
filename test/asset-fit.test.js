/**
 * Which role a loaded model fits, and what a world file carries it as.
 *
 * A person building a world may load a model of their own - a hangar, a tower, a
 * strip, a thing to travel in - and the builder has to decide, from its bounds
 * alone, what it can be used as. That is the whole of this module: the formats
 * it reads, the size it guesses, the three roles a model may fill, the step the
 * person works it through, the placement it becomes, and the base64 it is
 * carried in a file as.
 *
 * **The registry is the game's.** Three of the readings here ask what a world
 * can be travelled in, and the answer is whichever kinds the game registered -
 * see `js/vehicles.js` and D2. The one declared below stands for a game's; the
 * package has no kinds of its own, and a game that registered none is offered
 * its own loaded models and nothing else.
 *
 * Every case is a case of the simulator this module was lifted out of, with the
 * three names the package renamed under the names it gave them and the vehicle
 * readings handed a registry where they read a table of five aeroplanes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import {
    ASSET_FORMATS, ASSET_FILE_ACCEPT, ASSET_FILE_LIMIT, ASSET_TRIANGLE_LIMIT, ASSET_UPS, ASSET_FACINGS,
    MILLIMETRE_GUESS, ASSET_FIELDS, assetFormat, assetName, assetId, assetRef, refAsset, isAssetId,
    fitSize, guessScale, guessUp, guessFacing, facedSize, assetFit, suggestSection, assetDraft, settleDraft,
    assetSize, draftUsable, fitReasons, assetRecipe, placeAssetObject, placeAssetStrip, assetsFor, libraryAsset,
    assetsUsed, withoutAsset, toBase64, fromBase64, assetHash, assetForFile, readAsset, offeredVehicles,
    ASSET_NAME_LIMIT, ASSET_REF,
    insideFile, outsideAddress, glbJson, gltfJson, namedAddress, outsideFileSentence,
    NAMED_ADDRESS_LIMIT, NAMED_ADDRESS_KEPT, ELLIPSIS
} from '../js/asset-fit.js';
import { readRecipe, recipeBounds, recipeGeometry, isAssetRecipe, ASSET_RECIPE_FIELDS } from '../js/prefabs.js';
import { expandGroup, GROUP_RANGES } from '../js/templates.js';
import { standingObjects } from '../js/objects.js';
import { environmentDocument, environmentText, readEnvironmentDocument, DOCUMENT_FIELDS } from '../js/environment-file.js';
import { vehicleRegistry, vehicleIds } from '../js/vehicles.js';

const schema = JSON.parse(readFileSync(new URL('../schemas/environment.schema.json', import.meta.url), 'utf8'));
const source = name => readFileSync(new URL(`../js/${name}`, import.meta.url), 'utf8');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

/**
 * A GLB built round a JSON chunk, the way the format writes one: a 12 byte
 * header - the magic, the version, the file's length - then the chunk's length
 * and its four byte tag, then the JSON padded out to a four byte boundary with
 * spaces. `magic` and `tag` are open so a file that is not a GLB, and one whose
 * first chunk is not the JSON, can both be built.
 */
function glb(json, { magic = 'glTF', tag = 'JSON', length = null } = {}) {
    const chunk = new TextEncoder().encode(typeof json === 'string' ? json : JSON.stringify(json));
    const padded = chunk.byteLength + ((4 - chunk.byteLength % 4) % 4);
    const bytes = new Uint8Array(12 + 8 + padded).fill(0x20, 20);
    const words = new DataView(bytes.buffer);
    bytes.set(new TextEncoder().encode(magic), 0);
    words.setUint32(4, 2, true);
    words.setUint32(8, bytes.byteLength, true);
    words.setUint32(12, length ?? padded, true);
    bytes.set(new TextEncoder().encode(tag), 16);
    bytes.set(chunk, 20);
    return bytes;
}

/**
 * A game's kinds, as one would register them. Two, so that the first being the
 * one a draft is offered as travelling like is a reading and not a coincidence.
 */
const VEHICLES = vehicleRegistry([
    { id: 'city-car', name: 'CITY CAR', note: 'a small runabout', footprint: { width: 2, length: 4 } },
    { id: 'delivery-van', name: 'DELIVERY VAN', note: 'slower, and it carries things', footprint: { width: 2.4, length: 6 } }
]);

/** An asset as the library holds one: bytes, the hash its id is drawn from, and the step's settings. */
function asset({ name = 'Sample Tower', format = 'obj', raw = { x: 20, y: 60, z: 20 }, bytes = new TextEncoder().encode(`# ${name}\n`), ...over } = {}) {
    const hash = sha(bytes);
    const draft = assetDraft({ fileName: `${name}.${format}`, format, raw, triangles: 12, hash, bytes }, VEHICLES);
    const { fit, settled, ...kept } = draft;
    void fit;
    void settled;
    return { ...kept, ...over, size: assetSize({ ...kept, ...over }) };
}

// --- Formats and names ---------------------------------------------------------------

test('five formats are read, each to the uses it can be put to, and nothing else is', () => {
    assert.deepEqual(Object.keys(ASSET_FORMATS), ['glb', 'gltf', 'obj', 'stl', 'svg']);
    assert.deepEqual(ASSET_FORMATS.svg.uses, ['city'], 'a plan is a building');
    for (const id of ['glb', 'gltf', 'obj', 'stl']) assert.deepEqual(ASSET_FORMATS[id].uses, ['plane', 'city', 'runway']);
    assert.deepEqual(Object.values(ASSET_FORMATS).filter(format => format.colours).map(format => format.id), ['glb', 'gltf'],
        'only glTF brings its own colours');
    assert.equal(ASSET_FILE_ACCEPT, '.glb,.gltf,.obj,.stl,.svg');
    assert.equal(assetFormat('Sample Plane.GLB'), 'glb');
    assert.equal(assetFormat('plan.svg'), 'svg');
    assert.equal(assetFormat('model.fbx'), null, 'FBX is not offered');
    assert.equal(assetFormat('notes'), null);
    assert.equal(ASSET_FILE_LIMIT, 25 * 1024 * 1024);
    assert.equal(ASSET_TRIANGLE_LIMIT, 300000);
    assert.equal(assetName('my_sample_hangar.obj'), 'my sample hangar');
    assert.equal(assetName('.stl'), 'Asset');
    assert.equal(assetName(`${'x'.repeat(80)}.obj`).length, ASSET_NAME_LIMIT);
    assert.equal(ASSET_NAME_LIMIT, 60, 'which is what the panel holds a typed name to as well');
});

test('an asset is known by the hash of its bytes, and referred to by that', () => {
    const hash = 'ab'.repeat(32);
    assert.equal(assetId(hash), 'a-abababababababab');
    assert.equal(isAssetId(assetId(hash)), true);
    assert.equal(isAssetId('a-xyz'), false);
    assert.equal(ASSET_REF, 'asset:', 'the one word that tells a model the file carries from a kind a game registered');
    assert.equal(assetRef('a-0123456789abcdef'), `${ASSET_REF}a-0123456789abcdef`);
    assert.equal(refAsset('asset:a-0123456789abcdef'), 'a-0123456789abcdef');
    assert.equal(refAsset('city-car'), null, 'a kind a game registered is no reference to a model');
});

// --- Size and fit ---------------------------------------------------------------------

test('a model\'s size is taken through its scale and which axis is up, and turned to face along its length', () => {
    assert.deepEqual(fitSize({ x: 10, y: 4, z: 20 }), { width: 10, height: 4, depth: 20 });
    assert.deepEqual(fitSize({ x: 10, y: 20, z: 4 }, { up: 'z', scale: 0.5 }), { width: 5, height: 2, depth: 10 },
        'Z-up: its z is height, its y along');
    assert.deepEqual(facedSize({ width: 8, height: 3, depth: 11 }, '+x'), { width: 11, height: 3, depth: 8 });
    assert.deepEqual(facedSize({ width: 8, height: 3, depth: 11 }, '-z'), { width: 8, height: 3, depth: 11 });
    assert.deepEqual([ASSET_UPS, ASSET_FACINGS], [['y', 'z'], ['+z', '-z', '+x', '-x']]);
});

test('the step guesses millimetres for a long model of a format that names no unit, Z-up for an STL, and the longest side as its facing', () => {
    assert.equal(guessScale({ x: MILLIMETRE_GUESS + 1, y: 1, z: 1 }, 'stl'), 0.001);
    assert.equal(guessScale({ x: MILLIMETRE_GUESS, y: 1, z: 1 }, 'obj'), 1);
    assert.equal(guessScale({ x: 2400, y: 1, z: 60 }, 'gltf'), 1, 'glTF is metres by its own definition');
    assert.equal(guessScale({ x: 2400, y: 1, z: 60 }, 'glb'), 1);
    assert.equal(guessUp('stl'), 'z');
    assert.equal(guessUp('obj'), 'y');
    assert.equal(guessFacing({ x: 11, y: 3, z: 8 }), '+x');
    assert.equal(guessFacing({ x: 8, y: 3, z: 11 }), '+z');
    assert.equal(guessFacing({ x: 40, y: 30, z: 0 }, 'y', 'svg'), '+z', 'a plan is taken as drawn');
});

test('what fits where: a vehicle 3 to 90 m long and under half as high, the city to 600 m a side and 900 m high, a strip the size a strip is', () => {
    const fits = size => Object.fromEntries(Object.entries(assetFit(size)).map(([use, { fits }]) => [use, fits]));
    assert.deepEqual(fits({ width: 11, height: 3, depth: 9 }), { plane: true, city: true, runway: false });
    assert.equal(assetFit({ width: 2, height: 0.5, depth: 2.9 }).plane.fits, false);
    assert.equal(assetFit({ width: 2, height: 0.5, depth: 3 }).plane.fits, true, 'three metres is a vehicle');
    assert.equal(assetFit({ width: 40, height: 10, depth: 90.5 }).plane.fits, false);
    assert.equal(assetFit({ width: 10, height: 5, depth: 10 }).plane.fits, false, 'half as high as it is long is too tall');
    assert.match(assetFit({ width: 10, height: 5, depth: 10 }).plane.reason, /too tall for a vehicle/);
    assert.equal(assetFit({ width: 600, height: 900, depth: 600 }).city.fits, true);
    assert.match(assetFit({ width: 601, height: 10, depth: 20 }).city.reason, /too large for the city: 601 m a side/);
    assert.match(assetFit({ width: 20, height: 901, depth: 20 }).city.reason, /too tall for the city/);
    assert.equal(assetFit({ width: 100, height: 1, depth: 2400 }).runway.fits, true);
    assert.match(assetFit({ width: 100, height: 1, depth: 599 }).runway.reason,
        new RegExp(`the least is ${GROUP_RANGES.length.low} m`), 'no strip is shorter than the strip allows');
    assert.match(assetFit({ width: 100, height: 1, depth: 5001 }).runway.reason, /too long for a strip/);
    assert.match(assetFit({ width: 601, height: 1, depth: 2400 }).runway.reason, /too wide for a strip/);
    assert.match(assetFit({ width: 100, height: 49, depth: 2400 }).runway.reason, /too tall for a strip: 49 m high, no more than 2%/);
    assert.deepEqual([suggestSection(80), suggestSection(20), suggestSection(6)], ['skylines', 'commercial', 'residential']);
});

/**
 * The fit and the strip have to agree, because `placeAssetStrip` builds a real
 * strip of the asset's size and a strip can only be built between
 * `GROUP_RANGES.width.low` and `.high`. They used to disagree in both
 * directions, with nothing said either way: the figures below are the three
 * cases that were let through and silently resized.
 */
test('a strip asset is refused at a size no strip can be built at, rather than being clamped to one', () => {
    const strip = size => assetFit(size).runway;

    assert.equal(strip({ width: GROUP_RANGES.width.low, height: 1, depth: 2400 }).fits, true, 'the narrowest strip is a strip');
    assert.equal(strip({ width: GROUP_RANGES.width.high, height: 1, depth: 2400 }).fits, true, 'and so is the widest');

    // A 600 by 20 m model was given an 80 m strip: four times the landable
    // ground the person could see.
    const narrow = strip({ width: 20, height: 1, depth: 600 });
    assert.equal(narrow.fits, false);
    assert.match(narrow.reason, new RegExp(`too narrow for a strip: 20 m across, the least is ${GROUP_RANGES.width.low} m`));

    // A 5000 by 1200 m model was given a 600 m strip: the model hanging over
    // ground that is not strip. Its quarter-of-the-length bound passes at this
    // size, so the strip's own width is the only thing that catches it.
    const wide = strip({ width: 1200, height: 1, depth: 5000 });
    assert.equal(wide.fits, false);
    assert.match(wide.reason, new RegExp(`too wide for a strip: 1,?200 m across, the most is ${GROUP_RANGES.width.high} m`));
    assert.ok(1200 <= 5000 / 4, 'which a quarter of its length would have allowed');

    // A flat plan with no width at all was given an 80 m strip out of nothing,
    // where the city branch had a guard for it.
    assert.deepEqual(strip({ width: 0, height: 0, depth: 600 }), { fits: false, reason: 'nothing to place' });
    assert.deepEqual(strip({ width: 100, height: 1, depth: 0 }), { fits: false, reason: 'nothing to place' });

    // And the hold in the placement is now a guard rather than a resize: every
    // width the fit allows is a width the strip is built at unchanged.
    for (const width of [GROUP_RANGES.width.low, 240, GROUP_RANGES.width.high]) {
        const model = asset({ name: 'strip', format: 'glb', raw: { x: width, y: 1, z: 2400 } });
        assert.equal(placeAssetStrip(model, [0, 0], 0).config.width, width, `${width} m across is built at ${width} m`);
    }
});

test('a step starts with everything guessed, every use it fits switched on, and its section from its height', () => {
    const tower = assetDraft({ fileName: 'tower.obj', format: 'obj', raw: { x: 20, y: 60, z: 20 }, triangles: 12, hash: 'cd'.repeat(32) }, VEHICLES);
    assert.deepEqual(tower.uses, { plane: false, city: true, runway: false });
    assert.equal(tower.section, 'skylines');
    assert.equal(tower.name, 'tower');
    assert.equal(draftUsable(tower), true);
    assert.match(fitReasons(tower), /^PLANE: too tall for a vehicle.*; RUNWAY: too short for a strip/);

    const plan = assetDraft({ fileName: 'hall.svg', format: 'svg', raw: { x: 40, y: 30, z: 0 }, hash: 'ef'.repeat(32) }, VEHICLES);
    assert.deepEqual(plan.size, { width: 40, height: 12, depth: 30 }, 'a plan across and along its page, as high as asked');
    assert.deepEqual(plan.uses, { plane: false, city: true, runway: false });
    assert.match(plan.fit.plane.reason, /is a plan, so it is only a building/);

    const lowered = settleDraft({ ...tower, height: 5, scale: 0.001 }, { first: false });
    assert.equal(lowered.uses.city, true, 'a choice kept where it still fits');
    const turnedOff = settleDraft({ ...tower, uses: { plane: false, city: false, runway: false } }, { first: false });
    assert.equal(turnedOff.uses.city, false, 'and a use switched off stays off');
    assert.equal(draftUsable(turnedOff), false);
    const outgrown = settleDraft({ ...tower, scale: 20 }, { first: false });
    assert.equal(outgrown.uses.city, false, 'a use it no longer fits switched off');
});

/**
 * Which kind a draft is offered as travelling like, which is the first the game
 * registered - there being no better guess than the kind a world is travelled in
 * until one is chosen - and no kind at all for a game that registered none.
 */
test('a draft travels like the first kind the game registered, and like nothing where it registered none', () => {
    const made = vehicles => assetDraft({ fileName: 'runabout.glb', format: 'glb', raw: { x: 2, y: 1.5, z: 4 }, hash: 'ab'.repeat(32) }, vehicles);
    assert.equal(made(VEHICLES).fliesLike, 'city-car');
    assert.equal(made(vehicleRegistry([{ id: 'horse', name: 'HORSE' }])).fliesLike, 'horse');
    assert.equal(made().fliesLike, '', 'a game that registered none offers its loaded models and nothing else');
});

// --- Placing one -----------------------------------------------------------------------

test('a placed asset refers to the model rather than copying it, at its size', () => {
    const tower = asset();
    assert.deepEqual(assetRecipe(tower), { asset: tower.id, size: [20, 60, 20] });
    const placed = placeAssetObject(tower, [100, 200], { heading: 30 });
    assert.deepEqual(placed, {
        type: 'object', prefab: assetRef(tower.id), recipe: { asset: tower.id, size: [20, 60, 20] },
        config: { at: [100, 200], heading: 30, scale: 1 }
    });
    assert.equal(isAssetRecipe(placed.recipe), true);
    assert.deepEqual(recipeBounds(placed.recipe), { minX: -10, maxX: 10, minZ: -10, maxZ: 10, top: 60 },
        'a box of its size until the model is read');
    assert.equal(recipeGeometry(placed.recipe).count, 36);
    assert.deepEqual(readRecipe(placed.recipe).problems, []);
    assert.equal(placeAssetObject(tower, [1]), null);
});

test('a loaded strip is a real strip of its size, with the model drawn over it as an object facing the way it does', () => {
    const model = asset({ name: 'long-strip', format: 'gltf', raw: { x: 100, y: 1, z: 2400 } });
    const group = placeAssetStrip(model, [100, -50], 87);
    assert.equal(group.type, 'group');
    assert.equal(group.template, assetRef(model.id));
    assert.deepEqual(group.config, { at: [100, -50], heading: 90, length: 2400, width: 100 }, 'the strip is the size the model is');
    const [strip, drawn] = expandGroup(group);
    assert.equal(strip.type, 'runway');
    assert.deepEqual([strip.config.length, strip.config.heading], [[2400, 2400], [90, 90]]);
    assert.equal(drawn.type, 'object');
    assert.equal(drawn.prefab, assetRef(model.id));
    assert.equal(drawn.recipe.asset, model.id);
    assert.equal(drawn.recipe.solid, false, 'the strip is landed on, not the model');
    assert.equal(drawn.config.heading, 90);
    assert.deepEqual(drawn.config.at, [100, -50]);
    assert.equal(standingObjects([drawn]).length, 1, 'and it stands as any object does');
});

test('a library offers its assets by use and section, and a world says which it uses and can let one go', () => {
    const tower = asset();
    const glider = asset({ name: 'glider', format: 'stl', raw: { x: 11000, y: 8000, z: 3000 }, bytes: new Uint8Array([1, 2, 3]) });
    const library = [tower, glider];
    assert.deepEqual(assetsFor(library, 'city').map(each => each.name), ['Sample Tower', 'glider']);
    assert.deepEqual(assetsFor(library, 'city', 'skylines').map(each => each.name), ['Sample Tower']);
    assert.deepEqual(assetsFor(library, 'plane').map(each => each.name), ['glider']);
    assert.equal(libraryAsset(library, assetRef(glider.id)), glider);
    assert.equal(libraryAsset(library, glider.id), glider);
    assert.deepEqual(offeredVehicles(library, VEHICLES), [...vehicleIds(VEHICLES), assetRef(glider.id)]);
    assert.deepEqual(offeredVehicles(library), [assetRef(glider.id)], 'and a game that registered none is offered its own models');

    const world = {
        placements: [
            placeAssetObject(tower, [0, 0]),
            { type: 'mountain', config: {} },
            placeAssetStrip(asset({ name: 'strip', raw: { x: 100, y: 1, z: 2400 } }), [0, 0])
        ],
        plane: assetRef(glider.id)
    };
    assert.equal(assetsUsed(world).length, 3);
    const left = withoutAsset(world, tower.id);
    assert.deepEqual(left.placements.map(p => p.type), ['mountain', 'group']);
    assert.equal(withoutAsset(world, glider.id).plane, null,
        'the model travelled in as it goes, so the world is travelled in whatever the game travels in');
});

// --- Carried in a file -------------------------------------------------------------------

test('bytes go to base64 and back as the browser and Node write it', () => {
    for (const length of [0, 1, 2, 3, 4, 5, 31]) {
        const bytes = Uint8Array.from({ length }, (_, i) => (i * 97 + 13) % 256);
        assert.equal(toBase64(bytes), Buffer.from(bytes).toString('base64'));
        assert.deepEqual([...fromBase64(toBase64(bytes))], [...bytes]);
    }
    assert.equal(fromBase64('not base64!'), null);
    assert.equal(fromBase64('abc'), null);
});

test('an asset\'s hash is SHA-256, through the page\'s own crypto', async () => {
    assert.equal(await assetHash(new TextEncoder().encode('abc')),
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('an asset is written into a file and read back the same, and a field out of place refuses it', () => {
    const tower = asset();
    const written = assetForFile(tower);
    assert.deepEqual(Object.keys(written), ASSET_FIELDS.filter(field => field in written));
    assert.deepEqual(Object.keys(schema.$defs.asset.properties), ASSET_FIELDS);
    const { asset: read, problems } = readAsset(JSON.parse(JSON.stringify(written)));
    assert.deepEqual(problems, []);
    assert.deepEqual([...read.bytes], [...tower.bytes]);
    assert.deepEqual(read.size, tower.size);
    const refused = extra => readAsset({ ...written, ...extra }, 'a').problems;
    assert.deepEqual(refused({ format: 'fbx' }), ['a: no format is called "fbx"']);
    assert.deepEqual(refused({ id: 'a-0000000000000000' }), ['a: id is not the one its hash names']);
    assert.deepEqual(refused({ data: '***' }), ['a: data is not base64']);
    assert.deepEqual(refused({ up: 'x' }), ['a: up is not y or z']);
    assert.deepEqual(refused({ script: 'run()' }), ['a: script is not a field an asset has']);
});

/**
 * And `fliesLike` is held to being an id rather than to naming a kind this game
 * has got, which is the reading D2 split in two: a model loaded in a driving
 * game travels like a car, and the file carrying it opens in a flight simulator
 * with the word `car` still on it. A game that wants to know asks the registry.
 */
test('a model travels like an id, or like nothing, and a value that is no id refuses the asset', () => {
    const written = assetForFile(asset());
    const refused = extra => readAsset({ ...written, ...extra }, 'a').problems;
    assert.deepEqual(refused({ fliesLike: 'airliner' }), [], 'a kind this game has not got is carried');
    assert.deepEqual(refused({ fliesLike: '' }), [], 'and the empty string says no kind is named at all');
    assert.deepEqual(refused({ fliesLike: 'a plane' }), ['a: fliesLike is not a vehicle\'s id']);
    assert.deepEqual(refused({ fliesLike: 'asset:a-0123456789abcdef' }), ['a: fliesLike is not a vehicle\'s id'],
        'nor is a reference to a model a kind a game registered');
    assert.equal(readAsset({ ...written, fliesLike: 'airliner' }, 'a').asset.fliesLike, 'airliner');
});

test('a saved world carries the assets it uses, once each, and a file referring to one it does not carry is refused', () => {
    const tower = asset();
    const unused = asset({ name: 'unused', bytes: new Uint8Array([9]) });
    const glider = asset({ name: 'glider', format: 'stl', raw: { x: 11000, y: 8000, z: 3000 }, bytes: new Uint8Array([1, 2, 3]) });
    const world = {
        environment: 'highlands', world: [], plane: assetRef(glider.id),
        placements: [placeAssetObject(tower, [0, 0]), placeAssetObject(tower, [50, 0])]
    };
    const document = environmentDocument(world, { name: 'Sample Valley', library: [tower, unused, glider] });
    assert.deepEqual(document.assets.map(each => each.name), ['Sample Tower', 'glider'], 'the two it uses, the tower once');
    assert.equal(document.plane, assetRef(glider.id));
    assert.ok(DOCUMENT_FIELDS.includes('assets'));

    const read = readEnvironmentDocument(environmentText(document));
    assert.equal(read.ok, true, read.problems.join());
    assert.deepEqual(read.world.assets.map(each => each.id), [tower.id, glider.id]);
    assert.equal(read.world.plane, assetRef(glider.id));

    const missing = JSON.parse(environmentText(document));
    missing.assets = missing.assets.filter(each => each.name !== 'Sample Tower');
    assert.deepEqual(readEnvironmentDocument(JSON.stringify(missing)).problems,
        [`placements: asset ${tower.id} is used and not carried in assets`]);
    const noVehicle = JSON.parse(environmentText(document));
    noVehicle.assets = noVehicle.assets.filter(each => each.name !== 'glider');
    assert.deepEqual(readEnvironmentDocument(JSON.stringify(noVehicle)).problems,
        [`plane: no vehicle is called "${assetRef(glider.id)}"`]);
    assert.equal('assets' in environmentDocument({ environment: 'highlands', placements: [], world: [] }), false,
        'a world using none carries none');
});

// --- Read off a file the person loaded ----------------------------------------------
//
// What a model may name outside itself, and what a person is told when it does.
// Every one of these is the module's own reading: the half of the source's file
// that sat under its builder heading and is about the format rather than about a
// dock.

test('an asset recipe is read whole or refused, and names no part', () => {
    assert.deepEqual(ASSET_RECIPE_FIELDS, ['asset', 'size', 'solid']);
    const recipe = { asset: 'a-0123456789abcdef', size: [20, 60, 20] };
    assert.deepEqual(readRecipe(recipe).problems, []);
    assert.deepEqual(readRecipe({ ...recipe, asset: 'tower' }, 'r').problems, ['r: asset is not an asset\'s id']);
    assert.deepEqual(readRecipe({ ...recipe, size: [1, 2] }, 'r').problems, ['r: size is not three lengths']);
    assert.deepEqual(readRecipe({ ...recipe, parts: [] }, 'r').problems, ['r: parts is not a field a recipe for an asset has']);
    assert.deepEqual(readRecipe({ asset: 'a-0123456789abcdef', size: [100, 1, 2400] }).problems, [], 'a strip asset kilometres long');
});

test('a glTF is held to what it names, and a GLB read through its own JSON chunk', () => {
    // The four ways a glTF can reach outside the file. A `.gltf` is its JSON
    // and a `.glb` carries the same JSON in its first chunk, so one rule reads
    // both - and the `.glb` image is the row that used to load untextured with
    // nothing said to the person, because three swallows the throw from the
    // manager inside its own texture loading.
    const inside = { buffers: [{ byteLength: 8 }], images: [{ bufferView: 0 }] };
    const apron = 'https://example.com/textures/apron.png';
    assert.equal(outsideAddress(inside), null, 'bytes in the file\'s own chunks name nothing');
    assert.equal(outsideAddress({}), null);
    assert.equal(outsideAddress({ buffers: [{ uri: 'data:application/octet-stream;base64,AAAA' }] }), null);
    assert.equal(outsideAddress({ images: [{ uri: 'DATA:image/png;base64,AAAA' }] }), null, 'the scheme either case');
    assert.equal(outsideAddress({ buffers: [{ uri: 'scene.bin' }] }), 'scene.bin');
    assert.equal(outsideAddress({ images: [{ uri: apron }] }), apron, 'named, so the refusal says which file');
    assert.equal(outsideAddress({ buffers: [{ uri: 'scene.bin' }], images: [{ uri: apron }] }), 'scene.bin', 'the first of them');

    // A `blob:` is the page's address, never a file's: three hands an embedded
    // texture to the image loader as a blob the page made from the file's own
    // bytes, and only the page that made one can name it. The manager allows
    // it; the rule a file is read by cannot.
    assert.equal(insideFile('data:image/png;base64,AAAA'), true);
    assert.equal(insideFile('blob:https://example.com/abc'), false, 'a blob can never be inside the file naming it');
    assert.equal(insideFile(null), false);
    assert.equal(outsideAddress({ images: [{ uri: 'blob:https://example.com/abc' }] }), 'blob:https://example.com/abc');

    // The JSON chunk read back out of a GLB, which is what puts the check in
    // reach of a format that arrives as bytes.
    assert.deepEqual(glbJson(glb(inside)), inside);
    assert.equal(outsideAddress(glbJson(glb({ images: [{ uri: apron }] }))), apron);
    assert.equal(glbJson(glb(inside, { tag: 'BIN\0' })), null, 'a first chunk that is not the JSON');
    assert.equal(glbJson(glb(inside, { magic: 'FTLG' })), null, 'bytes that are not a GLB at all');
    assert.equal(glbJson(glb(inside, { length: 4096 })), null, 'a chunk running past the end of the file');
    assert.equal(glbJson(glb(inside, { length: 0 })), null, 'an empty chunk');
    assert.equal(glbJson(glb('{ "buffers": ')), null, 'a chunk that is not JSON');
    assert.equal(glbJson(glb(5)), null, 'a chunk holding JSON that is not an object');
    assert.equal(glbJson(new Uint8Array(8)), null, 'too few bytes to hold the two headers');
    assert.equal(glbJson(null), null);
});

test('a file named .glb that is really glTF text is read as the text it is', () => {
    // `assetFormat` reads a format off the name alone, so glTF JSON saved as
    // `scene.glb` goes down the `.glb` branch - where `glbJson` answers null,
    // the refusal passes a null through by design, and three parses the bytes
    // as glTF text regardless. Read in Chromium on 11.11.2026: such a file
    // loaded as a box of one mesh with its outside image dropped and nothing
    // said on the dock. `gltfJson` is what closes that.
    const apron = 'https://example.com/textures/apron.png';
    const lying = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, images: [{ uri: apron }] }));
    assert.equal(assetFormat('scene.glb'), 'glb', 'its name is all the format is read from');
    assert.equal(glbJson(lying), null, 'the premise: a GLB chunk is not what these bytes hold');
    assert.equal(outsideAddress(gltfJson(lying)), apron, 'and the address is found all the same');

    // A real GLB still answers from its first chunk, and bytes that are
    // neither format still answer nothing, so the one check covers all three.
    const inside = { buffers: [{ byteLength: 8 }], images: [{ bufferView: 0 }] };
    assert.deepEqual(gltfJson(glb(inside)), inside, 'a GLB by its chunk');
    assert.equal(outsideAddress(gltfJson(glb({ buffers: [{ uri: 'scene.bin' }] }))), 'scene.bin');
    assert.equal(gltfJson(new TextEncoder().encode('not a model at all')), null, 'bytes that are neither');
    assert.equal(gltfJson(new TextEncoder().encode('5')), null, 'JSON that is not an object');
    assert.equal(gltfJson(new TextEncoder().encode('{ "images": ')), null, 'text that does not parse');
    assert.equal(gltfJson(null), null);
});

test('a long address is cut before it is named, and the sentence after it survives the cut', () => {
    // What a person can read back of the address that stopped their file. The
    // cut is the address's and never the sentence's: what follows the address
    // is the half that says what to do about it.
    assert.equal(NAMED_ADDRESS_LIMIT, 120);
    assert.equal(NAMED_ADDRESS_KEPT, 117);
    // And the one relationship there is between them, read off the module's
    // own exports rather than restated here as a second `...` of its own.
    //
    // That line says the relationship; it cannot hold it. A kept length
    // written back as a bare 117 is this same value at runtime, so no
    // assertion against the exports can tell a derived figure from a stated
    // one - the two differ only in the source. The pin under it is what
    // rejects that revert, the way the loader's own checks are pinned.
    assert.equal(NAMED_ADDRESS_KEPT, NAMED_ADDRESS_LIMIT - ELLIPSIS.length,
        'what is kept is the limit less the ellipsis that follows it');
    assert.match(source('asset-fit.js'), /^export const NAMED_ADDRESS_KEPT = NAMED_ADDRESS_LIMIT - ELLIPSIS\.length;$/m,
        'and the module derives it, rather than stating a second figure that has to agree');

    const address = length => `https://example.com/textures/${'a'.repeat(Math.max(0, length - 30))}.png`.slice(0, length);
    const at120 = address(120), at121 = address(121), at180 = address(180);
    assert.equal(at120.length, 120);
    assert.equal(at121.length, 121);

    assert.equal(namedAddress(at120), at120, '120 characters is the last named whole');
    assert.equal(namedAddress(at120).endsWith('...'), false, 'and nothing is added to it');
    assert.equal(namedAddress(at121).length, 120, '121 comes back 120 long');
    assert.equal(namedAddress(at121), `${at121.slice(0, 117)}...`, 'its first 117 characters and an ellipsis');
    assert.equal(namedAddress(at180).length, 120, 'however long it was');
    assert.equal(namedAddress(at180), `${at180.slice(0, 117)}...`);
    assert.equal(namedAddress('scene.bin'), 'scene.bin', 'a short address is untouched');
    assert.equal(namedAddress(''), '');
    assert.equal(namedAddress(null), '', 'and no address at all is the empty string, not "null"');
    assert.equal(namedAddress(undefined), '');

    // The whole sentence, which is what the dock draws. Taking the cut on the
    // finished text instead would lose its second half, which is the part
    // telling the person what the file has to carry.
    const tail = '; everything it uses has to be inside it';
    assert.equal(outsideFileSentence('scene.bin'), `the model points at another file, scene.bin${tail}`);
    assert.equal(outsideFileSentence(at180), `the model points at another file, ${at180.slice(0, 117)}...${tail}`);
    assert.ok(outsideFileSentence(at180).endsWith(tail), 'the cut is the address\'s, not the sentence\'s');
    assert.ok(outsideFileSentence(at120).endsWith(`${at120}${tail}`), 'and an address at the limit is named whole in it');
});
