/**
 * The builder's markup: the ten blocks made rather than written into a page.
 *
 * The host this package was lifted out of holds these cases against the text of
 * its own `index.html` - the ids, the ARIA labels, the lists left empty for the
 * code to fill, and the order the blocks stand in. They are held here against
 * the elements `buildMarkup` makes, which is the same reading of the same ten
 * blocks: a page that styled or tested one of them by id still finds it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
    buildMarkup, insertStylesheet, BUILDER_BLOCK_IDS, BUILDER_ELEMENT_IDS, BUILDER_STYLESHEET,
    EDITOR_FOOTER, PICKER_FOOTER, SETTINGS_FOOTER, DESELECT_LABEL
} from '../js/view/markup.js';
import { PICKER_TITLE, PICKER_HEADING } from '../js/build-picker.js';
import { EDITOR_TITLE, EDITOR_HEADING } from '../js/element-editor.js';
import {
    BUILDER_SETTINGS_TITLE, AUTO_ACCEPT_HEADING, VIEW_HEADING, SNAPPING_HEADING, NAVIGATION_HEADING, TOOL_KEYS_HEADING
} from '../js/builder-settings.js';
import { FLYOUT_MENU_ORIENTATION } from '../js/sculpt-tools.js';
import { withPage } from './fixtures/page.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const sheet = readFileSync(`${ROOT}css/builder.css`, 'utf8');

/**
 * Every selector list in a sheet: the text before each `{` that is not a block
 * of declarations, with the comments taken out first.
 */
function selectorsOf(css) {
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const found = [];
    for (const match of bare.matchAll(/(^|\})([^{}]*)\{/g)) {
        const text = match[2].trim();
        if (text && !text.startsWith('@') && text !== ':root') found.push(text);
    }
    return found;
}

/** The markup made inside a container of its own, as a game that passes one gets it. */
function made(shim) {
    const container = shim.document.createElement('div');
    shim.body.append(container);
    return { container, elements: buildMarkup(container) };
}

test('the ten blocks are made, in the order the page had them', () => {
    withPage((shim) => {
        const { container } = made(shim);
        const ids = container.children.map((block) => block.id).filter(Boolean);
        assert.deepEqual(ids, [...BUILDER_BLOCK_IDS],
            'the ten blocks, in the order `index.html` stood them in');
    });
});

test('every id the markup carries is one `BUILDER_ELEMENT_IDS` names, and every one of those is made', () => {
    withPage((shim) => {
        const { container } = made(shim);
        const ids = container.all().map((node) => node.id).filter(Boolean).sort();
        assert.deepEqual(ids, [...BUILDER_ELEMENT_IDS].sort(),
            'a page that styled or tested one of these by id still finds it');
    });
});

test('every id the stylesheet styles is an id the markup makes', () => {
    // The selectors alone: a colour in a declaration starts with `#` as an id
    // does, and `#f0f2f3` is no element.
    const styled = new Set();
    for (const selectors of selectorsOf(sheet)) {
        for (const match of selectors.matchAll(/#([\w-]+)/g)) styled.add(match[1]);
    }
    const missing = [...styled].filter((id) => !BUILDER_ELEMENT_IDS.includes(id));
    assert.deepEqual(missing, [],
        `css/builder.css styles an id nothing makes:\n  ${missing.join('\n  ')}`);
});

test('the two modal panels say they are dialogues, and the question says it is one', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        assert.equal(elements.settingsCard.getAttribute('role'), 'dialog');
        assert.equal(elements.settingsCard.getAttribute('aria-modal'), 'true');
        assert.equal(elements.settingsCard.getAttribute('aria-labelledby'), 'builder-settings-title');

        assert.equal(elements.confirmPanel.getAttribute('role'), 'alertdialog',
            'a question asked over a canvas is an alert rather than a plain dialogue');
        assert.equal(elements.confirmPanel.getAttribute('aria-modal'), 'true');
        assert.equal(elements.confirmPanel.getAttribute('aria-labelledby'), 'build-confirm-heading');
        assert.equal(elements.confirmPanel.getAttribute('tabindex'), '-1',
            'so a confirm that opens can take the focus and answer Enter itself');
    });
});

