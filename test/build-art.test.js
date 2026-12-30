/**
 * Builder art in the repository - the marks, the folded column and the card
 * pictures the builder ships, copied into `assets/builder/` and read from
 * nowhere else.
 *
 * The art is drawn in the designer's own source folder, which a checkout
 * reaches through a local link that resolves on one machine. Through that link
 * every file is present on that disk, so a check that only asked the disk would
 * pass there and fail everywhere else - which is the failure these exist to
 * catch. So "in the repository" is asked of **git**: tracked, not merely there.
 *
 * Two halves, and both are held here now that Phase 15 has brought the files:
 *
 * - **Every address the code writes is a file that ships.** Not one of them is
 *   written down: each is built from `BUILDER_ART` and a tool's id, so a mark
 *   arrives by a tool joining a list, with no line anywhere saying a drawing
 *   was wanted.
 * - **Every file that ships is drawn the way the palette expects.** On the
 *   artwork's own square, with its white rounded tile under the figure, filled
 *   by the drawing's own stylesheet, and linking nothing outside itself.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { BUILD_TOOLS, BUILDER_ART, toolMark, toolName, isBuildTool, isPaletteBar } from '../js/build-tools.js';
import { PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, BUILDER_SETTINGS_NAME } from '../js/build-palette.js';
import { LASSO_ART } from '../js/lasso.js';
import { EXTRUDE_ART } from '../js/extrude.js';
import { sculptToolArt, TOOL_FLYOUT_MARK } from '../js/sculpt-tools.js';
import { VEHICLE_TOOL_MARK } from '../js/vehicle-tool.js';
import { BUILT_SCULPT_TOOLS } from '../js/environment/sculpt.js';
import { cardThumbnail } from '../js/build-picker.js';
import { BUILDER_ENVIRONMENTS } from '../js/environment/presets.js';
import { BUILDER_ASSETS, BUILDER_DRAWN, TARGET } from '../tools/sync-builder-assets.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const slash = (p) => p.split(sep).join('/');

/** Every file git tracks under the builder's art folder. */
const tracked = new Set(
    execFileSync('git', ['ls-files', '--', BUILDER_ART], { cwd: ROOT, encoding: 'utf8' })
        .split('\n').map((line) => line.trim()).filter(Boolean)
);

/** Every `.js` file under `js/`, which is where an address could be written. */
function modulesUnder(folder) {
    const found = [];
    for (const entry of readdirSync(join(ROOT, folder))) {
        const path = join(ROOT, folder, entry);
        if (statSync(path).isDirectory()) found.push(...modulesUnder(slash(relative(ROOT, path))));
        else if (entry.endsWith('.js')) found.push(slash(relative(ROOT, path)));
    }
    return found;
}

/**
 * Every drawing the package names, as the file's own name under the art folder.
 *
 * Read off the exports rather than off the source, because not one address is
 * written down: every one is built from `BUILDER_ART` and a tool's id, which is
 * the arrangement that makes this check worth making at all - a name arrives by
 * a tool joining a list, with no line anywhere that says a drawing was wanted.
 */
function namedArt() {
    const addresses = [
        ...BUILD_TOOLS.filter((tool) => !tool.bar).map((tool) => toolMark(tool.id)),
        // The vehicle tile's, which Phase 17 took off the list above: the
        // drawing still ships, and the ready-made definition is what names it.
        VEHICLE_TOOL_MARK,
        ...BUILT_SCULPT_TOOLS.map((id) => sculptToolArt(id)),
        ...BUILDER_ENVIRONMENTS.map((environment) => cardThumbnail(environment.id)),
        PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, LASSO_ART, EXTRUDE_ART, TOOL_FLYOUT_MARK,
    ];
    const named = new Set();
    for (const address of addresses) {
        assert.ok(address.startsWith(`${BUILDER_ART}/`), `${address} is not under the art folder`);
        // The lasso's and Extrude's are one panel each, cut by a view of a
        // tile's own box: the file is what is before the `#`.
        named.add(address.slice(`${BUILDER_ART}/`.length).split('#')[0]);
    }
    return named;
}

