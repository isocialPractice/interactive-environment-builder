/**
 * The weather layer and the sky's flash, read rather than imported.
 *
 * Both name `three`, which is a game's to supply, so nothing here loads them -
 * the same reason `test/drawing.test.js` reads its modules as text. Where that
 * file holds the layer's *shape* - every name across, the renames made
 * everywhere, nothing named but the peer - this one holds how the weather is
 * built: what the deck is drawn from, what a condition changes, what is sized
 * once and what is sized every time it is asked for.
 *
 * Every claim here was written against the module in the game it was lifted
 * from, and lived in that game's own page test. The module is this package's
 * now, so the readings are too: a game that switched to the package would
 * otherwise have deleted the module and the only thing holding it in one
 * commit.
 *
 * The arithmetic each of these sits on - how much of an effect a condition
 * asks for, where a cloud and a drop are next frame, when a strike lands, what
 * a flash does to a colour - is `js/support/precipitation.js` and is tested
 * properly in `test/weather-math.test.js`. What is here is the renderer's half,
 * which that file cannot see.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

const weatherSource = read('js/weather.js');

/**
 * The same source with the prose taken out of it, for the claims that are
 * about what a module does not do.
 *
 * A module that explains what it deliberately left behind names the thing it
 * left behind, so a bare search of the file finds the word in the paragraph
 * saying it is gone and reports it as present. The code is where the claim
 * lives; the comment is where it is argued.
 */
const code = (source) => source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

/**
 * The three things the weather layer was built onto rather than built with,
 * each of them a place the shape it came from had an answer this one has a
 * better one for. All three are the same shape of mistake if they come back:
 * the layer goes on working and draws a sky that disagrees with the one the
 * rest of the world is lit by.
 */
test('the weather is drawn in the hour this world runs rather than in a switch', () => {
    assert.match(weatherSource, /import\s*\{[^}]*celestialAt[^}]*\}\s*from\s*'\.\/support\/precipitation\.js'/,
        'js/weather.js should place the sky body by the arc the light walks');
    assert.match(weatherSource, /celestialAt\(/, 'and actually call it');

    const drawn = code(weatherSource);

    assert.ok(!/KEY_LIGHT_POSITION|keyPosition/.test(drawn),
        'a fixed light position here is a day-or-night switch in place of an hour');
    assert.ok(!/STYLE\b|weather-style/.test(drawn),
        'and nothing of a resolved style module with it');
    assert.ok(!/tone|tint/i.test(drawn),
        'a tone tint is dropped entirely: the colour here is the colour of the hour');
});

/**
 * The condition is a setting rather than a constant. A module holding its own
 * is a build-time setting: there is no setter, so nothing a panel or a world
 * can reach, and the condition a world names could never be drawn.
 */
