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

**Not yet - Phase 14.** A game mounts the builder with one call. Everything
below is an option on it, and every option that has a sensible default has
one, so the smallest game that can open the builder passes almost nothing.

```js
import { mountBuilder } from '@isocialpractice/interactive-environment-builder';
```

## The rows

### The renderer

| Row | What the game supplies | State |
| --- | --- | --- |
| `three` | The package names `three` as a peer dependency and imports it; the game installs it, or resolves it in a page's import map. The package pins no version of its own. | Not yet - Phase 13 |
| The renderer and the scene | A game already has both. The package draws an environment into them rather than making its own. | Not yet - Phase 13 |
| The canvas element | The element the renderer draws on, so the builder's own overlay can be sized and stacked against it. | Not yet - Phase 14 |

### Vehicles

| Row | What the game supplies | State |
| --- | --- | --- |
| The vehicle registry | Every kind the game's players use, each with an id, a name, a picture, the footprint it needs and the panel fields it shows. The builder asks the registry and never knows what a plane, a car or a horse is. A game that registers nothing still builds a world; it is the vehicle tools that go quiet. | Not yet - Phase 8 |
| The file's vehicle field | The world file keeps its field and carries whichever id the game registered. A game reading a world built by another game sees an id it does not know, keeps it, and writes it back untouched. | Not yet - Phase 8 |
| Whether a loaded model is one | A model a player loads may be offered as a vehicle, and it names the registered kind it travels like, in the file's `fliesLike`. Until the registry arrives, any id is carried as it was written. | Part done - `readAsset({ isVehicleId })`, `offeredVehicles({ vehicleIds })` |
| The kind a loaded model is offered as | Which registered kind a model loaded as a vehicle is first offered as travelling like. A game that registered none offers it as none. | Part done - `assetDraft(fields, { defaultVehicleId })` |
| How much room one needs over the ground | A vehicle's own clearance, which is what says whether a roof is something it can rest on. The footprint and the clearance are two of the things a registered kind carries. | Not yet - Phase 8 |

By D2 this is the one change that makes a driving, RPG, adventure or first
person game possible at all: the simulator's "Insert Plane" becomes "insert
whatever this game's players travel in".

### The format

| Row | What the game supplies | State |
| --- | --- | --- |
| The format name | The name written into a world file's `format`, as the `format` option of `environmentDocument`. Defaults to the package's own. | Done - `ENVIRONMENT_FORMAT` |
| The file suffix | The suffix a saved world is offered under, as the `suffix` option of `environmentFileName`. Defaults to the package's own. | Done - `ENVIRONMENT_FILE_SUFFIX` |
| The names it reads back | The package reads its own name and the simulator's older one, so no world already saved is refused. A game may add names of its own, as the `formats` option of `readEnvironmentDocument`. | Done - `READABLE_FORMATS`, `readsFormat` |
| What the save dialogue calls it | The description the browser's own save dialogue shows beside the file type. Defaults to a name that is no game's. | Done - `saveEnvironmentText({ description })` |
| The vehicle a world names | The world file's `plane` field is carried as an id the game's own, and the game says whether it has one by that name. Until the registry arrives it is carried untouched. | Part done - Phase 8 completes it |
| A game's own data | By D10 the file gains one optional `host` part, on a world and on a placed thing, where a game keeps what its own tools make. A builder that does not know the name keeps the data and writes it back untouched, and nothing in it is ever run. | Not yet - Phase 17 |

### The world

| Row | What the game supplies | State |
| --- | --- | --- |
| The tile reach | How far from the player the world is drawn. The package holds the tile grid; the reach is the game's, because it is a view distance rather than a fact about the world. | Not yet - Phase 10 |
| Nothing for the sea level | Where the sea rests is the world's own, named as one of its five conditions and applied to the water drawn over the whole world. A game that sets one of its own sets it on the world. The clearance a vehicle needs over the ground is the registry's, and is in **Vehicles** above. | Done - `SEA_RANGE`, `withSeaLevel` |
| The settings a world outranks | Five conditions - the hour, whether the day turns, the weather, the fog and the sea - each named by a world or left to the game. The package says what each may be and reads them back; which of the game's own settings each outranks, and how a row of its own is locked while it does, is the game's. | Done - `WORLD_CONDITIONS`, `playedDay`, `playedFog`, `playedWeather` |
| The two rows a start point holds | A world with a start point sets the heading and the height a game opens at. The package names the two rows it holds and the note they are held under; the game's own screen is what holds them. | Done - `HELD_START_FIELDS`, `HELD_START_NOTE`, `startAltitudeFeet` |
| Whether the builder may open | The game's own answer. A game with a run in progress says no, and the builder's entry is not offered. | Not yet - Phase 11 |

### The screen