// --- The white tile under a mark -----------------------------------------------------

/**
 * The artwork draws every palette tile as a white rounded square and the figure
 * over it, so a mark in the repository has to draw that square itself: inset
 * half a unit on each side of the drawing's own tile, corners rounded by two,
 * and filled `#fff`. A mark drawn without one ships as a dark figure on the
 * column's own navy and reads as a tile that failed to load.
 *
 * The square is found by `id="button"`, which every mark in the folder carries
 * across both of the artwork's exporters, rather than by a class name. The
 * fifteen drawn by hand call it `.tile`; the copied ones call it `.cls-2`,
 * `.cls-4`, `.st1` and whatever else the export numbered it, so a class name
 * would hold the first fifteen and leave the rest to a reading of the viewBox,
 * which a tile-less mark passes.
 *
 * And where in the drawing the square sits is asked of the rect's *own group*
 * rather than of the whole source, which is what lets every mark answer it.
 * Each one writes `<rect id="button">` as the first child of the group that
 * encloses it, while the dark panel the copied marks were cut out of sits in a
 * sibling group entirely, behind the tile and correctly so. A search of the
 * whole source for the first figure element instead read that panel's border,
 * and so could only be asked of the marks drawn by hand.
 */

/**
 * The two drawn by hand that are not tiles and carry no square: the gear that
 * opens the builder's own preferences, which sits on the white band across the
 * head of the column and is not a tile, and the corner wedge that says a tile
 * is a group, drawn in the corner of the group's own tile. What the two have in
 * common is white already behind them, which is what a square of their own
 * would have put there.
 */
const NOT_A_TILE = ['builder-settings.svg', 'tool-flyout.svg'];

/** The `<rect id="button">` a drawing lays under its figure, or null for none. */
const tileRect = (source) => source.match(/<rect\b[^>]*\bid="button"[^>]*>/)?.[0] ?? null;

/** The side of the square a drawing is drawn on, read from its own viewBox. */
const viewBoxSide = (source) => source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)?.[1] ?? null;

/** That side less the half unit inset on each side, which is the tile's own. */
const insetSide = (side) => (Math.round((Number(side) - 1) * 100) / 100).toString();

/** What a drawing's own stylesheet fills a class with, or null where it names none. */
function classFill(source, name) {
    const style = source.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '';
    let fill = null;
    for (const [, selectors, body] of style.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (!selectors.split(',').some((selector) => selector.trim() === `.${name}`)) continue;
        const named = body.match(/(?:^|[;{\s])fill\s*:\s*([^;}]+)/);
        if (named) fill = named[1].trim();
    }
    return fill;
}

/**
 * The `<g ...>` tag the rect is drawn directly inside, with whatever its group
 * drew above it. The nearest open tag before the rect is the enclosing one: a
 * group that opened and closed again before the rect is picked up instead, and
 * everything it painted lands in `above` with no group open over it, so the
 * reading guards itself.
 */
function enclosingGroup(source, rect) {
    const before = source.slice(0, source.indexOf(rect));
    const open = [...before.matchAll(/<g\b[^>]*>/g)].pop();
    return open ? { tag: open[0], above: before.slice(open.index + open[0].length) } : null;
}

/**
 * The outermost `<g ...>` still open where the rect is drawn: the foot of the
 * rect's own ancestry, found by walking the opens and the closes before it.
 * Every group the drawing opened earlier than this one it has closed again, by
 * definition - one still open would be this one instead - which is what lets
 * the reading below ask only how deep a thing is rather than which group it is
 * in.
 */
function outermostGroup(source, rect) {
    const before = source.slice(0, source.indexOf(rect));
    const open = [];
    for (const tag of before.matchAll(/<g\b[^>]*>|<\/g\s*>/g)) {
        if (tag[0].startsWith('</')) open.pop();
        else open.push(tag);
    }
    return open[0] ?? null;
}

