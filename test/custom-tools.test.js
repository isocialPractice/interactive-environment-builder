/**
 * A game's own tools: the definition, the mount's list, the keys, and the
 * vehicle tile made again out of nothing but the public parts.
 *
 * Phase 17 of the port opened a list that came across closed. What is held here
 * is the opening itself: that a mount given no tools is the builder exactly as
 * it was, that a definition which is wrong is refused by the field it is wrong
 * in, that a tool lands where it asked to land and on a key nothing else holds,
 * and that the one row of the old list which belonged to a game can be made
 * again from the parts a game has - which is the whole proof that the parts are
 * enough.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    defineTool, toolSet, BUILTIN_TOOLS, ToolRefused, TOOL_FIELDS, SECTION_FIELDS, TOOL_HANDLERS, TOOLS_ALWAYS,
    drawnBy
} from '../js/custom-tools.js';
import {
    BUILD_TOOLS, BUILD_TOOL_IDS, BUILT_TOOLS, TOOL_KEY_POOL, SELECT_TOOL, ACCEPT_TOOL, FILES_TOOL, CITY_TOOL,
    VEHICLE_TOOL, SECTION_VEHICLE, SECTION_START_POINT, SECTION_ROLES, sectionInRole,
    choosesVehicle, placesStartPoint, toolKeys
} from '../js/build-tools.js';
import { vehicleTool, VEHICLE_TOOL_ID, VEHICLE_TOOL_MARK } from '../js/vehicle-tool.js';
import { mode, modeType } from '../js/mode-types.js';
import { scalar } from '../js/environment/elements.js';
import { WITH_VEHICLE, VEHICLE_TILE } from './fixtures/vehicle-tile.js';

/** The smallest tool there can be: an id, words, and one handler. */
const plain = (id = 'demo:thing', rest = {}) => ({ id, label: 'THING', handlers: { press: () => true }, ...rest });

// --- A mount with no tools is the builder as it was --------------------------------

test('a mount given no tools is the palette, the keys and the list the builder already had', () => {
    const set = BUILTIN_TOOLS;
    assert.deepEqual(set.ids, [...BUILD_TOOL_IDS], 'every row the module declares, in the palette\'s order');
    assert.deepEqual(set.built, [...BUILT_TOOLS], 'and the ones that work');
    assert.deepEqual(set.hostIds, [], 'and not one of them a game\'s');
    assert.deepEqual(set.left, [], 'and nothing left out');
    assert.deepEqual(set.keyEntries(), toolKeys(), 'the keys as the palette shipped them');
    assert.deepEqual(toolSet().ids, set.ids, 'and a set made fresh is the same set');

    // The row readers answer about the built-ins exactly as they always did,
    // which is what every case written before this phase relies on.
    assert.equal(set.row(SELECT_TOOL).heading, 'SELECTION MODE');
    assert.equal(set.name('city'), 'Insert city');
    assert.equal(set.mark('mountain'), 'assets/builder/mountain.svg');
    assert.equal(set.isChoosable(ACCEPT_TOOL), false, 'the way out is never the live tool');
    assert.equal(set.isHost('city'), false);
    assert.equal(set.row('hammer'), null);
});

test('a set is frozen, and belongs to the mount rather than to the module', () => {
    const one = toolSet({ tools: [plain('a:one')] });
    const two = toolSet({ tools: [plain('b:two')] });

    assert.ok(Object.isFrozen(one), 'a set cannot be rewritten by whoever reads it');
    assert.equal(one.isTool('a:one'), true);
    assert.equal(one.isTool('b:two'), false, 'one mount\'s tool is not another\'s');
    assert.equal(two.isTool('a:one'), false);
    assert.equal(BUILTIN_TOOLS.isTool('a:one'), false, 'and neither reaches the module\'s own list');
});

// --- A definition that is wrong is refused by its field ------------------------------

