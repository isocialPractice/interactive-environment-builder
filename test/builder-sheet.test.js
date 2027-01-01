/**
 * What `css/builder.css` lays out: the figures, the arithmetic between two
 * rules that have to agree, and the order the cascade needs them written in.
 *
 * The host this package was lifted out of holds 34 cases of this kind against
 * its own `<style>` block, and rehearsing the switch found that the sheet moved
 * here and they did not. The package's suite held which ids the sheet styles
 * and which custom properties it declares, and nothing about what any of it
 * lays out - so the stage that links this sheet broke all 34 at once, and the
 * day a host switched it would have deleted the only reading of 1,400 lines of
 * stylesheet. The same fault as the three modules of Phase 13 that had no
 * reading but the host's, and found the same way: by reading what the host's
 * suite would lose.
 *
 * These are read through `test/fixtures/stylesheet.js`, which parses the sheet
 * rather than matching text in it, so a question about `width` is not answered
 * by a `min-width` written above it and a rule inside an `@media` block is not
 * read as a rule every screen gets.
 *
 * Two things are different here from the host's own cases. A colour or a figure
 * the sheet made a custom property is read through that property, because the
 * property standing at the value the source had is the whole point of it. And
 * the reset the sheet opens with is a rule naming every block, so a reading of
 * one block merges the rules written for it in source order, the way the
 * cascade does.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
    SHEET, figure, styled, styleRule, styleRules, media, ruleStarts,
    firstLength, boxSide, declarations
} from './fixtures/stylesheet.js';

/**
 * The one surface a rule here has to agree with in arithmetic rather than in
 * kind: the flyout's wrap is held to the glass `syncFlyout` clamps the row
 * inside, and the two are written in different files.
 */
const PALETTE = readFileSync(new URL('../js/view/palette.js', import.meta.url), 'utf8');

/** A custom property's value, which is where a figure the sheet lets a game change stands. */
function property(name) {
    const found = new RegExp(`^\\s{4}${name}:\\s*([^;]+);`, 'm').exec(SHEET);
    assert.ok(found, `the sheet should declare ${name} on :root`);
    return found[1].trim();
}

/** A figure that may be written as a custom property, in pixels. */
const pixels = (value) => firstLength(/^var\((--[\w-]+)\)$/.test(value) ? property(/^var\((--[\w-]+)\)$/.exec(value)[1]) : value);

// --- The dock -----------------------------------------------------------------------

test('the dock is a column of a settled width, held inside the window, that scrolls its fields alone', () => {
    assert.equal(pixels(figure('#build-dock', 'width')), 300, 'the figure `--build-dock-width` stands at');
    assert.equal(figure('#build-dock', 'max-height'), 'calc(100vh - 40px)', 'inside the window, whatever it holds');

    // The heading, the bar and the answers are pinned and the fields scroll
    // between them, which is three `flex: none` and one `overflow-y: auto`.
    assert.ok(styled('#build-dock h3', /flex:\s*none/), 'the heading does not scroll');
    assert.ok(styled('#build-dock-bar', /flex:\s*none/), 'the bar does not scroll with the fields');
    assert.ok(styled('#build-dock-actions', /flex:\s*none/), 'and neither do the answers');
    assert.ok(styled('#build-dock-fields', /overflow-y:\s*auto/), 'the fields scroll');
    assert.ok(styled('#build-dock-fields', /overscroll-behavior:\s*contain/), 'and a scroll of them is not a scroll of the page');
    assert.ok(styled('#build-dock-fields', /min-height:\s*0/), 'shrinking to the room the dock has');

    assert.ok(styled('.dock-section-answers', /display:\s*flex/));
    assert.ok(styled('.dock-section-answers', /flex-wrap:\s*wrap/), 'so a row of answers that does not fit wraps');
});

/**
 * The arithmetic the outliner's docstring quotes, derived from the sheet rather
 * than repeated from it: the dock is 300 wide, a pixel of border each side, and
 * the fields are padded in from each - the padding *across* the row, which is a
 * box shorthand's second value and its fourth, not the first a reader of
 * lengths would take.
 */