test('the surfaces a pointer works are named for what they are', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        assert.equal(elements.palette.tag, 'nav');
        assert.equal(elements.palette.getAttribute('aria-label'), 'Builder tools');
        assert.equal(elements.dock.tag, 'aside');
        assert.equal(elements.dock.getAttribute('aria-label'), 'Tool controls');
        assert.equal(elements.popup.getAttribute('role'), 'menu');
        assert.equal(elements.popup.getAttribute('aria-label'), 'Selection');
        // A menu, which is what the tile that opens it says opens - and the
        // axis it is walked on, so the page and `flyoutMenuStep` cannot
        // disagree about which arrows step it.
        assert.equal(elements.flyout.getAttribute('role'), 'menu');
        assert.equal(elements.flyout.getAttribute('aria-orientation'), FLYOUT_MENU_ORIENTATION);
        assert.equal(elements.flyout.getAttribute('aria-label'), 'Sculpt tools');
        assert.equal(elements.dockBar.getAttribute('role'), 'group');
        assert.equal(elements.dockBar.getAttribute('aria-label'), 'Edit bar');
        assert.equal(elements.buildOverlay.tag, 'canvas');
        assert.equal(elements.buildOverlay.getAttribute('aria-hidden'), 'true',
            'the outlines are a picture of what is already said elsewhere');
    });
});

test('the dock names its four parts as data, which is what its renderer finds them by', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        assert.equal(elements.dockHeading.dataset.dock, 'heading');
        assert.equal(elements.dockBar.dataset.dock, 'bar');
        assert.equal(elements.dockFields.dataset.dock, 'fields');
        assert.equal(elements.dockActions.dataset.dock, 'actions');
    });
});

test('every list is left empty for the code to fill', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        for (const list of [
            elements.editorMenu, elements.pickerCards, elements.pickerActions, elements.confirmMenu,
            elements.settingsAuto, elements.settingsView, elements.settingsSnap,
            elements.settingsKeys, elements.settingsEnd
        ]) {
            assert.equal(list.tag, 'ul');
            assert.deepEqual(list.children, [], 'a row written into the page is a row nothing can move');
        }
        assert.deepEqual(elements.palette.children, [], 'and the tiles are drawn from the tool list');
        assert.deepEqual(elements.flyout.children, []);
        assert.deepEqual(elements.buildHelpRows.children, []);
    });
});

test('the three panels are headed with what the modules call them', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        const words = (block) => block.all().filter((node) => /^h[23]$/.test(node.tag)).map((node) => node.textContent);

        assert.deepEqual(words(elements.picker), [PICKER_TITLE, PICKER_HEADING],
            'the picker carries the name of the entry that opens it, and says what it is listing');
        assert.deepEqual(words(elements.editor), [EDITOR_TITLE, EDITOR_HEADING]);
        assert.deepEqual(words(elements.builderSettings), [
            BUILDER_SETTINGS_TITLE, AUTO_ACCEPT_HEADING, VIEW_HEADING, SNAPPING_HEADING,
            NAVIGATION_HEADING, TOOL_KEYS_HEADING
        ], 'and the settings card heads each of its five groups');
    });
});

test('each panel says how it is worked, under its rows', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        const line = (block) => block.all().find((node) => node.tag === 'small')?.textContent;
        assert.equal(line(elements.editor), EDITOR_FOOTER);
        assert.equal(line(elements.picker), PICKER_FOOTER);
        assert.equal(line(elements.builderSettings), SETTINGS_FOOTER);
        for (const words of [EDITOR_FOOTER, PICKER_FOOTER, SETTINGS_FOOTER]) {
            assert.match(words, /SELECT/, 'every one says how the cursor is moved');
        }
    });
});

test('the popup carries the one answer it is for', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        const [button] = elements.popup.children;
        assert.equal(button.tag, 'button');
        assert.equal(button.type, 'button');
        assert.equal(button.getAttribute('role'), 'menuitem');
        assert.equal(button.dataset.popup, 'deselect');
        assert.equal(button.textContent, DESELECT_LABEL);
    });
});

