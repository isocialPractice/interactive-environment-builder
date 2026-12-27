/**
 * The demo page's own tools, which are nobody's but this page's.
 *
 * Three tiles that are not the builder's, and the page's lines of help say so:
 *
 * - **INSERT FLAG**, made of data and no code - `flag.js`;
 * - **FENCE**, written by hand - `fence.js`;
 * - **the vehicle tile**, which the package ships ready made, so this page's
 *   placeholder rover is still placed from a tile after Phase 17 took that row
 *   off the builder's own list.
 *
 * Everything in the first two is a placeholder: a flag, a fence, a meeting
 * point. They are here to be read and copied, not to be a game.
 *
 * The guide is `docs/custom-tools.md`.
 */

import { vehicleTool } from '../../js/entry-parts.js';
import { flagTool } from './flag.js';
import { fenceTool } from './fence.js';

export { DEMO } from './flag.js';
export { flagTool } from './flag.js';
export { fenceTool } from './fence.js';

/**
 * The vehicle tile as this page asks for it: a rover rather than a plane, and
 * the subjects named for this page.
 *
 * It is the same call the simulator this package was lifted out of makes, with
 * its own words in it. A game that wants no vehicle tile leaves this out and
 * builds a world without one.
 */
export const demoVehicleTool = vehicleTool({
    label: 'INSERT ROVER',
    hint: 'Choose the rover, and where a run starts',
    heading: 'INSERT ROVER',
    vehicle: 'demo:rover',
    startPoint: 'demo:start-point',
    vehicleHeading: 'SELECT ROVER'
});

/** The three, in the order the palette stacks them. */
export const DEMO_TOOLS = Object.freeze([demoVehicleTool, flagTool, fenceTool]);