/**
 * The elements a drawing may write without painting anything where it stands,
 * each skipped to its own close tag so that its children go with it: the
 * definitions a figure refers to by id, and the parts that only describe the
 * drawing. A `<path>` inside a `<clipPath>`, a `<stop>` inside a
 * `<linearGradient>` and an `<rdf:RDF>` inside `<metadata>` all paint nothing
 * where they are written, and none of them is named here.
 *
 * Read as a *subtree* and not as a list of names, because the names are what
 * kept going stale. A list of the figure *elements* missed `<line>` and
 * `<polyline>`, which `snow.svg` draws its flake with. Turning that round and
 * naming the things that paint nothing was still a list, and SVG has about
 * twenty: a re-export carrying a `<clipPath>` or a `<linearGradient>` where the
 * exporters already write one would be read as paint, and the message says the
 * white square covers a figure that it does not. What is closed by the format is
 * the *shape* rather than any set of names: a definition paints where something
 * points at it, never where it is written, and it carries its children with it.
 */
const PAINTS_NOTHING_WHOLE = [
    'defs', 'clipPath', 'mask', 'pattern', 'marker', 'symbol', 'filter',
    'linearGradient', 'radialGradient',
    'title', 'desc', 'metadata', 'style', 'script'
];

/**
 * The one element skipped without its children, because its children are the
 * drawing: the document itself.
 */
const PAINTS_NOTHING_LEAF = ['svg'];

/**
 * Where the subtree of the `<name>` opened at `from` ends: past its own close
 * tag, found by counting that name's opens and closes rather than by taking the
 * first close in the slice. A container nested inside one of its own name - a
 * `<pattern>` inside a `<pattern>`, which SVG allows wherever a definition may
 * be written - closes first, and stopping the skip there hands the outer
 * container's remaining children back to the walk, which reads them as paint.
 * `slice.length` where it never closes, which is the limit `paints` states.
 *
 * The name is one of the literals above and never anything read off a drawing,
 * so it reaches `RegExp` with nothing in it to escape.
 */
function subtreeEnd(slice, name, from) {
    const tags = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, 'g');
    tags.lastIndex = from;
    let open = 0;
    for (let tag = tags.exec(slice); tag; tag = tags.exec(slice)) {
        const [whole, closing, selfClosing] = tag;
        if (closing) {
            if (--open === 0) return tag.index + whole.length;
        } else if (!selfClosing) open += 1;
    }
    return slice.length;
}

/**
 * Everything `slice` paints, named by element and by the character it starts at.
 * A `<g>` open or close is structure rather than paint, and `outside` says which
 * depth is being asked about: true counts only what paints with no group open,
 * which is what a closed decorative group before the tile's ancestry is allowed
 * to do, and false counts every depth, which is what the tile's own ancestry and
 * the rect's own group are held to.
 *
 * One walk answers all three of `assertTheTile`'s orderings, so they cannot
 * disagree about what paints - the ancestry reading having honoured no
 * paints-nothing set at all while the other two honoured a list.
 *
 * The limit, stated rather than left to be found: a paints-nothing container
 * that opens in `slice` and does not close in it takes the rest of the slice
 * with it, so a figure written after an unclosed `<defs>` would go unreported.
 * That is malformed markup neither exporter writes, and reporting it as paint
 * would be the wrong message for it, but it is a hole and not a guarantee. It is
 * the only one: a container nested inside its own name, and a close tag written
 * with a space before its `>`, are both `subtreeEnd`'s to answer.
 */