test('the two file dialogues are made, never drawn, and never announced', () => {
    withPage((shim) => {
        const { elements } = made(shim);
        for (const input of [elements.environmentFileInput, elements.assetFileInput]) {
            assert.equal(input.tag, 'input');
            assert.equal(input.type, 'file');
            assert.equal(input.hidden, true);
            assert.equal(input.getAttribute('aria-hidden'), 'true');
        }
        assert.notEqual(elements.environmentFileInput, elements.assetFileInput,
            'two, because a world and a model are opened under different filters');
    });
});

test('passed no container the blocks go on the body, which is where the page had them', () => {
    withPage((shim) => {
        const elements = buildMarkup();
        assert.equal(elements.container, shim.body);
        assert.equal(shim.body.byId('build-palette'), elements.palette);
    });
});

test('what the markup made it takes back off, leaving the page as it was found', () => {
    withPage((shim) => {
        const { container, elements } = made(shim);
        assert.ok(container.children.length > 0);
        elements.remove();
        assert.deepEqual(container.children, [], 'every block, the two dialogues included');
    });
});

test('two mounts on one page make their own elements rather than sharing', () => {
    withPage((shim) => {
        const first = made(shim);
        const second = made(shim);
        assert.notEqual(first.elements.palette, second.elements.palette);
        first.elements.remove();
        assert.equal(second.container.byId('build-palette'), second.elements.palette,
            'and one disposed leaves the other whole');
    });
});

// --- The stylesheet ------------------------------------------------------

test('the stylesheet is found by this module\'s own address rather than by a page\'s', () => {
    assert.match(BUILDER_STYLESHEET, /css\/builder\.css$/);
    assert.ok(BUILDER_STYLESHEET.startsWith('file:') || BUILDER_STYLESHEET.startsWith('http'),
        'resolved against this module, so the sheet is found wherever the package was');
});

test('the sheet is put on the page once, however many builders are mounted', () => {
    withPage((shim) => {
        const first = insertStylesheet('css/builder.css');
        const links = () => shim.head.children.filter((node) => node.tag === 'link');
        assert.equal(links().length, 1);
        assert.equal(links()[0].rel, 'stylesheet');
        assert.equal(links()[0].href, 'css/builder.css');

        const second = insertStylesheet('css/builder.css');
        assert.equal(links().length, 1, 'a second mount shares the first mount\'s sheet');
        assert.equal(links()[0].dataset.builderHolds, '2');

        first();
        assert.equal(links().length, 1, 'and one let go of leaves it, because the other still holds it');
        second();
        assert.equal(links().length, 0, 'the last hold takes it off');
    });
});

test('the sheet declares a custom property for every colour and figure a game may change', () => {
    const declared = [...sheet.matchAll(/^\s{4}(--[\w-]+):/gm)].map((match) => match[1]);
    assert.deepEqual(declared, [
        '--build-ink', '--build-panel', '--build-edge', '--build-edge-lit', '--build-accent',
        '--build-focus', '--build-live', '--build-paper', '--build-shadow', '--build-warn',
        '--build-muted', '--build-font', '--build-tile', '--build-dock-width'
    ]);
    for (const name of declared) {
        assert.ok(sheet.includes(`var(${name})`), `${name} is declared and read by no rule`);
    }
});

test('no rule names a solid colour a property already stands for', () => {
    const body = sheet.slice(sheet.indexOf('}', sheet.indexOf(':root {')) + 1);
    for (const colour of ['#f0f2f3', '#061d43', '#1e375b', '#3c6482', '#0f0', '#87ceeb', '#90c090']) {
        assert.ok(!new RegExp(`${colour.replace('#', '#')}(?![0-9a-f])`, 'i').test(body),
            `${colour} is written out where \`var(--build-...)\` would read it`);
    }
});

