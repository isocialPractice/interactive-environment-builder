# The boundary

This package is being lifted out of a flight simulator that has an interactive
build mode in it. The simulator keeps flying; the builder becomes this
repository, and the simulator imports it back. This page is the line between
the two, module by module, method by method, and rule by rule, written before
any code was copied so that every later step is mechanical.

Two readers want it. Anyone porting a file needs to know which side it lands
on, which layer it lands in, and what it may import when it gets there. Anyone
writing a game on top of the package needs to know what the package will never
do for them, which is the same list read from the other end: see
[the host contract](host.md).

## How this page was derived

Every figure here was read off the source, not estimated:

- the import graph of all 98 modules, built by walking every `import` and
  `export ... from` in the simulator's `js/`;
- the bindings the simulator's `main.js` imports from each of those modules,
  matched against the body of each of its methods, 241 of them when this page was
  written and 243 today;
- every rule in the page's stylesheet, tokenized with comments and strings
  skipped, so a brace inside a comment never reads as a rule.

Where a judgement was needed rather than a count, the row says so. Where the
count disagreed with the first reading of this port, the row says that too,
and [What the source said that the plan did not](#what-the-source-said-that-the-plan-did-not)
collects those.

## The rule

> What exists only to build a world, or only to draw a built one, is the
> package's. What the game also needs is split, and the shared part goes to
> the package. What only the game needs stays.

A package module may never import a host module. Where it needs something a
host module holds, one of three things happens, and the table says which:

| | What it means |
| --- | --- |
| **The module goes** | The package owns it outright. |
| **The module splits** | The shared part is copied into the package, usually under `js/support/`, and the host re-exports it so nothing on the host's side changes name. |
| **It becomes a host option** | The package asks for it when a host mounts the builder, and never imports it. [The host contract](host.md) holds the list. |

### And nothing that arrives is named for flight

A game built on this package may be a driving game, an RPG, an adventure or a
first person game, so a name that only a flight simulator would use does not
survive the copy. Two things are exempt, and only two:

- **Anything a world file carries**: an element's id, the keys its
  configuration is written under, the name of a field in the document. Changing
  one of those refuses a file somebody already saved, which is the one outcome
  this port may not have. The strip is the case that matters: its id is still
  `runway`, and its label, its code and its comments are a strip's. Note 17
  below lists the rest, and the world's own `plane` field is among them.

`test/vehicles.test.js` holds this rule as a count: how many times each module
under `js/` says one of those words, with a reason beside each number, so a word
that creeps in makes a number go up rather than passing unread. Twenty-two of
the thirty-two modules say none of them. What the same file holds as the rule
proper is that no module under `js/` **imports** anything named for flight,
which is what cut 3 was.
- **The format name the host wrote**, which the reader still accepts by name.

`port-map.json` carries a `renames` table: every name that changed, against the
name the source had. A phase bringing a module that reads one of them - the
drawing reads a field's strips, the start point reads what a strip is - looks
there rather than guessing.

## The package's layers

The package's own `js/` is five layers. Each may import itself and the layers
above it in this table, and nothing else. `tools/check-boundary.mjs` holds the
table and `npm test` runs it.

| Layer | May import | What is in it |
| --- | --- | --- |
| `support` | `support` | The primitives copied out of the host's shared modules: the terrain noise, the bearings, the two scales a height is read on, the tile grid, the day cycle, the precipitation vocabulary, the panel field vocabulary, the format's name and the version. |
| `environment` | `support`, `environment` | The runtime: the elements, the presets, the footprints, the placements, and the file the builder writes and a game reads. |
| `build` | `support`, `environment`, `build` | The builder itself, with no pointer, no key event and no document in it. |
| `draw` | `support`, `environment`, `draw` | What turns an environment into a scene. One of the two layers that may name `three`, which the host supplies. |
| `view` | all of the above | The layer a host mounts: the handlers, the markup, the styles and the browser's own storage. |

The port's destinations are flat, as the phases of the plan write them, so the
layer a module is in cannot always be read off its path. Three folders are a
layer outright:

| Folder | Layer |
| --- | --- |
| `js/support/` | `support` |
| `js/environment/` | `environment` |
| `js/view/` | `view` |

Every other module sits directly under `js/`, and its layer is named in
`FLAT_LAYERS` in `tools/check-boundary.mjs`. Each one the port is listed to
bring is already in that table, so a phase that copies a module finds its layer
decided rather than deciding it under time pressure. **A module that arrives
unlisted fails the check** until somebody says which layer it is in and writes
that here, which is the behaviour this phase wanted: the boundary cannot drift
quietly.

`js/index.js` is outside the layers. It is the builder's entry: a host imports
it, and it reaches whatever it has to to answer them. Nothing inside the package
may import it back.

`js/entry-parts.js` is outside them for the same reason, being the other half of
that one entry. The entry is split in two because `three` is an optional peer
and the package ships no copy of it: `js/index.js` is three lines - the star
over `js/entry-parts.js`, `drawWorld`, and the mount - and those three lines are
the only ones in the package outside the `draw` and `view` layers that reach a
renderer. Everything else the entry carries is in `js/entry-parts.js`, which
loads where nothing is installed, so `npm test` runs on a bare checkout while a
host still opens the builder with one import. It is the same split
`js/view/mount.js` makes over `js/view/builder.js`, one layer up.

Four rules hold besides the layers, and the check enforces all five:

1. **Every module is in a layer**, or is one of the entry's two halves.
2. **No path leaves the package.** No `../..` out of `js/`, and no bare
   specifier except `three` and `three/addons/...`, which only the `draw` and
   `view` layers may name.
3. **No cycles.** Not inside a layer and not across them. The simulator has two
   today and both are named below.
4. **Nothing is exported that is not there.** Every path in `exports` is a file
   on disk, which `test/entry.test.js` holds.

## Every module the builder reaches

All 98 modules of the simulator's `js/`, including the ones the builder never
touches, so that a module missing from this table is a module added since it
was written rather than one nobody classified. Of the 98: **55 are the
package's**, **7 split**, and **36 are the game's**. Six of them moved from
split to whole in Phase 13, read against the import graph rather than against
this plan's first pass: see [reading 29](#what-the-source-said-that-the-plan-did-not).

| `js/` module | Side | Where it lands | Why |
| --- | --- | --- | --- |
| `asset-fit.js` | The package's | `js/asset-fit.js` | Whether a loaded model fits a role. D2 turns its 'can be a plane' into the registry's question. |
| `asset-loader.js` | The package's | `js/asset-loader.js` | D8. Reads a model into a scene, through `three`'s own loaders. |
| `day-night.js` | The package's | `js/support/day-cycle.js` | The clock `js/world-conditions.js` reads, and the light and the sun `js/sky.js` places. Whole: see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `asset-store.js` | The package's | `js/view/store.js` | D8. IndexedDB for the models and the kept world. The database and store names become a host option. |
| `build-camera.js` | The package's | `js/build-camera.js` | A canvas's camera and the gestures that move it. No flight in it, and the one thing it took from the game - how far the game draws its world - is a host option rather than an import. From Phase 16 it also carries the arithmetic the programs' own schemes need - a look, a fly, a roll, an aim, a dolly and a frame of the whole canvas - and reads which press drives which of them from `js/navigation.js`. See readings [21](#what-the-source-said-that-the-plan-did-not) and [38](#what-the-source-said-that-the-plan-did-not). |
| `build-clipboard.js` | The package's | `js/build-clipboard.js` | Copy and paste of placements. |
| `build-history.js` | The package's | `js/build-history.js` | The session's undo and redo. |
| `build-mode.js` | The package's | `js/build-mode.js` | The build session itself: the draft, the selection, the tool in hand. |
| `build-overlay.js` | The package's | `js/build-overlay.js` | What the outline over the ground is, as geometry rather than as drawing. |
| `build-palette.js` | The package's | `js/build-palette.js` | Which tiles the palette shows and which is live. |
| `build-panel.js` | The package's | `js/build-panel.js` | What the dock shows for the tool or the edit in hand. |
| `build-picker.js` | The package's | `js/build-picker.js` | The cards a canvas is chosen from. |
| `build-picking.js` | The package's | `js/build-picking.js` | The ray and what it hits. Pure, no renderer. |
| `build-select.js` | The package's | `js/build-select.js` | What a selection is and what it covers. |
| `build-tools.js` | The package's | `js/build-tools.js` | The built-in tools, declared. Every reader of one takes the list it looks in, so a mount answers about its own tools. |
| `custom-tools.js` | Written new here | `js/custom-tools.js` | How a game makes a tool of its own: one definition checked and frozen, and a mount's whole list built from the built-ins it left in and the tools it defined. |
| `builder-settings.js` | The package's | `js/builder-settings.js` | The builder's own settings. Cut 1 and Cut 2 below free it of the host's. |
| `element-editor.js` | The package's | `js/element-editor.js` | A world's elements and their ranges. |
| `environment-file.js` | The package's | `js/environment-file.js` | The format: read and written. D3 gives it a name of its own and keeps the old one readable. |
| `host-data.js` | Written new here | `js/host-data.js` | The part of a world file a game's own tool keeps what it makes in, under a name the game chose (D10). The runtime reads it without the builder. |
| `environment-io.js` | The package's | `js/environment-io.js` | Reaches the browser's file pickers, so it is the view layer and not the runtime's, though its path sits beside it: a game that only reads worlds must not be able to open a file dialogue through the runtime entry. |
| `view/host-tools.js` | Written new here | `js/view/host-tools.js` | The half of a game's own tool context that reaches the screen, and the calls the pointer, the keys and the overlay make into its handlers. |
| `environment/elements.js` | The package's | `js/environment/elements.js` | The elements a world is made of. |
| `environment/erase.js` | The package's | `js/environment/erase.js` | What an erasure takes out. |
| `environment/footprinted.js` | The package's | `js/environment/footprinted.js` | An element with a footprint under it. |
| `environment/footprints.js` | The package's | `js/environment/footprints.js` | The footprints themselves. |
| `environment/presets.js` | The package's | `js/environment/presets.js` | The worlds a canvas starts from. |
| `environment/sculpt.js` | The package's | `js/environment/sculpt.js` | The ground as the sculpt tools change it. |
| `extrude.js` | The package's | `js/extrude.js` | The extrude tool. |
| `ground-material.js` | The package's | `js/ground-material.js` | D8. The ground's colour held to what a colour can be. Pure. |
| `gumball.js` | The package's | `js/gumball.js` | The handle a placement is moved and turned by. |
| `host-tools.js` | Written new here | `js/host-tools.js` | What a tool a game wrote itself is handed: the one undo step, the reads, the four changes only a step allows, and the catch that puts a tool away when its own code throws. |
| `lasso.js` | The package's | `js/lasso.js` | The region tools. |
| `loaded-world.js` | The package's | `js/loaded-world.js` | The one world the browser keeps. Pure: the storage is handed in. |
| `mode-types.js` | The package's | `js/mode-types.js` | What a tool's section does, as a verb, a kind and a subject. Already carries a host's own names. |
| `mount-options.js` | Written new here | `js/mount-options.js` | Every option the mount takes, as a list, and which of a host's own are not on it. Written in Phase 20: an option the mount does not take is read by nothing and defaulted over in silence, and for a storage name that is every world a person kept, read back from somewhere else. |
| `mountains.js` | The package's | `js/support/mountains.js` | One export, `mountainCount`, and one importer, `js/environment/elements.js`. The whole module goes. |
| `object-mesh.js` | The package's | `js/object-mesh.js` | D8. Turns what stands on the ground into meshes. |
| `objects.js` | The package's | `js/objects.js` | What stands on the ground. |
| `outliner.js` | The package's | `js/outliner.js` | A placement's name, and whether it is hidden or locked. |
| `panel-view.js` | The package's | `js/view/panel-view.js` | D8. The dock's own renderer, and nothing else draws through it. 44 references to the document, so it is the view layer. |
| `prefabs.js` | The package's | `js/prefabs.js` | The shapes a city is assembled from. Its three segment counts carry `PART` here, because the field a world is drawn on declares a `DEFAULT_SEGMENTS` of its own and one entry re-exports both. |
| `properties-panel.js` | The package's | `js/properties-panel.js` | The rows a panel is built from. Cut 1 freed it of the host's settings. Its `SHADE_RANGE` is `js/support/panel-fields.js`'s, because the file reader holds a saved shade to the same bounds, and is re-exported from here. |
| `roads.js` | The package's | `js/roads.js` | Roads. |
| `sculpt.js` | The package's | `js/sculpt-tools.js` | The sculpt tools' own vocabulary. Renamed, so it is not mistaken for `js/environment/sculpt.js`, which is the ground it sculpts. |
| `shapes.js` | The package's | `js/shapes.js` | The region shapes a tool draws. |
| `sky.js` | The package's | `js/sky.js` | D8. The colour of the hour, the fog, the sun walking its arc and the fill under it. Whole: see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `start-point.js` | The package's | `js/start-point.js` | Where a world is entered from. It does not import `planes.js`, whatever cut 3 said: see note 15. |
| `starter-worlds.js` | The package's | `js/starter-worlds.js` | The worlds shipped as a starting point. |
| `templates.js` | The package's | `js/templates.js` | The strip and station templates. Every template id and every member `role` is untouched: a placed group carries both into a world file. |
| `terrain-math.js` | The package's | `js/support/terrain-math.js` | The noise the ground is drawn from. Four package modules read it; pilot-matter's own copy re-exports it afterwards. |
| `terrain.js` | The package's | `js/terrain.js` | D8. The ground, as the mesh side of an assembled environment, laid on the tile grid. Whole: a game drives the streaming by calling `focusOn`, which is a call and not code it keeps. See [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `terrain-normals.js` | The package's | `js/terrain-normals.js` | D8. Normals over part of a mesh. Pure. |
| `typed-value.js` | The package's | `js/typed-value.js` | A figure being typed into a field. |
| `vehicle-tool.js` | Written new here | `js/vehicle-tool.js` | The vehicle tile, made again out of nothing but the parts a host has. Until Phase 17 it was one row of the tool table, with a game's own words on it. |
| `water.js` | The package's | `js/water.js` | D8. The wave a surface rides on. Pure. |
| `weather-math.js` | The package's | `js/support/precipitation.js` | The three conditions a world may be played in, and the arithmetic of the deck, the rain and the strikes. Whole: see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `weather.js` | The package's | `js/weather.js` | D8. The deck, the rain, the strikes and the body the light comes from, drawn. Whole: see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `world-conditions.js` | The package's | `js/world-conditions.js` | The time of day and the weather a world carries. |
| `world-record.js` | The package's | `js/world-record.js` | D8. The record a drawn world is compared against. Pure. |
| `world-tiles.js` | The package's | `js/support/tiles.js` | The arithmetic of the endless grid a world is laid on. `js/terrain.js` needs all thirteen of its exports, so the module goes whole and the simulator keeps `TILE_REACH` as a re-export. |
| `config.js` | Split | `js/support/panel-fields.js` | Only `TOGGLE_FIELD` and `CHOICE_FIELD`. The flight configuration stays. |
| `controls-help.js` | Split | `js/build-help.js` | It imports six builder modules today. The builder's own rows go; the flight's stay. |
| `key-bindings.js` | Split | `js/support/keys.js` | Only `keyLabel`. The flight's bindings stay. |
| `main.js` | Split | `js/view/` | 151 of its 243 methods move whole and 41 split. The table below names every one. |
| `menu.js` | Split | `js/build-list.js, js/view/list-view.js` | The list the editor, the picker, the builder settings and the confirms all draw their rows through. The start menu's and the pause menu's own entries stay. |
| `settings.js` | Split | `js/support/panel-fields.js` | Only the option and entry primitives: `OPTION_ENTRY`, `TOGGLE_ENTRY`, `BACK_ENTRY`, `optionEntryText`, `optionValueLabel`, `cycleOptionValue`, `isOptionValue`, the two option marks. The two marks came in Phase 6 with the panel that reads them, and the other seven in Phase 12 with `js/builder-settings.js`, the one thing that reads them - with the two box marks `optionEntryText` writes, and two readings the source kept private: `settingsOption` is `screenOption` and `isRangeOption` is `isSpanOption`. `ACTION_ENTRY` is here too and was nobody's: see [reading 26](#what-the-source-said-that-the-plan-did-not). The game's settings screen stays. |
| `units.js` | Split | `js/support/units.js` | Seven names: the bearing pair, `headingToYaw`, the two altitude conversions, `altitudeUnit` and `METERS_PER_FOOT`. The speeds, the throttle and the HUD units stay. |
| `aircraft.js` | pilot-matter's | - | Flight. |
| `api/contract.js` | pilot-matter's | - | pilot-matter's own API. |
| `api/index.js` | pilot-matter's | - | pilot-matter's own API. Re-exports the runtime entry afterwards, by D1, so not one published name changes. |
| `api/matter.js` | pilot-matter's | - | pilot-matter's own API. |
| `api/pilot.js` | pilot-matter's | - | pilot-matter's own API. |
| `attitude.js` | pilot-matter's | - | An instrument. |
| `audio.js` | pilot-matter's | - | The engine and the wind. |
| `best-times.js` | pilot-matter's | - | A flight record. |
| `camera-math.js` | pilot-matter's | - | The chase camera's arithmetic. No package module reads it. |
| `camera.js` | pilot-matter's | - | The chase camera. |
| `control-settings.js` | pilot-matter's | - | The flight's controls. |
| `corridor.js` | pilot-matter's | - | A canyon run. |
| `crash.js` | pilot-matter's | - | Flight. |
| `flight-model.js` | pilot-matter's | - | Flight. |
| `flight-state.js` | pilot-matter's | - | Flight. |
| `game-modes.js` | pilot-matter's | - | The game. |
| `guidance.js` | pilot-matter's | - | An approach. |
| `hud-visibility.js` | pilot-matter's | - | The HUD. |
| `hud.js` | pilot-matter's | - | The HUD. |
| `input-map.js` | pilot-matter's | - | The flight's axes. |
| `landing-score.js` | pilot-matter's | - | Flight. |
| `loading.js` | pilot-matter's | - | The page's loading screen. |
| `marker.js` | pilot-matter's | - | A rescue marker a game mode places, not a world. Weighed for the drawing layer and refused: no world file places one. |
| `minimap.js` | pilot-matter's | - | An instrument. |
| `pattern.js` | pilot-matter's | - | A circuit. |
| `pause.js` | pilot-matter's | - | The game's pause. |
| `photo.js` | pilot-matter's | - | The photo mode. |
| `planes.js` | pilot-matter's | - | Flight. D2 replaced the five package imports of it with the vehicle registry in Phase 8; what the simulator keeps it for is its flight model and its chase camera. |
| `reserved-keys.js` | pilot-matter's | - | Which keys the game has taken. It imports `build-mode.js` today; afterwards it asks the package which keys the builder reserves. |
| `rings.js` | pilot-matter's | - | The loops a course is flown through. |
| `survey.js` | pilot-matter's | - | A survey run. |
| `tilt-controls.js` | pilot-matter's | - | The flight's controls. |
| `title-screen.js` | pilot-matter's | - | The game's title screen. |
| `touch-controls.js` | pilot-matter's | - | The flight's controls. |
| `walls.js` | pilot-matter's | - | Not a built world's walls: the posts and the beam a canyon run is flown between, which `js/corridor.js` lays out. Read as the package's when this plan was written; it is flight's. |
| `world-edge.js` | pilot-matter's | - | Flight. |

Besides these, two things arrive that are not modules of the simulator's `js/`:
`index.html`'s builder markup, which becomes `js/view/markup.js`, and its
builder styles, which become `css/builder.css`. Both are in
[The page](#the-page-markup-and-styles) below. Five modules are written new
rather than ported.

| Module | Layer | Why there is no original |
| --- | --- | --- |
| `js/vehicles.js` | `environment` | The registry D2 put in place of `planes.js` in Phase 8. Not a line of the five aeroplanes came across, only the shape of the questions the builder asked them. |
| `js/navigation.js` | `build` | Which press moves the view, written in Phase 16. The simulator has one fixed table of four presses, inside `js/build-camera.js`, and this is twelve tables: one for each of eleven 3D programs the builder follows and the simulator's own, which is the `builder` scheme and is that table unchanged. There is no module of it to copy, only a constant to generalise. See [reading 38](#what-the-source-said-that-the-plan-did-not). |
| `js/explore.js` | `build` | The builder's second state, written in Phase 18: the world as built, the tools away, and a camera moved freely through it. The simulator leaves build mode into a cockpit, so what it has in place of this is flight - which is the one thing this package may not grow. There is no module to copy, only the camera's clamps to read back off the state so one set of gestures serves both states. See [reading 43](#what-the-source-said-that-the-plan-did-not). |
| `js/view/explore.js` | `view` | And that state on the screen, also Phase 18: the button, the surfaces stood down, and what a press, the wheel and a key mean while explore has the canvas. Written new for the same reason, and the one module of the view layer that writes nothing into the world. |
| `js/world-view.js` | `draw` | The one call that draws a world, written in Phase 13. The simulator does this wiring inside its own `main.js` - the sky, the weather and the ground built in order and handed each other's readings every frame - so there is no module of it to copy. What moved into it is the half of `applyWorldDay` the method table marks as moving, which is the one piece of that wiring with a decision in it. |
| `js/drawn-world.js` | `draw` | The handle that call hands back, on its own, split out in Phase 20. It names none of the three, so a game that already draws a world of its own gets the same handle around the three it already made - which is what the builder asks for, `BUILDER_NEEDS` naming a `world` and not a ground, a sky and a weather. Split for the reason `js/view/mount.js` is: the file that names the renderer is the small one, so everything else can be driven with nothing installed. |

## The two cycles, and the three cuts

The import graph has two cycles in it today. One crosses the boundary, and it
is the reason this phase exists:

```text
environment-file.js -> element-editor.js -> properties-panel.js
                    -> settings.js -> starter-worlds.js -> environment-file.js
```

`properties-panel.js` and `starter-worlds.js` are the package's;
`settings.js` is the game's. The cycle runs out of the package into the game
and back again, so neither side can be lifted out while it stands.

```text
key-bindings.js -> reserved-keys.js -> controls-help.js -> key-bindings.js
```

This one is wholly the game's, but `builder-settings.js` imports
`key-bindings.js`, and both `reserved-keys.js` and `controls-help.js` import
`build-mode.js`. A package that imported `key-bindings.js` would be inside it.

Three cuts break both, and every one of them is the package's own work rather
than an edit to the game:

| Cut | What it does | Which phase |
| --- | --- | --- |
| **1** | `js/properties-panel.js` and `js/builder-settings.js` stop importing the game's `settings.js` and `config.js`. The option and entry primitives and the two field kinds become `js/support/panel-fields.js`. | **Cut, in Phase 6 and Phase 12.** The panel's share - the two marks and the two field kinds - came with the panel; the option vocabulary came with the one screen that reads it. Neither module names a host's now |
| **2** | `js/builder-settings.js` stops importing `key-bindings.js`. It wants `keyLabel` and nothing else, which becomes `js/support/keys.js`. | **Cut, in Phase 12.** `keyLabel` and the table it reads out of, which the source kept private and this package exports: a game passing keys of its own reads the same table the builder's rows are drawn from |
| **3** | Five package modules stop importing `planes.js`. The vehicle registry of D2 takes its place, and the file keeps its field, carrying whichever id the host registered. | **Cut, in Phase 8.** `js/vehicles.js` is the registry; the three modules that held the answer as a stand-in ask it or the package's own shape check, and `js/build-panel.js`, the last of the five, reads its cards off `vehicleCards` and its `FLIES LIKE` row off `vehicleIds`, which closed the cut in Phase 12. `js/start-point.js` was never one of the five - see note 15 - and reads a kind's height band. See note 18 |

Six more crossings are not cycles but still have to go, and the support layer
is where they land. All six are cut:

| Crossing | Package modules reading it | Where it lands | Cut in |
| --- | ---: | --- | --- |
| `terrain-math.js` | 4 | `js/support/terrain-math.js` | Phase 3, whole |
| `mountains.js` | 1 | `js/support/mountains.js` | Phase 3, whole |
| `units.js` | 7 | `js/support/units.js` | Phase 3 for the compass frame and `headingToYaw`, Phase 7 for the four altitude scales |
| `weather-math.js` | 2 | `js/support/precipitation.js` | **Cut, in Phase 7 and Phase 13.** The vocabulary came with the world's conditions; the rain, the cloud deck, the strikes and the hour's light came with the drawing that reads them, which is the whole of the rest of the module |
| `day-night.js` | 1 | `js/support/day-cycle.js` | **Cut, in Phase 7 and Phase 13.** The clock came with the world's conditions; the light at an hour, the sun's place and the cycle itself came with the sky, which is the whole of the rest of the module |
| `world-tiles.js` | 2 | `js/support/tiles.js` | **Cut, in Phase 13**, whole |

`units.js` owes the package nine names rather than the seven read off the
import graph, because four of them read a fifth and a sixth: the two scales a
height is read on, and the factor between them. What it does not owe is
`rateLabel`, the label a climb rate is written under beside each scale - read
by the host's own HUD and by nothing else - which is the reading [the fourth
note below](#what-the-source-said-that-the-plan-did-not) deferred to the
phase that brought the start point. The host's own copy puts it back on its
own table.

What the game does in the other direction is the game's own edit, which
reaches it as an inbox item in Phase 22 and never as a change made from here.
Fourteen of its modules import the package today, `main.js` with 36 of the
edges and its API with 17.

## `main.js`, method by method

`main.js` is 7,003 lines holding one class of 243 methods and 6,717 lines of
them. By the bindings each method references:

| | Methods | Lines |
| --- | ---: | ---: |
| Move whole | 152 | 3,340 |
| Split | 41 | 2,379 |
| Stay | 51 | 1,014 |

The figures are read again whenever the simulator moves - `.claude/host-switch/carry.mjs`
is what reads it - and the table below is the record the switch is made from, so
a method the simulator adds to its builder is a row here before it is a row of
`port-map.json`. It stood at 241 methods and 6,872 lines when Phase 14 carried
the table out; the three added since are the flyout's menu, `flyoutMenuKey` and
`focusFlyoutTile`, and the press the wrap puts over its own toggle,
`flyoutPressOnWedge`. All three were caught by hand the night they landed, which
is what the `gained` reading in `carry.mjs` answers now: every reading of the
step before it started at a row and asked the simulator about it, so a method
the simulator grew with no row at all was silent in all of them, this table
included.

A method **moves** when everything it does is the builder's, even where it
calls one primitive of the host's; the primitive becomes a row in
[the host contract](host.md), and the last column names it. A method
**splits** when the game needs part of what it does: the builder's half goes,
the game's half stays, and the column names the game's modules it answers for.
A method **stays** when no part of it is the builder's.

Twenty-six methods reference no binding either side can be read off, and those
were decided by hand from what they do. One row reads against its own name on
purpose: `builderReady` asks whether a run is in progress, which is the game's
answer about whether the builder may open at all, so it stays.

Phase 14 carried this table out. What moves is split by surface into modules of
a readable size under `js/view/` - twenty of them, the largest 630 lines against
the original's 6,872 as it then stood - and every one of the calls the one class made through
`this` is written down rather than imported, which is
[reading 32](#what-the-source-said-that-the-plan-did-not). Where each method
landed is one row of `port-map.json` each, by name.

**What the line figure counts.** A method's run is read from its own signature
line to the next method's signature line, so a figure includes whatever
documentation is written above the method that follows it. A class whose methods
carry their own docblocks has that documentation counted once, on the method
before the one it describes - which is the right total for the table, every line
of the class being on exactly one row, and the wrong figure for any one method
read alone. The same reading is what hashes a method's row in `port-map.json`,
so a documentation change above a method reports the method before it as moved
as well. Both were seen on 12.31.2026: `focusFlyoutTile` went from 14 to 22
without a character of it changing, `syncFlyout`'s docblock having grown by
eight lines.

| Method | Lines | Side | What stays, or what it needs from the host |
| --- | ---: | --- | --- |
| `constructor` | 4 | Stays | Flight only |
| `init` | 586 | Splits | Flight keeps its half: aircraft.js, audio.js, best-times.js, camera.js, control-settings.js, flight-state.js, game-modes.js, guidance.js, hud-visibility.js, hud.js, landing-score.js, loading.js, marker.js, pattern.js, pause.js, photo.js, rings.js, settings.js, sky.js, tilt-controls.js, title-screen.js, touch-controls.js, walls.js, weather.js |
| `restoreAssets` | 42 | Moves | Whole |
| `restoreKeptWorld` | 34 | Splits | Flight keeps its half: settings.js |
| `syncKeptWorld` | 15 | Splits | Flight keeps its half: settings.js |
| `assetsChanged` | 14 | Moves | Whole |
| `adoptAssets` | 23 | Moves | Whole |
| `loadAssetFromBuilder` | 30 | Moves | Whole |
| `showAssetPreview` | 13 | Moves | Whole |
| `assetStepChanged` | 16 | Moves | Whole |
| `addAssetFromBuilder` | 14 | Moves | Whole |
| `cancelAssetFromBuilder` | 9 | Moves | Whole |
| `removeAssetFromBuilder` | 10 | Moves | Whole |
| `removeAsset` | 12 | Moves | Whole |
| `loaded` | 9 | Stays | Flight only |
| `applySettings` | 26 | Stays | Flight only |
| `refreshWorld` | 44 | Splits | Flight keeps its half: flight-state.js, settings.js, title-screen.js |
| `syncEngine` | 12 | Stays | Flight only |
| `buildWorld` | 114 | Splits | Flight keeps its half: corridor.js, game-modes.js, pattern.js, settings.js |
| `standingMarks` | 33 | Stays | Flight only |
| `runWorld` | 18 | Stays | Flight only |
| `drawGuidance` | 17 | Stays | Flight only |
| `legStrip` | 12 | Stays | Flight only |
| `worldStartPoint` | 13 | Splits | Flight keeps its half: game-modes.js, settings.js |
| `worldStartAltitudeFeet` | 5 | Moves | Whole |
| `worldPlane` | 14 | Splits | Flight keeps its half: game-modes.js, settings.js |
| `worldConditions` | 15 | Splits | Flight keeps its half: game-modes.js, settings.js |
| `applyWorldConditions` | 26 | Splits | Flight keeps its half: settings.js |
| `applyWorldDay` | 19 | Moves | Needs the day cycle |
| `flyPlane` | 15 | Splits | Flight keeps its half: planes.js |
| `buildStart` | 38 | Splits | Flight keeps its half: flight-state.js, game-modes.js, settings.js |
| `syncObjective` | 34 | Stays | Flight only |
| `menuShowing` | 10 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `setupKeys` | 66 | Splits | Flight keeps its half: control-settings.js, title-screen.js |
| `onStartKey` | 78 | Splits | Flight keeps its half: audio.js, control-settings.js, photo.js, settings.js |
| `chooseStartEntry` | 40 | Splits | Flight keeps its half: title-screen.js |
| `onStartPointer` | 6 | Stays | Flight only |
| `onKeyDown` | 89 | Splits | Flight keeps its half: audio.js, control-settings.js, hud-visibility.js, pause.js, photo.js, settings.js |
| `chooseMenuEntry` | 31 | Splits | Flight keeps its half: pause.js |
| `onPausePointer` | 18 | Stays | Flight only |
| `onHelpClick` | 10 | Stays | Flight only |
| `openSettingsPanel` | 17 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `refreshSettingsWorlds` | 23 | Splits | Flight keeps its half: game-modes.js, settings.js |
| `onSettingsPointer` | 11 | Stays | Flight only |
| `onSettingsKey` | 69 | Stays | Flight only |
| `chooseSettingsEntry` | 72 | Splits | Flight keeps its half: settings.js |
| `keepLoadedWorld` | 12 | Splits | Flight keeps its half: settings.js |
| `chooseLoaded` | 19 | Stays | Flight only |
| `adoptLoadedWorld` | 19 | Splits | Flight keeps its half: hud-visibility.js |
| `readStarterWorlds` | 29 | Moves | Whole |
| `fetchStarterWorld` | 22 | Moves | Whole |
| `chooseEnvironmentFile` | 10 | Moves | Whole |
| `writeEnvironment` | 6 | Moves | Whole |
| `saveOutcome` | 11 | Moves | Whole |
| `loadEnvironmentFromSettings` | 12 | Stays | Flight only |
| `loadStarterFromSettings` | 14 | Moves | Whole |
| `adoptChosenWorld` | 26 | Stays | Flight only |
| `saveEnvironmentFromSettings` | 10 | Splits | Flight keeps its half: settings.js |
| `saveEnvironmentFromBuilder` | 14 | Moves | Whole |
| `loadEnvironmentFromBuilder` | 15 | Moves | Whole |
| `loadStarterFromBuilder` | 14 | Moves | Whole |
| `loadIntoCanvas` | 25 | Moves | Whole |
| `onDockText` | 15 | Moves | Whole |
| `openBuilderSettingsPanel` | 27 | Splits | Flight keeps its half: settings.js |
| `closeBuilderSettingsPanel` | 17 | Splits | Flight keeps its half: settings.js |
| `applyBuilderSettings` | 10 | Moves | Whole |
| `onBuilderSettingsKey` | 28 | Moves | Needs the list renderer |
| `onBuilderSettingsPointer` | 6 | Moves | Needs the list renderer |
| `chooseBuilderSettingsEntry` | 12 | Moves | Whole |
| `openControlSettingsPanel` | 18 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `applyControlSettings` | 30 | Stays | Flight only |
| `syncTilt` | 22 | Stays | Flight only |
| `rememberHelpState` | 9 | Stays | Flight only |
| `syncHelpList` | 12 | Stays | Flight only |
| `onControlSettingsPointer` | 6 | Stays | Flight only |
| `onControlSettingsKey` | 41 | Stays | Flight only |
| `chooseControlSettingsEntry` | 49 | Stays | Flight only |
| `syncEditor` | 15 | Splits | Flight keeps its half: settings.js |
| `redrawEditor` | 5 | Moves | Needs the list renderer |
| `openEditorPanel` | 10 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `onEditorKey` | 80 | Moves | Needs the list renderer |
| `onEditorPointer` | 16 | Moves | Needs the list renderer |
| `chooseEditorRow` | 19 | Moves | Whole |
| `applyEditor` | 17 | Moves | Whole |
| `builderReady` | 22 | Stays | Flight only |
| `openBuilder` | 21 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `redrawPicker` | 26 | Moves | Needs the list renderer |
| `leaveBuilder` | 39 | Splits | Flight keeps its half: title-screen.js |
| `reseatAircraft` | 14 | Stays | Flight only |
| `saveBuiltWorld` | 24 | Splits | Flight keeps its half: settings.js |
| `flightWorldKey` | 20 | Splits | Flight keeps its half: settings.js |
| `startCanvas` | 12 | Moves | Whole |
| `showCanvas` | 30 | Splits | Flight keeps its half: the host surface it also drives |
| `readCanvasGround` | 24 | Moves | Whole |
| `pickCanvasPoint` | 15 | Moves | Whole |
| `aimCanvasRay` | 14 | Moves | Whole |
| `pickGroundAlong` | 34 | Moves | Whole |
| `pickPlacementAt` | 26 | Moves | Whole |
| `holdCanvasView` | 9 | Moves | Whole |
| `releaseCanvasView` | 20 | Moves | Whole |
| `trackCanvasCamera` | 31 | Moves | Whole |
| `trackHover` | 26 | Moves | Whole |
| `canvasCursor` | 18 | Moves | Whole |
| `drawBuildOverlay` | 181 | Splits | Flight keeps its half: photo.js |
| `gumballFor` | 14 | Moves | Whole |
| `gumballAt` | 31 | Moves | Whole |
| `strokeTrailColour` | 16 | Moves | Whole |
| `drawPrism` | 31 | Moves | Whole |
| `screenOutline` | 19 | Moves | Whole |
| `outlineOf` | 15 | Moves | Whole |
| `placeCanvasCamera` | 23 | Moves | Whole |
| `setupBuilderPointer` | 44 | Moves | Whole |
| `onCanvasPress` | 94 | Moves | Whole |
| `holdCanvasCamera` | 12 | Moves | Whole |
| `menuAt` | 15 | Moves | Whole |
| `dropAt` | 16 | Moves | Whole |
| `insertAt` | 15 | Moves | Whole |
| `cityAt` | 16 | Moves | Whole |
| `cityPreview` | 16 | Moves | Whole |
| `startPointAt` | 8 | Moves | Whole |
| `startKnobHit` | 6 | Moves | Whole |
| `turnStartAt` | 17 | Moves | Needs the unit and bearing primitives |
| `startLayout` | 26 | Moves | Whole |
| `insertPreview` | 21 | Moves | Whole |
| `onCanvasDrag` | 62 | Moves | Whole |
| `onCanvasRelease` | 60 | Moves | Whole |
| `beginGumballDrag` | 43 | Moves | Whole |
| `liftedTop` | 27 | Moves | Whole |
| `dragGumball` | 42 | Moves | Whole |
| `writeGumball` | 33 | Moves | Whole |
| `endGumballDrag` | 21 | Moves | Whole |
| `lassoPress` | 59 | Moves | Whole |
| `dragLasso` | 35 | Moves | Whole |
| `finishLasso` | 27 | Moves | Whole |
| `liveShapeTool` | 25 | Moves | Whole |
| `shapeValues` | 14 | Moves | Whole |
| `strokePress` | 48 | Moves | Whole |
| `dragStroke` | 25 | Moves | Whole |
| `finishStroke` | 16 | Moves | Whole |
| `cancelStroke` | 15 | Moves | Whole |
| `currentStrokeHolder` | 11 | Moves | Whole |
| `cancelLasso` | 14 | Moves | Whole |
| `lassoDrawingPath` | 30 | Moves | Whole |
| `selectionEdges` | 7 | Moves | Whole |
| `surfaceRuns` | 11 | Moves | Whole |
| `drawSnapGrid` | 17 | Moves | Whole |
| `screenRegion` | 5 | Moves | Whole |
| `screenRuns` | 16 | Moves | Whole |
| `pickAt` | 12 | Moves | Whole |
| `toggleSelectionAt` | 8 | Moves | Whole |
| `marqueeRect` | 6 | Moves | Whole |
| `endMarquee` | 18 | Moves | Whole |
| `selectInMarquee` | 18 | Moves | Whole |
| `endCanvasDrag` | 17 | Moves | Whole |
| `onCanvasWheel` | 12 | Moves | Whole |
| `editingDockField` | 8 | Moves | Whole |
| `syncDock` | 21 | Splits | Flight keeps its half: settings.js |
| `currentDraftHolder` | 12 | Moves | Whole |
| `onDockStep` | 7 | Moves | Whole |
| `dockHolder` | 12 | Moves | Whole |
| `onDockShape` | 62 | Moves | Whole |
| `onDockColor` | 12 | Moves | Whole |
| `draftKept` | 7 | Moves | Whole |
| `onDockDropper` | 11 | Moves | Whole |
| `surfacePress` | 23 | Moves | Whole |
| `dropperAt` | 17 | Moves | Whole |
| `onDockFold` | 34 | Moves | Whole |
| `onDockType` | 26 | Moves | Whole |
| `applyDockValue` | 118 | Splits | Flight keeps its half: settings.js |
| `syncPopup` | 12 | Moves | Whole |
| `onPopupPress` | 8 | Moves | Whole |
| `onDockNudge` | 14 | Moves | Whole |
| `onDockAction` | 110 | Moves | Whole |
| `onDockBar` | 18 | Moves | Whole |
| `stepHistory` | 12 | Moves | Whole |
| `eraseSelection` | 8 | Moves | Whole |
| `copySelection` | 13 | Moves | Whole |
| `pasteSelection` | 20 | Moves | Whole |
| `movedForPaste` | 12 | Moves | Whole |
| `onOutlinerPick` | 9 | Moves | Whole |
| `onOutlinerName` | 12 | Moves | Whole |
| `onOutlinerBox` | 20 | Moves | Whole |
| `snapSteps` | 10 | Moves | Whole |
| `frameSelection` | 16 | Moves | Whole |
| `redrawCanvas` | 10 | Moves | Whole |
| `onBuilderKey` | 195 | Moves | Needs the control reference, the list renderer |
| `pressStepsBrush` | 26 | Moves | Whole |
| `pressHoldsSelect` | 25 | Moves | Whole |
| `letSelectGo` | 18 | Moves | Whole |
| `pressChoosesTool` | 21 | Moves | Whole |
| `onPickerPointer` | 6 | Moves | Needs the list renderer |
| `choosePickerRow` | 28 | Moves | Whole |
| `requestLeaveBuilder` | 13 | Moves | Whole |
| `confirmOpened` | 26 | Moves | Needs the list renderer |
| `onConfirmKey` | 23 | Moves | Needs the list renderer |
| `onConfirmPointer` | 11 | Moves | Needs the list renderer |
| `answerBuildConfirm` | 30 | Moves | Whole |
| `paletteToolKeys` | 22 | Moves | Whole |
| `toolTileName` | 11 | Moves | Needs the key label |
| `drawPalette` | 117 | Splits | Flight keeps its half: the host surface it also drives |
| `holdPaletteGroup` | 15 | Moves | Whole |
| `letPaletteGroupGo` | 18 | Moves | Whole |
| `tileHeldOpen` | 7 | Moves | Whole |
| `onPaletteFlyout` | 15 | Moves | Whole |
| `flyoutPressOnWedge` | 16 | Moves | Whole |
| `onFlyoutClick` | 22 | Moves | Whole |
| `drawFlyout` | 66 | Moves | Whole |
| `flyoutMenuKey` | 37 | Moves | Whole |
| `focusFlyoutTile` | 22 | Moves | Whole |
| `syncFlyout` | 53 | Moves | Whole |
| `onPaletteFold` | 9 | Moves | Whole |
| `onPaletteClick` | 22 | Moves | Needs the control reference |
| `builderKeys` | 9 | Moves | Whole |
| `drawBuildHelp` | 13 | Moves | Needs the control reference |
| `onBuildHelpClick` | 7 | Moves | Needs the control reference |
| `openGameModesPanel` | 9 | Splits | Flight keeps its half: control-settings.js, settings.js |
| `onGameModesKey` | 20 | Stays | Flight only |
| `onGameModesPointer` | 11 | Stays | Flight only |
| `chooseGameMode` | 24 | Stays | Flight only |
| `openRequestedRun` | 22 | Stays | Flight only |
| `onFlightReset` | 35 | Stays | Flight only |
| `onLanding` | 31 | Stays | Flight only |
| `closeFinalLeg` | 17 | Stays | Flight only |
| `trackLanding` | 15 | Stays | Flight only |
| `clearLanding` | 14 | Stays | Flight only |
| `finishStage` | 8 | Stays | Flight only |
| `holdStage` | 10 | Stays | Flight only |
| `holdNotice` | 12 | Stays | Flight only |
| `flyOver` | 12 | Stays | Flight only |
| `trackCourse` | 16 | Stays | Flight only |
| `trackGates` | 18 | Stays | Flight only |
| `trackCuts` | 23 | Stays | Flight only |
| `trackLegs` | 16 | Stays | Flight only |
| `trackPattern` | 20 | Stays | Flight only |
| `trackStage` | 47 | Stays | Flight only |
| `trackRescue` | 19 | Stays | Flight only |
| `advanceRun` | 14 | Stays | Flight only |
| `syncOverlays` | 198 | Splits | Flight keeps its half: control-settings.js, game-modes.js, photo.js, settings.js, title-screen.js |
| `syncBuilderEntry` | 21 | Splits | Flight keeps its half: the host surface it also drives |
| `syncTouchPads` | 17 | Stays | Flight only |
| `trackTilt` | 15 | Stays | Flight only |
| `animate` | 112 | Splits | Flight keeps its half: audio.js, hud.js, loading.js, pause.js, photo.js, settings.js, title-screen.js |
| `takePhoto` | 17 | Stays | Flight only |
| `surveyPhoto` | 20 | Stays | Flight only |

## The page: markup and styles

### The markup

Ten blocks of the page's `<body>` are the builder's, and each moves whole into
`js/view/markup.js`, which writes them inside the one container a host gives
the builder. The game's page is left with the ten blocks gone and nothing to
put in their place.

| Block | Lines | What it is |
| --- | ---: | --- |
| `#element-editor` | 3104-3109 | The element editor's panel, with its list and its key line. |
| `#build-picker` | 3111-3117 | The cards a canvas is chosen from. |
| `#build-overlay` | 3119 | The canvas the outlines are drawn on, over the scene. |
| `#build-palette` | 3121 | The tool column. Its tiles are written by the package. |
| `#build-dock` | 3123-3128 | The dock: a heading, the session bar, the fields and the answers. |
| `#build-help` | 3130-3136 | The builder's control reference and its hint line. |
| `#build-popup` | 3138-3140 | The menu a right click on a selection opens. |
| `#build-flyout` | 3142 | The row a group tile opens beside itself. |
| `#builder-settings` | 3144-3158 | The builder's own settings card, with its five lists. |
| `#build-confirm` | 3160-3165 | The two confirms: accept the edits, and save and leave. |

The ids and the ARIA labels come across unchanged, so a page that styled or
tested one of them by id still finds it.

`#canvas-container` and `#loading` are the game's and stay: the package draws
into a renderer the host already has.

### The styles

The page's stylesheet is 282 rules, 61 of them inside 24 at-rules.
**151 rules are the builder's alone** and move into `css/builder.css`.
**13 are shared** and have the builder's selectors taken out of them.
**118 are the game's** and stay.

Of the 24 at-rules, four hold builder rules and the rest hold none:

| Line | At-rule | Rules in it | Builder-only | Split | pilot-matter |
| ---: | --- | ---: | ---: | ---: | ---: |
| 363 | `@media (max-width: 771px)` | 1 | 0 | 0 | 1 |
| 369 | `@media (max-width: 659px)` | 1 | 0 | 0 | 1 |
| 606 | `@media (max-width: 640px)` | 2 | 0 | 0 | 2 |
| 636 | `@media (min-width: 641px) and (max-width: 679px)` | 2 | 0 | 0 | 2 |
| 655 | `@media (min-width: 680px) and (min-height: 541px)` | 1 | 0 | 0 | 1 |
| 681 | `@media (max-width: 679px)` | 1 | 0 | 0 | 1 |
| 886 | `@media (max-width: 480px)` | 2 | 0 | 0 | 2 |
| 1281 | `@media (max-width: 420px)` | 1 | 1 | 0 | 0 |
| 2018 | `@media (pointer: coarse)` | 14 | 14 | 0 | 0 |
| 2438 | `@media (max-width: 640px)` | 5 | 5 | 0 | 0 |
| 2638 | `@media (max-width: 640px) and (max-height: 597px)` | 1 | 1 | 0 | 0 |
| 2733 | `@keyframes warn-blink` | 1 | 0 | 0 | 1 |
| 2737 | `@media (prefers-reduced-motion: reduce)` | 2 | 0 | 0 | 2 |
| 2760 | `@media (max-height: 540px)` | 3 | 0 | 0 | 3 |
| 2790 | `@media (max-width: 640px) and (max-height: 656px)` | 4 | 0 | 0 | 4 |
| 2823 | `@media (max-width: 640px) and (max-height: 551px)` | 5 | 0 | 0 | 5 |
| 2881 | `@media (max-width: 640px) and (max-height: 479px)` | 3 | 0 | 0 | 3 |
| 2899 | `@media (max-width: 640px) and (min-height: 552px) and (max-height: 576px)` | 1 | 0 | 0 | 1 |
| 2906 | `@media (max-width: 640px) and (min-height: 657px) and (max-height: 681px)` | 1 | 0 | 0 | 1 |
| 2918 | `@media (max-width: 640px) and (min-height: 577px) and (max-height: 603px)` | 1 | 0 | 0 | 1 |
| 2924 | `@media (max-width: 640px) and (min-height: 682px) and (max-height: 708px)` | 1 | 0 | 0 | 1 |
| 2945 | `@media (max-width: 640px) and (max-height: 745px)` | 1 | 0 | 0 | 1 |
| 2958 | `@media (max-height: 540px) and (min-width: 500px) and (max-width: 771px)` | 1 | 0 | 0 | 1 |
| 2974 | `@media (max-height: 540px) and (min-width: 500px)` | 6 | 0 | 0 | 6 |

The `@media (pointer: coarse)` block is the one to read before touching any of
them. It is 14 rules that hold every answer in the dock to a 32 pixel floor
for a fingertip, and four of those floors only work because they are declared
below the rule they lift: a floor and the rule it overrides carry the same
specificity, so source order is what decides. The block moves whole and keeps
its place at the foot of the dock's rules.

#### Three rules of the page that no builder selector names

Read on 12-29-26, when stage 5b of the switch was rehearsed and the sheet was
first compared against the page it was taken from. Three of the 118 the game
keeps are written for no id and no class at all, so they reach every element on
the page, the builder's among them:

| The rule | What it does for the builder | Where it ends up |
| --- | --- | --- |
| `* { margin: 0; padding: 0; box-sizing: border-box }` | Every size in the builder's rules is the size of a box with its padding and its border inside it, and the nine lists have no indent of their own. **Thirty of the builder's rules give a box both a size and a padding or a border**, the dock and the tool tile among them. | **The sheet carries its own**, scoped to the eleven blocks, as its first rule |
| `body { overflow: hidden; background: #000 }` | Nothing: no builder surface is the body or depends on it | Stays with the game |
| `@keyframes warn-blink` | Nothing: `#low-altitude` is the only rule that runs it, and that is an instrument | Stays with the game |

Only the first was load-bearing, and it is the one thing a reading of the
selectors alone could never have found: a sheet carried away from a page brings
none of the page's own rules, and a host whose page happens to carry the same
reset would see nothing wrong. The package's own demo page carries no reset at
all, so nothing in the package had noticed either.

#### The 13 shared rules

Each of these names the game's panels and the builder's in one selector list.
The builder's selectors come out into `css/builder.css`; the rest stay.

| Line | Selector list | The builder selectors that come out |
| ---: | --- | --- |
| 687 | `#settings, #control-settings, #game-modes, #element-editor, #build-picker` | `#element-editor, #build-picker` |
| 713 | `#settings h2, #builder-settings-card h2, #control-settings h2, #game-modes h2, #element-editor h2, #build-picker h2` | `#builder-settings-card h2, #element-editor h2, #build-picker h2` |
| 727 | `#settings h3, #builder-settings-card h3, #control-settings h3, #element-editor h3, #build-picker h3` | `#builder-settings-card h3, #element-editor h3, #build-picker h3` |
| 742 | `#settings small, #builder-settings-card small, #control-settings small, #game-modes small, #element-editor small, #build-picker small, #paused small` | `#builder-settings-card small, #element-editor small, #build-picker small` |
| 779 | `#pause-menu, #start-menu, #game-modes-menu, #element-editor-menu, #build-picker-cards, #build-picker-actions, #settings-menu, #settings-start, #settings-options, #control-settings-axes, #control-settings-tilt, #control-settings-attitude, #control-settings-level-off, #control-settings-keys, #settings-builder, #builder-settings-auto, #builder-settings-view, #builder-settings-snap, #builder-settings-keys, #builder-settings-end, #control-settings-reference` | `#element-editor-menu, #build-picker-cards, #build-picker-actions, #builder-settings-auto, #builder-settings-view, #builder-settings-snap, #builder-settings-keys, #builder-settings-end` |
| 804 | `#pause-menu li, #start-menu li, #game-modes-menu li, #element-editor-menu li, #build-picker-cards li, #build-picker-actions li, #settings-menu li, #settings-start li, #settings-options li, #control-settings-axes li, #control-settings-tilt li, #control-settings-attitude li, #control-settings-level-off li, #control-settings-keys li, #settings-builder li, #builder-settings-auto li, #builder-settings-view li, #builder-settings-snap li, #builder-settings-keys li, #builder-settings-end li, #control-settings-reference li` | `#element-editor-menu li, #build-picker-cards li, #build-picker-actions li, #builder-settings-auto li, #builder-settings-view li, #builder-settings-snap li, #builder-settings-keys li, #builder-settings-end li` |
| 841 | `#pause-menu li.selected, #start-menu li.selected, #game-modes-menu li.selected, #element-editor-menu li.selected, #build-picker-cards li.selected, #build-picker-actions li.selected, #settings-menu li.selected, #settings-start li.selected, #settings-options li.selected, #control-settings-axes li.selected, #control-settings-tilt li.selected, #control-settings-attitude li.selected, #control-settings-level-off li.selected, #control-settings-keys li.selected, #settings-builder li.selected, #builder-settings-auto li.selected, #builder-settings-view li.selected, #builder-settings-snap li.selected, #builder-settings-keys li.selected, #builder-settings-end li.selected, #control-settings-reference li.selected` | `#element-editor-menu li.selected, #build-picker-cards li.selected, #build-picker-actions li.selected, #builder-settings-auto li.selected, #builder-settings-view li.selected, #builder-settings-snap li.selected, #builder-settings-keys li.selected, #builder-settings-end li.selected` |
| 905 | `#settings-menu, #settings-start, #settings-options, #control-settings-axes, #control-settings-tilt, #control-settings-attitude, #control-settings-level-off, #control-settings-keys, #settings-builder, #builder-settings-auto, #builder-settings-view, #builder-settings-snap, #builder-settings-keys, #builder-settings-end, #control-settings-reference, #element-editor-menu` | `#builder-settings-auto, #builder-settings-view, #builder-settings-snap, #builder-settings-keys, #builder-settings-end, #element-editor-menu` |
| 924 | `#settings-menu li, #settings-start li, #settings-options li, #control-settings-axes li, #control-settings-tilt li, #control-settings-attitude li, #control-settings-level-off li, #control-settings-keys li, #settings-builder li, #builder-settings-auto li, #builder-settings-view li, #builder-settings-snap li, #builder-settings-keys li, #builder-settings-end li, #control-settings-reference li, #element-editor-menu li` | `#builder-settings-auto li, #builder-settings-view li, #builder-settings-snap li, #builder-settings-keys li, #builder-settings-end li, #element-editor-menu li` |
| 953 | `#settings-menu li.current, #settings-start li.current, #element-editor-menu li.current, #build-picker-cards li.current, #game-modes-menu li.current` | `#element-editor-menu li.current, #build-picker-cards li.current` |
| 961 | `#settings-menu li.current::before, #settings-start li.current::before, #element-editor-menu li.current::before, #build-picker-cards li.current::before, #game-modes-menu li.current::before` | `#element-editor-menu li.current::before, #build-picker-cards li.current::before` |
| 973 | `#builder-settings-auto li.locked, #settings-start li.locked, #settings-options li.locked, #element-editor-menu li.locked` | `#builder-settings-auto li.locked, #element-editor-menu li.locked` |
| 980 | `#settings-menu li[data-note]::after, #settings-start li[data-note]::after, #settings-options li[data-note]::after, #control-settings-axes li[data-note]::after, #control-settings-tilt li[data-note]::after, #control-settings-attitude li[data-note]::after, #control-settings-level-off li[data-note]::after, #control-settings-keys li[data-note]::after, #settings-builder li[data-note]::after, #builder-settings-auto li[data-note]::after, #builder-settings-view li[data-note]::after, #builder-settings-snap li[data-note]::after, #builder-settings-keys li[data-note]::after, #builder-settings-end li[data-note]::after, #control-settings-reference li[data-note]::after, #element-editor-menu li[data-note]::after, #build-picker-cards li[data-note]::after, #game-modes-menu li[data-note]::after` | `#builder-settings-auto li[data-note]::after, #builder-settings-view li[data-note]::after, #builder-settings-snap li[data-note]::after, #builder-settings-keys li[data-note]::after, #builder-settings-end li[data-note]::after, #element-editor-menu li[data-note]::after, #build-picker-cards li[data-note]::after` |

#### The 151 rules that move

The line is where each rule stood in the page when it was read, which is the page
at `5dcff59`. The simulator's page moves, so a line here is a bearing and not an
address: `.claude/host-switch/stage-5b.mjs` finds each rule by its selector, and
`.claude/host-switch/styles.mjs` compares the two files selector by selector with
the sheet's custom properties resolved. One selector has changed since - the
flyout's chosen item is `aria-checked` now and was `aria-pressed`, the row below
carrying what the page carries today - and the rule count is unmoved.

| Line | Selector | In |
| ---: | --- | --- |
| 945 | `#element-editor-menu li[data-kind="range"]` | the sheet |
| 1035 | `#build-picker-cards` | the sheet |
| 1041 | `#build-picker-cards li` | the sheet |
| 1052 | `#build-picker-cards li[data-entry]` | the sheet |
| 1058 | `#build-picker-cards li[data-entry="highlands"]` | the sheet |
| 1059 | `#build-picker-cards li[data-entry="river-basin"]` | the sheet |
| 1060 | `#build-picker-cards li[data-entry="canyon-country"]` | the sheet |
| 1061 | `#build-picker-cards li[data-entry="dune-sea"]` | the sheet |
| 1062 | `#build-picker-cards li[data-entry="lakeside"]` | the sheet |
| 1063 | `#build-picker-cards li[data-entry="blank-canvas"]` | the sheet |
| 1068 | `#build-picker-actions` | the sheet |
| 1077 | `#build-overlay` | the sheet |
| 1095 | `#build-palette` | the sheet |
| 1119 | `#build-palette button[data-tool]` | the sheet |
| 1129 | `#build-palette button img` | the sheet |
| 1136 | `#build-palette button[data-tool]:hover, #build-palette button[data-tool]:focus-visible` | the sheet |
| 1143 | `#build-palette button[aria-pressed="true"], #build-palette button[aria-pressed="true"]:hover` | the sheet |
| 1148 | `#build-palette button[data-tool="accept"]` | the sheet |
| 1156 | `#build-palette button[data-tool].palette-bar` | the sheet |
| 1172 | `#build-palette .palette-fold` | the sheet |
| 1183 | `#build-palette .palette-fold img` | the sheet |
| 1192 | `#build-palette .palette-fold:hover img, #build-palette .palette-fold:focus-visible img` | the sheet |
| 1200 | `#build-palette.folded` | the sheet |
| 1206 | `#build-palette.folded button[data-tool]` | the sheet |
| 1210 | `#build-palette.folded .palette-fold` | the sheet |
| 1219 | `#build-palette.folded .palette-fold img` | the sheet |
| 1228 | `#build-palette .palette-gear` | the sheet |
| 1241 | `#build-palette .palette-gear:hover, #build-palette .palette-gear:focus-visible` | the sheet |
| 1247 | `#build-palette.folded .palette-gear` | the sheet |
| 1256 | `#builder-settings` | the sheet |
| 1266 | `#builder-settings-card` | the sheet |
| 1282 | `#builder-settings-card` | `@media (max-width: 420px)` |
| 1292 | `#build-help` | the sheet |
| 1321 | `#build-help h3` | the sheet |
| 1326 | `#build-help-hint` | the sheet |
| 1339 | `#build-dock` | the sheet |
| 1357 | `#build-dock h3` | the sheet |
| 1368 | `#build-dock-bar` | the sheet |
| 1376 | `.dock-bar-answer` | the sheet |
| 1388 | `.dock-bar-answer:hover:not(:disabled)` | the sheet |
| 1392 | `.dock-bar-answer:disabled` | the sheet |
| 1398 | `.dock-bar-answer[aria-pressed="true"]` | the sheet |
| 1410 | `.dock-bar-switch::before` | the sheet |
| 1420 | `.dock-bar-switch[aria-pressed="true"]::before` | the sheet |
| 1424 | `#build-dock-fields` | the sheet |
| 1435 | `.dock-outliner-row` | the sheet |
| 1445 | `.dock-outliner-row.hidden-placement .dock-outliner-name` | the sheet |
| 1449 | `.dock-outliner-pick, .dock-outliner-box` | the sheet |
| 1461 | `.dock-outliner-pick:hover:not(:disabled), .dock-outliner-box:hover` | the sheet |
| 1466 | `.dock-outliner-pick:disabled` | the sheet |
| 1471 | `.dock-outliner-pick[aria-pressed="true"], .dock-outliner-box[aria-pressed="true"]` | the sheet |
| 1478 | `.dock-outliner-name` | the sheet |
| 1489 | `.dock-outliner-name::placeholder` | the sheet |
| 1493 | `#build-dock-actions` | the sheet |
| 1537 | `.dock-row` | the sheet |
| 1545 | `.dock-row.locked, .dock-color.locked` | the sheet |
| 1555 | `.dock-section` | the sheet |
| 1571 | `button.dock-section` | the sheet |
| 1576 | `button.dock-section::before` | the sheet |
| 1580 | `button.dock-section[aria-expanded="true"]::before` | the sheet |
| 1584 | `button.dock-section:hover` | the sheet |
| 1588 | `.dock-step, .dock-action` | the sheet |
| 1599 | `.dock-step:hover:not(:disabled), .dock-action:hover` | the sheet |
| 1604 | `.dock-value` | the sheet |
| 1616 | `span.dock-value` | the sheet |
| 1626 | `.dock-field` | the sheet |
| 1632 | `.dock-field .dock-value` | the sheet |
| 1638 | `.dock-field .dock-value::-webkit-inner-spin-button, .dock-field .dock-value::-webkit-outer-spin-button` | the sheet |
| 1644 | `.dock-spin` | the sheet |
| 1656 | `.dock-field:hover .dock-spin, .dock-field:focus-within .dock-spin` | the sheet |
| 1661 | `.dock-spin button` | the sheet |
| 1673 | `.dock-spin-up::before` | the sheet |
| 1677 | `.dock-spin-down::before` | the sheet |
| 1681 | `.dock-spin button:hover:not(:disabled)` | the sheet |
| 1685 | `.dock-spin button:disabled` | the sheet |
| 1692 | `.dock-text-row .dock-text` | the sheet |
| 1698 | `.dock-text::placeholder` | the sheet |
| 1704 | `.dock-status` | the sheet |
| 1714 | `.dock-status.refused` | the sheet |
| 1721 | `.dock-pick` | the sheet |
| 1728 | `.dock-pick:hover:not(:disabled)` | the sheet |
| 1732 | `.dock-pick:disabled` | the sheet |
| 1736 | `.dock-action` | the sheet |
| 1743 | `.dock-action[data-action="accept"]` | the sheet |
| 1749 | `.dock-action[data-action="cancel"]` | the sheet |
| 1757 | `.dock-action[data-action="extrude-stage"]` | the sheet |
| 1765 | `.dock-action:disabled` | the sheet |
| 1785 | `.dock-section-answers` | the sheet |
| 1795 | `.dock-action[data-action="deselect"]` | the sheet |
| 1809 | `.dock-shapes` | the sheet |
| 1817 | `.dock-shape` | the sheet |
| 1836 | `.dock-shape img` | the sheet |
| 1843 | `.dock-shape:hover, .dock-shape:focus-visible` | the sheet |
| 1849 | `.dock-shape[aria-pressed="true"]` | the sheet |
| 1865 | `.dock-shapes[data-shape-row="starters"] .dock-shape` | the sheet |
| 1874 | `.dock-shapes[data-shape-row="starters"] .dock-shape img` | the sheet |
| 1883 | `.dock-shape.dock-card` | the sheet |
| 1893 | `.dock-row.dock-row-slider` | the sheet |
| 1897 | `.dock-slider` | the sheet |
| 1910 | `.dock-color` | the sheet |
| 1921 | `.dock-swatches` | the sheet |
| 1929 | `.dock-swatch` | the sheet |
| 1937 | `.dock-swatch[aria-pressed="true"]` | the sheet |
| 1941 | `.dock-picker` | the sheet |
| 1946 | `.dock-picker-band` | the sheet |
| 1954 | `.dock-color-tools` | the sheet |
| 1968 | `.dock-dropper` | the sheet |
| 1976 | `.dock-dropper[aria-pressed="true"]` | the sheet |
| 1981 | `.dock-color-tools .dock-label` | the sheet |
| 1988 | `.dock-hex` | the sheet |
| 2019 | `.dock-spin` | `@media (pointer: coarse)` |
| 2024 | `.dock-field .dock-value` | `@media (pointer: coarse)` |
| 2029 | `.dock-spin button` | `@media (pointer: coarse)` |
| 2045 | `.dock-outliner-row` | `@media (pointer: coarse)` |
| 2049 | `.dock-outliner-pick, .dock-outliner-box, .dock-outliner-name` | `@media (pointer: coarse)` |
| 2063 | `.dock-bar-answer, button.dock-section` | `@media (pointer: coarse)` |
| 2118 | `.dock-row` | `@media (pointer: coarse)` |
| 2126 | `.dock-row > .dock-label` | `@media (pointer: coarse)` |
| 2136 | `.dock-row > .dock-field` | `@media (pointer: coarse)` |
| 2140 | `.dock-step, .dock-pick` | `@media (pointer: coarse)` |
| 2163 | `.dock-text-row .dock-text, .dock-hex` | `@media (pointer: coarse)` |
| 2168 | `.dock-text-row > .dock-text` | `@media (pointer: coarse)` |
| 2180 | `.dock-swatch, .dock-dropper` | `@media (pointer: coarse)` |
| 2189 | `.dock-slider` | `@media (pointer: coarse)` |
| 2228 | `#build-popup` | the sheet |
| 2239 | `#build-popup button` | the sheet |
| 2253 | `#build-popup button:hover, #build-popup button:focus-visible` | the sheet |
| 2268 | `#build-flyout` | the sheet |
| 2280 | `#build-flyout button` | the sheet |
| 2290 | `#build-flyout button img` | the sheet |
| 2297 | `#build-flyout button:hover, #build-flyout button:focus-visible` | the sheet |
| 2303 | `#build-flyout button[aria-checked="true"], #build-flyout button[aria-checked="true"]:hover` | the sheet |
| 2316 | `#build-palette .tool-flyout` | the sheet |
| 2324 | `#build-palette .tool-flyout img` | the sheet |
| 2333 | `#build-palette button[data-group]` | the sheet |
| 2337 | `#build-palette.folded .tool-flyout` | the sheet |
| 2341 | `#build-confirm` | the sheet |
| 2351 | `#build-confirm-panel` | the sheet |
| 2364 | `#build-confirm-heading` | the sheet |
| 2376 | `#build-confirm-menu` | the sheet |
| 2386 | `#build-confirm-menu li` | the sheet |
| 2398 | `#build-confirm-menu li[data-entry="yes"]` | the sheet |
| 2403 | `#build-confirm-menu li[data-entry="no"]` | the sheet |
| 2408 | `#build-confirm-menu li[data-entry="stay"]` | the sheet |
| 2416 | `#build-confirm-menu li.selected` | the sheet |
| 2442 | `#build-dock` | `@media (max-width: 640px)` |
| 2516 | `#build-palette` | `@media (max-width: 640px)` |
| 2523 | `#build-palette button[data-tool]` | `@media (max-width: 640px)` |
| 2540 | `#build-palette button[data-tool="accept"]` | `@media (max-width: 640px)` |
| 2555 | `#build-help` | `@media (max-width: 640px)` |
| 2639 | `#build-dock.dock-answering h3` | `@media (max-width: 640px) and (max-height: 597px)` |

## The modules that draw with `three`

Fourteen modules of the simulator name `three`. Under D8 the ones that turn an
environment into a scene are the package's, with `three` supplied by the host
as an optional peer dependency and no copy shipped; the ones that draw an
aircraft, a course or an instrument stay. Two more are written new on this
side of the line: `js/world-view.js`, the one call that wires the three
together, and `js/drawn-world.js`, the handle it hands back - split out of it
so that a host which already drew its own three can have one around those,
which is what mounting the builder over a world of your own takes.

| Module | Side | Why |
| --- | --- | --- |
| `terrain.js` | The package's | Drawing an environment's ground is the package's, and so is the grid it is laid on. Streaming is the game's to *drive* and not to write: it calls `focusOn` with where its player now is and a budget of tiles it is willing to spend the frame on. Read as split when this plan was written; see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `object-mesh.js` | The package's | Turns what a world places into meshes, and nothing else. |
| `asset-loader.js` | The package's | Reads a model through `three`'s own loaders. The only module that names `three/addons/...`. |
| `sky.js` | The package's | The sky a world's conditions ask for, which is the whole of the module: nothing in it is read by the game alone. Read as split when this plan was written; see [reading 29](#what-the-source-said-that-the-plan-did-not). |
| `weather.js` | The package's | The deck, the rain and the strikes a world's conditions ask for, which is likewise the whole of the module. |
| `aircraft.js` | The game's | Flight. |
| `camera.js` | The game's | The chase camera. The builder has its own in `build-camera.js`. |
| `guidance.js` | The game's | An approach. |
| `marker.js` | The game's | A rescue marker, placed by a game mode rather than by a world. Weighed for the drawing layer and refused: no world file places one. |
| `rings.js` | The game's | The loops a course is flown through. |
| `walls.js` | The game's | The posts and the beam a canyon run is flown between. |
| `api/matter.js` | The game's | The game's own API. |
| `api/pilot.js` | The game's | The game's own API. |
| `main.js` | Split | The method table above. |

Four pure modules go with the drawing because nothing else uses them:
`ground-material.js`, `terrain-normals.js`, `water.js` and
`world-record.js`. None of them names `three`, so all four are imported and
exercised in Node; the six that do name it are read as text by
`test/drawing.test.js` and drawn for real by `tools/draw-check.mjs`.

## What the source said that the plan did not

Forty-two readings changed a row above from what the first pass of this port
expected. Each is here because the next reader should not have to find it
again. The count was written `twenty-two` from Phase 10 to Phase 12 and was
three short for two of those phases: the number is counted off the list now
rather than carried on.

1. **`walls.js` is not a built world's walls.** It draws the posts and the
   beam a canyon run is flown between, which the game's own corridor module
   lays out. It stays with the game.
2. **`weather-math.js` and `day-night.js` are split, and were not on the
   list.** `js/world-conditions.js` reads the precipitation vocabulary from one
   and the clock from the other, and `js/environment-file.js` reads
   `isPrecipitationId`. Both get a `js/support/` row.
3. **`world-tiles.js` goes whole, not as one option.** It was to be a single
   number the host passes. With the drawing in the package, `js/terrain.js`
   needs all thirteen of its exports, so the module goes and the game
   re-exports the one number its own code still reads.
4. **`units.js` owes the package seven names, not two.**
   `js/start-point.js` wants `feetToAltitude`, `altitudeToFeet`,
   `headingToYaw`, `METERS_PER_FOOT` and `altitudeUnit` besides the bearing
   pair. The speeds, the throttle and the HUD's units stay. **Three of the seven
   are here**, and the split between them is not the count: what came in
   Phase 3 is the compass frame, the two bearing functions and the rotation
   `headingToYaw` turns a thing by, which carry one sign between them and drift
   apart if they are written in two places. The four altitude names are unit
   scales rather than a frame, and **came with the start point in Phase 7**,
   with the two scales and the factor between them that they read, which makes
   nine names in all. The climb-rate label each scale carries stayed: the only
   surface that shows one is the host's own HUD, which is where that reading
   said to look.
5. **`menu.js` and `controls-help.js` are split, and were on neither list.**
   The list every panel draws its rows through is in one, and the builder's
   own control reference is in the other, which imports six builder modules
   today.
6. **`panel-view.js` is the package's.** It is the dock's own renderer and
   nothing else draws through it. It was on neither list.
7. **`main.js` gives up more than was expected.** The first reading was about
   94 methods and about 2,700 lines. Counted against the bindings it was 149
   methods whole and 3,198 lines, with 41 more methods and 2,374 lines split -
   the figures as Phase 2 read them, the table above carrying what the simulator
   has now.
8. **The runtime's own tests reach past the runtime.** Read when the first
   three modules were copied: of the five test files the elements, the
   footprints and the tiles are covered by, eleven cases read a module from a
   later phase - the presets, the tool table, or the drawing - and two read the
   game's own API. The cases wait where they are needed rather than being
   dropped, and each ported test file opens by naming the ones it is missing
   and the phase that brings them back.
9. **The sculpt reaches the shape vocabulary, so the passes owe four names and
   not three.** Read when the passes were copied. `js/environment/sculpt.js`
   calls `shapeFootprint` from `js/shapes.js` to turn the two corners of a drag
   into the figure a region tool fills, which no list of the port's open ends
   had. It is a parameter of `sculptRegion` with the other three until the
   shapes arrive, and its stand-in draws no figure at all rather than guessing
   one - so a region gesture lays nothing until the shapes are here, and a
   region built any other way, read back off a file or written down, is
   sculpted in full.
10. **The worlds a game mode opens over are the package's too.** The first pass
    of this port said the presets bring "the five environments", which are the
    five a host offers. The module holds eleven: those five, the blank canvas,
    and five more a game mode opens over. The five mode worlds came with the
    rest, because the ground in them is as general as any of it - low rolling
    country, a shallow valley, broken wooded ground, a cut plateau, mixed
    country with a town - and what was a flight simulator's about them was the
    prose saying what was flown over them, which the rule above rewrites. The
    alternative was leaving them behind, which would mean `getEnvironment`
    answering to five of its own ids and not the other five, and the game
    writing a second registry to hold them.
11. **The file reader owes eleven modules, not three.** Read when the format
    was copied. The first pass of this port said the parts of
    `js/environment-file.js` that need the editor's row, the panel's shade
    bounds and the placement kinds are parameters, and that its vehicle field
    is a host's own id - seven names in all. It reads twelve more, from six
    further modules: a building's recipe (`js/prefabs.js`), a placement's name
    and its length (`js/outliner.js`), the start point (`js/start-point.js`),
    the models a file carries (`js/asset-fit.js`, four names), and the world's
    conditions (`js/world-conditions.js`, three names, with the precipitation
    predicate `js/weather-math.js` splits out). All nineteen are options on the
    two entries, gathered in `STAND_INS` in the module with the phase that
    closes each, and each answers what a world with nothing behind it answers.
    **Eighteen of the nineteen closed in Phase 7**, with the two whole-file
    checks that had gone quiet; the nineteenth is what a vehicle is, which is
    cut 3's and waits for the registry.
12. **The two kinds a group and an object are placed as are the format's own
    words, not the modules'.** The plan keeps the list of types a placement
    may be closed, exactly as the source has it, which means `group` and
    `object` have to be nameable in Phase 5 - before `js/templates.js` and
    `js/objects.js` arrive. They are, because what they are called is what a
    world file carries rather than what a module decides: the stand-in for
    each is the word itself, and what arrives with the modules is the bounds
    each kind's figures are held to. The alternative - no kind at all until
    Phase 7 - would have the reader refuse every world already written that
    holds a strip's group, which is the one outcome this port may not have.

13. **The row a file carries and the row a panel draws are two halves, and the
    cut runs the other way than the source's import.** Read when the panel was
    copied. The source builds the whole row in `js/element-editor.js` - the id,
    the two resolved configurations and the shades, with a label, a note and a
    shut mark on top - and has `js/environment-file.js` import it, which is the
    edge that makes the cycle cut 1 breaks. The layers forbid it from either
    side: the document is the environment layer and the panel is the build
    layer. So the document owns the half a file carries, as `fileRow`, and the
    panel decorates it, as `elementRow`; `keepBuiltWorld` is where a row read
    back off a file is decorated on its way into the panel. The label and the
    note are read off the registry every time rather than taken from the row,
    because a world carrying a label of its own would draw a row the registry
    does not describe. **This is why the reading taken when the format was
    copied - that closing the row parameter would make the reader's rows
    richer - did not come true**: the rows a reader hands back are the
    document's own, and the three words are put on one level up.
14. **The shade bounds are read by both sides, so they are the support
    layer's.** `SHADE_RANGE` is declared beside the panel that draws a gradient
    end in the source, and the file reader imports it from there. Here the
    environment layer may not reach the build layer, and the bounds are not a
    thing to write twice: a shade the panel refuses and the reader took would
    be a world that opens holding a colour no press could have reached. It sits
    in `js/support/panel-fields.js` with the field vocabulary, and the panel
    re-exports it under the name it always had.

15. **`js/start-point.js` imports no plane, so cut 3 is four modules and not
    five.** Read when the placements were copied. Cut 3 and the row above both
    say five package modules import `planes.js`; the source imports it in four -
    `js/environment-file.js`, `js/element-editor.js`, `js/build-mode.js` and
    `js/asset-fit.js`. What `js/start-point.js` imports from the host is the
    four altitude scales, which are `js/support/units.js`'s. The fifth name on
    the list is `js/build-panel.js`, which reads a plane's card rather than the
    module: it arrived in Phase 12 and the registry answers it.
16. **A star export over a flat layer drops a name two modules declare, and the
    placements brought two such names.** Read when the placements were copied.
    The runtime entry re-exports its modules whole, and two of them declared
    `DEFAULT_SEGMENTS`: the field's sampling grid, 200 of them, and a round
    part's sides, 12. Two more declared `STAND_INS`: the document's table and
    the asset's own. Both would have been dropped in silence, and
    `test/entry.test.js` - written in Phase 6 for exactly this - caught both.
    The first is two names now, the prefabs' carrying `PART`; the second is one,
    the asset's table being the module's own and unexported, with the document
    handing its answer down to `readAsset`. **The lesson for Phase 14 is the
    bigger one**: 149 of the host's `main.js` methods land in `js/view/`, and
    whatever that folder's entry re-exports is subject to the same silent drop.
17. **Three of the host's own words stay in the package because a world file
    carries them, and they are not the strip's id.** Read when the placements
    were copied. The strip element's `runway` was already exempt; so are the
    three roles a loaded model may be put to (`plane`, `city`, `runway`, the
    keys of an asset's `uses`), the field a model's own vehicle is named under
    (`fliesLike`), the four template ids (`basic-runway`, `commercial`,
    `basic-airport`, `commercial-airport`) and the five member roles a template
    carries (`strip`, `apron`, `hangar`, `terminal`, `tower`). Every one of them
    is written into a world file by a placed group or a loaded model, so
    renaming any would refuse a world already saved. What was renamed is what a
    reader sees: the templates' own names and three of their card labels, the
    strip asset's limit and the call that places one, and the three `flown`
    readings of a world's conditions.
18. **`isPlaneId` is two questions, and a reader that asks the second one
    refuses other games' worlds.** Read when the registry was written. The host
    asks one thing of its aeroplanes where a world's vehicle is concerned -
    `isPlaneId(id)` - and for one game with five of them that is both "is this
    an id?" and "have I got one by that name?". Cut 3 as written would have
    handed the second to the registry and left the readers asking it, and the
    consequence is that a flight simulator reading a world a driving game built
    would refuse **the whole world** - its ground, its buildings, its roads -
    because one field says `city-car`. So the question is split:
    `isVehicleId(id)` is the field's own shape and is what every reader asks,
    and `vehicleKnown(vehicles, id)` is a game's own list. No *reader* asks the
    second; the one place in the package that does is the vehicle tile's own
    choice, which Phase 11 brought - see reading 23. A world naming a kind this game has not got opens, is carried
    and is written back untouched, which is what [the host
    contract](host.md#vehicles) already promised; a game wanting the stricter
    answer asks for it after the world is read. **Three things fell out of
    it.** The file now holds the shape itself, which nothing did while the
    stand-in answered `true` to everything, so a `plane` of `42` was carried and
    is refused. `fliesLike` gained the empty string, because a game that
    registered no kinds has no kind to offer a loaded model and the schema
    wanted at least one character - the gap Phase 7 wrote down. And the registry
    answers nothing about flight at all: a kind carries an id, a name, a note,
    a mark, a footprint, a clearance, a height band and the rows a game's own
    panel draws, and not one of the five aeroplanes' recipes or figures.

19. **A host's word in the package is one thing when it is a name and another
    when it is data.** Read when the tool table was copied. Phase 8's rule is
    that nothing either entry publishes is named for flight, and it held: the
    table's two flight-named exports became `VEHICLE_TOOL` and
    `choosesVehicle`. But the row itself is nine tenths data - the id `plane`,
    the words `INSERT PLANE`, the key `Digit1`, the mark `plane.svg` and the
    two mode subjects `flight:plane` and `flight:start-point` - and **all of it
    came across untouched, on purpose**. A world already saved carries the id;
    a key somebody moved for that tile is stored under the id; the mark is a
    file named for it; and `js/mode-types.js` already describes those two
    subjects as the host naming its own in the builder's vocabulary. So
    `js/build-tools.js` is the one module whose flight-word count is not about
    the file format, and the whole of it is that one row and the prose saying
    why it is parked here. **Phase 17 is what takes it off**: the row becomes a
    definition a host hands the mount, and the words and the subjects go back
    to the game they belong to. Until then the rule to read is the one Phase 8
    wrote - a word in a value is a word about where something came from, a word
    in a *name* is the package pretending to be a game.
20. **A storage key a host wrote is the same crossing as the format's name, and
    there are four of them rather than two.** Read when the palette's fold was
    copied, and corrected in Phase 12. [The host contract](host.md#storage)
    listed two keys - the kept world and the kept models - and
    `js/build-palette.js` quietly had a third,
    `pilot-matter.builder-palette-folded`, written into the module. The fourth
    is `js/builder-settings.js`'s own, which this reading had taken the first
    two for: they are `js/view/store.js`'s, the browser's own database, and
    arrive with the view layer rather than with the settings screen. Three of
    the four are named in the phase that brought them; the kept world and the
    kept models are Phase 14's. A key is
    not an import and not an export, so neither the layer table nor the
    boundary check nor the entry's own name check could see it; what would have
    seen it is somebody opening the builder after the switch and finding the
    tools out again. The answer is D3's, applied to a key: the package writes
    its own name, every function takes a name, and the simulator passes the one
    it already stored under. The general reading is that **anything a host's
    people's own choices are filed under is a crossing**, whether or not the
    import graph shows it - so a phase bringing a module that reads a storage,
    a cookie, a database or a URL looks for the name before it looks for the
    imports.
21. **The reach stays an option after the grid stops being one.** Read when the
    build camera was copied. Reading 3 said `world-tiles.js` goes whole rather
    than becoming one number a host passes, and left `build-camera.js` taking
    the reach as an option anyway. Reading the camera settles why the two
    answers are not in conflict: the **grid** is a fact about how a world is
    laid out and is the package's, while the **reach** is how far a game chose
    to draw - a view distance, set from its fog, its tiles or its frame rate -
    and so the game's, whichever module the number happens to sit in. So
    `canvasFarPlane`, `canvasCamera` and `createBuildCamera` each take a
    `reach`, `DEFAULT_TILE_REACH` is what a game that names none is read at,
    and Phase 13 bringing `js/support/tiles.js` does not close the option. What
    it costs is a figure in two places: the simulator passes its own at the
    switch, and a test holds the camera's own default to being a figure rather
    than an import. **The general reading is that a split module and a host
    option are not alternatives.** A module may go whole and one of its numbers
    still be asked for, where the number is a choice the game made rather than
    something the package can know.
22. **A test case can be a host option too, and three of them were.** Read when
    the camera's and the frame key's tests were copied. The rule so far had been
    about modules: a package module never imports a host module. But a *case*
    can reach a game just as plainly - the camera's cases hold its fog against
    the one density the game's own sky declares, and hold its keys against the
    game's menus, its key map and its reserved keys. The second of those is
    already a row of [the host contract](host.md#the-screen), which
    `test/tool-keys.test.js` recorded in Phase 9; what this phase adds is the
    first kind, where the figure comes back later. So a case that reaches a game
    gets one of three answers, and the phase says which: **it waits** for the
    module that carries the figure, as the fog does for the sky in Phase 13;
    **it is rewritten as the half that is the package's**, as `F` against the
    keys the package declares is; or **it is not a case at all**, as the game's
    own key space is not. What is not an answer is quietly dropping it, which is
    why each of the three is named at the head of the file it was in.

23. **One field, two gates: reading a world's vehicle and choosing one are not
    the same question.** Read when the session was copied. Reading 18 split
    `isPlaneId` into the field's own shape and the game's own list, and said
    that `vehicleKnown` is "asked by no module of this package". That was true
    of the readers and is no longer true of the session: `chooseBuildVehicle`
    asks it, because the vehicle tile offers a card for each kind a game
    registered and a choice naming a kind with no card behind it could not have
    come from the tile. `openCanvas`, reading the field off a kept or loaded
    world, still asks only `isVehicleId` and carries whatever it finds. So the
    two readings are not "the package's and the game's" but **the reader's and
    the chooser's**, and the host contract's row says so now. The general
    reading: a value that is carried loosely on the way in may still be held
    tightly where somebody picks it, and a package that holds both ends at the
    same tightness either refuses other games' worlds or offers cards it has
    not got.
24. **A module may go whole and still be one import short of its own phase.**
    Read when the session was copied. `js/build-mode.js` asks
    `js/starter-worlds.js` for exactly one reading - a find by id - and that
    module was Phase 12's. Three answers were open: bring the module early, which
    takes a phase's work out of its phase; leave the import dangling, which the
    boundary check refuses and should; or write the one reading locally,
    unexported, and let Phase 12's import replace it. The third is what Phase 5
    already did when it took the condition names as a reader option until
    `js/world-conditions.js` arrived, and it is what this phase did. **A
    stand-in is honest only while it is named as one**: the local says which
    phase closes it, `port-map.json` carries it in the renames table, and
    nothing exports it, so no host can come to depend on the package's copy of
    a reading that is about to move.
25. **Three imports the source never used came with the copy, and a copy is
    where you find them.** Read when the session was copied. `js/build-mode.js`
    imports `assetRef`, `SCULPT_REGION_GESTURE` and `sculptTool` and calls none
    of the three - `sculptTool` only ever appears as `state.sculptTool`, which
    is a field. They were dropped. The reading is not about these three: it is
    that **a port is the one time anybody reads a 3,418 line module top to
    bottom**, and the things worth carrying out of that reading are the ones no
    check can see. A dead import breaks nothing and costs nothing, which is
    exactly why it survives every other kind of attention.
26. **One word two of the builder's own screens declared separately, and only
    an entry could see it.** Read when the panel, the picker and the settings
    were copied. Both `js/build-picker.js` and `js/builder-settings.js`
    declared `ACTION_ENTRY = 'action'` - a row that does something rather than
    holding a value - and both published it. Two declarations of one word is a
    word that can be changed in one place and not the other, which is bad
    enough; worse is what happens when both reach one entry, because **a name
    two modules export is dropped from a star re-export in silence**. The
    builder's entry would have carried neither. Reading 16 found the same shape
    in the placements and the two `DEFAULT_SEGMENTS`, and the answer there was
    to make them two names; here the right answer is the other one, because the
    two really are the same word: it is declared once, in
    `js/support/panel-fields.js` beside the three entry kinds that were already
    there, and both screens publish it from there under the name they had. The
    general reading is that **a star entry is a check on a package's vocabulary
    and not only on its names**, and that nothing in a game can run it - the
    simulator does not import its own builder, so nothing there could ever have
    noticed.
27. **A bound that becomes a host's leaves every figure sized against it
    suspect.** Read when the start point's section was drawn. Phase 8 let a
    registered kind declare the heights a start point may be set at, so a car's
    band is nought to twenty feet where an aeroplane's is a hundred to ten
    thousand, and `test/vehicles.test.js` held the two bands equal at both
    ends. What neither phase asked is what *else* had been written for the old
    band: the row declared `step: 50`, fifty feet at a press, which is right
    across ten thousand feet and is the whole of a band of twenty. A game could
    register a band whose row read nothing but its two ends. The step is the
    builder's own band's alone now, and a kind's own band is stepped off its
    own bounds the way every undeclared range is. The reading: **a phase that
    makes a bound configurable has to read every constant in the same
    declaration**, because a step, a default and a format are all sized against
    the bound that just stopped being fixed - and none of them fails a test
    written before the bound moved.
28. **A word on the screen is the parked row's data too, and a constant is the
    whole of what a port can do about it.** Read when the dock was copied.
    Reading 19 settled that the vehicle tile's *data* - its id, its key, its
    mark, its words and its two mode subjects - comes across untouched while
    its *names* lose the flight word, and Phase 17 hands the data back with the
    row. The dock is where that rule meets a word somebody reads: the band over
    the kinds said `SELECT PLANE`, written into the section, and a game
    registering cars would read it over its cars. Renaming it is a rename this
    plan may not make, and leaving it inline is leaving Phase 17 to find it by
    reading 1,600 lines. So it is `VEHICLE_SECTION_HEADING`, carrying the word
    it carried, with one place to take it from - and `test/build-help.test.js`
    names the three rows of the control list that are the tile's for the same
    reason. The general reading: **where a phase may not change a host's word,
    it can still make the word addressable**, and that is the difference
    between a later phase doing its work and a later phase doing a search.
29. **Six modules read as split are whole, and the import graph says so in one
    pass.** Read when the drawing was copied. The plan's first pass called
    `terrain.js`, `sky.js`, `weather.js`, `day-night.js`, `weather-math.js`
    and `world-tiles.js` split, each with a sentence about the half the flight
    keeps. Read against who actually imports them, five of the six have no such
    half: `weather-math.js` is read by `sky.js`, `weather.js`,
    `world-conditions.js`, `environment-file.js` and `settings.js`, and with
    the first two on this side of the line under D8 the flash and the wind the
    row reserved for the flight are read by the package and by nothing else.
    `day-night.js` is the same shape - its cycle is read by `sky.js`, and a sky
    that could not turn a day would leave every host writing the clock a
    world's own conditions already describe. `terrain.js` is the one with a
    real seam in it, and the seam is not code: streaming is the game's to
    **drive** and the package's to **do**, so the class comes whole and the
    game calls `focusOn` with where its player now is. The general reading:
    **a row that names the half a host keeps has to name the module that reads
    it**, or it is describing an intention rather than a graph. A sentence that
    cannot name one is a row that should be read again before the phase that
    copies it starts.
30. **The drawing cannot be imported by the suite, and that is a shape rather
    than a gap.** Read when the first module naming `three` was copied. The
    peer is optional and no copy is shipped, which is what lets `npm test` and
    the Pages workflow run with nothing installed - the README says so and
    `test/drawing.test.js` holds it. So the six modules that name it are
    checked two ways: their text, in Node, for every export and every rename;
    and the real modules in a headless browser, by `tools/draw-check.mjs`,
    which draws a world against `three` from the CDN the host's own page pins.
    The source had already settled this pattern without naming it -
    `test/world-record.test.js` and `test/day-night.test.js` both read
    `js/terrain.js` and `js/sky.js` as text for the same reason - and what this
    phase adds is the other half, which no amount of reading can do.
31. **A note that promises a case for a phase that has passed is worse than no
    note.** Read when the drawing's own deferred cases were put back. Two test
    files carried a head note listing cases waiting on a later phase, which is
    the rule [reading 22](#what-the-source-said-that-the-plan-did-not) set. Four
    of those cases were waiting on Phases 4 and 12, both long past, and the
    notes still read "arrives in Phase 12". The notes were true when written and
    nothing re-reads them, so the debt went quiet exactly where the rule was
    meant to keep it loud. All four are back, with the two this phase owed. The
    general reading: **a phase that closes a deferred case re-reads every note
    in the file it is editing**, because a note naming a phase number is the
    one kind of comment that expires.
32. **A layer split into modules needs the calls written down, or it is a
    ring.** The host's builder is one class of 241 methods as this was read, and every one of
    them reaches the rest through `this`. Split by surface - which this page's
    method table asks for, so no file is the size of the original - those
    reaches become imports, and the dock draws the ground, the ground draws the
    overlays and the overlays read the dock: a ring, which
    `tools/check-boundary.mjs` refuses. The answer is that each surface knows
    only what it is handed: `js/view/session.js` carries the calls as plain
    properties and `js/view/builder.js` fills them in, which is the same reading
    the one class had, written down. Twenty-three of them, each named in
    `wireCalls`. The alternative - one file - is the thing the table was written
    to avoid.
33. **The whole layer loads where nothing is installed, bar twenty lines.**
    [Reading 30](#what-the-source-said-that-the-plan-did-not) said the drawing
    cannot be imported by the suite because six of its modules name the
    renderer, so what the suite holds is their text. The view layer looked like
    the same case - it is the layer closest to a game, and the two things the
    host asked a renderer for are a `Raycaster` and a `Vector3`. Both turn out
    to be reachable without an import: a camera a game hands over has a
    `position`, and `position.clone()` is a vector of whatever kind that
    camera's own library makes. `js/view/projection.js` is the whole of that,
    and the arithmetic inside it is the library's own. What is left is the model
    reader, which really does name `three`, and it is reached through
    `view.models` rather than through an import - so `js/view/mount.js` is twenty
    lines that fill it in and every other module of the layer is imported and
    driven in the suite. The general reading: **ask what a renderer is actually
    being asked for before concluding a layer cannot be loaded without one.**
34. **A sheet resolves an address against itself and a page resolves one
    against the page, so one folder of art cannot be named in both.** Six rules
    of the host's stylesheet name a canvas's picture, as
    `url('assets/builder/thumb-highlands.png')`, which the page resolves against
    itself. Every mark the code draws is named the same way, by `BUILDER_ART`,
    which an `<img>` resolves against the page too - so in the host the two
    agree. In a package the sheet is at `css/builder.css` and the art beside
    `js/`, so a sheet naming the folder would resolve it against `css/` and a
    game pointing the art elsewhere would have had to move both. The six rules
    are not here: `cardThumbnail` writes the picture onto the card, which is
    where the one folder is already named. What stays in the sheet is where the
    picture is drawn and how big, which is layout.
35. **Source order is a fact about a stylesheet, so the rules come across in
    it.** The obvious shape for 158 rules lifted out of a page is to group them
    by the surface they style. The `@media (pointer: coarse)` block forbids it:
    four of its fourteen floors only work because they are declared below the
    rule they override, two rules of one specificity being decided by which came
    last. So `css/builder.css` is in the order the host's sheet had it, down to
    the four at-rules standing where they stood, and the one thing added is the
    custom properties at the top. The general reading: **a stylesheet is a
    sequence and not a set.**
36. **An entry that reaches the renderer cannot also be the entry the suite
    loads, so it is two files.** `three` is a peer the host supplies and no
    copy ships, which is what lets `npm test` and the Pages workflow run with
    nothing installed - the README promises it. The entry carries `drawWorld`
    and `mountBuilder`, so one import opens the builder; both reach the
    renderer, so the moment they were on it nothing in Node could load it, and
    the check that holds every name of the entry against the module it came
    from is a check that has to load it. The answer is the one
    `js/view/mount.js` already made over `js/view/builder.js`: the renderer's
    half is three lines, and everything else is `js/entry-parts.js`, which
    loads anywhere. The general reading: **where a module must be two things
    at once, split it at the import that is the difference, and make the half
    that cannot be loaded as small as the language allows.**
37. **A relative address resolves against the page, so the art a package ships
    is not where a host's page thinks it is.** Reading 34 settled that the art
    folder is named in one place, resolved against the page rather than against
    the stylesheet. That is right in a repository whose own page sits beside
    `assets/`. It is wrong the moment a game loads the package from somewhere
    else: the marks are beside the modules there, and `assets/builder/select.svg`
    resolves against the game's own page, which has no such folder. A scratch
    page served one folder down drew sixteen broken images, which is exactly
    what a game taking the package from a CDN would draw. So `art` is an option
    at the mount, over the one substitution `artAddress` makes, and `D9`'s
    arrangement - a page naming the package on a CDN in its import map - needs
    it. The general reading: **a package that ships files its code names by
    address has to let a host say where those files are, because "beside the
    code" and "beside the page" are the same folder only in the repository
    that wrote both.**

38. **A constant two readers share is a table; a table a person chooses between
    is a module.** The simulator moves its build camera from four frozen rows in
    `js/build-camera.js`, read by the handler and by the control list alike, and
    that arrangement is exactly right for one table: the list cannot describe a
    press the view does not answer to. Phase 16 asks for twelve of them, one for
    each 3D program the builder follows, and the first attempt at it was a second
    constant beside the first. That is the arrangement the one table was written
    to avoid, one step along: two tables, and a handler choosing which to read,
    is a handler that can read one while the list reads the other. So the table
    left the camera altogether and became `js/navigation.js`, which holds every
    scheme and the one question a handler asks - what does this press mean under
    the scheme in use - and `js/build-camera.js` reads it, as the control list
    does, as the settings do and as the keys do. The constants the four rows were
    published under are still exported, derived from the `builder` scheme rather
    than written twice, so nothing that read them had to change. The general
    reading: **when a constant becomes a choice, move it out from under the one
    reader that owned it and leave that reader asking the same question of the
    new owner, or the readers start answering it separately.**
39. **A press of a different shape contains a plainer one, so specificity has to
    be weighted and not counted.** Two rows of one scheme can answer one press:
    Blender's orbit is a middle drag and its zoom is Ctrl and a middle drag, and
    the reading is the one that names more of the press. Counting the named
    modifiers settles that pair, and it settles it the wrong way round for
    Fusion, which pans on a middle drag and fits the view on a double middle
    click: the pan names three modifiers as off and the double click names only
    the second click, so the count made the pan the reading and the second click
    of every double click panned. What a row names about the *shape* of a press -
    another button held, a second click - is worth more than what it names about
    the keyboard, because a press of a different shape is a different press and
    not the same one under a modifier. The general reading: **where a rule
    resolves between two matches by how specific each is, the measure has to
    weigh the kinds of specificity, because one kind can contain another.**

40. **A list is opened by giving every reader of it the list to read, not by
    giving the module a second one.** The tool table came across closed and was
    read by name in twenty places: the palette, the panel, the keys, the control
    reference, the settings. The first shape tried for opening it was a registry
    the mount registered into, which is one module-level list again with another
    name on it - two builders on one page would have shared it, and a tool one
    game defined would have been on the other's palette. What works is the
    opposite: the list is a value the session carries, every row reader takes
    the list it looks in as its last argument, and the module's own fifteen are
    the default. The general reading: **a table that becomes a per-caller answer
    stops being a module's state and becomes a parameter, and the way to know it
    is done is that nothing reads it by name any more.**
41. **A question asked of a name is a question only the namer can answer yes to.**
    `choosesVehicle` and `placesStartPoint` asked whether a tool's section
    carried the subject `flight:plane` or `flight:start-point`, which was fine
    while the one tool that asked them was parked on the package's own list under
    a flight simulator's words. Handing the subject back to the host made both
    questions unanswerable for anybody else: a driving game's section reads
    `Insert asset<mygame:car>`, and no amount of string matching makes that a
    vehicle. So a section declares a **role** - which of the builder's own pieces
    of machinery runs it - and the subject goes back to being what the section is
    *called*. The general reading: **when a vocabulary becomes a stranger's to
    write, every question the code asked of its words has to move to a field the
    code owns.**
42. **A format whose field list is closed needs two versions the moment one
    field is open.** D10 gives a game one part of the file, and a reader from
    before it refuses a field it does not know - which is the whole reason a tool
    that wanted to keep something could not be written. Writing every file as a
    new version would have made every world already saved read as newer than the
    reader that wrote it; writing every file as the old version would have had
    older readers call a perfectly good world broken. So the version is the
    *world's* answer and not the writer's: a file carrying nothing under `host`
    is written as version 1, byte for byte as before, and one that carries
    something is written as version 2. The general reading: **a version number
    is a statement about what is in a file, so a format that gains an optional
    field gains a version that is decided per file rather than per build.**
43. **A clamp written into a gesture is a clamp only one state can have.** The
    source has one camera over a canvas and holds it over what is being built:
    the tilt between 10 and 85 degrees over the ground, the point it turns about
    between two heights, and both written into each piece of arithmetic where
    they are used. Phase 18 adds a second state - explore, which is the same
    world looked at rather than worked on - and it needs the opposite of every
    one of those limits: level, up, and off the ground. The first shape tried
    for it was a second set of functions, and that is a second camera, which is
    the one thing explore must not be: two sets of arithmetic over one kind of
    state is two ways for a drag to mean different things. What works is moving
    the clamps out from under the arithmetic and onto the state, beside
    `nearest`, `furthest` and `reach`, which were already there - so one orbit,
    one look, one fly and one pan serve both states, read under whichever limits
    the state carries, and a state that names none reads exactly the constants
    that were written into each clamp before there was a range. It is reading 38
    one layer down, and the general form of it: **a constant two states would
    answer differently is a field of the state, not a line in the function.**
44. **A surface that is laid out after it is measured is a surface measured
    wrong.** The builder writes where the tool column ends onto the document, so
    the control list under it stops short of a tile; it writes it when a surface
    changes, which is the moment a draw happens, and the column goes on growing
    after that - a tile's mark arrives from the network and the row it is in
    gets taller, and nothing calls a draw for an image that loaded. Nothing in
    the suite could see it, because a standing-in page lays nothing out; the
    first photograph taken of the builder for the documentation showed the
    control list over the last two tiles. The answer is to watch the box rather
    than to write the figure at every moment that might have changed it, which
    is `ResizeObserver` and is the one reading that answers the question being
    asked. The general form: **a measurement taken on a change you can name is a
    measurement that misses every change you cannot, and a layout has more of
    the second kind than of the first.**

## What this page does not decide

- **How a method is split.** The table says which of them split and which of
  the game's modules each answers for. Where the seam falls inside the method
  is the work of the phase that moves it, and that phase amends its row.
- **What the host supplies.** [The host contract](host.md) holds that, and
  each phase fills its own row as it meets one.
- **What becomes of an original.** `port-map.json` at the repository's root
  holds one row per thing taken, with where it was, where it is, the version
  it was copied at, and whether the game removes, re-exports, rewires or
  keeps what it had. The switch is worked from that file.
