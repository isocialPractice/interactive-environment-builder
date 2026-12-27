# The tools, and what a canvas answers to

Fifteen tools down the left of a canvas, a sub-palette under three of them, and
one table of inputs that both the builder's own handlers and its control list
are read from - so the list cannot describe a gesture the canvas does not answer
to.

A game that mounts the builder gets all of this and writes none of it. What a
game does supply is in [what a game supplies](host.md); what each tool writes
into a world is in [the world file](format.md). A game's own tiles stand among
these fifteen, and making one is [tools of your own](custom-tools.md).

## The builder's screen

![A diagram of the builder's screen, with each part numbered: the tools, the panel, the control reference, the build and explore button, the picker, and the game's own view behind them](images/screen.svg)

The picker is the first screen, and a canvas is what is behind it once one is
chosen:

![The picker: six canvases as cards, with START and BACK under them](images/picker.png)

![A canvas with MOUNTAIN live, and the panel on the right showing what it will drop](images/panel.png)

## The tool column

| Tool | Key | What it does |
| --- | --- | --- |
| SELECT | `Q` | Look around the canvas |
| LASSO | `B` | Draw a region the tools below are clipped to |
| MOUNTAIN | `U` | Drop a mountain at a click |
| GRASS | `G` | Lay grass by dragging |
| SAND | `N` | Lay sand by dragging |
| WATER | `T` | Lay water by dragging |
| SNOW | `K` | Lay snow by dragging |
| RUNWAY | `R` | Place a runway or an airport |
| FREE PAINT | `I` | Brush a colour onto the ground |
| ERASE | `E` | Take an element away through a stroke |
| EXTRUDE | `X` | Draw a shape and pull it up |
| SCULPT | `3` | Shape the ground with a brush |
| INSERT CITY | `J` | Place buildings, roads and parks |
| ACCEPT AND EXIT | - | Leave the builder (Esc) |
| SAVE / LOAD | `2` | Save this world to a file, or load one |

A game's own tiles stand among these, each after the tile it named and on a key
nothing above it holds - see [tools of your own](custom-tools.md). The vehicle
tile is one of them: it used to be a row of this table with a game's words on
it, and it is now a definition a game asks for.

The keys above are where they stand with nothing moved. A person may move one,
and a game that already stores such a map hands it over: `toolForKey(code, keys)`
reads `{ [id]: code }`, so the keys people moved still choose the same tiles.

`TOOL_KEY_POOL` is the letters and digits a tool may be put on - the ones
nothing a canvas already reads answers to. `reservedBuildKeys({ keys, pool })`
is the whole list the builder wants while it is open, read off the control
reference's own rows, so a key the builder gains is a key it reports without
anybody editing a list. A game keeps clear of the pool rather than of where the
keys stand now, because a key can be moved to anywhere in it.

Two of the fifteen are not shapes to lay:

- **ACCEPT AND EXIT** leaves the builder, which is also what `Esc` does.
- **SAVE / LOAD** is the bar across the foot of the column rather than a tile.
  It is its words, set in the page's own type, which is why it is the one row
  with no mark of its own.

**The vehicle tile is a game's**, and is no longer a row of the table above.
A game that wants it asks for the ready-made definition -
`vehicleTool({ label: 'INSERT CAR' })` - with its own id, words, key, mark and
both subjects, and a game that does not want it has no vehicle tile and still
builds a world. The kinds it offers are whatever the game registered: a car, a
horse, a walking player. By D2 that is what makes a driving game, an RPG, an
adventure or a first person game possible at all, and the tile being a
definition rather than a row is what proves the parts a game builds a tool out
of are enough - it is made from nothing else.

## The three that open a sub-palette

| Tool | What opens under it |
| --- | --- |
| **LASSO** | Ten ways to draw a region: free, rectangle, ellipse, round rectangle, triangle, star, polygon, polyline, curved polygon and curved polyline. Every tool below the lasso in the column is clipped to the region it drew. |
| **EXTRUDE** | Seven shapes to draw and lift: rectangle, circle, triangle, polygon, star, polyline and polycurve. |
| **SCULPT** | Thirteen brushes: Raise and lower, Smooth, Flatten, Terrace, Pinch and sharpen, Smudge, Dig, Noise, Thermal erosion, Dunes, Hills, Plateau and Coastline. A press and hold on the tile shows them; the tile then draws whichever is in hand. |

The lasso's and Extrude's icons are cut out of one drawing each, by a view of
each tile's own box - which is why the two panels ship whole rather than as
twenty separate marks.

## What a canvas answers to

The whole of it, as the builder's own control list prints it.
`buildHelpLines(keys, scheme)` is where these come from: a game that shows one
help list for everything asks for the lines and places them in a list of its
own, and hands over where the keys stand so that a key somebody moved is a line
that moves with it.

