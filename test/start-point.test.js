/**
 * The start point - where on an environment a world is entered, which way
 * whoever enters it is facing, and how high above the ground they start.
 *
 * The source has no test file of its own for this module. Its cases are in
 * `test/insert-plane.test.js`, under `The start point`, where the tool that
 * places one is - and that tool is the vehicle registry's and the tool table's.
 * The six here are that section, less the one that reads the host's own
 * settings screen for the two rows a start point holds: which rows those are is
 * the host's to say, and what the package owes there is the last case below.
 *
 * The rest of that file - the cards, the panel, the overlay and what a game
 * does with a start once it has one - arrives with the tools.
 *
 * **How high a start point may be set is a kind's own, since Phase 8**, and the
 * cases for that are in `test/vehicles.test.js` beside the registry that
 * declares it. What is held here is the band with no kind behind it, which is
 * the builder's own and is what the file is read back against - so these cases
 * are the same cases they were before the registry arrived.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    START_REACH, START_HEIGHT_FEET, START_HEIGHT_LOW, START_HEIGHT_HIGH,
    START_DISC_RADIUS, START_KNOB_REACH, HELD_START_FIELDS, HELD_START_NOTE,
    cleanStartPoint, placeStartPoint, turnStartPoint, sameStartPoint,
    startHeightField, startRanges, startRowValues, startFromRows,
    startAtPoint, startAltitudeFeet, startKnobPoint, startDiscLoop
} from '../js/start-point.js';
import {
    METERS_PER_FOOT, feetToAltitude, altitudeToFeet, headingToYaw, bearingToDirection, directionToBearing
} from '../js/support/units.js';

/**
 * A start as a host keeps one, with the fields the start point never touches on
 * it. The source takes this from the simulator's own `flightStart()`; what the
 * case is about is which of its fields the point writes and which it leaves, so
 * the fields are written out here rather than read off a host.
 */
const hostStart = () => ({
    x: 0, z: 0, yaw: 0, altitude: 0,
    speed: 60, verticalSpeed: 0, throttle: 0.7, pitch: 0, cameraMode: 'chase', grounded: false
});

test('a start point is a point, a heading and a height, each held to what it may be', () => {
    assert.equal(cleanStartPoint(null), null);
    assert.equal(cleanStartPoint('here'), null);
    assert.equal(cleanStartPoint({}), null, 'a start nobody said where is no start');
    assert.equal(cleanStartPoint({ at: [1, Number.NaN] }), null);
    assert.equal(cleanStartPoint({ at: [1, 2, 3] }), null);

    assert.deepEqual(cleanStartPoint({ at: [100, -200] }), { at: [100, -200], heading: 0, heightFeet: START_HEIGHT_FEET });
    assert.deepEqual(cleanStartPoint({ at: [99999, -99999], heading: 370.4, heightFeet: 50 }),
        { at: [START_REACH, -START_REACH], heading: 10, heightFeet: START_HEIGHT_LOW });
    assert.equal(cleanStartPoint({ at: [0, 0], heading: -5 }).heading, 355, 'a heading is read round the compass');
    assert.equal(cleanStartPoint({ at: [0, 0], heading: 359.6 }).heading, 0, 'in whole degrees');
    assert.equal(cleanStartPoint({ at: [0, 0], heightFeet: 1e9 }).heightFeet, START_HEIGHT_HIGH);
    assert.equal(START_REACH, 8000, 'anywhere on the world');
});

