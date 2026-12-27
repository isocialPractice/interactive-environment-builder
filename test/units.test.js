import test from 'node:test';
import assert from 'node:assert/strict';
import {
    bearingToDirection, directionToBearing, headingToYaw, DEGREES_PER_RADIAN,
    ALTITUDE_UNITS, altitudeUnit, altitudeTo, feetToAltitude
} from '../js/support/units.js';

/**
 * The cases the host's own units test holds against this pair, with the
 * instrument scales left out: a reading in knots or feet is a game's, and only
 * the compass frame came across. The altitude conversions the start point reads
 * are not the frame and arrive with it, in Phase 7.
 *
 * `directionToBearing` says what it comes back with, and for a while it said the
 * wrong thing twice over: that it rounded, which it never has, and that a
 * direction of nothing at all would otherwise be a NaN, which it never was.
 */

test('a bearing between two places is measured rather than read off a dial', () => {
    const bearing = directionToBearing(-0.6, 0.8);
    assert.ok(!Number.isInteger(bearing),
        `a direction off the marks should keep its fraction, and ${bearing} lost it`);
    assert.notEqual(bearing, Math.round(bearing),
        'what is drawn is rounded where it is drawn, and this is not it');
});

test('a bearing comes back inside the circle a compass reads', () => {
    for (let degrees = 0; degrees < 360; degrees += 7.5) {
        const { x, z } = bearingToDirection(degrees);
        const back = directionToBearing(x, z);
        assert.ok(back >= 0 && back < 360, `${degrees} came back as ${back}`);
        assert.ok(Math.abs(back - degrees) < 1e-9, `${degrees} came back as ${back}`);
    }
});

test('a direction of nothing at all reads as north rather than as nothing', () => {
    assert.equal(directionToBearing(0, 0), 0);
    assert.equal(Number.isNaN(Math.atan2(0, 0)), false,
        'atan2 of two zeros is a zero, not the NaN this was once documented as guarding');
});

/**
 * The frame itself, which is the one thing a second copy of this pair would get
 * wrong: north is +Z and the circle counts clockwise from it, so east is -X. A
 * strip, a road or a vehicle laid from a bearing read any other way is laid on
 * the mirror of the bearing it was asked for.
 */
test('north is +Z and the circle counts clockwise from it, which puts east on -X', () => {
    const near = (actual, expected, what) =>
        assert.ok(Math.abs(actual - expected) < 1e-12, `${what}: ${actual} is not ${expected}`);

    const north = bearingToDirection(0);
    near(north.x, 0, 'north x');
    near(north.z, 1, 'north z');

    const east = bearingToDirection(90);
    near(east.x, -1, 'east x');
    near(east.z, 0, 'east z');

    const south = bearingToDirection(180);
    near(south.z, -1, 'south z');

    const west = bearingToDirection(270);
    near(west.x, 1, 'west x');

    assert.equal(directionToBearing(0, 1), 0, 'and read back the same way');
    assert.equal(directionToBearing(-1, 0), 90);
});

test('the degree and the radian are one conversion rather than two', () => {
    assert.equal(DEGREES_PER_RADIAN, 180 / Math.PI);
    const { x, z } = bearingToDirection(37);
    const radians = 37 / DEGREES_PER_RADIAN;
    assert.ok(Math.abs(x + Math.sin(radians)) < 1e-15);
    assert.ok(Math.abs(z - Math.cos(radians)) < 1e-15);
});

/**
 * The third member of the frame, and the reason it is here rather than with the
 * conversions: the sign it turns a thing by is the same sign the pair above
 * reads a direction with. Written out separately, the two drift, and a thing
 * laid on a bearing faces the mirror of the way it travels.
 */
test('the rotation a bearing turns a thing by agrees with the direction it points', () => {
    for (let degrees = 0; degrees < 360; degrees += 7.5) {
        const yaw = headingToYaw(degrees);
        const { x, z } = bearingToDirection(degrees);

        // A front-first unit vector along +Z, turned by the yaw about the
        // upright axis, is the direction the bearing names.
        const turnedX = -Math.sin(-yaw);
        const turnedZ = Math.cos(-yaw);
        assert.ok(Math.abs(turnedX - x) < 1e-12, `${degrees} faces ${turnedX} and travels ${x}`);
        assert.ok(Math.abs(turnedZ - z) < 1e-12, `${degrees} faces ${turnedZ} and travels ${z}`);
    }
});

test('north is a plain zero rather than a negated one', () => {
    assert.equal(headingToYaw(0), 0);
    assert.equal(Object.is(headingToYaw(0), -0), false,
        'a rotation written for 000 holds a 0, which is what a stored -0 would read back as');
});

/**
 * And each scale carries the word a rate of it is written in, which the scale a
 * height is read on decides and nothing that draws a dial does: a height in feet
 * rises in feet a minute.
 *
 * Phase 20 put it back. The module it was lifted from carried it, this one
 * dropped it, and the port map says the game it was lifted from keeps its own
 * units file as nothing but a pass-through - so the day it switched, the rate on
 * its instruments would have lost its label.
 */
test('a height scale says what a rate of it is called as well as what a reading is', () => {
    for (const [id, scale] of Object.entries(ALTITUDE_UNITS)) {
        assert.equal(scale.id, id, `${id}: the scale knows its own name`);
        assert.ok(scale.label.length > 0, `${id}: a reading has a word beside it`);
        assert.ok(scale.rateLabel.endsWith('/min'), `${id}: a rate is read over a minute, not ${scale.rateLabel}`);
        assert.ok(scale.rateLabel.startsWith(scale.label), `${id}: a rate of a scale is read in that scale`);
    }

    assert.equal(altitudeUnit('feet').rateLabel, 'ft/min');
    assert.equal(altitudeUnit('a scale no version ever had').rateLabel, 'ft/min');
    assert.equal(altitudeTo(feetToAltitude(1500), 'feet'), 1500);
});