function paints(slice, { outside }) {
    const painted = [];
    let depth = 0;
    let skipTo = 0;
    for (const tag of slice.matchAll(/<(\/?)([a-zA-Z][\w:.-]*)\b[^>]*?(\/?)>/g)) {
        if (tag.index < skipTo) continue;
        const [, closing, name, selfClosing] = tag;
        if (name === 'g') { depth += closing ? -1 : 1; continue; }
        if (closing) continue;
        if (PAINTS_NOTHING_WHOLE.includes(name)) {
            if (!selfClosing) skipTo = subtreeEnd(slice, name, tag.index);
            continue;
        }
        if (PAINTS_NOTHING_LEAF.includes(name) || (outside && depth > 0)) continue;
        painted.push(`<${name}> at ${tag.index}`);
    }
    return painted;
}

/**
 * Hold a mark's tile to the artwork's white square: drawn where the artwork
 * draws it, sized to the drawing's own viewBox, filled white by the drawing's
 * own stylesheet, and drawn before anything the figure is made of, so the
 * figure paints over it rather than under it.
 *
 * SVG paints in document order, so the blank tile is reached from three
 * directions, and four of the assertions below hold them:
 *
 * 1. **The figure is written before the tile, inside the tile's own group.**
 *    It lands in `enclosingGroup`'s `above`, which the "paints above its tile"
 *    assertion reads.
 * 2. **The tile is its group's last child**, with nothing left to paint over
 *    it. Nothing sits above it and nothing sits over it, so the only thing that
 *    says so is the `</g>` straight after the rect, which the "last thing its
 *    group draws" assertion reads.
 * 3. **The figure is lifted clear of the tile's groups and written ahead of
 *    them.** Both readings above pass untouched - the group above the rect is
 *    still empty, and the group still paints over it - while the figure paints
 *    first and the square covers it. The last two assertions hold this one, and
 *    between them they say: everything the drawing paints before the rect sits
 *    inside a group it has closed again by the time the rect's outermost group
 *    opens. Nothing painting outside a group before that tag, and nothing
 *    painting at any depth between that tag and the rect.
 *
 * All three ask one question - what does this stretch of the drawing paint? -
 * and all three ask it of `paints`, so there is one answer rather than three.
 * What paints is everything the format does not define as a definition or a
 * description, read as a subtree: that is what `PAINTS_NOTHING_WHOLE` says, and
 * the element names in it are the containers, never a census of what a figure
 * can be made of. A reading built the other way round - the elements that
 * paint, or the handful that do not - is the one that goes stale against what an
 * exporter writes, and no wording in this file should be taken as promising it
 * cannot.
 *
 * A *closed* group's painting before that tag is correct art rather than a
 * defect, which is why the third reading allows it: a mark copied off a drawing
 * board opens with the dark panel it was cut out of, drawn in a group that
 * closes before the mark's own group opens, and it belongs behind the tile. A
 * figure that has been *moved* has no group of its own, or sits in one still
 * open at the rect, and that is what the two tell apart.
 *
 * Returns the rect.
 */