test('a start point placed again keeps the heading and height of the one it moves', () => {
    const first = placeStartPoint([10, 20]);
    assert.deepEqual(first, { at: [10, 20], heading: 0, heightFeet: START_HEIGHT_FEET });
    const turned = turnStartPoint(first, 90);
    assert.deepEqual(turned, { at: [10, 20], heading: 90, heightFeet: START_HEIGHT_FEET });
    const moved = placeStartPoint([300, 400], { ...turned, heightFeet: 2500 });
    assert.deepEqual(moved, { at: [300, 400], heading: 90, heightFeet: 2500 });
    assert.equal(turnStartPoint(null, 90), null);
    assert.equal(turnStartPoint(first, Number.NaN), first);
    assert.equal(sameStartPoint(moved, { at: [300, 400], heading: 90, heightFeet: 2500 }), true);
    assert.equal(sameStartPoint(moved, turned), false);
    assert.equal(sameStartPoint(null, null), true);
    assert.equal(sameStartPoint(moved, null), false);
});

test('SELECT STARTING POINT writes it out as AT X, AT Z, HEADING and HEIGHT on the scale the host reads heights on', () => {
    assert.deepEqual(Object.keys(startRanges('feet')), ['atX', 'atZ', 'heading', 'heightFeet']);
    assert.deepEqual(Object.keys(startRanges('meters')), ['atX', 'atZ', 'heading', 'heightMeters']);
    assert.equal(startHeightField('nonsense'), 'heightFeet', 'a scale nothing answers to reads as feet');
    const feet = startRanges('feet');
    assert.deepEqual([feet.atX.low, feet.atX.high, feet.heading.low, feet.heading.high], [-START_REACH, START_REACH, 0, 359]);
    assert.deepEqual([feet.heightFeet.low, feet.heightFeet.high, feet.heightFeet.default], [START_HEIGHT_LOW, START_HEIGHT_HIGH, START_HEIGHT_FEET]);
    const meters = startRanges('meters');
    assert.deepEqual([meters.heightMeters.low, meters.heightMeters.high, meters.heightMeters.default], [30, 3048, 305]);

    const point = { at: [1200.4, -800.6], heading: 45, heightFeet: 1000 };
    assert.deepEqual(startRowValues(point, 'feet'), { atX: 1200, atZ: -801, heading: 45, heightFeet: 1000 });
    assert.deepEqual(startRowValues(point, 'meters'), { atX: 1200, atZ: -801, heading: 45, heightMeters: 305 });
    assert.equal(startRowValues(null), null);
});

test('rows read back move only what was changed, so a height in metres does not drift a rounding at a time', () => {
    const point = { at: [1200, -800], heading: 45, heightFeet: 1000 };
    assert.deepEqual(startFromRows(point, { atX: 1200, atZ: -800, heading: 45, heightMeters: 305 }, 'meters'), point,
        'the rows as they were drawn are the point as it was');
    assert.equal(startFromRows(point, { heightMeters: 610 }, 'meters').heightFeet, 610 / METERS_PER_FOOT);
    assert.equal(startFromRows(point, { heightFeet: 2000 }, 'feet').heightFeet, 2000);
    assert.deepEqual(startFromRows(point, { heading: 400, atX: 50000 }, 'feet'), { at: [START_REACH, -800], heading: 40, heightFeet: 1000 });
    assert.equal(startFromRows(null, {}), null);
});

test('a start opens over the point, on its heading, at its height above the ground there - the rest is the host\'s', () => {
    const start = hostStart();
    const point = { at: [1500, -2500], heading: 270, heightFeet: 1000 };
    const opened = startAtPoint(start, point, (x, z) => (x === 1500 && z === -2500 ? 120 : 0));
    assert.equal(opened.x, 1500);
    assert.equal(opened.z, -2500);
    assert.equal(opened.yaw, headingToYaw(270));
    assert.equal(opened.altitude, 120 + feetToAltitude(1000), 'measured from the ground, not from the sea');
    for (const kept of ['speed', 'verticalSpeed', 'throttle', 'pitch', 'cameraMode', 'grounded']) {
        assert.equal(opened[kept], start[kept], `${kept} is the host's`);
    }
    assert.equal(startAtPoint(start, null), start, 'with no point, the start is the host\'s own');
    const grounded = { ...start, grounded: true };
    assert.equal(startAtPoint(grounded, point), grounded, 'and a start held on the ground is the strip\'s');
    assert.equal(startAtPoint(start, point, () => Number.NaN).altitude, feetToAltitude(1000), 'ground nobody can read is the sea');
});