test('the row a side dock gives a panel is 274px, and the name field in it 203px', () => {
    const width = pixels(figure('#build-dock', 'width'));
    const border = firstLength(figure('#build-dock', 'border'));
    const padding = boxSide(figure('#build-dock-fields', 'padding'), 'left');
    assert.equal(padding, boxSide(figure('#build-dock-fields', 'padding'), 'right'),
        'the same either side, which is what makes it twice over below');

    const row = width - 2 * border - 2 * padding;
    assert.equal(row, 274, 'the row a side dock gives a panel');

    // The name takes what the row's three fixed columns and its gaps leave.
    const columns = figure('.dock-outliner-row', 'grid-template-columns').split(/\s+/);
    const gap = firstLength(figure('.dock-outliner-row', 'gap'));
    const fixed = columns.filter((part) => part !== '1fr').reduce((sum, part) => sum + firstLength(part), 0);
    const name = row - fixed - gap * (columns.length - 1);
    assert.equal(name, 203, 'the name field on a desktop dock');
});

test('an outliner row is four parts, each one a class the sheet draws', () => {
    for (const selector of ['.dock-outliner-row', '.dock-outliner-pick', '.dock-outliner-box', '.dock-outliner-name']) {
        assert.ok(styleRules().some((rule) => rule.selectors.includes(selector)),
            `${selector} is a part of the row and the sheet draws it`);
    }
    assert.equal(figure('.dock-outliner-row', 'grid-template-columns'), '18px 1fr 22px 22px',
        'the pick, the name, and the two marks');
});

test('a field row is four columns under a mouse, with the label first', () => {
    assert.equal(figure('.dock-row', 'grid-template-columns'), '1fr 24px 84px 24px');
    assert.equal(figure('.dock-row', 'gap'), '4px');
    assert.equal(figure('.dock-row.dock-row-slider', 'grid-template-rows'), 'auto auto',
        'a slider row is the label over the track');
    assert.equal(figure('.dock-text-row .dock-text', 'grid-column'), '2 / -1',
        'a text field takes everything right of the label');
});

test('a switch on the bar is marked as one at rest, not only once it is lit', () => {
    assert.ok(styled('.dock-bar-switch::before', /border:\s*1px solid currentColor/),
        'a ring at rest, which is what says it is a switch before it is turned on');
    assert.ok(styled('.dock-bar-switch\\[aria-pressed="true"\\]::before', /background:\s*currentColor/)
        || styled('.dock-bar-switch[aria-pressed="true"]::before', /background:\s*currentColor/),
        'filled once it is on');
});

test('an answer that cannot be pressed is greyed, and the staged one takes the whole row', () => {
    assert.ok(styled('.dock-action[data-action="extrude-stage"]', /flex:\s*1 1 100%/),
        'the button across the whole of the answers');
    assert.ok(styled('.dock-action:disabled', /opacity:\s*0\.45/), 'greyed while it cannot be pressed');
});

test('the lasso\'s tiles and its deselect are drawn as the artwork draws them', () => {
    assert.equal(property('--build-focus'), '#87ceeb', 'the pale blue the deselect pill is');
    assert.ok(styled('.dock-action[data-action="deselect"]', /background:\s*var\(--build-focus\)/), 'a pale blue pill');
    assert.ok(styled('.dock-shape', /background:\s*var\(--build-panel\)/), 'tiles on the art\'s navy');
    assert.equal(property('--build-panel'), '#061d43');
    assert.ok(styled('.dock-shape[aria-pressed="true"]', /box-shadow:\s*0 0 0 3px var\(--build-live\)/),
        'the chosen one ringed in its green');
    assert.equal(property('--build-live'), '#90c090');
    assert.ok(styled('.dock-shape img', /object-fit:\s*contain/), 'each icon kept to its own box');
});

// --- The dock under a finger ----------------------------------------------------------

/**
 * Every answer the dock offers is lifted to a 32px floor for a coarse pointer,
 * in one block, and the two it deliberately leaves under that floor say so in
 * the sheet. The figures were measured on the host at 900, 390, 360 and 320 px
 * wide with every section open.
 */
const COARSE = '(pointer: coarse)';

