# The public names

Everything this package publishes, written down.

From the phase that opened the tool list, a game may write a tool of its own out
of the parts the builder's own tools are made of. That turns every name on these
entries into a promise: a name dropped or renamed is a game's own tool that
stops loading, and its author finds out at a press rather than at a version
number.

So the names are recorded and checked. **A public name is dropped or renamed
only with a major version.**

## Where the list is

[`names.json`](names.json) holds every name, by the subpath it is on. It is
written by `node tools/public-names.mjs --write` and held by
`test/public-names.test.js`, which fails both ways round: a name that is gone,
and a name that is published and not recorded.

| Subpath | What is on it |
| --- | --- |
| `.` | The builder: the editor, the tools, the session, the pointer's answers, the panel's rows, the file dialogues, and everything a tool of a game's own is made of. Plus the five that reach the renderer - `drawWorld`, `mountBuilder`, `createBuilder`, `BUILDER_NEEDS` and `BUILDER_MODELS`. |
| `./editor` | The same, less those five. It needs no renderer, so a game can keep its own tool definitions in files that load with nothing installed - which is how `examples/tools/` is written. |
| `./environment` | The environment runtime: what a built world is, the elements it is described in, the file it is kept in, the kinds a game registered, and the part of that file a game's own tool keeps its data in. A game that only reads worlds imports this and pulls in no editor at all. |
| `./drawing` | `drawWorld` on its own. |
| `./mount` | `mountBuilder` and `createBuilder` on their own. |

## What a tool of your own is made of

The parts the guide at [custom tools](../custom-tools.md) builds on, all of them
on `.`:

| What | The names |
| --- | --- |
| A tool, defined | `defineTool`, `ToolRefused`, `TOOL_FIELDS`, `SECTION_FIELDS`, `TOOL_HANDLERS` |
| A mount's whole list | `toolSet`, `BUILTIN_TOOLS`, `TOOLS_ALWAYS`, `TOOL_KEY_POOL` |
| What a section does | `mode`, `modeIs`, `modeType`, `MODE_VERBS`, `MODE_KINDS` |
| What the builder runs it on | `SECTION_VEHICLE`, `SECTION_START_POINT`, `SECTION_ROLES`, `sectionInRole` |
| What a handler is handed | `toolContext`, `hostStep`, `runHostHandler`, `TOOL_STOPPED` |
| The ready-made vehicle tile | `vehicleTool`, `VEHICLE_TOOL_ID`, `VEHICLE_TOOL_MARK` |
| Declared ranges, which a panel's rows are drawn from | `scalar`, `choice`, `toggle`, `color`, `getElement`, `resolveConfig` |
| What a card places | `OBJECT_TYPE`, `placeObject`, `objectConfig`, `GROUP_TYPE`, `placeTemplate`, `prefabById`, `readRecipe` |
| Regions of the ground | `isFootprint`, `footprintBounds`, `footprintWeight`, `moveFootprint`, `combineFootprints` |
| Brushes and stamps | `COVER_BRUSH`, `PAINT_BRUSH`, `coverStamp`, `paintStamp`, `strokeStamp` |
| The kinds a game registered | `vehicleRegistry`, `vehicleCards`, `vehicleIds`, `isVehicleId` |
| The part of the file your tool keeps its data in | `HOST_FIELD`, `hostDataOf`, `withHostData`, `hostPlacements`, `worldVersion` |

## Reading the list

```bash
# what is published now
node tools/public-names.mjs

# the record written again, after a phase that adds names on purpose
node tools/public-names.mjs --write
```
