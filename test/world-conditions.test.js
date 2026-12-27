/**
 * A world's own conditions - the hour it is played at, whether its day turns,
 * its weather, its fog and its sea level: named on a section of the builder's
 * dock, carried in the environment file, and in force over the host's own
 * settings for as long as that world is played.
 *
 * Twenty-one of the source's forty cases are not here, and they fall into two
 * kinds.
 *
 * Eight wait on a module a later phase brings: the eight under `The session,
 * the dock and the canvas` write the conditions through the builder's own
 * session and draw the section that names them, which is `js/build-mode.js`,
 * `js/build-panel.js` and `js/build-tools.js` - the phases that bring build
 * mode, the panel and the tools.
 *
 * Thirteen are the host's own and never come: the three under `The rows the
 * world outranks` and the ten under `What a held row says` drive the
 * simulator's own settings screen - which rows it has, how one is locked, and
 * what note it is locked under - and that screen is the game's. What the
 * package owes them is that a world names a condition and a start point names a
 * height, and both are held: the conditions below, and the height in
 * `test/start-point.test.js`, where the one half of those thirteen that is this
 * package's also is - that the height a start is held at is the height the
 * start it describes opens at.
 *
 * The nineteen here are the whole of what the file says about the five
 * conditions, about what a game reads them as, about the file and the schema,
 * and about what the editor keeps with a build.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    WORLD_CONDITIONS, CONDITION_NAMES, WORLD_CONDITION_RANGES, DAY_HOURS, DEFAULT_HOUR, DEFAULT_FOG,
    FOG_RANGE, SEA_RANGE, cleanWorldConditions, noConditions, conditionRowValues, conditionsFromRows,
    conditionClock, playedDay, playedFog, playedWeather, withSeaLevel
} from '../js/world-conditions.js';
import {
    environmentDocument, readEnvironmentDocument, environmentText, DOCUMENT_FIELDS, CONDITION_FIELDS
} from '../js/environment-file.js';
import {
    createEditorState, keepBuiltWorld, builtWorld, playedConditions, releaseBuiltWorld, editorPlacements,
    setEditorWorld, canvasWorld
} from '../js/element-editor.js';
import { CYCLE_LENGTH, CYCLE_START } from '../js/support/day-cycle.js';
import { DEFAULT_PRECIPITATION, PRECIPITATION_IDS } from '../js/support/precipitation.js';

const SCHEMA = JSON.parse(readFileSync(
    fileURLToPath(new URL('../schemas/environment.schema.json', import.meta.url)), 'utf8'));

// --- The five conditions -------------------------------------------------------

test('every condition is a switch saying whether the world sets it and the value it sets', () => {
    assert.deepEqual(CONDITION_NAMES, ['hour', 'dayTurns', 'weather', 'fog', 'seaLevel']);

    for (const { name, set } of WORLD_CONDITIONS) {
        assert.equal(WORLD_CONDITION_RANGES[set].kind, 'toggle', `${set} is a switch`);
        assert.equal(WORLD_CONDITION_RANGES[set].default, false, 'off, so a world names nothing until it is asked to');
        assert.deepEqual(WORLD_CONDITION_RANGES[name].when, { [set]: true },
            `${name} is gated shut behind its own switch, so a value the world is not setting is drawn disabled`);
    }

    assert.deepEqual(Object.keys(WORLD_CONDITION_RANGES),
        WORLD_CONDITIONS.flatMap(condition => [condition.set, condition.name]),
        'and the rows run switch, value, switch, value, as a gated span does');
});

test('the hour is read in hours and the fog and the sea over the spans their own rows cover', () => {
    assert.equal(DAY_HOURS, 24);
    assert.equal(DEFAULT_HOUR, Number((CYCLE_START * 24).toFixed(2)), 'the hour every world has opened at');
    assert.deepEqual([WORLD_CONDITION_RANGES.hour.low, WORLD_CONDITION_RANGES.hour.high], [0, 24]);
    assert.deepEqual([WORLD_CONDITION_RANGES.fog.low, WORLD_CONDITION_RANGES.fog.high], [FOG_RANGE.low, FOG_RANGE.high]);
    assert.deepEqual([WORLD_CONDITION_RANGES.seaLevel.low, WORLD_CONDITION_RANGES.seaLevel.high], [SEA_RANGE.low, SEA_RANGE.high]);
    assert.deepEqual(WORLD_CONDITION_RANGES.weather.values, [...PRECIPITATION_IDS],
        'and the weather offers the conditions the layer declares, so the row cannot name one it has never heard of');

    assert.equal(conditionClock(6.5), '06:30');
    assert.equal(conditionClock(0), '00:00');
    assert.equal(conditionClock(23.75), '23:45');
});

test('a condition is named or not, on its own, and what is not named is left out', () => {
    assert.deepEqual(cleanWorldConditions({}), {});
    assert.deepEqual(cleanWorldConditions(null), {});
    assert.deepEqual(cleanWorldConditions([1, 2]), {}, 'and a list is no set of conditions');
    assert.equal(noConditions(undefined), true, 'which is every world built before they existed');

    assert.deepEqual(cleanWorldConditions({ weather: 'stormy' }), { weather: 'stormy' },
        'a world may name one and say nothing about the other four');
    assert.equal(noConditions({ weather: 'stormy' }), false);

    assert.deepEqual(cleanWorldConditions({ hour: 6.5, dayTurns: false, weather: 'cloudy', fog: 1.5, seaLevel: 20 }),
        { hour: 6.5, dayTurns: false, weather: 'cloudy', fog: 1.5, seaLevel: 20 });
});

test('a value outside its bounds is clamped, and one the condition cannot take is dropped', () => {
    assert.deepEqual(cleanWorldConditions({ fog: 9, seaLevel: -40, hour: 30 }),
        { fog: FOG_RANGE.high, seaLevel: SEA_RANGE.low, hour: 0 },
        'an hour held to the day comes round to 0 rather than resting at 24');
    assert.deepEqual(cleanWorldConditions({ hour: 8.666 }), { hour: 8.67 }, 'and is written to the hundredth');

    assert.deepEqual(cleanWorldConditions({ weather: 'drizzle' }), {},
        'a condition this build cannot draw is one nobody set, not one held to the nearest');
    assert.deepEqual(cleanWorldConditions({ dayTurns: 'yes' }), {});
    assert.deepEqual(cleanWorldConditions({ hour: 'noon', fog: null }), {});
});

test('the dock reads every row, and reads them back as the conditions the world names', () => {
    const values = conditionRowValues({ weather: 'stormy' });
    assert.equal(values.setWeather, true);
    assert.equal(values.weather, 'stormy');
    assert.equal(values.setFog, false, 'the switch of a condition the world does not name is off');
    assert.equal(values.fog, DEFAULT_FOG, 'and its row still reads something, so turning the switch on is no surprise');
    assert.equal(values.hour, DEFAULT_HOUR);
    assert.equal(values.dayTurns, true);

    assert.deepEqual(conditionsFromRows(values), { weather: 'stormy' }, 'read back, only the switched-on conditions');
    assert.deepEqual(conditionsFromRows({ ...values, setFog: true }), { weather: 'stormy', fog: DEFAULT_FOG },
        'a switch turned on names its condition at whatever the row was showing');
    assert.deepEqual(conditionsFromRows({ ...values, setWeather: false }), {},
        'and turned off takes it out of the world while the row keeps its figure');
    assert.deepEqual(conditionsFromRows(null), {});
});

// --- What a game reads them as -------------------------------------------------

test('the day a world is played on is its hour, and a length of nothing holds it there', () => {
    assert.deepEqual(playedDay({}), { length: CYCLE_LENGTH, phase: CYCLE_START },
        'a world naming neither opens where every world has');
    assert.deepEqual(playedDay({ hour: 6 }), { length: CYCLE_LENGTH, phase: 0.25 });
    assert.deepEqual(playedDay({ hour: 6, dayTurns: false }), { length: 0, phase: 0.25 },
        'a day that does not turn is a length of 0, which is how the sky holds the world at an hour');
    assert.deepEqual(playedDay({ dayTurns: false }), { length: 0, phase: CYCLE_START });
});

test('the fog and the weather are the world\'s where it names them and the host\'s where it does not', () => {
    assert.equal(playedFog({}, 0.5), 0.5, 'the setting');
    assert.equal(playedFog({ fog: 2 }, 0.5), 2, 'and the world outranks it');
    assert.equal(playedFog({}), DEFAULT_FOG);

    assert.equal(playedWeather({}, 'cloudy'), 'cloudy');
    assert.equal(playedWeather({ weather: 'stormy' }, 'cloudy'), 'stormy');
    assert.equal(playedWeather({}), DEFAULT_PRECIPITATION);
});

test('the sea level sets the world\'s own water and leaves drawn water where its stroke settled', () => {
    const rows = [
        { type: 'water', config: { level: 4 } },
        { type: 'water', config: {}, footprint: { kind: 'disc', x: 0, z: 0, radius: 400 } },
        { type: 'grass', config: { band: [0, 300] } }
    ];

    assert.equal(withSeaLevel(rows, {}), rows, 'a world naming no sea level hands the rows straight back');
    assert.equal(withSeaLevel(rows, null), rows);

    const raised = withSeaLevel(rows, { seaLevel: 40 });
    assert.equal(raised[0].config.level, 40, 'the sea is the water drawn over the whole world');
    assert.deepEqual(raised[1], rows[1], 'and a lake drawn through a footprint rests where its ground settled');
    assert.deepEqual(raised[2], rows[2]);
    assert.equal(rows[0].config.level, 4, 'the rows handed in are left as they were');

    // A world with no sea of its own is given one, since a row that only ever
    // set an existing level would read as live and do nothing on Blank Canvas.
    const dry = [{ type: 'grass', config: { band: [0, 300] } }];
    assert.deepEqual(withSeaLevel(dry, { seaLevel: 40 }),
        [dry[0], { type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel([], { seaLevel: 40 }), [{ type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel(null, { seaLevel: 40 }), [{ type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel([rows[1]], { seaLevel: 40 }),
        [rows[1], { type: 'water', config: { level: 40 } }],
        'a world whose only water is drawn still has no sea, so it is given one');
});

// --- The file and the schema ---------------------------------------------------

test('the file carries the conditions a world names, between its vehicle and its models', () => {
    assert.deepEqual(DOCUMENT_FIELDS.slice(-4), ['plane', 'conditions', 'assets', 'host']);
    assert.deepEqual(CONDITION_FIELDS, CONDITION_NAMES);

    const bare = environmentDocument({ environment: 'highlands', placements: [], world: [] });
    assert.ok(!('conditions' in bare), 'a world naming none writes no field, as it always did');

    const document = environmentDocument({
        environment: 'highlands', placements: [], world: [],
        conditions: { hour: 6.5, dayTurns: false, weather: 'stormy', fog: 1.5, seaLevel: 30 }
    });
    assert.deepEqual(document.conditions, { hour: 6.5, dayTurns: false, weather: 'stormy', fog: 1.5, seaLevel: 30 });

    const read = readEnvironmentDocument(environmentText(document));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.conditions, document.conditions, 'and reads back exactly what was written');

    const old = readEnvironmentDocument(environmentText(bare));
    assert.equal(old.ok, true);
    assert.ok(!('conditions' in old.world), 'a file written before they existed brings none');
});

test('a file naming a condition it cannot take is refused whole, with the condition named', () => {
    const document = environmentDocument({ environment: 'highlands', placements: [], world: [] });

    const wrong = readEnvironmentDocument(environmentText({ ...document, conditions: { weather: 'drizzle' } }));
    assert.equal(wrong.ok, false);
    assert.ok(wrong.problems.some(problem => /conditions: no weather is called "drizzle"/.test(problem)), wrong.problems.join('; '));

    const extra = readEnvironmentDocument(environmentText({ ...document, conditions: { season: 'winter' } }));
    assert.equal(extra.ok, false);
    assert.ok(extra.problems.some(problem => /conditions: season is not a condition a world has/.test(problem)));

    const kind = readEnvironmentDocument(environmentText({ ...document, conditions: { hour: 'noon' } }));
    assert.equal(kind.ok, false);
    assert.ok(kind.problems.some(problem => /conditions: hour is not a number/.test(problem)));

    const turns = readEnvironmentDocument(environmentText({ ...document, conditions: { dayTurns: 'yes' } }));
    assert.equal(turns.ok, false);
    assert.ok(turns.problems.some(problem => /conditions: dayTurns is not true or false/.test(problem)));

    const list = readEnvironmentDocument(environmentText({ ...document, conditions: [1] }));
    assert.equal(list.ok, false);
    assert.ok(list.problems.some(problem => /conditions: not a set of conditions/.test(problem)));
});

test('a figure a file sets outside its bounds is clamped, as every range a file sets is', () => {
    const document = environmentDocument({ environment: 'highlands', placements: [], world: [] });
    const read = readEnvironmentDocument(environmentText({ ...document, conditions: { fog: 9, seaLevel: 9000 } }));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.conditions, { fog: FOG_RANGE.high, seaLevel: SEA_RANGE.high });
});

test('the schema names every condition, and nothing the file does not read', () => {
    assert.deepEqual(Object.keys(SCHEMA.properties), DOCUMENT_FIELDS);
    assert.deepEqual(Object.keys(SCHEMA.properties.conditions.properties), CONDITION_NAMES);
    assert.equal(SCHEMA.properties.conditions.additionalProperties, false);
    assert.deepEqual(SCHEMA.properties.conditions.properties.weather.enum, [...PRECIPITATION_IDS]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.fog.minimum, SCHEMA.properties.conditions.properties.fog.maximum],
        [FOG_RANGE.low, FOG_RANGE.high]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.seaLevel.minimum, SCHEMA.properties.conditions.properties.seaLevel.maximum],
        [SEA_RANGE.low, SEA_RANGE.high]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.hour.minimum, SCHEMA.properties.conditions.properties.hour.maximum],
        [0, DAY_HOURS]);
});

// --- Kept with the build, and played -------------------------------------------

test('the editor keeps a world\'s conditions with its build and hands them back to a game on it', () => {
    const state = createEditorState('highlands');
    assert.deepEqual(playedConditions(state, 'highlands'), {}, 'nothing kept names nothing');

    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { weather: 'stormy', hour: 6 } });
    assert.deepEqual(playedConditions(state, 'highlands'), { weather: 'stormy', hour: 6 });
    assert.deepEqual(builtWorld(state).conditions, { weather: 'stormy', hour: 6 },
        'and the builder goes back to the world with them on it');

    assert.deepEqual(playedConditions(state, 'river-basin'), {},
        'a condition set on one world says nothing about the next world chosen');

    releaseBuiltWorld(state);
    assert.deepEqual(playedConditions(state, 'highlands'), {});
});

test('a world whose only change is a condition is still a built world to go back to', () => {
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { fog: 2 } });
    assert.ok(builtWorld(state) != null,
        'nothing was placed, but the world is no longer the preset as it is');
    assert.deepEqual(editorPlacements(state).length > 0, true, 'and its ground is still the preset\'s');
});

test('a different preset chosen drops the conditions with the build, not just the build', () => {
    // The pair that disagreed: `setEditorWorld` cleared the placements, the
    // start point and the vehicle and left `state.conditions` standing, while
    // `releaseBuiltWorld` cleared all four. A storm kept with a build then
    // followed whoever built it to a preset that never had one,
    // `playedConditions` asking only whether the host's choice matches - and
    // `builtWorld` reported that preset as a build, a condition alone being
    // enough to make one.
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, {
        start: { at: [120, -80], heading: 95, heightFeet: 2600 },
        plane: 'any-vehicle-a-host-registered',
        conditions: { weather: 'stormy', fog: 1.5 }
    });
    assert.deepEqual(playedConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 });

    assert.equal(setEditorWorld(state, 'dune-sea'), true);
    assert.deepEqual(playedConditions(state, 'dune-sea'), {},
        'the storm went with the build it was kept on');
    assert.equal(builtWorld(state), null,
        'and the preset chosen is the preset, not a built world to go back to');
    assert.deepEqual(state.built, []);
    assert.equal(state.start, null);
    assert.equal(state.plane, null);
});

test('a strip turned on keeps the conditions, as it keeps everything else a build was kept with', () => {
    // The conditions go with the environment rather than with the strip, which
    // is the other half of the rule the item settled: the strip is laid after
    // what was built, so a start state changed by the host is no reason to lose
    // a storm any more than it is to lose a built mountain.
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { weather: 'stormy', fog: 1.5 } });

    assert.equal(setEditorWorld(state, 'highlands', true), true, 'a strip turned on rebuilds the panel');
    assert.deepEqual(playedConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 },
        'and keeps the world its own conditions');
    assert.ok(builtWorld(state) != null, 'so it is still a built world to go back to');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.deepEqual(playedConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 },
        'and turned off again too');
});

/** The editor's row for an element type, there being one of each on these worlds. */
const editorRow = (state, type) => state.elements.find(row => row.type === type);

