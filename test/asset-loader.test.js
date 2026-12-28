/**
 * A loaded model's bytes read into a scene, read rather than imported.
 *
 * `js/asset-loader.js` names `three` and three's own loaders, which are a
 * game's to supply, so nothing here loads it - the same reason
 * `test/drawing.test.js` reads its modules as text. What is held here is the
 * part of it that is about safety rather than about shape, and that nothing but
 * the source can say: a model is read from the file that was handed over and
 * from nowhere else.
 *
 * That matters more here than anywhere else in the package. A world file
 * carries its models' bytes, so one crafted `.glb` in a shared world would call
 * home for everybody who opened it, and the SHA-256 check a file is held to
 * says nothing about that - it proves the bytes are the ones the file's author
 * shipped. A plan is parsed as text and never put into the document, so a
 * script inside one has nowhere to run.
 *
 * The rule itself - what counts as an address outside a file, and the words a
 * refusal is written in - is `js/asset-fit.js` and is tested by value in
 * `test/asset-fit.test.js`. What is here is that this module asks it, in both
 * places a glTF can carry one, before anything is parsed.
 *
 * Every claim was written against this module in the game it was lifted from,
 * and lived in that game's own page test. The module is this package's now, so
 * the readings are too.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const loader = readFileSync(fileURLToPath(new URL('../js/asset-loader.js', import.meta.url)), 'utf8');

/**
 * Each format goes through the loader three is built with, fetched from the
 * same place three is and only when a file of that format is first read - so a
 * game that never loads a model never fetches a loader.
 */
test('each format is read by the loader three ships for it, fetched when it is first wanted', () => {
    for (const name of ['GLTFLoader', 'OBJLoader', 'STLLoader', 'SVGLoader']) {
        assert.ok(loader.includes(`import('three/addons/loaders/${name}.js')`),
            `js/asset-loader.js should reach ${name} through three's own addons`);
    }
});

/**
 * Both glTF formats are refused from their own JSON before either is parsed: a
 * `.gltf`'s JSON is the file, and a `.glb` carries the same JSON in its first
 * chunk, which `gltfJson` reads. Three turns the manager's throw into a
 * rejected parse for a buffer but swallows it for an image, so the check before
 * the parse is what somebody is actually told by.
 */
test('a glTF naming a file outside itself is refused from its own JSON, both ways round', () => {
    assert.match(
        loader,
        /import \{[\s\S]*?\bgltfJson\b[\s\S]*?\boutsideAddress\b[\s\S]*?\boutsideFileSentence\b[\s\S]*?\} from '\.\/asset-fit\.js';/,
        "the file's own rule and the words it is refused in, read from the pure module where both are tested",
    );
    assert.doesNotMatch(loader, /function outsideAddress/, 'and not a second copy of it here');

    assert.match(
        loader,
        /function refuseOutside\(json\) \{\n\s*const outside = outsideAddress\(json\);\n\s*if \(outside != null\) throw outsideFileRefusal\(outside\);/,
        'the one check, naming the address it found',
    );
    assert.match(loader, /refuseOutside\(JSON\.parse\(source\)\);/, "a .gltf refused off the file's own JSON");
    assert.match(loader, /refuseOutside\(gltfJson\(bytes\)\);/,
        'a .glb off its first chunk, or off its text when it has no chunk');
});

/**
 * One sentence for all three places an outside address is found, so the same
 * thing is read however it was caught. The words themselves are asserted by
 * value in `test/asset-fit.test.js`; here only that nothing writes a second
 * copy of them beside the class they are thrown as, and that the refusal does
 * not steer anybody at a format to get round it.
 */
test('the refusal is written once, and does not name a way around itself', () => {
    assert.doesNotMatch(loader, /the model points at another file,/,
        'the words belong to the pure module, not beside the class they are thrown as');
    assert.match(loader, /function outsideFileRefusal\(url\) \{\n\s*return new AssetRefused\(outsideFileSentence\(url\)\);/);
    assert.doesNotMatch(loader, /save it as a \.glb/,
        'and a refusal should not point at a format that gets round it');
});

/**
 * The manager is the backstop behind the check, and its rule is the wider one:
 * what the page may ask for while it reads a model, blobs of the file's own
 * bytes included. It holds whatever a later glTF extension adds a `uri` to
 * without being taught the field's name, and it is what stops a fetch rather
 * than merely naming it.
 */
test('nothing but the file itself may be fetched while a model is read', () => {
    assert.match(loader, /new module\.GLTFLoader\(embeddedOnly\(\)\)/,
        'the glTF loader resolves addresses, so it is the one given the manager');
    assert.match(loader, /const EMBEDDED_ADDRESS = \/\^\(\?:data\|blob\):\/i;/,
        'a data: address inside the file, or a blob: the page made from it');
    assert.match(
        loader,
        /manager\.setURLModifier\(url => \{\n\s*if \(embeddedAddress\(url\)\) return String\(url\);\n\s*throw outsideFileRefusal\(url\);/,
        'and anything else refused before it is fetched, not after, in the same words',
    );
});

/**
 * And the three readings that are about what a model costs and how it is stood:
 * a model past the triangle limit is refused, a plan is parsed as text and
 * never put into the document, and what a model is anchored on is its base or
 * the middle of its bounds.
 */
test('a model is held to its limits, parsed without a document, and stood where it was asked', () => {
    assert.match(loader, /if \(triangles > ASSET_TRIANGLE_LIMIT\) \{/,
        'a model past the limit is refused');
    assert.match(loader, /const data = new SVGLoader\(\)\.parse\(text\(\)\);/, 'a plan parsed as text');
    assert.doesNotMatch(loader, /innerHTML|DOMParser|appendChild|createElement/,
        'and never put into the document, so a script inside one has nowhere to run');
    assert.match(loader, /anchor === 'centre' \? -\(box\.min\.y \+ box\.max\.y\) \/ 2 : -box\.min\.y/,
        'stood on its base, or held at the middle of its bounds');
});

/**
 * And how a model that was read is stood on a tile, which is the other half of
 * the same claim: a tile stands a *copy* of the model, sharing its geometry, so
 * the tile that is given back must not give back geometry it borrowed. A mesh
 * holding a shared model is marked, and skipped when the tile is disposed of;
 * without that mark the second tile to stand the same building draws nothing.
 */
test('a tile stands a copy of a loaded model, and gives back only what it made', () => {
    const mesh = readFileSync(fileURLToPath(new URL('../js/object-mesh.js', import.meta.url)), 'utf8');

    assert.match(mesh, /if \(object\.recipe\?\.asset && hasAssetModel\(object\.recipe\.asset\)\) \{/,
        'a recipe naming a loaded model is stood from that model');
    assert.match(mesh, /if \(mesh\.userData\?\.asset\) continue;/,
        "a copy sharing the model is not the tile's to give back");

    assert.match(
        readFileSync(fileURLToPath(new URL('../js/terrain.js', import.meta.url)), 'utf8'),
        /redrawObjects\(\) \{/,
        'and the ground can stand its objects again once a model has arrived',
    );
});