/**
 * The two readings that disagreed, asked of the two functions that answer them:
 * a host's own row says the height above sea level a world opens at, and
 * `startAtPoint` is what opens it. `startAltitudeFeet` is the one reading both
 * come from, which is what keeps them from drifting apart again.
 *
 * The source holds this in `test/world-conditions.test.js`, where the row it
 * held was. What that file holds besides - the row itself, locked and noted -
 * is the host's own settings screen and stays with it; the half that is the
 * start point's is here.
 */
test('the height a start is held at is the height the start it describes opens at', () => {
    const point = { at: [120, -80], heading: 95, heightFeet: 2600 };
    const groundFeet = 131;
    const ground = (x, z) => (x === point.at[0] && z === point.at[1] ? feetToAltitude(groundFeet) : 0);
    const opened = startAtPoint(hostStart(), point, ground);

    assert.equal(startAltitudeFeet(point, ground), altitudeToFeet(opened.altitude),
        'the row\'s figure and the start\'s altitude are one reading in two units');
    assert.equal(Math.round(startAltitudeFeet(point, ground)), point.heightFeet + groundFeet);
    assert.equal(startAltitudeFeet(point), point.heightFeet,
        'and over ground at sea level the two heights are the same figure');

    // The non-points a host hands it whatever its own reading of a world
    // answered: null rather than a NaN that would hold a row at nothing, or a
    // throw on reading `at` off a boolean.
    for (const not of [null, undefined, true, {}, { at: [0, 0] }, { at: 'here', heightFeet: 900 }]) {
        assert.equal(startAltitudeFeet(not, ground), null, 'no point, nothing for a row to say');
    }
});

test('the knob stands out along the heading, the way a bearing points over the ground', () => {
    for (const heading of [0, 45, 90, 180, 270, 315]) {
        const knob = startKnobPoint({ at: [100, 200], heading, heightFeet: 1000 }, 50);
        const way = bearingToDirection(heading);
        assert.ok(Math.abs(knob.x - (100 + way.x * 50)) < 1e-9 && Math.abs(knob.z - (200 + way.z * 50)) < 1e-9, `at ${heading}`);
        assert.ok(Math.abs(directionToBearing(knob.x - 100, knob.z - 200) - heading) < 1e-9, 'and the bearing back to it is the heading');
    }
    const far = startKnobPoint({ at: [0, 0], heading: 0, heightFeet: 1000 });
    assert.equal(far.z, START_KNOB_REACH);
    assert.equal(startKnobPoint(null), null);

    const disc = startDiscLoop({ at: [10, 20], heading: 0, heightFeet: 1000 }, 30, 16);
    assert.equal(disc.length, 16);
    assert.ok(disc.every(([x, z]) => Math.abs(Math.hypot(x - 10, z - 20) - 30) < 1e-9), 'a ring round the point');
    assert.equal(startDiscLoop({ at: [0, 0], heading: 0, heightFeet: 1000 }).every(([x, z]) => Math.abs(Math.hypot(x, z) - START_DISC_RADIUS) < 1e-9), true);
    assert.deepEqual(startDiscLoop(null), []);
});

/**
 * The two rows a start point overrides are named here and answered by the host.
 * Which of its own rows they are is the host's to say, and the source holds
 * them against its own settings screen; what is the package's is that there are
 * two of them, under the names every host already reads.
 */
test('a start point names the two rows it holds, and the note they are held under', () => {
    assert.deepEqual(HELD_START_FIELDS, ['headingDegrees', 'altitudeFeet']);
    assert.equal(HELD_START_NOTE, 'set by this environment');
    assert.ok(Object.isFrozen(HELD_START_FIELDS));
});