test('a strip turned on keeps the world\'s own rows too, which are the fifth thing a build is kept with', () => {
    // What the strip turning over used to lose. `setEditorWorld` refilled the
    // rows from the preset on every call that was not its early return, so a
    // build kept on a stepped mountain row went back to the preset's range at
    // one press of the strip box, while its placements, its start point, its
    // vehicle and its conditions all stood - which left the built mountain
    // standing on ground a third lower than the ground it was built on.
    const state = createEditorState('highlands');
    const world = canvasWorld(state, 'highlands');
    world.find(row => row.type === 'mountain').config.height = [500, 900];

    keepBuiltWorld(state, 'highlands', false, [], 'highlands', world, { conditions: { weather: 'stormy' } });
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900], 'kept as the canvas left them');

    assert.equal(setEditorWorld(state, 'highlands', true), true, 'a strip turned on rebuilds the panel');
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900],
        'and the world that was built on is the world still being held');
    assert.deepEqual(playedConditions(state, 'highlands'), { weather: 'stormy' }, 'beside the other four');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900], 'and turned off again too');

    assert.equal(setEditorWorld(state, 'dune-sea'), true);
    assert.deepEqual(editorRow(state, 'mountain').config.height,
        editorRow(createEditorState('dune-sea'), 'mountain').config.height,
        'while another world chosen is that preset\'s rows afresh, as it always was');
});

