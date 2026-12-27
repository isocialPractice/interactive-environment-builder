/**
 * The vehicle tile as the simulator this package was lifted out of has it, for
 * the cases that were written when it was a row on the package's own list.
 *
 * Phase 9 parked that row on `BUILD_TOOLS` with the simulator's own words,
 * subjects, key and mark on it, because the list was closed and there was
 * nowhere else for it to be. Phase 17 opened the list and took the row off: the
 * tile is now `vehicleTool(...)`, a definition a host hands the mount, and a
 * game that does not hand it over has no vehicle tile at all.
 *
 * So every case about the vehicle tile builds its session with this, which is
 * exactly the call the simulator makes at the switch. That is the point of the
 * fixture: the cases Phase 9 wrote against the row run unchanged against the
 * definition, which is what says the row was made again faithfully rather than
 * replaced by something near it.
 */

import { vehicleTool } from '../../js/vehicle-tool.js';
import { toolSet } from '../../js/custom-tools.js';
import { VEHICLE_TOOL, BUILDER_ART } from '../../js/build-tools.js';

/** The definition, with every field the row carried. */
export const VEHICLE_TILE = vehicleTool({
    id: VEHICLE_TOOL,
    label: 'INSERT PLANE',
    hint: 'Choose the plane, and where a flight starts',
    heading: 'INSERT PLANE',
    key: 'Digit1',
    mark: `${BUILDER_ART}/${VEHICLE_TOOL}.svg`,
    after: 'city',
    vehicle: 'flight:plane',
    startPoint: 'flight:start-point',
    vehicleHeading: 'SELECT PLANE',
    startHeading: 'SELECT STARTING POINT'
});

/** And the tool list a session with the tile on it carries. */
export const WITH_VEHICLE = toolSet({ tools: [VEHICLE_TILE] });

/** A session with it: `createBuildState(WITH_VEHICLE_TILE)`. */
export const WITH_VEHICLE_TILE = Object.freeze({ tools: WITH_VEHICLE });