The first rows are the camera's, and **they are the `builder` scheme's**, which
is the navigation a canvas answers to with nothing chosen. Choosing another
makes those rows read that one's presses instead, and they change together: see
[Navigation](navigation.md) for the whole list of schemes and for the vocabulary
the rows are named in.

| Input | What it does |
| --- | --- |
| `Drag (Select) or Right Drag` | Orbit |
| `Middle Drag (Select) or Shift+Right Drag` | Pan |
| `Wheel` | Zoom |
| `W/A/S/D or ↑/←/↓/→` | Move Across the Ground |
| `F` | Frame the Selection |
| `Home` | Reset the View |
| `Ctrl+Z` | Undo, With No Edit in Hand |
| `Ctrl+Shift+Z or Ctrl+Y` | Redo, With No Edit in Hand |
| `Click (Select)` | Pick a Built Element |
| `Shift+Click (Select)` | Add to the Selection, or Take It Out |
| `Shift+Drag (Select)` | Select Within a Marquee |
| `Delete` | Erase the Selection |
| `Alt+Drag a Handle` | Leave a Copy Behind |
| `Ctrl+C` | Copy the Selection |
| `Ctrl+V` | Paste Under the Pointer |
| `Drag (Lasso)` | Draw a Selection, or Within One |
| `Shift+Drag (Lasso)` | Add to the Selection |
| `Alt+Drag (Lasso)` | Cut From the Selection |
| `Drag (Lasso), then Shift` | Keep It Square or Round |
| `Click (Lasso)` | Place a Point, Double Click to Close |
| `Click (Mountain)` | Drop a Mountain |
| `Drag (Grass/Sand/Water/Snow)` | Lay a Stroke |
| `Click (Runway)` | Place the Chosen Template |
| `Click (Insert city)` | Place the Chosen Building, Road or Park |
| `Shift+Click (Insert city)` | Place a Road Without Snapping |
| `Drag (Free paint)` | Paint a Stroke |
| `Click (Free paint)` | Take a Colour With the Eye Dropper |
| `Drag (Erase)` | Erase Through a Stroke |
| `Alt+Drag (Erase)` | Put Back What Was Erased |
| `Drag (Extrude)` | Draw a Shape to Lift, or Within the Selection |
| `Shift+Drag (Extrude)` | Add a Shape to the Region |
| `Alt+Drag (Extrude)` | Cut a Shape From the Region |
| `Click (Extrude)` | Choose the Top or the Wall to Colour |
| `Drag (Sculpt)` | Sculpt the Ground |
| `Ctrl+Drag (Sculpt)` | Sculpt the Other Way |
| `Shift+Drag (Sculpt)` | Smooth the Ground |
| `Drag (Sculpt), then Shift` | Keep a Region Square |
| `[/]` | Resize the Brush, or a Region's Edge |
| `Shift+[ or Shift+]` | Step the Strength |
| `Press and Hold (Sculpt)` | Show the Sculpt Tools |
| `Hold CTRL` | Reach Select, and Go Back on the Release |
| `Q` | Choose Select |
| `B` | Choose Lasso |
| `U` | Choose Mountain |
| `G` | Choose Grass |
| `N` | Choose Sand |
| `T` | Choose Water |
| `K` | Choose Snow |
| `R` | Choose Runway |
| `I` | Choose Free paint |
| `E` | Choose Erase |
| `X` | Choose Extrude |
| `3` | Choose Sculpt |
| `J` | Choose Insert city |
| `2` | Choose Save / load |
| `Right Click` | Offer Deselect, on the Selection |
| `Drag a Handle` | Move or Shape What Is in Hand |
| `V` | Explore, With the Tools Away |
| `Esc` | Accept Edits or Save and Exit |
| `Enter` | Answer a Question |
| `O` | Builder Settings |
| `H` | Collapse List |

`H` collapses the list, and it opens by itself the first time a canvas does.

A game that wants navigation of its own - the gestures a 3D program uses, or a
game camera's - is Phase 16 of the port. Until then the table above is what a
canvas answers to, unchanged from the simulator the builder was lifted out of,
so a game that already had it keeps the gestures its people know.

## The art

Every tile's mark and every card's picture ships in the package, under
`assets/builder/`, so the builder opens with its icons on a machine that has
never seen the drawings they were cut from. There are thirty-nine files: a mark
for each tool, one for each nested sculpt brush, the two panels above, the
chevrons that bring a folded column back, the gear that opens the builder's own
preferences, the corner wedge that says a tile is a group, and a picture for
each canvas the picker offers.

A game that keeps art of its own passes `art` at the mount, and every mark is
read from there instead. The addresses are resolved against the page rather than
against the stylesheet, so the folder is named in one place and one place only.