test('the label is given a row of its own under a finger, and the marks their own columns', () => {
    assert.equal(figure('.dock-row', 'grid-template-columns', { inside: COARSE }), '32px 84px 32px 1fr',
        'the two mark columns widened, as the outliner row\'s were');
    assert.notEqual(figure('.dock-row', 'grid-template-columns', { inside: COARSE }),
        figure('.dock-row', 'grid-template-columns'),
        'which is a different answer to the same question, and why the condition is asked for by name');

    assert.equal(figure('.dock-row > .dock-label', 'grid-area', { inside: COARSE }), 'label');
    assert.equal(figure('.dock-row > .dock-field', 'grid-area', { inside: COARSE }), 'reading');
    assert.equal(figure('.dock-text-row > .dock-text', 'grid-column', { inside: COARSE }), '1 / -1',
        'and a text field spans the row it was given');
});

test('every answer the dock offers a finger is on the 32px floor, in one block', () => {
    const coarse = media(COARSE);
    assert.ok(coarse, 'the sheet carries a coarse-pointer block');
    for (const [selectors, what] of [
        ['.dock-outliner-row', 'the outliner\'s own columns'],
        ['.dock-outliner-pick,\n    .dock-outliner-box,\n    .dock-outliner-name', 'the outliner\'s three controls'],
        ['.dock-bar-answer,\n    button.dock-section', 'the bar and the fold heading'],
        ['.dock-step,\n    .dock-pick', 'the mark that steps a row, and the reading a press steps round'],
        ['.dock-text-row .dock-text,\n    .dock-hex', 'the two fields a caret lands in'],
        ['.dock-swatch,\n    .dock-dropper', 'Free Paint\'s colour, on the artwork\'s own card'],
        ['.dock-slider', 'the track a drag starts on']
    ]) {
        const first = selectors.split(',')[0].trim();
        assert.ok(coarse.includes(first), `${what} is named in the block`);
    }
    for (const selector of ['.dock-step', '.dock-pick', '.dock-text-row .dock-text', '.dock-hex', '.dock-swatch', '.dock-dropper', '.dock-slider', '.dock-bar-answer', 'button.dock-section', '.dock-outliner-pick']) {
        assert.equal(figure(selector, 'min-height', { inside: COARSE }), '32px',
            `${selector} is lifted to the floor the dock's own values already use`);
    }
    assert.equal(figure('.dock-outliner-row', 'grid-template-columns', { inside: COARSE }), '32px 1fr 32px 32px',
        'the outer columns widened, on the pointer rather than on the screen\'s width');
});

test('the coarse block names the two answers it leaves under the floor, and leaves them', () => {
    const written = SHEET.slice(SHEET.indexOf('@media (pointer: coarse)'));
    assert.match(written, /deliberately leaves under 32 ?px/,
        'the block says which two it leaves, so the next reader does not take them for an oversight');
    assert.match(written, /`?\.dock-spin button`? keeps the 22 ?px column/);
    assert.match(written, /`?\.dock-picker-band`? keeps its 12 ?px/);

    const coarse = media(COARSE);
    assert.doesNotMatch(coarse, /\.dock-spin button \{[^}]*min-height/,
        'the spinner keeps the 22px column it settled when it replaced the browser\'s');
    assert.doesNotMatch(coarse, /\.dock-picker-band \{[^}]*min-height/,
        'and the band keeps its 12px');
});

/**
 * Source order is what decides between two rules of one specificity, so the
 * block that lifts a dock rule has to be written after it. The host's own case
 * for this is the reason the sheet's doc explains the block's place, and it is
 * the one reading here that is about where a rule is rather than what it says.
 */
test('the coarse block sits after every dock rule it lifts', () => {
    const at = SHEET.indexOf('\n@media (pointer: coarse) {');
    assert.ok(at > 0, 'the block is there');
    const inside = media(COARSE);
    for (const rule of styleRules(inside)) {
        for (const selector of rule.selectors) {
            const starts = ruleStarts(selector);
            if (starts.length === 0) continue; // a selector the block alone declares
            for (const start of starts) {
                assert.ok(start < at,
                    `${selector} is declared at ${start}, after the block at ${at} that lifts it, so the lift loses the tie`);
            }
        }
    }
});