test('a definition is refused for each field it may be wrong in, and the message names the field', () => {
    const WRONG = [
        ['tool', undefined],
        ['tool', 'a tool'],
        ['id', { ...plain(), id: 'Demo:Flag' }],
        ['id', { ...plain(), id: 'demo flag' }],
        ['id', { ...plain(), id: '' }],
        ['id', { ...plain(), id: SELECT_TOOL }],
        ['id', { ...plain(), id: CITY_TOOL }],
        ['label', { ...plain(), label: '' }],
        ['label', { ...plain(), label: 7 }],
        ['hint', { ...plain(), hint: 7 }],
        ['heading', { ...plain(), heading: '' }],
        ['mark', { ...plain(), mark: 7 }],
        ['key', { ...plain(), key: 'KeyZ' }],
        ['after', { ...plain(), after: 7 }],
        ['mindsLasso', { ...plain(), mindsLasso: 'yes' }],
        ['draws', { ...plain(), draws: 'a function' }],
        ['sections', { id: 'demo:x', label: 'X' }],
        ['sections', { ...plain(), sections: 'two' }],
        ['sections[0]', { ...plain(), sections: ['a section'] }],
        ['sections[0].mode', { ...plain(), sections: [{ mode: 'Insert asset<demo:x>' }] }],
        ['sections[0].mode', { ...plain(), sections: [{ mode: mode('sculpt', 'terrain', 'raise') }] }],
        ['sections[0].role', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), role: 'anything' }] }],
        ['sections[0].role', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), role: SECTION_START_POINT }] }],
        ['sections[0].cards', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), cards: 'three' }] }],
        ['sections[0].cards', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), cards: [{ label: 'no id' }] }] }],
        ['sections[0].ranges', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), ranges: [] }] }],
        ['sections[0].places', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), places: 'a function' }] }],
        ['sections[0].nope', { ...plain(), sections: [{ mode: mode('insert', 'asset', 'demo:x'), nope: true }] }],
        ['handlers', { id: 'demo:x', label: 'X', handlers: [] }],
        ['handlers.pressed', { id: 'demo:x', label: 'X', handlers: { pressed: () => {} } }],
        ['handlers.press', { id: 'demo:x', label: 'X', handlers: { press: 'a function' } }],
        ['nonsense', { ...plain(), nonsense: true }]
    ];

    for (const [field, definition] of WRONG) {
        assert.throws(() => defineTool(definition), (error) => {
            assert.ok(error instanceof ToolRefused, `${field}: refused with ${error?.name}`);
            assert.equal(error.field, field, `refused as ${error.field} rather than as ${field}`);
            assert.ok(error.message.startsWith(`${field}:`), 'and the message names the field first');
            return true;
        }, `a definition wrong in ${field} was not refused`);
    }
});

test('a definition that is right is frozen, filled in, and refused by nothing', () => {
    const made = defineTool(plain('demo:thing'));
    assert.ok(Object.isFrozen(made));
    assert.equal(made.host, true, 'and is marked a game\'s own');
    assert.equal(made.hint, 'THING', 'a tool that named no hint reads its label');
    assert.equal(made.heading, 'THING', 'and is headed by it');
    assert.equal(made.mark, null, 'and has no art, so its tile shows its words');
    assert.equal(made.key, null, 'and asks for no key');
    assert.equal(made.mindsLasso, false);
    assert.deepEqual(made.sections, []);

    // Every field of the definition is one the list names, and every handler
    // one the list names: a field the checker forgot would be a field nothing
    // refuses and nothing reads.
    for (const field of Object.keys(made)) {
        assert.ok([...TOOL_FIELDS, 'host', 'modes', 'asked'].includes(field), `${field} is on a definition and in no list`);
    }
    assert.deepEqual([...TOOL_HANDLERS].sort(), [
        'action', 'cancel', 'draw', 'drag', 'enter', 'key', 'leave', 'move', 'panel', 'press', 'release'
    ].sort());
    assert.deepEqual([...SECTION_FIELDS].sort(),
        ['actions', 'cards', 'heading', 'id', 'mode', 'places', 'ranges', 'role', 'status']);
    assert.equal(defineTool(made), made, 'and a definition made twice is the one definition');
});

