/**
 * The panel view - the dock's own renderer.
 *
 * The cases are the host's own, with one added for the thing the port changed:
 * the two marks a stepped row is drawn between are taken at the mount, which is
 * `docs/host.md`'s row for them, so a game whose own panels are written in
 * different characters reads the two alike.
 *
 * What is held here is which parts a row is made of, what each is told, and
 * that a redraw writes the same row the build drew - none of which a pin on the
 * source can prove, and none of which needs a browser.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
    PanelView, statusLines, statusToShow, statusSaid, rowKey, dockRows, fieldFigure,
    pickerBandStyle, FIELD_STEP_KEYS
} from '../js/view/panel-view.js';
import { OPTION_LEFT_MARK, OPTION_RIGHT_MARK } from '../js/support/panel-fields.js';
import { OUTLINER_HIDE, OUTLINER_LOCK, DOCK_UNDO } from '../js/build-panel.js';
import { withPage, element } from './fixtures/page.js';

/** Dock content with one status line to a section, in the order they are drawn. */
const content = (...sections) => ({
    kind: 'files',
    heading: 'SAVE / LOAD',
    rows: [],
    sections: sections.map(([id, text, refused]) => ({
        id,
        heading: id.toUpperCase(),
        rows: [],
        ...(text === undefined ? {} : { status: text === null ? null : { text, refused: refused === true } })
    }))
});

const ENVIRONMENT = 'environment';
const ASSETS = 'assets';
const REFUSAL = 'could not load model.glb: the model points at another file';
const NO_ASSETS = 'no assets loaded - LOAD ASSET reads a GLB, glTF, OBJ, STL or SVG';

test('every section\'s status line is read off the content, drawn or empty', () => {
    assert.deepEqual(statusLines(content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS])), [
        { id: ENVIRONMENT, text: '', refused: false },
        { id: ASSETS, text: NO_ASSETS, refused: false }
    ]);
    assert.deepEqual(statusLines(content([ENVIRONMENT])), [], 'a section with no line has none');
    assert.deepEqual(statusLines(null), []);
    assert.deepEqual(statusLines(content([ENVIRONMENT, null])), [{ id: ENVIRONMENT, text: '', refused: false }],
        'and a line explicitly empty is a line, drawn empty');
});

test('the line a draw scrolls to is the one whose words just changed, a refused one first', () => {
    const before = content([ENVIRONMENT, 'saved valley.environment.json'], [ASSETS, NO_ASSETS]);
    const said = statusSaid(before);

    assert.equal(statusToShow(before, said), null, 'a line that has not changed is not news');

    const after = content([ENVIRONMENT, REFUSAL, true], [ASSETS, 'added cottage.glb']);
    const shown = statusToShow(after, said);
    assert.equal(shown.id, ENVIRONMENT, 'two lines changed, and the refusal is the one to read');
    assert.equal(shown.refused, true);

    const quiet = content([ENVIRONMENT, 'saved valley.environment.json'], [ASSETS, 'added cottage.glb']);
    assert.equal(statusToShow(quiet, said).id, ASSETS, 'and with no refusal, the first that changed');

    const gone = content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS]);
    assert.equal(statusToShow(gone, said), null, 'a line gone empty has nothing there to read');
});

test('a section that leaves the screen is on its first line again when it comes back', () => {
    const first = content([ASSETS, NO_ASSETS]);
    assert.equal(statusToShow(first, new Map()), null,
        'a panel opening on the line it always opens on is its resting state, not an answer');

    const said = statusSaid(first);
    assert.equal(said.get(ASSETS), NO_ASSETS);

    // The dock goes to the step after loading and comes back, by which time the
    // line has changed on a section that was off the screen.
    const away = statusSaid(content());
    assert.equal(away.has(ASSETS), false, 'a section the draw does not carry is forgotten');
    assert.equal(statusToShow(content([ASSETS, 'choose an asset']), away), null);
});

test('a row is found by its range, its part and the section it is in', () => {
    assert.equal(rowKey({ name: 'height', row: { part: 'min' } }), 'height:min');
    assert.equal(rowKey({ name: 'height', row: { part: 'min' }, section: 'world' }), 'world/height:min',
        'two sections can hold an element of one kind, and each HEIGHT MIN has to be its own');
    assert.deepEqual(
        dockRows({ rows: [{ name: 'a', row: { part: 'value' } }], sections: [{ rows: [{ name: 'b', row: { part: 'value' } }] }] })
            .map((entry) => entry.name),
        ['a', 'b'],
        'the first part\'s rows, then each section\'s'
    );
    assert.deepEqual(dockRows(null), []);
    assert.equal(fieldFigure({ range: { step: 1 } }, 12.4), 12);
    assert.equal(typeof pickerBandStyle(0), 'string', 'and a band of the picker is drawn as a style');
});

test('a field holding a figure steps its row by the arrows and the page keys', () => {
    assert.deepEqual(FIELD_STEP_KEYS.ArrowUp, { step: 1, coarse: false });
    assert.deepEqual(FIELD_STEP_KEYS.ArrowDown, { step: -1, coarse: false });
    assert.deepEqual(FIELD_STEP_KEYS.PageUp, { step: 1, coarse: true });
    assert.deepEqual(FIELD_STEP_KEYS.PageDown, { step: -1, coarse: true },
        'which is the convention for a spin button');
});

// --- The parts a row is drawn as ----------------------------------------------

/**
 * A view with the four places the panel draws into and nothing behind them.
 * Built on the prototype rather than as a plain object, because `build` calls
 * the view's own methods - so this runs the real ones against stub elements
 * rather than standing in for them.
 */