/**
 * Under a finger the label is given a row of its own above the controls rather
 * than a column beside them, so the width it has to write in is the whole of
 * the row and not the `1fr` track - which is the reading this case exists to
 * make, because the `1fr` track is what a reader of the columns alone would
 * take, and it is a third of the answer.
 *
 * 11px Courier New is monospaced at 0.6em a character, and the dock adds a
 * pixel of letter spacing to each, so the figure is derived from the sheet
 * rather than repeated from it.
 */
test('under a finger the label is given the whole row to write in, not the column beside the controls', () => {
    const areas = figure('.dock-row', 'grid-template-areas', { inside: COARSE });
    const rows = [...areas.matchAll(/'([^']*)'/g)].map((found) => found[1].trim().split(/\s+/));
    assert.equal(rows.length, 2, 'two rows: the label over the controls');
    assert.ok(rows[0].every((cell) => cell === 'label'), 'the label spans every column of its own row');
    assert.deepEqual(rows[1], ['down', 'reading', 'up', '.'], 'and the controls stand under it');

    const tracks = figure('.dock-row', 'grid-template-columns', { inside: COARSE }).split(/\s+/);
    assert.equal(tracks.length, rows[0].length, 'as many tracks as the areas name cells');

    const width = pixels(figure('#build-dock', 'width'));
    const border = firstLength(figure('#build-dock', 'border'));
    const padding = boxSide(figure('#build-dock-fields', 'padding'), 'left');
    const row = width - 2 * border - 2 * padding;

    const size = firstLength(figure('#build-dock', 'font-size'));
    const spacing = firstLength(figure('#build-dock', 'letter-spacing'));
    const perCharacter = size * 0.6 + spacing;
    assert.equal(Math.round(perCharacter * 100) / 100, 7.6, 'the sheet gives 7.6px a character');

    // The dock's longest label is COLOR LIGHT and COLOR DARK's eleven
    // characters, which the column clears many times over - the point of the
    // reading being that it is derived, so a label column narrowed by a track
    // widened elsewhere fails here rather than silently clipping a word.
    assert.ok(row / perCharacter >= 11 * 2,
        `the label row takes ${Math.floor(row / perCharacter)} characters at ${perCharacter}px each`);
});

/**
 * What the row costs for giving the label a line of its own: the label's own
 * leading, the `row-gap: 0` under it, and the 32px floor the controls stand on.
 * The three sum to the 45px the trade in the block's own note is argued from,
 * and dropping the `row-gap` alone leaves every coarse row 4px taller than that
 * figure with nothing to say so.
 */
test('the coarse row is 45px: the label\'s line, no gap, and the controls\' floor', () => {
    const labelLine = firstLength(figure('.dock-row > .dock-label', 'line-height', { inside: COARSE }));
    const rowGap = firstLength(figure('.dock-row', 'row-gap', { inside: COARSE }));
    const controls = firstLength(figure('.dock-step', 'min-height', { inside: COARSE }));
    assert.equal(controls, 32, 'the controls stand on the block\'s own 32px floor');
    assert.equal(rowGap, 0, 'and no gap between the two rows, or the sum is 4px out with nothing to say so');
    assert.equal(labelLine + rowGap + controls, 45,
        `the coarse row is ${labelLine}px of label, ${rowGap}px of gap and ${controls}px of controls`);
});

// --- The palette and the control list -------------------------------------------------

/**
 * Two rules that have to agree, and the reason they do: the list's height is
 * what the window leaves under the palette, and the palette keeps that much
 * back by scrolling rather than growing past it.
 *
 * Without both, an open list on a short window was an empty bar - the palette
 * was a fixed 620px from a 20px top at any window height, so the subtraction
 * came to nothing at 674px and went negative below it, which clamps to zero.
 */
