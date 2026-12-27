# Tools of your own

The builder ships fifteen tools. This page is how a game adds a sixteenth.

A game that uses this package will want a tile the package has never heard of:
a race wants checkpoints, a city builder wants zoning, a driving game wants a
starting grid. The tool list used to be closed, so that tile could not be made;
now a game hands its own definitions to `mountBuilder` and they stand on the
palette beside the builder's own, on a key nothing else holds, with a row on the
control reference and a row under `TOOL KEYS` on the builder's settings.

![A game's own tool on the palette, with its three cards and its own rows on the panel](images/host-tool.png)

The proof that the parts are enough is the vehicle tile. It used to be a row on
the package's own list with a game's words on it. It is now
[`vehicleTool(...)`](#the-vehicle-tile), a definition made out of nothing but
what this page describes, and a game that wants the tile asks for it like any
other.

## In twenty lines

A tool that places one thing, with no code in it at all:

```js
import { mountBuilder, defineTool, mode } from '@isocialpractice/interactive-environment-builder';

const flagTool = defineTool({
    id: 'mygame:flag',
    label: 'INSERT FLAG',
    hint: 'Place a flag',
    key: 'Digit4',
    after: 'city',
    sections: [{
        mode: mode('insert', 'asset', 'mygame:flag'),
        heading: 'SELECT A FLAG',
        cards: [
            { id: 'mygame-flag-tall', label: 'TALL', recipe: { parts: [
                { shape: 'box', size: [0.2, 8, 0.2], at: [0, 4, 0], color: 0xd8d8d8 }
            ] } }
        ]
    }]
});

mountBuilder({ renderer, scene, camera, world, tools: [flagTool] });
```

That is a working tile. Press it, press the card, click the ground, and a flag
stands there - previewed under the pointer first, and an ordinary placement from
then on: picked up and turned with Select and the gumball, listed in the
outliner, taken by Erase, copied, pasted, undone, redone and saved with the rest
of the world.

Two tools written out in full are in
[`examples/tools/`](https://github.com/isocialPractice/interactive-environment-builder/tree/main/examples/tools):
`flag.js` is the one above with three cards, and `fence.js` is one written by
hand. They are the three tiles on [the demo](index.md#the-demo) that are not the
builder's.

## The cheatsheet

### A definition

| Field | What it is |
| --- | --- |
| `id` | The tool's own name, unique on the palette. `<yourgame>:<name>` is the form to use. One of the builder's own ids is refused. |
| `label` | The words on the tile. Required. |
| `hint` | The line a resting pointer reads. Defaults to the label. |
| `heading` | What its panel is headed. Defaults to the label in capitals. |
| `mark` | The address of the tile's art, a file of your own. With none, the tile shows its label. |
| `key` | The key you would like, from `TOOL_KEY_POOL`. See [the keys](#the-keys). |
| `after` | The tile it follows on the palette. With none it goes last, ahead of the way out and the SAVE / LOAD bar, which stay last. |
| `mindsLasso` | Whether it works only inside a live selection, as the builder's building tools do. Defaults to false. |
| `sections` | What it does, one mode type to a section, for [a tool made of data](#a-tool-made-of-data). |
| `handlers` | What it does, as functions, for [a tool written by hand](#a-tool-written-by-hand). |
| `draws` | How the things it placed are drawn in the scene. See [the drawing](#the-drawing). |

A tool may have sections, handlers or both, and must have one of them.

### A section

| Field | What it is |
| --- | --- |
| `mode` | What the section does, as `mode(verb, kind, subject)`. Required. |
| `id` | The section's own name. Defaults to its mode type as a word. |
| `role` | Which of the builder's own pieces of machinery runs it: `SECTION_VEHICLE` or `SECTION_START_POINT`. With none, the general machinery runs it. |
| `heading` | The band over it. |
| `cards` | What it offers, for an `asset` section: `{ id, label, name, art, recipe, prefab, host }`. |
| `ranges` | The rows under them, declared the way an element declares its own: `scalar`, `choice`, `toggle`, `color`. |
| `places` | A function handed `{ card, at, heading, scale, section }` that gives back the placement a click puts down. With none, the card's own `recipe` or `prefab` is placed. |
| `actions` | Buttons under the section's rows: `{ id, label, title, disabled }`. A press reaches the tool's `action` handler with `{ section, action }` on `context.answered`. |
| `status` | One line of words under the section. |

### The context

Every handler is called with one object:

| On it | What it gives |
| --- | --- |
| `pointer.at` | The point of ground under the pointer, or null over the sky. |
| `pointer.snapped` | The same point snapped to the grid, where snapping is on. |
| `pointer.over` | The committed placement under it, as `{ at, placement }`, or null. |
| `pointer.modifiers` | `{ shift, ctrl, alt }`. |
| `world.environment` | Which canvas is being built on. |
| `world.placements` | What has been committed, to read. |
| `world.size` | How wide the canvas is, in world units. |
| `step(name, work)` | One undo step. Inside it, and only inside it, the four below. |
| `add(placement)` | One placement added. Gives back its index. |
| `change(at, changes)` | One changed, the changes merged over what it holds. |
| `remove(at)` | One taken away. |
| `set(value)` | Your own data for the world, by [D10](format.md). |
| `selection.placements` | What is selected. |
| `selection.region` | The region the lasso drew, or null. |
| `selection.holds(x, z)` | Whether a point is inside it. True with no selection. |
| `selection.select(indices)` | What is selected, set. |
| `selection.setRegion(footprint)` | The region, set. |
| `overlay.outline(placement)` | An outline round a placement, while a gesture is live. |
| `overlay.footprint(region)` | A region of the ground. |
| `overlay.line(from, to)` | A line between two points of it. |
| `overlay.label(at, text)` | Words at a point of it. |
| `overlay.ghost(placement)` | A placement about to be placed. |
| `panel.values` | What this tool's own panel holds now. |
| `panel.set(values)` | One of its rows written. |
| `status(text)` | One line under the view, for what the tool is waiting for. |
| `data.world` | Your own data for the world, read. |
| `data.of(placement)` | Your own data on one placed thing. |
| `data.placements` | Every placement carrying any of it, with it beside each. |
| `camera.frame(bounds)` | The view brought round to something, the angles left alone. |
| `camera.unitsPerPixel` | How many world units one pixel of the glass covers. |
| `camera.groundAt(x, z)` | The ground's height at a point. |
| `answered` | Which of the tool's own answers was pressed, where a press on one is what called the handler. Null otherwise. |

### The handlers

| Handler | When |
| --- | --- |
| `enter` | The tool became live. |
| `leave` | It stopped being live. |
| `move` | The pointer moved over the ground with nothing held. |
| `press` | The left button went down. Return true to take the press. |
| `drag` | It moved while held. |
| `release` | It came up. |
| `key` | A key nothing else on the canvas reads. |
| `cancel` | Escape, or the pointer taken away. |
| `draw` | The overlay is being drawn, once a frame. |
| `panel` | The dock asks what this tool's rows are. Return `{ ranges, status }`. |
| `action` | One of the tool's own answers was pressed. `context.answered` is `{ section, action }`. |

## A tool made of data

The commonest tool a game wants is a few cards and a click that puts one down,
and that one needs no code: say what each section does, in the words of the
builder's own vocabulary, and the package does the work its own Insert Runway,
Insert City and vehicle sections run on.

| The section says | What happens |
| --- | --- |
| `Insert asset<yourgame:thing>` | Cards to choose from, each with a name, a picture and what a click puts down. A click places one, previewed under the pointer first. A second click moves it; a different card swaps it where it stands. |
| `Insert config<yourgame:thing>` | One value the world holds, with its fields. At most one of it, so a second click moves it rather than adding another. |
| `Load data<yourgame:thing>`, `Save data<yourgame:thing>` | A file. A file is nothing on the canvas, so there is no press on the ground to start one with: declare the section's own `actions`, and a press on one reaches the tool's `action` handler. |

**What a card places is a placement the file already knows**: an object built
from a recipe of parts, a prefab of the catalogue's, or a group. The file's list
of placement types is closed on purpose, and a tool's extra data rides in `host`
on the placed thing instead, which is what the next section is about. So a flag
is an object, and everything the builder does with an object it does with a flag.

## Where your own data goes

A tool will sometimes make something the file has no place for: a race's
checkpoints and the order they are passed in, a depot's stock, which team a
flag belongs to. One optional part of the file is yours.

```js
// On a card, so the thing it places carries it:
{ id: 'mygame-flag-tall', label: 'TALL', recipe, host: { team: 'red' } }

// Or from a handler, for the world as a whole:
context.step('meeting point', () => context.set({ meetingPoint: [120, -40] }));
```

It is filed under your game's own name, which is the half of a tool's id before
the colon. Four rules hold it together:

1. **Nothing in it is ever run.** It is plain JSON - objects, arrays, strings,
   finite numbers, booleans and null. A function, a class instance, an
   `undefined` or a cycle is refused.
2. **A builder that does not know your name keeps your data and writes it back
   as it was read.** A world made in your game opens in another, is edited, and
   is saved with your data untouched.
3. **A file that holds none is written exactly as before.** Every world the
   builder's own tools make still opens wherever it opens now.
4. **A file that does hold some is written as version 2**, so a reader from
   before the field existed says the file was saved by a newer version instead
   of calling it broken.

Reading it back needs no builder at all. The runtime entry carries both reads,
so a game finds what its own tool made in the world it is about to run:

```js
import { hostDataOf, hostPlacements } from '@isocialpractice/interactive-environment-builder/environment';

const meetingPoint = hostDataOf(world, 'mygame')?.meetingPoint;
const flags = hostPlacements(world, 'mygame');   // [{ placement, at, data }]
```

## A tool written by hand

For a gesture the package has none of, write handlers. `examples/tools/fence.js`
is the worked example: press the ground, drag a line, let go, and posts stand
along it at the spacing its panel sets.

```js
const fenceTool = defineTool({
    id: 'mygame:fence',
    label: 'FENCE',
    mindsLasso: true,
    handlers: {
        press(context) {
            const at = context.pointer.snapped;
            if (at == null) return false;                    // over the sky: nothing to start
            context.panel.set({ dragging: { from: at, to: at } });
            return true;
        },
        drag(context) {
            const held = context.panel.values.dragging;
            if (held == null || context.pointer.snapped == null) return false;
            context.panel.set({ dragging: { from: held.from, to: context.pointer.snapped } });
            return true;
        },
        release(context) {
            const held = context.panel.values.dragging;
            context.panel.set({ dragging: null });
            if (held == null) return false;

            // One step for one gesture. Undo takes the whole fence.
            context.step('fence', () => {
                for (const at of postsAlong(held.from, held.to)) context.add(post(at));
            });
            return true;
        },
        draw(context) {
            const held = context.panel.values.dragging;
            if (held == null) return false;
            context.overlay.line(held.from, held.to);
            return true;
        },
        panel: () => ({ ranges: { spacing: scalar(2, 30, 6) } })
    }
});
```

### Three rules a handler is held to

1. **Every change is inside a step.** `add`, `change`, `remove` and `set` throw
   a `ToolRefused` when no step is open, because a change nobody can undo is a
   change the history and the draft both lie about. Whatever a handler does
   inside one step, `Ctrl+Z` puts all of it back at once.
2. **A handler that throws costs its own gesture and nothing else.** The step it
   was in is undone, Select becomes live, the status line says the tool stopped,
   and your game is told through the `toolStopped` event with the error itself
   on it. The world somebody has been building for an hour is exactly as it was,
   and the tool is still on the palette to be pressed again.
3. **A panel is rows, not markup.** A `panel` handler describes its rows as
   data, from the same primitives every other panel is drawn from, and the
   builder draws them. So every tool's panel looks alike, works from the
   keyboard, and cannot carry a script - and the words you supply go on the page
   as text.

### What a handler is not handed

The camera's presses, the popup on a right click, the hold that reaches Select
and Escape are all read before any handler and are never a tool's to take. That
holds under every one of the twelve [navigation](navigation.md) schemes: a
scheme is read first, and a tool is handed what is left over.

## The keys

A tool gets the key it asked for when nothing holds it: no other tool, no
command, no key of the navigation in use, and none your game reserves. Otherwise
it gets the first free key of `TOOL_KEY_POOL`, or none when the pool is used up -
and either way it is still chosen by a click, and still has a row under `TOOL
KEYS` on the builder's settings, moved like any tool's and stored under its id.

A key stored for a tool that is not defined this time is kept, not dropped, so a
tool a game has for one kind of level only finds its key where it was left.

## Leaving a built-in out

A driving game has no runway:

```js
mountBuilder({ ...needs, tools: [myTool], without: ['runway'] });
```

Never Select, the way out or SAVE / LOAD - a builder without those three is not
a smaller builder, it is a broken one, and `without` refuses them by name. A
world that already holds what a left-out tool made still draws it and still
saves it.

## Adding and taking away later

```js
builder.tools.add(myTool);       // one earned part way through a game
builder.tools.remove('mygame:fence');
builder.tools.list;              // the whole set, to read
```

Taking away the tool in hand chooses Select first, so a canvas is never left
live on a tool that is not there.

## The drawing

What a tool places is a placement the drawing already draws, from its recipe. A
tool whose things should look different in the scene gives a `draws` function,
handed the placement and giving back the object to show - made with your own copy
of `three`, which is still yours to supply:

```js
const treeTool = defineTool({
    id: 'mygame:tree',
    label: 'TREE',
    sections: [/* ... */],
    draws: (placement) => placement.prefab === 'mygame:tree' ? new THREE.Mesh(trunk, bark) : null
});

// The one function to hand the drawing, collected from every tool that has one:
const world = drawWorld(scene, { environment: 'highlands', drawn: builder.tools.drawn });
```

A `draws` that gives back nothing leaves the thing drawn the usual way, and one
that throws does too: the drawing goes on, because a frame that threw would take
the whole canvas down over one tree.

## The vehicle tile

The tile the simulator this package was lifted out of calls INSERT PLANE is a
definition like any other, ready made:

```js
import { vehicleTool } from '@isocialpractice/interactive-environment-builder';

mountBuilder({ ...needs, tools: [vehicleTool({ label: 'INSERT CAR', vehicle: 'mygame:car' })] });
```

Two sections, one in the role `SECTION_VEHICLE` and one in `SECTION_START_POINT`,
with the id, the words, the key, the mark and both subjects yours to set. What
makes a section the vehicle's is its **role** and never its subject: the subject
is what the section is called, in your own vocabulary, and the role is what it
is. A game that does not add the tile has no vehicle tile, and still builds a
world.

The cards it offers are the kinds your game registered - see
[what a game supplies](host.md) - so nothing in the builder knows what a car,
a horse or an aeroplane is.

## Every name

[The public names](api/index.md) lists everything the package publishes, by the
subpath it is on, and records it. From the phase that opened the tool list, a
public name is dropped or renamed only with a major version, because a game
writes its own tools out of them.