test('the strip\'s own row is what the box lays and takes away, so keeping the rows keeps no strip', () => {
    const state = createEditorState('highlands');
    assert.equal(editorRow(state, 'runway'), undefined, 'a world opens without one');

    assert.equal(setEditorWorld(state, 'highlands', true), true);
    assert.ok(editorRow(state, 'runway') != null, 'the box lays one');
    assert.equal(editorPlacements(state).filter(row => row.type === 'runway').length, 1,
        'last of the placements the ground is generated from, as the pipeline cuts it');
    assert.equal(editorPlacements(state).at(-1).type, 'runway');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.equal(editorRow(state, 'runway'), undefined, 'and takes it away again');
    assert.equal(editorPlacements(state).filter(row => row.type === 'runway').length, 0);
});

test('the ground a game is drawn from after the box turns over is the ground that was built on', () => {
    // `editorPlacements` is what the ground is generated from, so reading it
    // after the box turns over pins the ground rather than the rows alone.
    const state = createEditorState('highlands');
    const world = canvasWorld(state, 'highlands');
    world.find(row => row.type === 'mountain').config.height = [500, 900];
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', world);

    const before = editorPlacements(state).find(placement => placement.type === 'mountain');
    assert.equal(setEditorWorld(state, 'highlands', true), true);
    const after = editorPlacements(state).find(placement => placement.type === 'mountain');
    assert.deepEqual(after.config.height, [500, 900], 'the stepped range rather than the preset\'s');
    assert.deepEqual(after.config, before.config, 'and every other range of it as it stood');
});