test('an open control list is never an empty bar, and the palette scrolls to leave it room', () => {
    const list = figure('#build-help', 'max-height');
    const floor = /max\((\d+)px,/.exec(list);
    assert.ok(floor, 'the list\'s max-height needs a floor in it, or a short window leaves it no height at all');
    assert.match(list, /var\(--build-palette-bottom, 0px\)/,
        'measured from where the tool column ends, which the package writes every frame');

    assert.equal(figure('#build-palette', 'overflow-y'), 'auto',
        'the palette scrolls rather than running its foot off the screen');
    const kept = /calc\(100vh - (\d+)px - (\d+)px - (\d+)px\)/.exec(figure('#build-palette', 'max-height'));
    assert.ok(kept, 'and is held to what the window leaves after the list');

    assert.equal(Number(kept[2]), Number(floor[1]), 'the palette keeps back exactly the list\'s floor');
    assert.match(list, new RegExp(`- ${kept[3]}px\\)\\)`), 'and the same gap the list subtracts');
    assert.equal(Number(kept[1]), 20, 'measured from the palette\'s own top');
});

test('folded, the palette is its tab and nothing else, and the art turned in heads it open', () => {
    assert.ok(styled('#build-palette.folded button[data-tool]', /display:\s*none/), 'the tools go');
    assert.ok(styled('#build-palette.folded', /background:\s*none/), 'and the column with them');
    assert.ok(styled('#build-palette .palette-fold img', /transform:\s*scaleX\(-1\)/), 'open, the chevrons point in');
    assert.ok(styled('#build-palette.folded .palette-fold img', /transform:\s*none/), 'folded, out');
    assert.ok(styled('#build-palette.folded .palette-gear', /display:\s*none/),
        'and the gear, which is on the same band as the chevrons and not among the tiles above');
});

test('a tile is the figure `--build-tile` stands at, and the accept tile sits in the second column', () => {
    assert.equal(pixels(figure('#build-palette button[data-tool]', 'width')), 60);
    assert.equal(pixels(figure('#build-palette button[data-tool]', 'height')), 60, 'square');
    assert.ok(styled('#build-palette button[data-tool="accept"]', /grid-column:\s*2/),
        'beside the tile it answers rather than under it');
    assert.ok(styled('#build-palette button[aria-pressed="true"]', /box-shadow:\s*0 0 0 4px var\(--build-live\)/),
        'the chosen tool ringed in the same green a chosen tile is');
});

test('the control list is given room to read in on the narrowest phone', () => {
    const narrow = styleRules().find((rule) => rule.nested && rule.selectors.includes('#build-help') && /top:\s*20px/.test(rule.body));
    assert.ok(narrow, 'a narrow window lays the control list out for itself');

    const NARROWEST = 320;
    const HEADING = 166; // CONTROL REFERENCE, at the list's own size
    const px = (body, name) => Number(new RegExp(`(?:^|[\\s;])${name}:\\s*(-?\\d+)px`).exec(body)?.[1]);
    const pad = boxSide(figure('#build-help', 'padding'), 'right');
    const room = NARROWEST - px(narrow.body, 'left') - px(narrow.body, 'right') - 2 * pad;
    assert.ok(room >= HEADING,
        `a ${NARROWEST}px window leaves the list ${room}px to read in, and CONTROL REFERENCE alone wants ${HEADING}px`);
});

// --- The layers -----------------------------------------------------------------------

/**
 * Which surface is drawn over which, read as the numbers rather than as a list
 * of rules: a new panel given a number between two of these is a panel that
 * comes up behind something it should be in front of.
 */
test('the builder\'s surfaces are layered over the ground in the order they are worked', () => {
    const layer = (id) => Number(figure(`#${id}`, 'z-index'));
    assert.equal(layer('build-overlay'), 110, 'over the ground and under everything the pointer works');
    assert.ok(layer('build-palette') > layer('build-overlay'), 'the palette over the outlines');
    assert.ok(layer('build-dock') >= layer('build-palette'), 'the dock with it');
    assert.ok(layer('builder-settings') > layer('build-palette'), 'the settings card over both');
    assert.ok(layer('build-confirm') > layer('builder-settings'), 'and the question over everything');
});

test('the overlay is a layer over the ground that takes no presses', () => {
    assert.equal(figure('#build-overlay', 'pointer-events'), 'none',
        'a click on an outline is a click on the ground under it');
});

test('the two panels and the settings card are drawn as cards, and the canvases as two columns', () => {
    for (const id of ['element-editor', 'build-picker']) {
        const rule = styleRule(id);
        assert.ok(rule, `the sheet styles #${id}`);
    }
    assert.ok(styled('#build-picker-cards', /display:\s*grid/));
    assert.equal(figure('#build-picker-cards', 'grid-template-columns'), 'repeat(2, minmax(0, 1fr))',
        'cards in two columns rather than a list down the page');
    assert.ok(styled('#build-picker-cards li', /min-height/), 'each card a line to itself whatever it holds');
});

test('every menu the builder draws is worked by the pointer and read down its left edge', () => {
    for (const id of [
        'element-editor-menu', 'build-picker-cards', 'build-picker-actions',
        'builder-settings-auto', 'builder-settings-view', 'builder-settings-snap',
        'builder-settings-keys', 'builder-settings-end'
    ]) {
        assert.ok(styled(`#${id} li`, /cursor:\s*pointer/), `#${id} reads as something the pointer works`);
        assert.ok(styled(`#${id} li`, /text-align:\s*left/), `#${id} is read down its left edge`);
    }
});

test('a held row is drawn dimmed, in every list one can be drawn into', () => {
    const dimmed = styleRules().find((rule) => rule.selectors.some((one) => /li\.locked$/.test(one)) && /opacity/.test(rule.body));
    assert.ok(dimmed, 'a locked row is dimmed');
    assert.match(dimmed.body, /opacity:\s*0\.6/);
    assert.ok(dimmed.selectors.some((one) => one.includes('builder-settings-auto')));
    assert.ok(dimmed.selectors.some((one) => one.includes('element-editor-menu')));
});

test('a range row is drawn in under the element it belongs to', () => {
    assert.ok(styled('#element-editor-menu li[data-kind="range"]', /padding-left/),
        'indented, so it reads as a part of the row above it');
});

test('the question is one panel, on its own layer, with a menu of two', () => {
    assert.ok(styleRule('build-confirm'), 'the sheet styles #build-confirm');
    assert.ok(declarations('#build-confirm-panel').size > 0, 'and the panel inside it');
    assert.ok(declarations('#build-confirm-menu li').size > 0, 'and each of its two answers');
});

// --- A narrow screen -------------------------------------------------------------

/**
 * On a phone the dock runs across the foot, the palette is four tiles across
 * above it, and the control list moves up into the corner the dock left. Three
 * rules that have to agree with each other and with the two above: the palette
 * begins under the collapsed list rather than behind it, and counts its own
 * bound from that lower top.
 */
const NARROW = '(max-width: 640px)';

test('on a narrow screen the dock runs across the foot and the list moves clear of it', () => {
    const dock = declarations('#build-dock', media(NARROW, SHEET));
    assert.equal(dock.get('bottom'), '10px', 'across the foot');
    assert.equal(dock.get('top'), 'max(60vh, calc(var(--build-palette-bottom, 0px) + 10px))',
        'up to 40% of the screen, and never up past the palette\'s foot');
    assert.equal(dock.get('width'), 'auto', 'the window\'s width rather than the column\'s');
    assert.ok(!dock.has('max-height'), 'its height is what is left between those');

    const palette = declarations('#build-palette', media(NARROW, SHEET));
    assert.equal(palette.get('grid-template-columns'), 'repeat(4, 52px)',
        'four tiles across, so the art\'s eight rows of two are four of four above the dock');
    assert.equal(palette.get('gap'), '8px', 'and closer together, which keeps the rows inside the bound');
    assert.equal(palette.get('top'), '68px', 'begun under the collapsed list rather than behind it');
    assert.equal(palette.get('max-height'), 'calc(100vh - 68px - 120px - 34px)',
        'keeping back below it what the wide rule keeps back, counted from the lower top');
    assert.equal(firstLength(palette.get('top')), 68,
        'and the two agree: the top the bound counts from is the top the column is given');

    const tile = declarations('#build-palette button[data-tool]', media(NARROW, SHEET));
    assert.equal(tile.get('width'), '52px', 'each still a fingertip\'s width');
    assert.equal(tile.get('height'), '52px');

    const list = declarations('#build-help', media(NARROW, SHEET));
    assert.equal(list.get('top'), '20px', 'the list moved up into the corner the dock left');
    assert.equal(list.get('left'), '10px', 'at the window\'s own margins, over the palette rather than beside it');
    assert.equal(list.get('right'), '10px');
    assert.equal(list.get('bottom'), 'auto');
});

test('the palette says in the sheet how tall and how wide each part of it is', () => {
    // Every figure the column's height is made of is a figure the sheet gives,
    // so a column that outgrows a window fails here rather than in a browser.
    const parts = {
        top: figure('#build-palette', 'top'),
        left: figure('#build-palette', 'left'),
        gap: figure('#build-palette', 'gap'),
        tile: figure('#build-palette button[data-tool]', 'height'),
        columns: figure('#build-palette', 'grid-template-columns'),
        fold: figure('#build-palette .palette-fold', 'height'),
        padding: figure('#build-palette', 'padding'),
        border: figure('#build-palette', 'border'),
        bound: figure('#build-palette', 'max-height')
    };
    for (const [name, value] of Object.entries(parts)) {
        assert.ok(value && value.trim() !== '', `the column should say how ${name} is sized`);
    }
    assert.equal(pixels(parts.tile), 60, 'a tile under a mouse');
    assert.match(parts.columns, /repeat\(\d+, /, 'the tiles stand in a settled number of columns');

    // And the bound keeps back lengths rather than nothing, whatever they are
    // written as.
    const kept = [...parts.bound.matchAll(/(\d+)px/g)].reduce((sum, found) => sum + Number(found[1]), 0);
    assert.ok(kept > 0, 'the column says how much of the window it keeps back below itself');
});

// --- The sheet's own headings -------------------------------------------------------

test('the dock heads each section, and a folding one is a button that says which way it is', () => {
    const heading = declarations('.dock-section');
    assert.equal(heading.get('display'), 'block', 'a heading is a line of its own');
    assert.equal(heading.get('width'), '100%', 'across the dock');

    const folding = declarations('button.dock-section');
    assert.equal(folding.get('cursor'), 'pointer', 'a folding heading reads as something the pointer works');
    assert.ok(styled('button.dock-section::before', /content:/), 'and carries a mark saying which way it is');
    assert.ok(styled('button.dock-section[aria-expanded="true"]::before', /content:/),
        'a different one open from the one it has closed');
    assert.notEqual(
        declarations('button.dock-section::before').get('content'),
        declarations('button.dock-section[aria-expanded="true"]::before').get('content'),
        'or the mark says nothing'
    );
});

// --- The reader itself ----------------------------------------------------------------

/**
 * The reader this file is built on, held against the three faults the host's
 * own was mended of before it was ported. Each is unreachable through the sheet
 * as written, so the last two are held against a sheet written here to carry
 * them - which is the only way to hold a reader against a shape the file it
 * reads happens not to have.
 */
test('the stylesheet reader answers about the rule and the declaration it was asked for', () => {
    // A selector is matched as itself. `.dock-row` and `.dock-row-slider` are
    // one character apart, and an unescaped `.` matches that character.
    assert.equal(figure('.dock-row', 'grid-template-columns'), '1fr 24px 84px 24px');
    assert.equal(figure('.dock-row.dock-row-slider', 'grid-template-rows'), 'auto auto');

    // A property is the whole of a declaration's name rather than part of one.
    const both = '.sample { min-width: 0; width: 300px; max-width: 400px }';
    assert.equal(figure('.sample', 'width', { css: both }), '300px', 'the width, not the min-width above it');
    assert.equal(figure('.sample', 'min-width', { css: both }), '0');
    assert.equal(figure('.sample', 'max-width', { css: both }), '400px');

    // A rule inside an at-rule is not read as a rule every screen gets. These
    // three are written once each, inside the coarse block.
    for (const selector of ['.dock-row > .dock-label', '.dock-row > .dock-field', '.dock-text-row > .dock-text']) {
        assert.throws(() => figure(selector, 'grid-area'), /inside an at-rule/,
            `${selector} is the coarse block's alone, so the condition has to be named`);
    }

    // And two rules written for one selector are merged in source order, which
    // is what the sheet's own opening reset makes necessary.
    const twice = '#a { padding: 0; box-sizing: border-box }\n#a { width: 10px; padding: 2px }';
    assert.equal(figure('#a', 'width', { css: twice }), '10px');
    assert.equal(figure('#a', 'padding', { css: twice }), '2px', 'the later of the two');
    assert.equal(figure('#a', 'box-sizing', { css: twice }), 'border-box', 'and the earlier where the later is silent');
});

test('the flyout is drawn outside the column that scrolls, so it is not clipped by it', () => {
    const flyout = declarations('#build-flyout');
    assert.ok(flyout.size > 0, 'the sheet styles #build-flyout');
    assert.equal(flyout.get('position'), 'fixed',
        'placed against the window rather than inside the palette, which scrolls');
    assert.ok(Number(flyout.get('z-index')) > Number(figure('#build-palette', 'z-index')),
        'and over the tile it was opened from');
});

/**
 * The half of "held on the screen" the clamp in `syncFlyout` cannot do. One
 * 48px tile per tool came to 852px at fifteen tools, and a clamp can only choose
 * where a row that wide starts: at 320 x 560 ten of the fifteen stood off the
 * right of the window, with the menu's own `overflow-x` visible, so nothing
 * scrolled them into reach either. The sheet wraps the row instead, and the two
 * figures have to agree - the wrap is held to the same glass the clamp holds the
 * row to, or a wrapped menu lands outside the window the clamp just put it in.
 */
test('a row of tools wider than the glass wraps onto as many lines as it needs', () => {
    const flyout = declarations('#build-flyout');
    assert.equal(flyout.get('flex-wrap'), 'wrap', 'the row wraps rather than running off the window');
    // The window less the 4px margin `syncFlyout` clamps either side, read out
    // of the method itself rather than written twice.
    const margin = /innerWidth - width - (\d+)\), (\d+)\)/.exec(PALETTE);
    assert.ok(margin, 'syncFlyout clamps the row inside the window by a margin either side');
    assert.equal(margin[1], margin[2], 'the same margin at both ends');
    assert.equal(flyout.get('max-width'), `calc(100vw - ${Number(margin[1]) * 2}px)`,
        'held to the same glass the clamp holds it to, so a wrapped menu still lands inside the window');
    assert.equal(flyout.get('overflow-x'), undefined,
        'and not scrolled: a horizontal scroller inside a canvas fights the canvas\'s own drag, '
        + 'and nothing on the row would say there is more of it');

    // A tile is 48px and the gap and padding 8px, so the figure the fault was
    // measured at is the sheet's own arithmetic rather than a number typed here.
    const tile = firstLength(figure('#build-flyout button', 'width'));
    const gap = firstLength(flyout.get('gap'));
    const padding = firstLength(flyout.get('padding'));
    const border = firstLength(flyout.get('border'));
    assert.equal(tile * 15 + gap * 14 + (padding + border) * 2, 852,
        'fifteen tools in one row is 852px, which is wider than a phone and narrower than a desk');
});

