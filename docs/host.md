# What a game supplies

The package builds environments. It does not draw them for you, decide what a
vehicle is, or own the keyboard. A game that mounts it - a flight simulator, a
driving game, an RPG, an adventure, a first person game - hands it the few
things only the game can know, and gets a builder back.

This page is the whole of that list. It is written row by row as the phases
land, so a row marked **Not yet** names something the package will ask for and
does not ask for today. Nothing is added to it without a phase that fills it.
Where it names the other side of the line, see [the boundary](boundary.md).

## The one call

**Done.** A game mounts the builder with one call. Everything below is an
option on it, and every option that has a sensible default has one, so the
smallest game that can open the builder passes four things and nothing else:
its renderer, its scene, its camera, and the world `drawWorld` gave it back.

```js
import { drawWorld, mountBuilder } from '@isocialpractice/interactive-environment-builder';

const world = drawWorld(scene, { environment: 'highlands' });
const builder = mountBuilder({ renderer, scene, camera, world });

builder.open();              // on its picker, or on the world it last kept
builder.update(dt);          // one frame: the view moves, the outlines are drawn
builder.on('left', () => {}) // and a game hears what it did
```

Both are on the package's own entry, so a game that opens the builder imports
one thing. Each is also on a subpath of its own - `./drawing` and `./mount` -
for a game that wants one without the other. `index.html` in the repository is
the whole of a page that does this and nothing else; it is published as
[the demo](https://isocialpractice.github.io/interactive-environment-builder/demo/).

### What the handle carries

| Call | What it does |
| --- | --- |
| `open(from)`, `close()` | The builder on the screen, and off it. `from` is which of a game's screens opened it, which is what `close` goes back to. |
| `showing`, `canvas`, `picking` | Whether build mode is on the screen, on a canvas, or on its picker. Build mode is two of the builder's three screens; the other two stand on their own, so for "is any of it up" ask `keyboard` below. |
| `keyboard` | Whether the builder is reading the keyboard, which is any of its three screens being up: build mode, its own settings, or the element editor. **The reading a game with its own key routing steps aside on** - see the window row under [The screen](#the-screen). |
| `update(dt)` | One frame, after the game has drawn its own: the keys held down move the view, the hover is read again, and the outlines are drawn over the picture. |
| `resize()` | The overlay drawn again at the window's new size. |
| `on(name, listener)`, `off(...)`, `events` | `opened`, `closed`, `saving`, `saved`, `left` and `explored`. `saving` is the one the builder waits on: it goes out before a built world is kept, and what the keep reads of the game - `chosenEnvironment`, which world the game is holding - is read after every listener has run. A game whose own screen settles which world it holds moves that screen there, since the keep records the answer as the world the build belongs to and a build kept under one world while the game holds another is flown by nothing. |
| `explore`, `state` | The builder's second state: `enter()`, `leave()`, `toggle()`, `on`, `state`, `controls` and `lines()`, with `state` on the handle itself as well. The world as built, the tools away, and a camera the person moves freely - see [Explore](explore.md). Offered, never imposed: a game with its own way of leaving build mode calls none of it. |
| `openSettings()`, `closeSettings()` | The builder's own preferences, from a game's own settings screen. |
| `editor` | The element editor: `open`, `close`, `sync`, and `key` and `pointer` for a game that draws it on a screen of its own. |
| `restore()` | The models the browser kept and the world the builder last kept, read back. A game calls it when it is ready for them. |
| `keep()` | And the other way: what the browser keeps put in step with the world the editor is holding. Every way of the builder's own does it itself; a game calls it when it changes which world it is holding on a screen of its own. |
| `starters()`, `starter(row)` | The worlds a game ships, from its folder's own list. |
| `chooseFile()`, `save(world, name)`, `adopt(loaded)`, `hold(loaded)` | A world opened, written, kept by the browser, and put on the editor. |
| `adoptAssets(assets)`, `assetsChanged()` | The models a world carried taken into the library, and everything that draws from the library told. A game with a list of worlds of its own calls both where it adopts one; every way in of the builder's own calls them itself. |
| `draw()` | The world the editor is holding laid again as the grid a game plays over. |
| `keys()`, `startAltitudeFeet()` | The keys a canvas reaches a tool on, and how high above the sea a start point opens. |
| `openCanvas(id)` | A canvas opened directly, for a game with its own way in. |
| `elements`, `session` | What the mount made, and what it holds. |
| `dispose()` | Every listener, every element and the stylesheet taken off, and the camera the game had put back. |

Two mounts on one page share no state: every field is made at the mount, every
element is made inside the container that mount was given, and `dispose` takes
off exactly what that mount put on.

### And the one call that draws a world

**Done.** Drawing is its own call, because a game may want one without the
other: a game that already draws worlds of its own mounts the builder over
them, and a game that only wants an environment on the screen never opens a
builder at all.

```js
import { drawWorld } from '@isocialpractice/interactive-environment-builder/drawing';

const world = drawWorld(scene, {
  environment: 'highlands',   // or a description of your own in `world`
  conditions,                 // the five a world may name, or null
  canvas: false,              // true draws the one tile a build canvas is
  fog: 1,                     // your own setting, where the world names none
  weather: 'clear'            // likewise
});

world.update(dt, camera);     // one frame: the day, the water, the weather
world.focusOn(x, z, 1);       // the ground follows your player, a tile a frame
world.dispose();              // and everything it put in the scene comes out
```

It hands back `terrain`, `sky` and `weather` as well, so a game that wants one
of the three alone reaches it directly. `setWorld`, `setCanvas` and
`setConditions` are the other three calls: a different world, one tile or the
grid, and the conditions a world outranks your settings with.

`./drawing` is an entry beside the builder's and the runtime's, for the reason
the runtime has one of its own: a game that draws a world and never opens a
builder reaches the drawing without pulling the builder in. `drawWorld` is on
the builder's entry as well, so a game that opens a builder imports one name
beside `mountBuilder`.

#### A game that already draws its own world

**Done.** The builder asks for the handle above and not for the three under it.
`mountBuilder` names `world` among the four it cannot make up, and what it does
with one is `setWorld`, `setCanvas`, `terrain` and `sky` - four things a game's
own `Terrain` and `Sky` can answer between them. So a game with all three
already standing in its scene, built and driven the way it wants them, asks for
the handle around those rather than calling `drawWorld` and building a second
set:

```js
import { drawnWorld, mountBuilder } from '@isocialpractice/interactive-environment-builder';

// The three this game already made, in the scene it already drew them into.
const world = drawnWorld({ terrain, sky, weather });

const builder = mountBuilder({ renderer, scene, camera, world });
```

It is the same handle, with two differences, both of which are the point of it:

- **Nothing is built and nothing is drawn.** The conditions are not applied, the
  fog is not set and the day is not moved. A game's world is already standing as
  that game set it, and a handle made around it would otherwise put the hour
  back the moment it was made. Call `setConditions` when a world's own
  conditions should come into force; `drawWorld` calls it, because there the
  three were made a line earlier and have nothing to lose.
- **`dispose` gives nothing back**, and says so by returning false. Three a game
  made are that game's to give back, and a game that disposed the builder would
  otherwise have its own world taken out of its own scene. Pass `owns: true` for
  a handle that does take all three out, which is what `drawWorld` passes.

`weather` may be left out: the builder never asks for one, and the two calls
that drive it do nothing where there is none. `terrain` and `sky` are refused by
name when either is missing.

This exists because of what Phase 20 found. The whole of this page had said
since Phase 13 that a game with a scene full of its own ground, sky and weather
uses whichever of them it wants and never calls `drawWorld` - and then the
builder asked for the one thing only `drawWorld` could make. Rehearsing the
switch on the game this package was lifted out of, which builds all three in its
own main file and drives each on its own frame, is what turned that from a
sentence into a stage that could not start.

#### What `world` carries, and the one field worth reading twice

`world` is the description the ground is built from, and it has four fields:

| Field | What it says |
| --- | --- |
| `seed` | The same description built as different ground. Left out, the environment's own seed. |
| `strip` | Whether the world is laid with a strip on it - a prepared surface to arrive on. `false` for none, `true` for the environment's own, or an object configuring one. Left out, `false`. |
| `base` | The ground under everything, where a game describes its own rather than taking the environment's. |
| `elements` | The placements the world is drawn from, where a game has its own rather than taking the environment's. |

**A field the description does not know is ignored, in silence.** That is
deliberate - a game hands the same object to `setEnvironment` that it keeps its
own notes on, and an ask that refused an extra key would refuse every one of
them. The cost is that a misspelt field reads as the default and nothing says
so, and `strip` is where that bites: a game that writes it under a word of its
own lays every world with nothing to arrive on, and its tests go on passing,
because the ground it built is a perfectly good world. If a game has a word of
its own for a strip, bind it once where the ask is written rather than at each
call - the same recipe as the format's name above.


## The rows

Every row below is an option on the one call. Two things hold a game to them:
`BUILDER_NEEDS` names the five that have no default, and the mount refuses a
call that leaves one out; `MOUNT_OPTIONS` names every option it takes at all,
and the mount refuses a call that passes a name that is not on it.

The second is there because of what a name the mount does not take costs. Every
option is a parameter with a default, so a name it does not know is read by
nothing and defaulted over without a word. `loadedWorldsKey` for
`loadedWorldKey` is one letter, and what it does is leave the builder reading
the world a person loaded under the package's own key rather than under yours -
which is every world that person ever loaded, gone, with nothing on the screen
to say why. The storage names in **Storage** below are all of that kind.

A game that would rather know before the page is opened at all reads the list
itself, in a test over the one module its options are declared in:

```js
import { unknownMountOptions } from '@isocialpractice/interactive-environment-builder/editor';

assert.deepEqual(unknownMountOptions(builderMountOptions(game)), []);
```

It is on `./editor` as well as on `./mount` and the package's entry because
those two reach the renderer, and checking the spelling of a list of names
should not need one installed. Declaring the options in one module, which
[migrating a host](migrating-a-host.md) has a host do at the head of the stage
that mounts the builder, is what makes such a test one line.

### The renderer

| Row | What the game supplies | State |
| --- | --- | --- |
| `three` | The package names `three` as an **optional** peer dependency and imports it by its bare name; the game installs it, or resolves it in a page's import map. The package pins no version of its own and ships no copy. Optional because the two entries are pure: a game that only reads worlds installs nothing. | Done - `peerDependencies`, `peerDependenciesMeta`, and the import map below |
| The renderer and the scene | A game already has both. The package draws an environment into them rather than making its own, and gives back everything it put there when it is asked to. | Done - `drawWorld(scene, ...)`, and `Terrain`, `Sky` and `Weather` for a game that wants one of the three alone |
| The world the builder is mounted over | The handle above. A game that let `drawWorld` draw its world hands back what it was given; a game that drew its own three asks for the handle around those instead, which is the whole of what mounting over a world of your own takes. | Done - `world`, over `drawWorld` or `drawnWorld({ terrain, sky, weather })` |
| `three/addons/...` | The loaders a model is read through, which come from the same place `three` does. A page resolves them with the trailing-slash entry in its import map; an install has them already. | Done - read by `js/asset-loader.js`, and by nothing else |
| The canvas element | The element the renderer draws on. The builder listens on it for the pointer and the wheel, and sizes its own overlay against it. | Done - `renderer.domElement`, read off the renderer the mount is given |
| Nothing but the camera, for the two questions a pointer asks | Where a ray through a point of the screen goes, and where a point of the world falls on it. The package names no renderer to ask: the two vectors every answer is worked in are cloned from the camera a game hands over, and the arithmetic is that camera's own library's. A game whose camera is not the renderer's is the one case this cannot answer. | Done - `js/view/projection.js` |
| The model reader | How a model reaches the builder. `mountBuilder` fills in the package's own, which names the renderer; a game with a pipeline of its own passes `models` and reaches `createBuilder` instead. | Done - `models`, and `BUILDER_MODELS` for what it defaults to |

### Vehicles

The one row of the tool list that is a game's already. Its words are still the
simulator's - the tile reads `INSERT PLANE` and the band over its cards reads
`SELECT PLANE` - and that is deliberate until Phase 17 takes the row off the
list and hands the words, the key, the mark and the two mode subjects back with
it. What changed in the port is that each of those words is a constant with one
place to take it from: `VEHICLE_SECTION_HEADING` is the band, and the tile's own
two are its row in `BUILD_TOOLS`. A game that registers cars reads the
simulator's word over its cars until then, which is the same thing its tile
already says.

| Row | What the game supplies | State |
| --- | --- | --- |
| The vehicle registry | Every kind the game's players use, each with an id, a name, a picture, the footprint it needs and the panel fields it shows. The builder asks the registry and never knows what a plane, a car or a horse is. A game that registers nothing still builds a world; it is the vehicle tools that go quiet. | Done - `vehicleRegistry`, and the contract below |
| Where the registry is handed in | A session is handed the registry the way it is handed the loaded models and the shipped worlds: once, with a getter beside the setter, so nothing is fetched and nothing is held twice. A session handed none is handed `NO_VEHICLES`, and its vehicle tile offers no card. | Done - `setRegisteredVehicles(state, vehicles)`, `registeredVehicles(state)` |
| The file's vehicle field | The world file keeps its field and carries whichever id the game registered. A game reading a world built by another game sees an id it does not know, keeps it, and writes it back untouched. | Done - the field is held to being an id and carried; `vehicleKnown` is how a game asks about its own |
| Whether a loaded model is one | A model a player loads may be offered as a vehicle, and it names the registered kind it travels like, in the file's `fliesLike`. An id the game has no kind by is carried, for the same reason the world's own field is. | Done - `readAsset`, `offeredVehicles(library, vehicles)` |
| The kind a loaded model is offered as | Which registered kind a model loaded as a vehicle is first offered as travelling like: the first the game registered. A game that registered none offers it as no kind at all, which the file writes as the empty string. | Done - `assetDraft(fields, vehicles)`, `NO_VEHICLE_ID` |
| How much room one needs over the ground | A vehicle's own clearance, which is what says whether a roof is something it can rest on. The footprint and the clearance are two of the things a registered kind carries. | Done - `vehicleFootprint`, `vehicleClearance`, read where a placement is stood on the ground |
| How high above the ground a world may be entered | The band the start point's height row is drawn over, which a kind declares as `start`. The builder's own is a hundred feet to ten thousand, which is right for an aeroplane and is a hundred feet of air under a car. | Done - `vehicleStart`, `startRanges(unit, heights)` |

By D2 this is the one change that makes a driving, RPG, adventure or first
person game possible at all: the simulator's "Insert Plane" becomes "insert
whatever this game's players travel in".

#### Registering them

```js
import { vehicleRegistry } from '@isocialpractice/interactive-environment-builder';

const vehicles = vehicleRegistry([
  {
    id: 'city-car',
    name: 'CITY CAR',
    note: 'a small runabout',
    art: 'city-car',
    footprint: { width: 2, length: 4 },
    clearance: 2,
    start: { low: 0, high: 20, default: 0 },
    fields: { topSpeed: { kind: 'scalar', low: 40, high: 180, default: 120 } },
  },
  {
    id: 'delivery-van',
    name: 'DELIVERY VAN',
    note: 'slower, and it carries things',
    footprint: { width: 2.4, length: 6 },
    clearance: 3,
  },
]);
```

`id` and `name` are required and everything else has an answer without you. The
order is the order the cards are drawn in, and the first is what a world is
travelled in until one is chosen.

| Row | What it is | Left out |
| --- | --- | --- |
| `id` | What a world file carries. Visible characters, no space and no colon - a colon is how the format names a model the file carries, so an id with one could not be told from one of those. | Required |
| `name` | What the card is labelled. | Required |
| `note` | The line read out under the label, saying what the kind is like. | No line |
| `art` | The mark the card draws, by the name the art is held under. | A card with no mark |
| `footprint` | How much ground it stands on, `{ width, length }` in world units. | A square metre: a person standing |
| `clearance` | How much room it needs over the ground, in world units. | Two metres |
| `start` | The heights a start point may be set at for it, `{ low, high, default }` in feet - feet being what the file carries. A band with no `default` starts at the bottom of itself. | The builder's own band |
| `fields` | Rows your own panel section draws for this kind, declared the way an element declares its ranges. The package carries them and reads none of them. | No rows |

A game that registers nothing still builds a world. Its vehicle tile draws no
card and says so where the cards would be - `VEHICLE_NONE_HINT` - and the start
point is placed the same way with no kind to travel in.

Registering something that is not a kind, or two kinds with one id, throws where
you register it rather than when somebody first presses a tile - the same way a
tool declaring a section that is no mode type does.

#### Two questions that wear one name

A game built on one set of vehicles can ask "is this an id?" and "have I got one
by that name?" as though they were one question. A package cannot, and the two
readings are kept apart on purpose:

| Reading | Whose question | Answers |
| --- | --- | --- |
| `isVehicleId(id)` | The package's | Whether a value is a thing a vehicle can be called. Every reader asks it, and a file whose vehicle field is not an id is refused. |
| `vehicleKnown(vehicles, id)` | Yours | Whether *this* game has a kind by that name. No reader asks it: a world naming a kind you have not got still opens. The one place the package asks it is the vehicle tile's own choice, which may only offer a card for a kind you registered. |

**The readers never ask the second.** A world built in a driving game and opened
in a flight simulator names a car; refusing it would refuse the whole world, its
ground and its buildings, over one field. So the world opens, the field is
carried, and it is written back untouched. If your game wants the stricter
answer, ask for it yourself once the world is read:

```js
const read = readEnvironmentDocument(text);
if (read.ok && read.world.plane != null && !vehicleKnown(vehicles, read.world.plane)) {
  // Your game's own call: travel in your default, say so, or decline the world.
}
```

The builder's own panel does the same thing by doing nothing: a world naming a
kind you have not registered has no card drawn live, and the world still says
what it is travelled in.

### The format

| Row | What the game supplies | State |
| --- | --- | --- |
| The format name | The name written into a world file's `format`, as the `format` option of `environmentDocument`. Defaults to the package's own. The whole of the file is on [the world file](format.md). | Done - `ENVIRONMENT_FORMAT` |
| The file suffix | The suffix a saved world is offered under, as the `suffix` option of `environmentFileName`. Defaults to the package's own. | Done - `ENVIRONMENT_FILE_SUFFIX` |
| The names it reads back | The package reads its own name and the simulator's older one, so no world already saved is refused. A game may add names of its own, as the `formats` option of `readEnvironmentDocument`. | Done - `READABLE_FORMATS`, `readsFormat` |
| What the save dialogue calls it | The description the browser's own save dialogue shows beside the file type. Defaults to a name that is no game's. | Done - `saveEnvironmentText({ description })`, `environmentFileTypes(description)` |
| The vehicle a world names | The world file's `plane` field is carried as an id the game's own, and the game says whether it has one by that name. The reader holds it to being an id, or to naming a model the file carries, and does not refuse a world naming a kind this game has not got - see [Vehicles](#vehicles). | Done - `isVehicleId`, `vehicleKnown` |
| A game's own data | By D10 the file has one optional `host` part, on a world and on a placed thing, where a game keeps what its own tools make, filed under a name it chose. A builder that does not know the name keeps the data and writes it back untouched, and nothing in it is ever run. A file holding none is written exactly as before the field existed; one holding some is written as version 2, so an older reader says it was saved by a newer version rather than calling it broken. See [tools of your own](custom-tools.md#where-your-own-data-goes). | Done - `HOST_FIELD`, `hostDataOf`, `withHostData`, `hostPlacements`, `worldVersion`, `isHostValue`, and on the runtime entry as well |

#### Bind them once, in one file

Every row above is an option on a call, and those calls are made from all over a
game. A call that forgot one writes a world under a name nothing of the game's
reads, and nothing says so until somebody opens the file. So declare the four in
one module and bind them there, and let the rest of the game go on calling what
it always called:

```js
import {
  environmentDocument as writeDocument,
  readEnvironmentDocument as readDocument,
  environmentFileName as nameFileAs
} from '@isocialpractice/interactive-environment-builder/environment';

/** What a world file of this game says it is, and what its files are named. */
export const ENVIRONMENT_FORMAT = 'demo-game.environment';
export const ENVIRONMENT_FILE_SUFFIX = '.demo-game.json';

/** Its own name and no other, which is what it refused before it had a package. */
const READ_FORMATS = Object.freeze([ENVIRONMENT_FORMAT]);

export const environmentDocument = (world, options = {}) =>
  writeDocument(world, { format: ENVIRONMENT_FORMAT, ...options });

export const readEnvironmentDocument = (text, options = {}) =>
  readDocument(text, { formats: READ_FORMATS, ...options });

export const environmentFileName = (name, options = {}) =>
  nameFileAs(name, { suffix: ENVIRONMENT_FILE_SUFFIX, ...options });
```

An option a caller passes wins over the one bound here, so a call that wants
another name still has one. A game porting the builder out of itself already has
such a file - the one that published those names - and
[migrating a host](migrating-a-host.md) is where that is `rewire` rather than
`re-export`.

### The world

| Row | What the game supplies | State |
| --- | --- | --- |
| The tile reach | How far from the player the game already draws its world, as the `reach` option of `canvasFarPlane`, `canvasCamera` and `createBuildCamera`. The package holds the tile grid; the reach is the game's, because it is a view distance rather than a fact about the world, so this stays an option even once the grid itself is the package's. A canvas is drawn past its own far corner or as far as the game was already drawing, whichever is further, so opening the builder never shortens what was on the screen. | Done - `DEFAULT_TILE_REACH` for a game that names none |
| The far plane it has worked out | A game that has already decided how far its camera sees passes that instead, as the `far` option of the same two, and the builder's own framing is held inside it. | Done - `canvasCamera({ far })`, `createBuildCamera({ far })` |
| How much of its fog is left | A canvas's four edges are what is being built and are there to be seen, so the air over one is thinned to a share of what the game plays in. The package declares the share; the density it is a share of is the game's. | Done - `CANVAS_FOG` |
| Nothing for the sea level | Where the sea rests is the world's own, named as one of its five conditions and applied to the water drawn over the whole world. A game that sets one of its own sets it on the world. The clearance a vehicle needs over the ground is the registry's, and is in **Vehicles** above. | Done - `SEA_RANGE`, `withSeaLevel` |
| The settings a world outranks | Five conditions - the hour, whether the day turns, the weather, the fog and the sea - each named by a world or left to the game. The package says what each may be and reads them back; which of the game's own settings each outranks, and how a row of its own is locked while it does, is the game's. | Done - `WORLD_CONDITIONS`, `playedDay`, `playedFog`, `playedWeather` |
| The day on its own, where the fog is somebody else's | A game whose build canvas is open is looking at it through the builder's own haze, so a setting applied over an open canvas puts the weather and the day back and leaves the fog where the canvas set it. `setConditions` is all three together; the day alone is its own call, because the once-only decision in it - a world naming no hour leaves the day exactly where it is - lives in the handle and a game cannot write it itself. | Done - `drawWorld(...).applyDay(named)`, and `drawnWorld(...)` likewise |
| The two rows a start point holds | A world with a start point sets the heading and the height a game opens at. The package names the two rows it holds and the note they are held under; the game's own screen is what holds them. | Done - `HELD_START_FIELDS`, `HELD_START_NOTE`, `startAltitudeFeet` |
| Whether the builder may open | The game's own answer. A game with a run in progress says no, and the builder's entry is not offered. The package names the entry and the key it wants and asks nothing: it is your menu, your answer and your decision where the entry goes. | Done - `BUILDER_LABEL`, `BUILDER_ENTRY_ID`, `BUILDER_OPEN_KEYS`, `isBuilderOpenKey` |
| The models somebody loaded | The models a player has loaded, which the page keeps because they outlive a session, handed in so every insert menu can offer cards from them. A card armed for a model the library no longer holds is armed no longer. | Done - `setAssetLibrary(state, library)`, `assetLibrary(state)` |
| A world of a game's own bringing models | A world chosen from a game's own list brings its models with it: each is checked against the hash its id is drawn from, read, and kept. A game that adopted the world and not the models would draw a box where each model should be, and keep a world the next session could not read. | Done - `builder.adoptAssets(assets)` and `builder.assetsChanged()` |
| The worlds the game ships | The list of worlds a game ships as a starting point, fetched by the page and handed in. The package reads the folder's own list - the one request a page makes for all of them - and the fetching is the game's whole: nothing here reaches a network. A list that is empty because the page could not reach them is a dock with no cards rather than an error anybody has to handle. | Done - `readStarterWorlds(text, { formats, suffix })`, `setStarterWorlds(state, worlds)`, `starterWorlds(state)` |
| When work is kept without asking | Which of three moments a pending edit is kept at without the question being asked - the next press that draws, the way out, another tool - handed in from the builder's own settings. The session reads no screen: it is told, and it changes what the next event does rather than anything in hand. | Done - `setAutoAccept(state, moments)`, `AUTO_ACCEPT_MOMENTS`, written by `builderAutoAccept(state)` on the builder's own settings |
| How far and how much a snap moves | The session holds whether the grid and the angle snap are on, and never how far or how much: those are a preference, handed in where a drag is read, because no placement carries one. | Done - `buildSnapSteps(state, sizes)` |
| When the ground follows a player | The game says where its player now is and how many tiles it is willing to draw this frame; the package lays the ground in reach of that point nearest first, and lets go of the ground far behind it. The grid itself is the package's - how far to draw over it is the reach row above. | Done - `focusOn(x, z, budget)`, `Terrain.focusOn` |
| Nothing for how long a frame took, until you say | Neither the day, the water nor the weather moves on its own. `update(dt)` is how long the last frame took, and a `dt` of 0 - a paused world, or one behind a title screen - holds the day where it is and the water still, while still placing the weather where the camera now is. | Done - `drawWorld(...).update(dt, camera)` |

### The screen

| Row | What the game supplies | State |
| --- | --- | --- |
| The keys it has taken | Which keys the game answers already, so the builder's tool keys are assigned around them rather than over them. Today the package offers a pool, says which of it and of everything else it reserves, and a game keeps clear; from Phase 17 a tool is given the key it asked for only when nothing holds it, your list included. | Part done - the pool is `TOOL_KEY_POOL` and the whole reserved list is `reservedBuildKeys`; the assignment around your list is Phase 17 |
| The keys the builder reserves | Read the other way: the package says which keys it wants while the builder is open, so a game can keep out of their way. Ask for the list rather than reading the tables one at a time - it is read off the control reference's own rows, so a key the builder gains is a key it reports without an edit. Pass the pool, because a game keeping clear has to keep clear of where a key could be moved to and not only of where it is now; pass where the keys stand to get that instead. | Done - `reservedBuildKeys({ keys, pool })`, over `TOOL_KEY_POOL`, `toolKeys()`, `toolKey(id)`, `BRUSH_KEY_SMALLER`, `BRUSH_KEY_LARGER`, `BRUSH_STRENGTH_COMBOS`, the navigation in force, `ERASE_SELECTION_KEYS`, `UNDO_COMBOS`, `REDO_COMBOS`, `COPY_COMBOS`, `PASTE_COMBOS`, `BUILDER_OPEN_KEYS`, `PICKER_CLOSE_KEYS`, `CANVAS_LEAVE_KEYS`, `BUILDER_SETTINGS_OPEN_KEYS`, `HELP_KEY` |
| Which modifier reaches Select | Select is reached without leaving the live tool by holding a modifier. The package offers three and says what each costs on a canvas; which one is held is stored by the builder's own settings, and a game that already stored such a choice passes the key it stored under. | Done - `SELECT_HOLD_MODIFIERS`, `DEFAULT_SELECT_HOLD`, `selectHoldModifier`, `isSelectHoldKey`, with the row itself on the builder's settings and `builderSelectHold(state)` reading it |
| Which press drives the view | One table, read by the builder's own handlers and by its control list alike, so the list cannot describe a gesture the canvas does not answer to. There are twelve of them now, one for each of eleven 3D programs and the builder's own, and a person chooses between them on the builder's settings. A game supplies nothing: with nothing chosen the view answers to the builder's own table, which is the one it always answered to. | Done - `CAMERA_GESTURES`, `cameraGesture`, `pressMayClick`, over `js/navigation.js` and `builderNavigation(state)` |
| Which navigation the builder opens on | The scheme somebody gets before they have chosen one, which a driving game might want to be Unity's and a CAD-shaped tool Rhino's. It is where a person starts and not what they chose, so it is never written to the storage: the moment they set one of their own, theirs is read. A name no offered scheme carries is refused and the builder's own stands. | Done - `navigation: { default }`, over `setDefaultNavigationProgram` |
| Which navigation it offers | Which of the twelve schemes the `PROGRAM` row steps through, in the order wanted. A game that offers none gets the whole list. The builder's own is always first in it, whatever is offered, because a stored value that means nothing reads as that one and a list without it would have nothing to fall back to. | Done - `navigation: { schemes: [id] }`, over `navigationSchemes` and `builderOptionsFor` |
| A navigation of its own | A scheme a game writes itself, in the shape `js/navigation.js` declares: a press or a key for each camera control it offers, and a value for each style. It is offered beside the package's own and chosen the same way. | Done - `navigation: { add: scheme }` |
| The keys navigation may not take | The keys the game reads itself. No scheme takes one: where a program's key is one of them the control falls back to the builder's own key for it, and where that is taken too the control has no key and the control list says so. Read the other way round from the row above it, and for the same reason. | Done - `navigation: { reserve: [code] }`, over `resolveNavigation` and `reservedCommandKeys` |
| Whether a built world may be looked at | The builder's second state: the tools away, the panels away and a camera the person moves freely through what has been built. A game supplies nothing - the builder puts the button up on a canvas's own chrome and reads the key - and a game with its own way of leaving build mode calls none of it and sees no change. Nothing in explore writes the world. | Done - `builder.explore.enter()` / `.leave()` / `.toggle()` / `.on` / `.state`, `builder.state`, the `explored` event, and `js/explore.js` behind them. See [Explore](explore.md) |
| Which key switches to it | `V`, which is one of the three letters a canvas reads for nothing. A person may move it on the builder's settings; a game that needs it reserves it like any other key and the row steps clear. | Done - `EXPLORE_KEY`, `EXPLORE_KEY_POOL`, `stepExploreKey`, with the row itself on the builder's settings and `builderExploreKey(state)` reading it |
| Explore's own controls | A game that shows one help list for everything asks for explore's lines as it asks for build mode's, and places them in that list. Read off the same table the handlers read, so the list cannot describe a control explore does not answer to. | Done - `EXPLORE_CONTROLS`, `exploreHelpLines(key)`, `builder.explore.lines()` |
| The keys explore reads | Read the other way, as the row above does for build mode: which keys a game should keep out of the way of while a world is being looked at. | Done - `EXPLORE_KEYS`, and `exploreLimits(size)` for how far a world of a given width may be explored |
| Nothing for what a press means | Whether a press was a click or the start of an orbit, where on the ground it is pointing, which placement is under it, what to draw over the canvas, and what an undo puts back are all the package's. A game hands over the pointer's position and the canvas's rectangle, and reads back what they mean. | Done - `travelledPast`, `pointerDevice`, `pickGround`, `placementAt`, `objectRayAt`, `marqueeIndices`, `placementOutline`, `pushHistory` |
| Where a key somebody moved is stored | A person may move a tool's key. `toolForKey(code, keys)` reads a map of its own - `{ [id]: code }` - so a game that already stores such a map hands it over and the keys its people moved still choose the same tiles. | Done - `toolForKey(code, keys, built)` |
| Nothing for the list renderer | The package carries its own and draws every panel's rows with it: the editor, the picker, the builder's settings and the confirms. A game that wants to draw a list of its own the same way reaches `ListView`. | Done - `ListView`, `followPointers`, and `js/build-list.js` for what a press does to a cursor |
| Nothing for the element editor | The panel that lists a world's elements and moves their declared ranges is the package's whole. A game draws the rows it is handed and reads the keys; what a row is, what it reads, what one press moves it by and what a typed figure means at it are all the package's. | Done - `createEditorState`, `editorEntries`, `adjustEditorRange`, `applyTypedEditorKey` |
| The panel field kinds | The package carries its own two: a toggle, and a choice. They are the words the element registry declares a range's kind with, and so the words a world file carries, which is why a game may not change them. They were the game's and are `js/support/panel-fields.js` now; the game re-exports them so its own panels are unchanged. | Done - `TOGGLE_FIELD`, `CHOICE_FIELD` |
| The marks a stepped reading sits between | The two characters drawn either side of a value a press moves, which say the row is stepped rather than chosen. The package draws every panel in one pair; a game whose own panels are written in different characters passes its own at the mount, so the two read alike. | Done - `optionMarks: { left, right }`, over `OPTION_LEFT_MARK` and `OPTION_RIGHT_MARK` |
| The scale a height is read on | Whether the start point's height row is drawn in feet or in metres. Both are the package's, and either reads the one figure the file carries, which is feet: a height set in metres is kept in fractional feet underneath, so reading it back in metres does not drift a rounding at a time. | Done - `startRanges(unit)`, `startRowValues`, `startFromRows` |
| How far a gradient end may be drawn | How light or dark either end of a gradient may be taken, as a multiple of the colour a preset laid it down in. The package declares the one pair, which the panel steps a row between and the file reader holds a saved shade to. A game supplies nothing: a second pair would be a shade the panel refuses and the reader takes. | Done - `SHADE_RANGE` |
| The control reference | The builder writes its own rows, each from the table its handler reads rather than from a spelling of it, so the list cannot name an input a canvas does not answer to. A game that shows one help list for everything asks for the lines and places them in that list; hand over where the keys stand and a key somebody moved is a line that moves with it. A game's own controls stay the game's: nothing here knows what one says. | Done - `buildHelpLines(keys)`, `BUILD_HELP_ROWS`, `DEFAULT_BUILD_KEYS`, `HELP_HINT`, and the latch `createHelpState` / `applyHelpKey` / `expandHelp` |
| Whether that list opens expanded | It names keys, so it opens expanded on a machine that has keys - a canvas is a screen with nothing else on it to say what it answers to. A game that knows this machine is worked from the glass says so, and the list opens collapsed to the one line that brings it back, out of the way of the ground a finger is working. Read once, at the mount: a phone does not grow a keyboard halfway through. | Done - `controlsOpen`, over `createHelpState(expanded)` |
| Where the builder's markup goes | By default the package appends its ten blocks to the document's body, which is where the host's own page had them. A game that wants them inside one element passes it. The ids and the ARIA labels are the host's own, unchanged, so a page that styled or tested one of them by id still finds it. | Done - `container`, and `BUILDER_BLOCK_IDS` / `BUILDER_ELEMENT_IDS` for what it makes |
| The stylesheet | The package ships `css/builder.css`. A game links it and passes `stylesheet: false`, or passes nothing and lets the mount insert it - once, however many builders are mounted. Every colour, the typeface and the two figures the column and the dock are built on are custom properties standing at the value the host's sheet had, so a game puts its own on `:root` and the whole of the builder follows. | Done - `stylesheet`, `BUILDER_STYLESHEET`, and the `--build-*` properties |
| The window the builder listens on | The keyboard is read in the capture phase while any of the builder's three screens is up, and the press is stopped. That keeps it from every other object in its path, the window's own bubble listeners included - and from nothing else: **a game listening on this same window in the capture phase is reached anyway**, because stopping propagation does not stop a window's other capture listeners, whichever of the two was installed first. A game with such a listener - one that routes its own menu keys - asks `builder.keyboard` and returns while the answer is yes, and then reads there the one key it still wants over a canvas, a shutter say. A game mounting into a frame passes that frame's window. | Done - `win`, defaulting to the one the page is in, and `builder.keyboard` for the reading |
| The document it reads a press off | Two of the builder's surfaces stand open over a canvas until something dismisses them - the selection popup and the sculpt group's flyout menu - and a press anywhere off either shuts it, which is read on the document in the capture phase. **Only the press on the canvas itself is swallowed**: that one is the answer to the menu and not a stroke on the ground under it, so it goes no further. Every other press shuts the menu and then reaches whatever is under it, which still answers for itself - so a palette tile pressed to dismiss the menu makes its own tool live as well, and a page that tells a person every way out is free is wrong about that half. The tile's own corner wedge is excepted, being the toggle: shut here and opened again by the click behind it is the one press that looks like it did nothing. | Done - `listenForPointer`, over `closeDeselectPopup` and `closeSculptFlyout` |
| When the surfaces come off | A game taking a picture of its world wants the world with nothing over it, which is what the host's own photo mode is. The package asks rather than deciding. | Done - `hidden: () => boolean` |
| Whether the builder may open at all | A game with a run under way says no, and the builder's entry is not offered. The one answer, read by `open` and by nothing else, so a game's menu and its key cannot come to disagree. | Done - `mayOpen: () => boolean` |
| Which world the game is holding | What a build kept is kept under, and what the element editor's rows are of. A game that names none is answered with the canvas's own, which is what a game with one world at a time wants. | Done - `chosenEnvironment: () => id`, and `wantsStrip: () => boolean` |
| Whether the world it kept is the one being played | A game that lists worlds of its own - one a file brought, chosen on its own screen - lays that world itself, and the database is read a moment later: a build arriving then would take the editor out from under the world being played, with nothing to say so. The same answer governs what is kept, a world with a home of its own not wanting a second copy here with its models twice over. A game that says nothing gets the builder as it has always been: the world it kept is the world it puts back. | Done - `keepsWorld: () => boolean`, read by `restore()` and by every keep |
| What the air over a canvas goes back to | The builder thins the fog over a canvas, its four edges being what is being built, and puts the game's own back on the way out. A game whose world names conditions of its own puts those back instead. | Done - `fog`, and `restoreConditions` for a game with its own |

### Storage

| Row | What the game supplies | State |
| --- | --- | --- |
| The storage | Where the builder keeps what a person saved. The package reads and writes through what it is handed, so a game may pass the browser's own, its own, or none - and none simply means the rows read as their defaults and are not remembered. | Done - `storage`, defaulting to the browser's own where there is one |
| The storage keys | The names what a game's people chose is filed under. Each is the package's own by default and an option beside it, so a game that already stored one passes the name it used and what its people set is still read. There are four: the builder's own preferences, the fold of the tool column, the world a file brought, and the models and the kept world - the last two being an IndexedDB rather than a key, which is a database name, a version and two stores. | Done - `settingsKey`, `paletteKey`, `loadedWorldKey` and `store: { database, version, assets, worlds }`, over `BUILDER_SETTINGS_STORAGE_KEY`, `PALETTE_STORAGE_KEY`, `LOADED_WORLD_STORAGE_KEY` and `assetStoreNames` |
| Where the folded tools are remembered | Whether somebody folded the tool column away is kept for the next session, under a name the package owns. A game that already stored that choice under a name of its own passes that name, and what its people folded away stays folded. | Done - `PALETTE_STORAGE_KEY`, and the name is a parameter of `createPaletteState`, `readPaletteFolded` and `writePaletteFolded` |
| What a file brought, before the builder exists | The mount reads the world a file brought itself, and hands it back on `builder.session.loadedWorld`. A game whose own screens list that world has a problem of order: its list is built before it has a renderer to mount a builder with. It reads the same key itself, with `readLoadedWorld(storage, { key, formats })` from the runtime entry, and then **keeps no copy** - every reading after the mount is the mount's own, which is the one the builder keeps in step when a world is adopted. Read the key and the formats out of the one module that declares them, so the two readings cannot come to disagree. | Done - `readLoadedWorld`, `loadedWorldEntry` on `./environment` |
| The asset reader | How a loaded model reaches the builder. The package reads a file through `three`'s own loaders, one format at a time and only when a file of that format is first read; a glTF naming any address outside itself is refused before it is parsed and again while it is. A game with a pipeline of its own calls `keepModel` with what it read. | Done - `readModel`, `registerAsset`, `keepModel`, `forgetModel`, `hasAssetModel`, `assetModel`, `placedModel` |

### Tools

| Row | What the game supplies | State |
| --- | --- | --- |
| What a tool's section does | A tool says what each of its sections does as a verb, a kind and a subject - `Insert asset<runway>`, `Insert config<flight:start-point>`. A subject may carry a game's own name before a colon, which is how a tool a game adds is named in the same vocabulary as the builder's own. The package supplies the vocabulary; a game supplies the names it puts in it. | Done - `mode`, `modeIs`, `modeType`, `MODE_VERBS`, `MODE_KINDS` |
| The game's own tools | A game hands its own tool definitions to the mount and they stand on the palette beside the builder's own, on a key nothing else holds, with a row on the control reference and a row under `TOOL KEYS`. A tool is a list of cards and no code, or handlers handed one context object, or both. **The whole of it is [tools of your own](custom-tools.md).** | Done - `tools`, `defineTool`, `toolSet`, `ToolRefused`, `toolContext`, and `builder.tools.add` / `.remove` |
| A built-in left out | A game with no use for one of the builder's own tiles names it, and the palette, the keys, the control reference and the settings all lose it together. Never Select, the way out or SAVE / LOAD. A world that already holds what a left-out tool made still draws it and still saves it. | Done - `without`, over `TOOLS_ALWAYS` |
| The vehicle tile | It is a game's rather than the package's: a game that wants it asks for the ready-made definition, with its own id, words, key, mark and both subjects. A game that does not has no vehicle tile and still builds a world. | Done - `vehicleTool({ ... })`, `VEHICLE_TOOL_ID`, `VEHICLE_TOOL_MARK` |
| How its own things are drawn | What a game's tool places is drawn from its recipe like everything else. A game whose things should look different gives a function handed the placement that gives back the object to show, made with its own copy of the renderer. | Done - `draws` on a definition, `builder.tools.drawn`, and the `drawn` option of `drawWorld` |
| Navigation | How a canvas is flown around. The package ships the simulator's table unchanged as its default, and offers the ones a 3D program uses and the ones a game's own camera control uses. A game picks, or passes its own. | Not yet - Phase 16 |

### The art

| Row | What the game supplies | State |
| --- | --- | --- |
| Nothing | By D5 the package ships its own marks and card pictures under `assets/builder/`: thirty-nine files, a mark for every tool and nested brush, the two panels the sub-palettes cut their icons from, and a picture for every canvas the picker offers. The builder opens with its icons on a machine that has never seen the drawings they were cut from. | Done - `BUILDER_ART`, and [the tools page](tools.md) for what is in the folder |
| Where the art is served from | A game that keeps art of its own, or that serves the package's copy from somewhere other than beside its page, passes the folder once at the mount and every mark is read from there. The addresses are resolved against the page rather than against the stylesheet, so the folder is named in one place. A game loading the package from a CDN is the case this is for: the marks are beside the modules there, not beside its own page. | Done - `art`, defaulting to `BUILDER_ART` |

## How a page with no build step finds the package

By D9, a game whose page has no build step and no dependency - the simulator
is one - names the package in its import map on the same CDN it already takes
`three` from, at an exact version, with `package.json` naming the same version
so its tests run against what its page loads, and a test of its own holding
the two equal.

This is the game's own change, made in the game's own repository. It is
written here because it is the first thing such a game has to do, and because
the alternative - keeping a copy of the package inside the game - is the one
answer this port exists to remove.

**One entry for each subpath, and not one for the package.** An import map is
not the `exports` field. In Node a bare
`@isocialpractice/interactive-environment-builder/environment` resolves through
`exports`; in a browser it resolves through the import map, which knows nothing
about `exports`. A page with no build step therefore writes a line for the entry
and a line for every subpath it names - `/editor`, `/environment`, `/drawing`,
`/mount` - each at the same version. A subpath the map leaves out resolves in
the suite and is a 404 on the page: green tests, blank builder. The whole map is
written out in [switching a game over](migrating-a-host.md).

**And the stylesheet is a `<link>`, not an import.** `./css/builder.css` is on
the `exports` field for a game that bundles, and a page with no build step
links it from the same address at the same version. A game that serves the
package from a CDN passes `art` at the mount as well, so the marks are read from
beside the modules rather than from beside its own page.

### The sheet brings its own reset, and a game need not supply one

Every size in the sheet is the size of a box with its padding and its border
inside it, and every list in it has no indent of its own. That was true of the
page these rules were lifted out of because that page put
`* { margin: 0; padding: 0; box-sizing: border-box }` in force for its whole
document - and a sheet carried away from a page brings none of a page's own
rules with it. So the sheet's first rule puts the three in force for the
builder's eleven blocks, and for nothing else:

```css
#element-editor, #element-editor *,
#build-picker, #build-picker *,
... the other nine ... {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}
```

Two things follow for a game.

**A game needs no reset of its own, and one it has is untouched.** The rule
names the builder's blocks and reaches nothing outside them, so a game with no
reset gets a builder laid out as it was drawn, and a game with its own keeps it
everywhere else.

**A game's rule for a builder surface still wins.** The reset is written first
and at one id's worth of specificity, which every rule in the sheet after it
either matches or beats - the nine lists' own `margin`, the two panels' own
`padding` - and a game's rule for the same surface is read after the sheet it
links. A game that does want a surface laid out the other way writes
`box-sizing: content-box` on it, as it would anywhere else.

Without the rule, thirty of the sheet's rules give a box a size they were not
tuned to: the dock comes out its border wider than `--build-dock-width`, a tool
tile its padding and its border wider than `--build-tile`, the two panels 442px
across where they say 360, and the nine lists take a browser's own 40px indent.

## Using the parts rather than the one call

Three of the calls above are a wiring of smaller pieces, and a game that
already has its own wiring reaches the pieces instead. All of them are on the
package's own entry, and on the subpath the wiring is on:

| Instead of | A game may import |
| --- | --- |
| `drawWorld` | `Terrain` - the ground and the tile grid it is laid on; `Sky` - the colour of the hour and the sun walking it; `Weather` - the deck, the rain and the strikes; and the modules under them: the object mesh, the normals, the ground colour, the world record, the model loader and the water. On `/drawing`. |
| `drawWorld`, where the three already exist | `drawnWorld({ terrain, sky, weather })` - the same handle, around three a game already made, with nothing built, nothing drawn and nothing given back on `dispose`. This is how a game that draws its own world mounts the builder over it. On `/drawing`. |
| `mountBuilder` | `PanelView` and the rows every panel that edits declared ranges is drawn from, and the store a kept world and a kept model library are read back through. A game's own settings panel is drawn with the same rows the builder's is. On `/mount`. |
| The runtime entry's readers | `readLoadedWorld` and `writeLoadedWorld`, for the world a game keeps in the browser under a key of its own. On `/environment`. |
| A world built by the package | The support layer the runtime rests on: the noise a height is shaped from, the tile grid it is laid in, the clock behind the light, the weather as arithmetic, the compass frame every bearing goes through and the scales a height is read on. A game laying its own ground a tile at a time reads all six. On `/environment`. |
| A panel of the game's own | The field kinds, the entry kinds, the marks and the readings a screen of options is walked with, in `js/support/panel-fields.js`. On `/editor`. |
| A list of the game's own | `ListView`, `followPointers`, `listPointerPoint` and `forgetPointer`, for a game whose own screens are lists of rows. On `/mount`. |

Every one of them was published in Phase 20, when the switch was rehearsed on a
copy of the game this package was lifted out of. The rehearsal is what found
them: the drawing had said since Phase 13 that each of its three was a game's
own to reach, the port map said a game deletes its copies of them, and no entry
gave a game the names to reach them by. A game that lays ground tiles under
whatever it moves, draws a sky of its own, reads its own models or draws its own
settings panel needs them by name, and so does its published API.

`drawnWorld` came from the same rehearsal and is the sharpest case of it. Having
the three by name is not enough to mount the builder over them, because the
builder asks for the handle: a game with its own ground, sky and weather could
reach all three and still had to build a second set, or write the handle's four
members out by hand against no shape this page named. That is what the stage
that mounts the builder ran into on the first line it wrote.

## What the package never asks for

- **A flight model, a vehicle physics, or a controller.** The builder places
  what a game moves; it never moves it.
- **A game loop.** The package draws when it is asked to.
- **A build step.** Both entries are plain ES modules.
- **A network.** Nothing in the package reaches one.
