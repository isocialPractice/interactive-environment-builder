/**
 * FENCE - a tool written by hand, and the longer of the demo page's two.
 *
 * Where `examples/tools/flag.js` declares what it does and writes no code, this
 * one writes a gesture the package has none of: press the ground, drag a line,
 * let go, and posts stand along that line at the spacing its panel sets. While
 * the line is being dragged it is drawn on the overlay with the count beside
 * it, and one undo puts the whole fence back, however many posts it put down.
 *
 * Read it as the worked example of the three rules in `js/host-tools.js`:
 *
 * 1. **Every change is inside `step`.** The posts are added in one, so the
 *    history has one step for one gesture - which is why `Ctrl+Z` takes the
 *    fence and not the last post of it. A change outside a step is refused.
 * 2. **Nothing here can break the builder.** If one of these handlers threw,
 *    the step would be undone, Select would become live, and the page would be
 *    told; the world somebody has been building would be exactly as it was.
 * 3. **It draws shapes, not pixels.** `overlay.line` and `overlay.label` are
 *    all the drawing there is. The tool never reaches the canvas, the page or
 *    the document, which is the same reason its panel is rows of data.
 *
 * `press`, `drag` and `release` are the left button's; `cancel` is Escape, or
 * the pointer being taken away. The camera's presses, the right click's popup
 * and the hold that reaches Select are read before any of them and are never
 * this tool's - see `onCanvasPress` in `js/view/pointer.js`.
 *
 * Everything in it is a placeholder: a fence, a post, a spacing. Nothing in it
 * knows what a plane, a car or a race is.
 */

import { defineTool, scalar } from '../../js/entry-parts.js';
import { DEMO } from './flag.js';

/** How far apart the posts stand, in metres, as the panel's one row. */
const SPACING = scalar(2, 30, 6);

/** The most posts one fence may put down, so a drag across the canvas is not ten thousand. */
const POSTS_AT_MOST = 200;

/** One post, as the recipe the file carries for a thing standing on the ground. */
function post(at) {
    return {
        type: 'object',
        prefab: `${DEMO}:fence-post`,
        recipe: { parts: [
            { shape: 'box', size: [0.2, 2.2, 0.2], at: [0, 1.1, 0], color: 0x8a6a44 },
            { shape: 'box', size: [0.16, 0.16, 1.2], at: [0, 1.6, 0.6], color: 0x8a6a44 }
        ] },
        config: { at: [Math.round(at.x * 10) / 10 || 0, Math.round(at.z * 10) / 10 || 0], heading: 0, scale: 1 },
        // This page's own note about the thing, by D10: a builder that has
        // never heard of `demo` keeps it and writes it back untouched.
        host: { [DEMO]: { part: 'fence-post' } }
    };
}

/** Where the posts stand along a line, from one end to the other, `spacing` apart. */
function postsAlong(from, to, spacing) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    if (!(length > 0) || !(spacing > 0)) return [];

    const count = Math.min(Math.floor(length / spacing), POSTS_AT_MOST - 1);
    const along = [];
    for (let at = 0; at <= count; at++) {
        const share = count === 0 ? 0 : at / count;
        along.push({ x: from.x + dx * share, z: from.z + dz * share });
    }
    // The far end always has one, so a fence reaches where it was dragged to
    // rather than stopping a spacing short of it.
    if (count > 0) along[along.length - 1] = { x: to.x, z: to.z };
    return along;
}

/** What this tool is holding, kept where every tool's panel values are kept. */
const spacingOf = (context) => Number(context.panel.values.spacing ?? SPACING.default);

export const fenceTool = defineTool({
    id: `${DEMO}:fence`,
    label: 'FENCE',
    hint: 'Drag a line, and posts stand along it',
    heading: 'FENCE',
    key: 'Digit5',
    after: `${DEMO}:flag`,
    // It works inside a live selection, as the builder's own building tools do:
    // a fence dragged inside a lasso is cut at the lasso's edge, which the
    // release below is what carries out.
    mindsLasso: true,
    handlers: {
        /** Chosen: nothing held, and a line saying what it is waiting for. */
        enter(context) {
            context.status('Drag a line on the ground, and posts will stand along it.');
            return true;
        },

        /** Let go of as the live tool: whatever was being dragged is dropped. */
        leave(context) {
            context.panel.set({ dragging: null });
            context.overlay.clear();
            return true;
        },

        /** The press: where the line starts, if the press was on the ground. */
        press(context) {
            const at = context.pointer.snapped;
            if (at == null) return false;
            context.panel.set({ dragging: { from: { x: at.x, z: at.z }, to: { x: at.x, z: at.z } } });
            return true;
        },

        /** The drag: the far end of the line follows the pointer. */
        drag(context) {
            const held = context.panel.values.dragging;
            const at = context.pointer.snapped;
            if (held == null || at == null) return false;
            context.panel.set({ dragging: { from: held.from, to: { x: at.x, z: at.z } } });
            return true;
        },

        /**
         * Let go of: the posts put down, all of them in one step.
         *
         * A post outside a live selection is left out rather than placed, which
         * is what `mindsLasso` means: the builder clips its own tools to the
         * selection, and a tool that places by hand clips itself.
         */
        release(context) {
            const held = context.panel.values.dragging;
            context.panel.set({ dragging: null });
            if (held == null) return false;

            const along = postsAlong(held.from, held.to, spacingOf(context))
                .filter(at => context.selection.holds(at.x, at.z));
            if (along.length === 0) {
                context.status('That fence had nowhere to stand.');
                return true;
            }

            // One step for one gesture. Undo takes the whole fence, because
            // putting it there was one press.
            context.step('fence', () => {
                for (const at of along) context.add(post(at));
            });
            context.status(`${along.length} posts placed. Ctrl+Z takes the fence.`);
            return true;
        },

        /** Escape, or the pointer taken away: the line dropped and nothing placed. */
        cancel(context) {
            context.panel.set({ dragging: null });
            context.overlay.clear();
            return true;
        },

        /** The line as far as it has been dragged, with the count beside it. */
        draw(context) {
            const held = context.panel.values.dragging;
            if (held == null) return false;

            context.overlay.line(held.from, held.to);
            const along = postsAlong(held.from, held.to, spacingOf(context));
            for (const at of along) context.overlay.footprint({ kind: 'disc', x: at.x, z: at.z, radius: 0.6 });
            context.overlay.label(held.to, `${along.length} posts`);
            return true;
        },

        /** Its panel: one row, the spacing, drawn by the renderer like any other. */
        panel() {
            return { ranges: { spacing: SPACING }, status: 'Drag a line on the ground to raise a fence.' };
        }
    }
});