test('a section names what it does, and carries its mode type on to the tool', () => {
    const made = defineTool({
        id: 'demo:two',
        label: 'TWO',
        sections: [
            { mode: mode('insert', 'asset', 'demo:thing'), cards: [{ id: 'one' }] },
            { id: 'spot', mode: mode('insert', 'config', 'demo:spot'), ranges: { radius: scalar(1, 9, 4) } }
        ]
    });
    assert.deepEqual(made.modes.map(modeType), ['Insert asset<demo:thing>', 'Insert config<demo:spot>']);
    assert.deepEqual(made.sections.map(section => section.id), ['insert-asset-demo-thing', 'spot'],
        'a section that named no id is named for what it does');
    assert.throws(() => defineTool({
        id: 'demo:same', label: 'SAME',
        sections: [
            { id: 'one', mode: mode('insert', 'asset', 'demo:a') },
            { id: 'one', mode: mode('insert', 'asset', 'demo:b') }
        ]
    }), /two sections are called one/);
});

// --- Where a tool lands, and on which key -------------------------------------------

test('a tool lands after the tile it names, and one that names none lands last but two', () => {
    const set = toolSet({
        tools: [
            plain('demo:after-city', { after: CITY_TOOL }),
            plain('demo:last'),
            plain('demo:after-mine', { after: 'demo:after-city' })
        ]
    });
    const at = (id) => set.ids.indexOf(id);
    assert.equal(at('demo:after-city'), at(CITY_TOOL) + 1, 'behind the tile it named');
    assert.equal(at('demo:after-mine'), at('demo:after-city') + 1, 'and behind another game\'s tool it named');
    assert.equal(set.ids.at(-1), FILES_TOOL, 'the bar stays across the foot');
    assert.equal(set.ids.at(-2), ACCEPT_TOOL, 'and the way out above it');
    assert.equal(at('demo:last'), set.ids.length - 3, 'and one that named no tile is the last tile above those two');

    // A tool whose `after` names nothing on this palette goes where one naming
    // nothing goes, rather than being refused.
    const dropped = toolSet({ tools: [plain('demo:orphan', { after: 'runway' })], without: ['runway'] });
    assert.equal(dropped.ids.at(-3), 'demo:orphan');
});

test('a tool is given the key it asked for when nothing holds it, and the next free one when something does', () => {
    const asked = toolSet({ tools: [plain('demo:one', { key: 'Digit4' })] });
    assert.equal(asked.keyFor('demo:one'), 'Digit4', 'the key it asked for');

    // A built-in's key, a navigation key, and another host tool's: each taken.
    const taken = toolSet({ tools: [plain('demo:one', { key: 'KeyQ' })] });
    assert.equal(taken.keyFor('demo:one'), 'Digit1',
        'Select holds Q, so the first free key of the pool - which is the one the vehicle tile asks for');
    assert.equal(taken.row('demo:one').asked, 'KeyQ', 'and what it asked for is remembered');

    const reserved = toolSet({ tools: [plain('demo:one', { key: 'Digit4' })], taken: ['Digit4'] });
    assert.equal(reserved.keyFor('demo:one'), 'Digit1', 'a key the host reserves is one no tool is given');

    const two = toolSet({ tools: [plain('a:one', { key: 'Digit4' }), plain('b:two', { key: 'Digit4' })] });
    assert.deepEqual([two.keyFor('a:one'), two.keyFor('b:two')], ['Digit4', 'Digit1'],
        'two tools asking for one key: the first asked gets it, and the second the first free one');

    // The pool used up: the tool is still there, and is chosen by a click.
    const many = toolSet({ tools: TOOL_KEY_POOL.map((key, at) => plain(`demo:t${at}`, { key })) });
    const without = many.hostIds.filter(id => many.keyFor(id) == null);
    assert.ok(without.length > 0, 'a pool of twenty-two cannot key fourteen built-ins and twenty-two more');
    for (const id of without) {
        assert.equal(many.isChoosable(id), true, 'a tool with no key is still a tool a click chooses');
        assert.equal(many.keys[id], undefined, 'and is on no key at all');
    }
    assert.equal(new Set(Object.values(many.keys)).size, Object.values(many.keys).length, 'and no key is on two tools');
});