test('the weather condition is asked for rather than written into the module', () => {
    assert.match(weatherSource, /setPrecipitation\s*\(/,
        'js/weather.js should take the condition from a caller');
    assert.ok(!/^export const WEATHER\b/m.test(weatherSource),
        'and hold none of its own');

    // And the handle a game is given hands it whatever the world or the host
    // named, which is the seam a game reaches it through. Read off the handle
    // rather than off `drawWorld`, because a game that drew its own world gets
    // the same handle around its own three and must reach the condition the
    // same way.
    assert.match(read('js/drawn-world.js'), /setPrecipitation\(/,
        'and the handle a game is given should pass it on');
});

/**
 * The layer brings no assets with it: everything else in a world this package
 * draws is generated rather than placed, and a weather layer that shipped files
 * would be the one exception - a loader, a fallback and three files to deploy,
 * for three shapes a canvas can draw.
 */
test('the weather textures are drawn rather than loaded', () => {
    assert.match(weatherSource, /createElement\('canvas'\)/,
        'js/weather.js should draw its textures');
    assert.ok(!/TextureLoader|\.svg|\.png/.test(weatherSource),
        'and load nothing, so there is no asset to fail to load');
});

/**
 * Half the deck is drawn mirrored, and a sprite's scale is not where that can
 * be said. The sprite shader reads a sprite's size out of its own model matrix
 * as `length(vec3(modelMatrix[0].xyz))`, so a negative width arrives positive
 * and the flip is spent on nothing: `sprite.scale.set(cloud.width *
 * cloud.facing, ...)` draws 95 copies of one unmirrored shape, which is the
 * outcome `createCloudDeck`'s own comment says the flip exists to prevent.
 *
 * `test/weather-math.test.js` pins the deck data and cannot see this - a
 * `facing` of `-1` is there in the arrangement either way - so the claim is
 * read off the renderer, and whether the sky then stops reading as one repeated
 * shape is settled on a screenshot rather than here.
 */
test('the cloud deck is mirrored by the texture it is drawn from, not by its scale', () => {
    const [built] = weatherSource.match(/\n {4}addClouds\(\) \{[^]*?\n {4}\}/) ?? [];
    assert.ok(built, 'js/weather.js should declare the deck builder as a method');

    assert.ok(!/scale\.set\([^)]*facing/.test(built),
        'a sprite mirrored by its scale is a sprite not mirrored at all');
    assert.match(built, /cloudTexture\(mirrored\)|cloudTexture\(true\)/,
        'so one of the deck materials should carry a mirrored texture');
    assert.match(built, /new THREE\.Sprite\(this\.cloudMaterials\[[^\]]*cloud\.facing/,
        'and the facing should pick which material a cloud is drawn with');

    // Bounded to the function and then to the branch, for the same reason the
    // spans below are. Read over the whole module this was satisfied by a
    // `ctx.scale(-1, 1)` anywhere in it: the flip could be lifted out of
    // `cloudTexture` into `streakTexture`, which leaves every cloud drawn
    // unmirrored - the defect this test exists for - with the suite green.
    const [drawn] = weatherSource.match(/\nfunction cloudTexture\([^]*?\n\}/) ?? [];
    assert.ok(drawn, 'js/weather.js should declare the cloud texture as a function of its own');
    assert.match(drawn, /if \(mirrored\) \{[^}]*ctx\.scale\(-1, 1\)/,
        'and draw the mirror on the canvas under that flag, which is where it survives');

    // Two materials are two places every per-frame write has to reach. Each
    // writer wrote to the one material there was, and either left behind is
    // half a deck at the wrong density or lit by the wrong hour.
    //
    // The method name is anchored to a declaration rather than matched loose,
    // because `update` calls both of these: a span opened on the call site runs
    // to the end of `update` and holds neither body.
    //
    // And the write is read as the collection rather than as the name: a bare
    // `/this\.cloudMaterials/` is satisfied by `this.cloudMaterials[0]`, which
    // is the one-material defect back again under the plural name.
    for (const [method, what] of [['setPrecipitation', 'the condition'], ['updateClouds', 'the hour']]) {
        const [body] = weatherSource.match(new RegExp(`\\n {4}${method}\\([^]*?\\n {4}\\}`)) ?? [];
        assert.ok(body, `js/weather.js should declare ${method} as a method`);
        assert.match(body, /this\.cloudMaterials(?!\s*\[)/,
            `${what} should be written to every material rather than to one of them`);
    }
});

/**
 * The doc block above `anchor` in `source`, taken as the last one to open
 * before it. Comments are the one part of a module nothing else here reads,
 * which is how the deck's own note on cost came to carry a figure nothing
 * measures.
 */
function docAbove(source, anchor) {
    const at = source.indexOf(anchor);
    assert.ok(at > 0, `${anchor} should be in the source being read`);

    const blocks = source.slice(0, at).match(/\/\*\*[^]*?\*\//g) ?? [];
    return blocks.at(-1) ?? '';
}

/**
 * The second cloud material was once costed at "one more draw call for the
 * deck", which is not a figure this renderer supports. A sprite is pushed into
 * the render list as an object of its own and drawn with its own call, so the
 * deck costs a call for every cloud in frame whether the sprites share one
 * material or two: read off `renderer.info.render` on a running page, a
 * 95-cloud storm held whole in frame drew 95 calls over one material and 95
 * over two. What the second one costs is material changes - the deck is
 * transparent and so sorted back to front, and with `facing` drawn at random
 * the two interleave, which came out at 43 changes over the 94 steps of one
 * sorted deck.
 *
 * Both directions of that matter to a reader sizing a third texture: the call
 * count is already the cloud count and will not grow, and the bindings do.
 */
test('the second cloud material is costed as the bindings it is, not as a draw call', () => {
    const doc = docAbove(weatherSource, '\n    addClouds() {');

    assert.match(doc, /cost/, 'the deck builder should say what its second material costs');
    assert.ok(!/draw call for the deck/.test(doc),
        'and not count it as a draw call, which every sprite already is on its own');
    assert.match(doc, /binding|material change/,
        'but as the material changes a sorted, interleaved deck costs');
    assert.match(doc, /call of its own|its own call|a call for every cloud|a call a cloud/,
        'and say what a call belongs to, which is a sprite rather than a deck');
});

/**
 * Built to the worst weather and drawn down to the weather in force. The other
 * way round - building for the condition it was handed - means throwing the
 * sprites away and building 5200 more on the frame somebody asks for a storm,
 * which is a stall mid-world to save a few hundred kilobytes.
 */
test('the weather is built once and drawn down to the condition in force', () => {
    // Every claim here is bounded to the method it is about: a method body read
    // past its own closing brace is the whole module tested against a claim
    // about one function.
    //
    // Two of them were not, and each passed on text that was not the code it
    // named. `/PRECIPITATION_MOST/` over the whole source matched the import
    // and the constructor, so `addRain` could size the instanced mesh with a
    // literal 5200 - the one regression this test's own comment names - and
    // stay green. `/this\.rain\.count\s*=/` matched the `this.rain.count === 0`
    // guard in `updateRain`, so the assignment it was written for could be
    // deleted and stay green with it. A pattern that matches a comparison when
    // it means an assignment, or a name when it means a figure, is a pattern
    // bounded to the module rather than to the statement.
    const [opens] = weatherSource.match(/constructor\(scene[^]*?\n {4}\}/) ?? [];
    assert.ok(opens, 'js/weather.js should build the layer in its constructor');
    assert.match(opens, /createCloudDeck\(PRECIPITATION_MOST\.clouds\)/,
        'js/weather.js should size the deck to the worst weather there is');
    assert.match(opens, /createDrops\(PRECIPITATION_MOST\.rainDrops\)/,
        'and the rain box with it');

    const [built] = weatherSource.match(/\n {4}addRain\(\) \{[^]*?\n {4}\}/) ?? [];
    assert.ok(built, 'js/weather.js should declare the rain builder as a method');
    assert.match(built, /const count\s*=\s*PRECIPITATION_MOST\.rainDrops\s*;/,
        'and draw as many instances as the worst weather asks for');
    assert.match(built, /new THREE\.InstancedMesh\([^)]*,\s*count\)/,
        'which is the figure the mesh is built with rather than one of its own');

    const [set] = weatherSource.match(/setPrecipitation\(id[^]*?\n {4}\}/) ?? [];
    assert.ok(set, 'js/weather.js should declare the condition setter as a method');
    assert.match(set, /this\.rain\.count\s*=\s*Math\.min\(\s*precip\.rainDrops\s*,/,
        'and draw the rain down to the count the condition asks for');
    assert.ok(!/new THREE\./.test(set),
        'changing the condition while a world is open should build nothing');
});

/**
 * A strike is weather rather than an hour. `applyDaylight` hands back the
 * light in force and the water glints by what it hands back, so a flash folded
 * into it would have a lake sparkling off lightning at midnight.
 */
test('a lightning flash lights the sky without becoming the hour', () => {
    const sky = read('js/sky.js');

    assert.match(sky, /import\s*\{[^}]*flashedSky[^}]*\}\s*from\s*'\.\/support\/precipitation\.js'/,
        'js/sky.js should take the flash arithmetic from the pure module');
    assert.match(sky, /flashedSky\(light\.sky,\s*flash\)/, 'and wash the sky with it');
    assert.match(sky, /flashedAmbient\(light\.ambient\.intensity,\s*flash\)/,
        'and the fill light with it');

    assert.ok(!/light\.daylight\s*[*+]|flashedDaylight/.test(sky),
        'but never the daylight, which is what the water reads');
});