/**
 * The same problem turned through ninety degrees, which the wrap itself created.
 * Three lines of five are 180 tall and the top clamp pins the menu at 4, so 184
 * is the height below which the last line hangs off the foot of the glass where
 * the single row hung its last tiles off the right: at 320 x 170 five of the
 * fifteen stood below it and a press reached ten. The clamp cannot answer it -
 * it holds the top on the glass and the overflow is below - and `overflow-y`
 * was visible, so there was nothing to scroll them into reach.
 */
test('a menu taller than the glass scrolls rather than hanging its last line below it', () => {
    const flyout = declarations('#build-flyout');
    // The same window less the same margin the `max-width` is held to, so the
    // sheet and the clamp agree on both axes rather than only on the one. Read
    // off the `max-width` itself, which the case above holds to `syncFlyout`'s
    // own clamp, so the two cannot drift apart by a figure typed here.
    const margin = /calc\(100vw - (\d+)px\)/.exec(flyout.get('max-width'));
    assert.ok(margin, 'the width is held to the window less a margin');
    assert.equal(flyout.get('max-height'), `calc(100vh - ${margin[1]}px)`,
        'held to the glass by its height the way it is by its width');
    assert.equal(flyout.get('overflow-y'), 'auto',
        'and what is over that height is scrolled, there being nowhere else for it to go');
    // One axis set to `auto` computes the other to `auto` as well, so the x axis
    // is left unwritten rather than set to anything: the wrap is what keeps the
    // content inside `max-width`, and that bar would have nothing to show.
    assert.equal(flyout.get('overflow-x'), undefined, 'and the x axis is nobody\'s scroller');
});