function assertTheTile(path, source = read(path)) {
    const rect = tileRect(source);
    assert.ok(rect, `${path} draws no <rect id="button">, so it is a dark figure on the column's navy`);
    assert.match(rect, /\bx="\.5"/, `${path}'s tile is inset half a unit from the left`);
    assert.match(rect, /\by="\.5"/, `${path}'s tile is inset half a unit from the top`);
    assert.match(rect, /\brx="2"/, `${path}'s tile has the artwork's rounded corners`);
    assert.match(rect, /\bry="2"/, `${path}'s tile has them the other way too`);
    const viewBox = viewBoxSide(source);
    assert.ok(viewBox, `${path} has no "0 0 W H" viewBox to measure its tile against`);
    const side = insetSide(viewBox);
    // `(?<![-\w])` and not `\b`, which sits between the `-` and the `w` of a
    // `stroke-width` and would read its figure as the tile's own width.
    const [, across] = rect.match(/(?<![-\w])width="([\d.]+)"/) ?? [];
    const [, down] = rect.match(/\bheight="([\d.]+)"/) ?? [];
    assert.equal(across, side, `${path}'s tile fills its drawing across, leaving no navy gutter`);
    assert.equal(down, side, `${path}'s tile fills its drawing down`);
    const name = rect.match(/\bclass="([^"]+)"/)?.[1] ?? null;
    assert.ok(name, `${path}'s tile carries the class the drawing fills it by`);
    assert.equal(classFill(source, name), '#fff', `${path}'s tile is filled white, by .${name}`);
    const group = enclosingGroup(source, rect);
    assert.ok(group, `${path}'s tile is drawn in no group, so nothing in the drawing sits over it`);
    const above = paints(group.above, { outside: false });
    assert.equal(above.length, 0,
        `${path} paints ${above.join(', ')} above its tile in ${group.tag}, so the white square covers the figure it sits under`);
    const over = source.slice(source.indexOf(rect) + rect.length).trimStart();
    assert.ok(!over.startsWith('</g>'),
        `${path}'s tile is the last thing its group draws, so the tile ships blank`);
    const outer = outermostGroup(source, rect);
    assert.ok(outer, `${path}'s tile is drawn in no group that is still open where it sits`);
    const outside = paints(source.slice(0, outer.index), { outside: true });
    assert.equal(outside.length, 0,
        `${path} paints ${outside.join(', ')} outside any group before ${outer[0]} opens, so the white square covers it`);
    const ancestry = paints(source.slice(outer.index + outer[0].length, source.indexOf(rect)), { outside: false });
    assert.equal(ancestry.length, 0,
        `${path} paints ${ancestry.join(', ')} inside the tile's own groups before the tile, so the white square covers it`);
    return rect;
}

// --- Every address the code writes is a file that ships -----------------------------

test('the art is read from one tracked folder beside the scripts, and nowhere else', () => {
    assert.equal(BUILDER_ART, 'assets/builder');
    assert.equal(TARGET, BUILDER_ART, 'which is where the copy step writes');
    assert.ok(tracked.size > 0, 'and git tracks what is in it');
    for (const address of [PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, LASSO_ART, EXTRUDE_ART, TOOL_FLYOUT_MARK]) {
        assert.ok(address.startsWith(`${BUILDER_ART}/`), `${address} is not under the art folder`);
    }
    assert.equal(BUILDER_SETTINGS_NAME, 'Builder settings');
});

test('every tool has its mark in the repository, named for the tool - and the bar has none', () => {
    for (const tool of BUILD_TOOLS.filter((each) => !each.bar)) {
        assert.equal(isPaletteBar(tool.id), false);
        assert.equal(toolMark(tool.id), `assets/builder/${tool.id}.svg`);
        assert.ok(tracked.has(toolMark(tool.id)),
            `${tool.id}: tracked, so a tool joining the palette brings no art with it`);
    }
    for (const tool of BUILD_TOOLS.filter((each) => each.bar)) {
        assert.equal(isPaletteBar(tool.id), true);
        assert.equal(toolMark(tool.id), null, 'the bar is its words, set in the page\'s own type');
    }
    assert.equal(toolMark('hammer'), null);
    assert.equal(isBuildTool('hammer'), false);
});

test('every built sculpt tool has a mark of its own in the repository, named for the tool', () => {
    for (const id of BUILT_SCULPT_TOOLS) {
        assert.equal(sculptToolArt(id), `assets/builder/sculpt-${id}.svg`);
        assert.ok(tracked.has(sculptToolArt(id)), `${id}: tracked`);
        const [, across, down] = read(sculptToolArt(id)).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
        assert.equal(across, down, `${id} is square`);
        assert.ok(['31.13', '31.1'].includes(across), `${id} is on the art's tile, not ${across}`);
        assertTheTile(sculptToolArt(id));
    }
    assert.equal(sculptToolArt('hammer'), null);
    assert.ok(tracked.has(TOOL_FLYOUT_MARK), 'and the corner that says a tile is a group');
});