| Row | What the game supplies | State |
| --- | --- | --- |
| The keys it has taken | Which keys the game answers already, so the builder's tool keys are assigned around them rather than over them. | Not yet - Phase 9 |
| The keys the builder reserves | Read the other way: the package says which keys it wants while a canvas is open, so a game can keep out of their way. | Not yet - Phase 9 |
| The list renderer | The package carries its own: the editor, the picker, the builder's settings and the confirms all draw their rows through one list. A game that has one of its own may pass it, so its panels and the builder's read alike. | Not yet - Phase 12 |
| Nothing for the element editor | The panel that lists a world's elements and moves their declared ranges is the package's whole. A game draws the rows it is handed and reads the keys; what a row is, what it reads, what one press moves it by and what a typed figure means at it are all the package's. | Done - `createEditorState`, `editorEntries`, `adjustEditorRange`, `applyTypedEditorKey` |
| The panel field kinds | The package carries its own two: a toggle, and a choice. They are the words the element registry declares a range's kind with, and so the words a world file carries, which is why a game may not change them. They were the game's and are `js/support/panel-fields.js` now; the game re-exports them so its own panels are unchanged. | Done - `TOGGLE_FIELD`, `CHOICE_FIELD` |
| The marks a stepped reading sits between | The two characters drawn either side of a value a press moves, which say the row is stepped rather than chosen. The package draws every panel in one pair; a game whose own panels are written in different characters passes its own at the mount, so the two read alike. | Part done - `OPTION_LEFT_MARK`, `OPTION_RIGHT_MARK`; the mount takes them in Phase 14 |
| The scale a height is read on | Whether the start point's height row is drawn in feet or in metres. Both are the package's, and either reads the one figure the file carries, which is feet: a height set in metres is kept in fractional feet underneath, so reading it back in metres does not drift a rounding at a time. | Done - `startRanges(unit)`, `startRowValues`, `startFromRows` |
| How far a gradient end may be drawn | How light or dark either end of a gradient may be taken, as a multiple of the colour a preset laid it down in. The package declares the one pair, which the panel steps a row between and the file reader holds a saved shade to. A game supplies nothing: a second pair would be a shade the panel refuses and the reader takes. | Done - `SHADE_RANGE` |
| The control reference | The builder writes its own rows. A game that shows one help list for everything may ask the package for its rows and place them in that list. | Not yet - Phase 12 |
| Where the builder's markup goes | By default the package appends its ten blocks to the document's body. A game that wants them inside one element passes it. | Not yet - Phase 14 |
| The stylesheet | The package ships `css/builder.css`. A game links it, or passes nothing and lets the mount insert it. | Not yet - Phase 14 |

### Storage

| Row | What the game supplies | State |
| --- | --- | --- |
| The storage | Where the builder keeps what a player saved. The package reads and writes through what it is handed, so a game may pass the browser's own, its own, or none. | Not yet - Phase 12 |
| The storage keys | The names the kept world and the kept models are held under. A game that already has saved worlds passes the keys it used, so what its players saved is still read. | Not yet - Phase 12 |
| The asset reader | How a loaded model reaches the builder. The package reads a file through `three`'s loaders by default; a game with a pipeline of its own passes it. | Not yet - Phase 13 |

### Tools

| Row | What the game supplies | State |
| --- | --- | --- |
| What a tool's section does | A tool says what each of its sections does as a verb, a kind and a subject - `Insert asset<runway>`, `Insert config<flight:start-point>`. A subject may carry a game's own name before a colon, which is how a tool a game adds is named in the same vocabulary as the builder's own. The package supplies the vocabulary; a game supplies the names it puts in it. | Done - `mode`, `modeIs`, `modeType`, `MODE_VERBS`, `MODE_KINDS` |
| The game's own tools | By D10 and Phase 17, a game registers a tool of its own the way the simulator has "Insert Plane": its id, its mark, its key, the dock it shows, and what a press on the ground does. The tool list stops being closed. | Not yet - Phase 17 |
| Navigation | How a canvas is flown around. The package ships the simulator's table unchanged as its default, and offers the ones a 3D program uses and the ones a game's own camera control uses. A game picks, or passes its own. | Not yet - Phase 16 |

### The art

| Row | What the game supplies | State |
| --- | --- | --- |
| Nothing | By D5 the package ships its own marks and card pictures under `assets/builder/`, so the builder opens with its icons on a machine that has never seen the drawings they were cut from. A game may point the package at art of its own. | Not yet - Phase 15 |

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

## What the package never asks for

- **A flight model, a vehicle physics, or a controller.** The builder places
  what a game moves; it never moves it.
- **A game loop.** The package draws when it is asked to.
- **A build step.** Both entries are plain ES modules.
- **A network.** Nothing in the package reaches one.