// --- A built-in left out, and one added afterwards -------------------------------------

test('a game may leave a built-in out, and may not leave out the three a builder always has', () => {
    const driving = toolSet({ without: ['runway'] });
    assert.equal(driving.isTool('runway'), false, 'a driving game has no runway');
    assert.equal(driving.isBuilt('runway'), false);
    assert.deepEqual(driving.left, ['runway']);
    assert.equal(driving.ids.length, BUILD_TOOL_IDS.length - 1);
    assert.deepEqual(driving.keyEntries().filter(entry => entry.id === 'runway'), [], 'and no key row for it');

    assert.deepEqual([...TOOLS_ALWAYS], [SELECT_TOOL, ACCEPT_TOOL, FILES_TOOL]);
    for (const id of TOOLS_ALWAYS) {
        assert.throws(() => toolSet({ without: [id] }), ToolRefused, `${id} was left out`);
    }
    // A name that is no tool is not a problem: nothing was left out.
    assert.deepEqual(toolSet({ without: ['hammer'] }).ids, [...BUILD_TOOL_IDS]);
});

test('a set with one more tool, and one with a tool taken away, are sets of their own', () => {
    const one = toolSet({ tools: [plain('demo:one')] });
    const two = one.with(plain('demo:two'));
    assert.deepEqual(two.hostIds, ['demo:one', 'demo:two']);
    assert.deepEqual(one.hostIds, ['demo:one'], 'and the set it came from is untouched');

    const fewer = two.withoutTool('demo:one');
    assert.deepEqual(fewer.hostIds, ['demo:two']);
    assert.equal(fewer.isTool('demo:one'), false);

    // A built-in taken away the same way, which is the other half of `without`.
    assert.equal(one.withoutTool('runway').isTool('runway'), false);
});

// --- The vehicle tile, made again out of the public parts --------------------------------

test('the vehicle tile is a definition a game hands over, and is on no list of the package\'s own', () => {
    assert.equal(BUILD_TOOL_IDS.includes(VEHICLE_TOOL), false, 'the row came off the package\'s list');
    assert.equal(BUILT_TOOLS.includes(VEHICLE_TOOL), false);
    assert.equal(BUILTIN_TOOLS.isTool(VEHICLE_TOOL), false, 'so a mount given no tools has no vehicle tile');
    assert.equal(BUILD_TOOLS.some(tool => tool.modes?.some(type => type.subject.startsWith('flight:'))), false,
        'and no row of the package\'s own names a game\'s subject');
});

test('vehicleTool makes the tile the list used to carry, field for field', () => {
    // The cases Phase 9 wrote against the row, run against the definition. The
    // id, the words, the key and the mark are the simulator's, which is what a
    // world already saved and a moved key both depend on.
    assert.equal(VEHICLE_TILE.id, 'plane');
    assert.equal(VEHICLE_TILE.label, 'INSERT PLANE');
    assert.equal(VEHICLE_TILE.hint, 'Choose the plane, and where a flight starts');
    assert.equal(VEHICLE_TILE.heading, 'INSERT PLANE');
    assert.equal(VEHICLE_TILE.mindsLasso, false);
    assert.deepEqual(VEHICLE_TILE.modes.map(modeType),
        ['Insert asset<flight:plane>', 'Insert config<flight:start-point>']);

    // And where it lands and what key it is on, which is where it was.
    assert.equal(WITH_VEHICLE.ids.indexOf('plane'), WITH_VEHICLE.ids.indexOf(CITY_TOOL) + 1);
    assert.equal(WITH_VEHICLE.keyFor('plane'), 'Digit1');
    assert.equal(WITH_VEHICLE.mark('plane'), 'assets/builder/plane.svg');
    assert.equal(WITH_VEHICLE.isChoosable('plane'), true);
});