test('the coarse-pointer block keeps its place at the foot of the dock\'s rules', () => {
    const coarse = sheet.indexOf('\n@media (pointer: coarse) {');
    assert.ok(coarse > 0, 'the block is there');
    for (const selector of ['.dock-spin {', '.dock-row {', '.dock-step,', '.dock-spin button {']) {
        const at = sheet.indexOf(`\n${selector}`);
        assert.ok(at > 0 && at < coarse,
            `${selector} is declared above the block that lifts it, which is what decides between two rules of one specificity`);
    }
    // And the block is the last thing before the popup's own rules, which is
    // where the source left it: nothing of the dock is declared after it.
    const popup = sheet.indexOf('\n#build-popup {');
    assert.ok(popup > coarse, 'the dock\'s rules end with the block that lifts them for a finger');
});

test('the sheet names no picture of its own, so one folder serves the marks and the cards', () => {
    assert.ok(!sheet.includes('thumb-'), 'the cards\' pictures are written by `cardThumbnail`');
    assert.ok(!/url\(\s*['"]?assets/.test(sheet),
        'a sheet resolves a url() against itself and a page resolves an <img> against the page');
});

// --- The reset the rest of the sheet is written under --------------------

/**
 * Every rule of the sheet gives a size as the size of a box with its padding
 * and its border inside it, because the page these rules were lifted out of put
 * `* { margin: 0; padding: 0; box-sizing: border-box }` in force for its whole
 * document. A sheet carried away from that page brings none of it, so the sheet
 * puts it in force for the builder's own blocks itself. Read against the host at
 * `port-map.json`'s `source.checkedAt`, thirty rules give a box a size and a
 * padding or a border, the dock and the tool tile among them.
 */

/** The declarations of the sheet's first rule, by property. */
function firstRule() {
    const bare = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const open = bare.indexOf('{');
    const selectors = bare.slice(0, open).trim().split(',').map((one) => one.trim());
    const body = bare.slice(open + 1, bare.indexOf('}', open));
    const declared = new Map();
    for (const piece of body.split(';')) {
        const at = piece.indexOf(':');
        if (at !== -1) declared.set(piece.slice(0, at).trim(), piece.slice(at + 1).trim());
    }
    return { selectors, declared };
}

test('the reset is the sheet\'s first rule, so every rule after it wins', () => {
    const { declared } = firstRule();
    assert.deepEqual([...declared.entries()], [
        ['margin', '0'],
        ['padding', '0'],
        ['box-sizing', 'border-box']
    ], 'the three a page\'s own reset put in force, and nothing else');
});

test('the reset reaches every block the markup makes, and each block\'s children with it', () => {
    const { selectors } = firstRule();
    const wanted = BUILDER_BLOCK_IDS.flatMap((id) => [`#${id}`, `#${id} *`]);
    assert.deepEqual(selectors.slice().sort(), wanted.slice().sort(),
        'a block left out of this is a block laid out at a size the sheet was not tuned to');
    assert.equal(selectors.length, BUILDER_BLOCK_IDS.length * 2);
});

test('the reset reaches nothing outside the builder', () => {
    const { selectors } = firstRule();
    for (const one of selectors) {
        assert.match(one, /^#(?:build-|builder-|element-editor)/,
            `${one} is a selector of a game's own, and a reset of ours may not reach it`);
    }
});

test('the rules that give a size override the reset they are written under', () => {
    // Specificity decides, and where it ties, source order does. `#build-dock`
    // in the reset and `#build-dock` in the dock's own rule are both one id, so
    // the dock's own `width` wins by standing later - which is the whole reason
    // the reset is first and not last.
    const bare = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
    // Past the reset's own closing brace: its selector list names
    // `#element-editor` too, so a search from the top would find itself.
    const after = bare.indexOf('}', bare.indexOf('{')) + 1;
    for (const selector of ['#build-dock {', '#build-palette {', '#element-editor,', '#build-confirm-panel {']) {
        const at = bare.indexOf(`\n${selector}`, after);
        assert.ok(at > 0, `${selector} stands after the reset, so its own size and padding win`);
    }
});