/**
 * The picker's cards, which were the six drawings nothing in the package named
 * until Phase 12 brought the picker. Each is a render of a canvas's ground,
 * shipped under that canvas's id, so a canvas joining the registry brings a
 * card picture with it or fails here.
 */
test('every canvas has its thumbnail in the repository, named for the canvas', () => {
    for (const environment of BUILDER_ENVIRONMENTS) {
        assert.equal(cardThumbnail(environment.id), `assets/builder/thumb-${environment.id}.png`);
        assert.ok(tracked.has(cardThumbnail(environment.id)), `${environment.id}: tracked`);
    }
    assert.equal(cardThumbnail('nowhere'), null);
    assert.ok(tracked.has(PALETTE_FOLD_MARK), 'and the folded column\'s tab is too');
});

/**
 * The check both ways round, against the copy step's own two lists rather than
 * against a third written here.
 *
 * One way: nothing the code names is missing, so a mark named in a module
 * cannot arrive as an empty tile. The other: nothing in the folder is unnamed,
 * so a drawing brought for nothing, or a name quietly dropped, is a failure
 * here rather than a file nobody reads.
 */
test('every drawing the package names ships, and every drawing that ships is named', () => {
    const named = namedArt();
    assert.ok(named.size > 30, `${named.size} addresses is too few to be the whole palette`);

    const shipped = new Set([...Object.keys(BUILDER_ASSETS), ...BUILDER_DRAWN]);
    for (const name of [...named].sort()) {
        assert.ok(shipped.has(name), `the code names ${name}, which neither list ships`);
        assert.ok(tracked.has(`${TARGET}/${name}`), `${name} is named by the code and not tracked`);
    }

    const unnamed = [...shipped].filter((name) => !named.has(name)).sort();
    assert.deepEqual(unnamed, [], 'every file the two lists ship is one the code names');

    assert.equal(shipped.size, 41, 'and the two lists are the forty-one the art folder holds');
    assert.equal(Object.keys(BUILDER_ASSETS).length + BUILDER_DRAWN.length, shipped.size,
        'with nothing on both lists');
    assert.equal(new Set(Object.values(BUILDER_ASSETS)).size, Object.keys(BUILDER_ASSETS).length,
        'and no source copied twice');
});

/**
 * And the folder itself is written down once. Every address is built from
 * `BUILDER_ART`, so a module that wrote the path out again would be a second
 * place to change when the art moves - and a place this check would not see,
 * since it reads the exports.
 */
test('the art folder is written down in one module, and built from there everywhere else', () => {
    // The comments come off first: a docstring saying where a tool's mark is
    // kept is a description of the folder rather than a second address for it.
    const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
    const writing = modulesUnder('js')
        .filter((path) => code(read(path)).includes('assets/builder'));
    assert.deepEqual(writing, ['js/build-tools.js'], 'only where BUILDER_ART is declared');
});

test('a mark drawn here rather than copied is tracked, named by the code, and never on the copy\'s list', () => {
    assert.deepEqual(BUILDER_DRAWN, [
        'builder-settings.svg', 'sculpt.svg',
        'sculpt-raise.svg', 'sculpt-smooth.svg', 'sculpt-flatten.svg', 'sculpt-terrace.svg',
        'sculpt-pinch.svg', 'sculpt-smudge.svg', 'sculpt-dig.svg', 'sculpt-noise.svg', 'sculpt-thermal.svg',
        'sculpt-hydraulic.svg', 'sculpt-dunes.svg', 'sculpt-hills.svg', 'sculpt-plateau.svg',
        'sculpt-coastline.svg', 'sculpt-copy.svg',
        'tool-flyout.svg',
    ]);
    for (const name of BUILDER_DRAWN) {
        assert.ok(tracked.has(`${TARGET}/${name}`), `${name} is tracked`);
        assert.ok(!(name in BUILDER_ASSETS), `${name} is not on the list a sync would copy over it`);
    }
    assert.equal(BUILDER_SETTINGS_MARK, `${TARGET}/builder-settings.svg`, 'the gear is one drawn here');
    assert.match(read(BUILDER_SETTINGS_MARK), /viewBox="0 0 31\.13 31\.13"/, 'on the square the tool marks are drawn on');
});