test('what makes a section the vehicle\'s is its role and never its subject', () => {
    assert.deepEqual(SECTION_ROLES, { [SECTION_VEHICLE]: 'asset', [SECTION_START_POINT]: 'config' });

    // A game that names its own subjects is answered the same way, which is the
    // whole reason the question is asked of the role: with the subject back in
    // a game's hands, a question asked of it could only ever be answered yes by
    // the one game whose word it was.
    const driving = vehicleTool({ label: 'INSERT CAR', vehicle: 'drive:car', startPoint: 'drive:grid' });
    const set = toolSet({ tools: [driving] });
    assert.equal(choosesVehicle('plane', WITH_VEHICLE.rows), true);
    assert.equal(placesStartPoint('plane', WITH_VEHICLE.rows), true);
    assert.equal(choosesVehicle(VEHICLE_TOOL_ID, set.rows), true, 'and a car is a vehicle too');
    assert.equal(placesStartPoint(VEHICLE_TOOL_ID, set.rows), true);
    assert.equal(sectionInRole(VEHICLE_TOOL_ID, SECTION_VEHICLE, set.rows).heading, 'SELECT VEHICLE');
    assert.deepEqual(driving.modes.map(modeType), ['Insert asset<drive:car>', 'Insert config<drive:grid>']);

    // And nothing else answers either question.
    for (const tool of BUILD_TOOLS) {
        assert.equal(choosesVehicle(tool.id), false, `${tool.id} chooses a vehicle`);
        assert.equal(placesStartPoint(tool.id), false, `${tool.id} places the start point`);
    }
});

test('the ready-made tile needs nothing of the package but its public names', () => {
    // Read as text: a definition that reached into the package by a path, or
    // named something no host could name, would not be the proof the plan asks
    // for. The boundary check holds the layers; this holds the *kind* of thing
    // the module may import.
    const source = readFileSync(new URL('../js/vehicle-tool.js', import.meta.url), 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map(found => found[1]);
    assert.deepEqual(imports.sort(), ['./build-tools.js', './custom-tools.js', './mode-types.js'],
        'the tile is defineTool, the roles and the mode types, and nothing else');
    assert.equal(/\bview\b|document|window|three/.test(source), false, 'and nothing of the screen');
    assert.equal(VEHICLE_TOOL_MARK, 'assets/builder/plane.svg', 'the drawing the package already ships');
});


// --- How the things a tool placed are drawn --------------------------------------------

test('the tools that draw their own things are collected into the one function the drawing takes', () => {
    const plainSet = toolSet({ tools: [plain('demo:one')] });
    assert.equal(drawnBy(plainSet), null, 'a set whose tools all draw the usual way hands over no hook at all');
    assert.equal(drawnBy(BUILTIN_TOOLS), null);

    const mine = { mesh: true };
    const drawing = toolSet({
        tools: [
            plain('demo:a', { draws: (placement) => (placement.prefab === 'demo:a' ? mine : null) }),
            plain('demo:b', { draws: () => null })
        ]
    });
    const drawn = drawnBy(drawing);
    assert.equal(typeof drawn, 'function');
    assert.equal(drawn({ prefab: 'demo:a' }), mine, 'the tool that claims the thing draws it');
    assert.equal(drawn({ prefab: 'demo:other' }), null, 'and a thing no tool claims is drawn the usual way');
});

test('a drawing a tool asked for is used, and one that throws leaves the thing drawn the usual way', () => {
    // The hook is the one place in the drawing a game's own code runs, so it
    // runs where a mistake costs one thing rather than the frame - see
    // `objectGroup` in `js/object-mesh.js`.
    const source = readFileSync(new URL('../js/object-mesh.js', import.meta.url), 'utf8');
    assert.match(source, /typeof drawn === 'function'/, 'the drawing asks for the hook');
    assert.match(source, /catch \{\s*\n\s*own = null;/, 'and catches it, leaving the thing drawn the usual way');

    // And the placement itself is what is handed over, which is why the
    // standing list carries it.
    const objects = readFileSync(new URL('../js/objects.js', import.meta.url), 'utf8');
    assert.match(objects, /^\s*placement,$/m, 'a standing object carries the placement it was made from');
});