function stubView(marks = null) {
    return Object.assign(Object.create(PanelView.prototype), {
        root: element('aside'),
        heading: element('h3'), fields: element('div'), answers: element('div'), bar: element('div'),
        drawn: new Map(), said: new Map(),
        marks: marks ?? { left: OPTION_LEFT_MARK, right: OPTION_RIGHT_MARK }
    });
}

const ENTRY = Object.freeze({
    index: 1, label: 'MOUNTAIN 2', name: '', hidden: false, locked: true, live: false,
    selectable: false, limit: 40
});

test('an outliner row is drawn as the four parts the stylesheet lays out, filed under its index', () => {
    withPage(() => {
        const view = stubView();
        view.drawOutlinerRow(ENTRY);
        const [row] = view.fields.children;

        assert.equal(row.classes.has('dock-outliner-row'), true);
        assert.equal(row.dataset.outliner, String(ENTRY.index), 'filed under its place in the world');
        const parts = row.children.map((part) => part.className);
        assert.deepEqual(parts, [
            'dock-outliner-pick', 'dock-outliner-name',
            'dock-outliner-box dock-outliner-hidden', 'dock-outliner-box dock-outliner-locked'
        ], 'the pick, the name, and a box each for hidden and locked');

        const [, name, hide, lock] = row.children;
        assert.equal(hide.dataset.outlinerBox, OUTLINER_HIDE);
        assert.equal(lock.dataset.outlinerBox, OUTLINER_LOCK);
        assert.equal(hide.textContent, 'H');
        assert.equal(lock.textContent, 'L',
            'a letter each, with the whole of what they do on the label, because the row is 274 pixels wide');
        assert.equal(hide.getAttribute('aria-label'), `Hide ${ENTRY.label}`);
        assert.equal(lock.getAttribute('aria-label'), `Lock ${ENTRY.label}`);
        assert.equal(lock.getAttribute('aria-pressed'), 'true', 'which is what the stylesheet lights it by');
        assert.equal(hide.getAttribute('aria-pressed'), 'false');
        assert.equal(name.type, 'text');
        assert.equal(name.maxLength, ENTRY.limit);
        assert.equal(name.title, ENTRY.label,
            'the type\'s own label until the placement has a name, which is what a cut-off field reads as');
        assert.equal(name.getAttribute('aria-label'), `${ENTRY.label} name`);
        assert.ok(view.drawn.has(`outliner:${ENTRY.index}`), 'and the row is filed where a redraw finds it');
    });
});

test('a stepped row is drawn between the two marks the mount was given', () => {
    withPage(() => {
        const own = stubView();
        const theirs = stubView({ left: '[', right: ']' });

        // A row whose range is a choice rather than a figure, which is the kind
        // the two marks are drawn either side of.
        const entry = {
            name: 'tip',
            row: { label: 'TIP', part: 'value', choice: true, range: { values: ['round', 'square'] } },
            value: 'round'
        };
        const marks = (view) => {
            view.drawRow(entry);
            return view.fields.all()
                .filter((part) => part.classes?.has('dock-step'))
                .map((part) => part.textContent);
        };

        assert.deepEqual(marks(own), [OPTION_LEFT_MARK, OPTION_RIGHT_MARK],
            'the package draws every panel in its own pair');
        assert.deepEqual(marks(theirs), ['[', ']'],
            'and a game whose own panels are written in different characters passes its own');
    });
});

test('a view made the way the mount makes one takes the marks on its handlers', () => {
    withPage(() => {
        const root = element('aside');
        root.append(
            Object.assign(element('h3'), { dataset: { dock: 'heading' } }),
            Object.assign(element('div'), { dataset: { dock: 'bar' } }),
            Object.assign(element('div'), { dataset: { dock: 'fields' } }),
            Object.assign(element('div'), { dataset: { dock: 'actions' } })
        );

        assert.deepEqual(new PanelView(root).marks, { left: OPTION_LEFT_MARK, right: OPTION_RIGHT_MARK },
            'a game that passes none gets the package\'s own');
        assert.deepEqual(new PanelView(root, { marks: { left: '<', right: '>' } }).marks, { left: '<', right: '>' });
        assert.deepEqual(new PanelView(root, { marks: { left: '<' } }).marks, { left: '<', right: OPTION_RIGHT_MARK },
            'and one mark of its own leaves the other as it was');
    });
});

test('the bar is drawn with each answer saying what it is for', () => {
    withPage(() => {
        const view = stubView();
        view.render({
            kind: 'select', heading: 'SELECT', rows: [], nudges: [], shapes: [], sections: [], actions: [],
            bar: [{ id: DOCK_UNDO.id, label: DOCK_UNDO.label, title: 'Step back', disabled: false }]
        });

        const [button] = view.bar.children;
        assert.equal(button.dataset.bar, DOCK_UNDO.id);
        assert.equal(button.textContent, DOCK_UNDO.label);
        assert.equal(button.title, 'Step back');
        assert.equal(button.getAttribute('aria-label'), `${DOCK_UNDO.label}: Step back`,
            'the words on it and what it is for, so a screen reader says both');
    });
});

test('the dock says it is answering while it has an answer to offer', () => {
    withPage(() => {
        const view = stubView();
        const shown = (actions) => {
            view.render({
                kind: 'select', heading: 'SELECT', rows: [], nudges: [], shapes: [], sections: [], bar: [], actions
            });
            return view.root.classes.has('dock-answering');
        };
        assert.equal(shown([{ id: 'accept', label: 'ACCEPT' }]), true,
            'which is what the stylesheet reads to fold the heading away on a short narrow window');
        assert.equal(shown([]), false, 'and stops when it empties');
        view.render(null);
        assert.equal(view.root.classes.has('dock-answering'), false,
            'and the dock off the screen is answering nothing, so the next panel opens with its heading');
    });
});