/**
 * And every one of them that *is* a tile draws the artwork's white square under
 * its figure, the two that are figures rather than tiles aside. Keyed to
 * `BUILDER_DRAWN` rather than to a list of its own, so the next mark drawn here
 * is held to the square in the commit that adds it.
 */
test('a mark drawn here draws the palette\'s white tile under its figure', () => {
    for (const name of BUILDER_DRAWN) {
        const path = `${TARGET}/${name}`;
        if (NOT_A_TILE.includes(name)) {
            assert.equal(tileRect(read(path)), null, `${name} is a figure over white rather than a tile of its own`);
            continue;
        }
        assertTheTile(path);
    }
    // The group's own tile is the one that is not named for a built tool.
    assert.ok(BUILDER_DRAWN.includes('sculpt.svg'), 'the sculpt tile among them');
    for (const name of NOT_A_TILE) assert.ok(BUILDER_DRAWN.includes(name), `${name} among them`);
});

/**
 * The art has been exported two ways: on a tile 31.13 across, and - the
 * palette's later marks, and the way out exported again with them - on one 31.1
 * across. Either is the same square tile, drawn the same size by the page.
 *
 * And every one of them draws the artwork's white square on it, first in its
 * own group. The viewBox alone is the check a mark without that square passes,
 * which is why these assertions exist: a copied mark is held to the square
 * exactly as a mark drawn here is held to it above, and to the same reading of
 * where in the drawing it sits - the whole palette, both exporters, one rect
 * found by the `id="button"` they share.
 */
test('every tool mark is drawn on the art\'s own square tile', () => {
    for (const tool of BUILD_TOOLS.filter((each) => !each.bar)) {
        const path = toolMark(tool.id);
        const source = read(path);
        const [, across, down] = source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
        assert.equal(across, down, `${tool.id} is square`);
        assert.ok(['31.13', '31.1'].includes(across), `${tool.id} is on the art's tile, not ${across}`);
        assertTheTile(path, source);
    }
});

// --- Nothing behind it ---------------------------------------------------------------

/**
 * The source folder resolves through the local link on one machine, so a page
 * or a module that named it would work there and be a broken image everywhere
 * else. Nothing that ships may - which is also why `tools/sync-builder-assets.mjs`
 * reaches it relatively and is run by nothing in the suite.
 */
test('nothing that ships names the source folder the art is copied from', () => {
    const behind = /\.support\b|support\/thumbnail/;
    assert.doesNotMatch(read('index.html'), behind, 'index.html');
    for (const path of modulesUnder('js')) assert.doesNotMatch(read(path), behind, path);
    for (const path of tracked) {
        if (path.endsWith('.svg')) assert.doesNotMatch(read(path), behind, path);
    }
});

test('a shipped drawing links nothing outside itself', () => {
    for (const path of tracked) {
        if (!path.endsWith('.svg')) continue;
        const source = read(path);
        assert.match(source, /^<\?xml[^>]*\?>\s*<svg[^>]*viewBox="[^"]+"/, `${path} is a drawing with a viewBox`);
        for (const [, link] of source.matchAll(/(?:xlink:)?href="([^"]*)"/g)) {
            assert.ok(link.startsWith('#'), `${path} links ${link}, which a copy cannot follow`);
        }
        for (const [, link] of source.matchAll(/url\(([^)]*)\)/g)) {
            assert.ok(link.replace(/['"]/g, '').startsWith('#'), `${path} reaches ${link}`);
        }
    }
});

test('a tool is named in a sentence\'s case', () => {
    assert.equal(toolName('select'), 'Select');
    assert.equal(toolName('accept'), 'Accept and exit');
    assert.equal(toolName('hammer'), '');
});
