# Changelog

All notable changes to Interactive Environment Builder are documented in this
file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0-alpha.0.0.0] - 2026-12-25

### Added

- The repository: README with Getting Started, MIT license, roadmap in
  TODO.md, documentation site and its Pages workflow, logo and icon.
- The two entry points the package exports: the builder, and the environment
  runtime a game reads a built world through.
- The boundary between the package and a game, written down as a page, a host
  contract and a check the test suite runs.
- The environment runtime's base: the height and colour field a world is drawn
  on, the thirteen elements it is described in terms of, the regions an element
  is drawn through, and the tile seams and water surfaces that let one world be
  laid beside another. Nothing in it is named for flight: the strip that was a
  runway is a strip, and keeps the id the files already written use.
- The support layer under it: the terrain noise, the mountain density and the
  one compass frame everything that reads a bearing shares.
- The environment runtime's passes over that base: what an erasure takes out of
  the placements laid before it and what a put-back stroke hands back, the
  thirteen sculpt tools and what each does to the ground, and the eleven
  assembled worlds a canvas can start from - the five to choose between, the
  blank canvas, and the five a game mode opens over.
- A fixture holding every one of those worlds equal, field by field and vertex
  by vertex, to the world the code this package was lifted out of builds.
- The world file: the document a built world is written as, the reading that
  refuses a file which is not a world and names every problem with it, and the
  browser's own save and open dialogues. The format has a name and a suffix of
  its own, a game may write names of its own instead, and the reader accepts
  the older name as well, so no world already saved is refused.
- The JSON Schema the format is also described by, titled for the package,
  published on its documentation site and shipped in the package.
- The panel primitives and the element editor: the one row builder every panel
  that edits a declared range is drawn from, the keyboard half of typing a
  figure into one of those rows rather than stepping it there, and the panel
  that lists the elements a world was assembled from and moves each of their
  declared ranges.
- The field vocabulary under them, in the support layer: the two kinds a field
  is when it is chosen rather than stepped, the marks a stepped reading sits
  between, and how far either end of a gradient may be drawn from the colour a
  preset laid it down in. All three were the game's and are the package's now,
  which is what frees the panel of the game's own settings screen.
- A world written out of the panel, read back off its own text and handed to
  the panel again is the world it was: the document owns the half of a row a
  file carries and the panel puts its label, its note and its shut mark on top,
  so neither side has to import the other.
- The placements a built world has standing on it: what an object is and how it
  stands on the highest ground under its footprint, the group a template places
  and what it expands into, the catalogue of buildings, roads and parks each is
  assembled from, how a road piece joins the next end to end, the region a
  pointer gesture draws, where a world is entered from, the models a page loads
  and which role each may be put to, the conditions a world is played in, and
  the three fields - a name, hidden and locked - the outliner writes on a
  placement.
- The vocabulary a tool's section says what it does in, as a verb, a kind and a
  subject, which is how a game that adds a tool of its own names what it does in
  the same words as the builder's own tools.
- Two more cuts into the support layer: the clock a world's hour is read against
  and the three conditions its weather may be, both of which the runtime names
  and the drawing will draw; and the two scales a height is read on, with the
  factor between them, which the start point's own rows are drawn in.
- Every answer the runtime took as a parameter while the module that gives it
  was still to come is closed: the presets expand a group and hold an object
  back from the ground for real, an erase reads a lock, a sculpt gesture lays
  the figure its shape describes, and the file reader holds a group's figures, a
  placement's name, a start point, a model and a condition to what each may be
  rather than carrying it through.
- The vehicle registry, which is the last of those answers and the one design
  change in the port: a game registers the kinds its players travel in, each
  with an id, a name, a line read out under it, a mark, the ground it stands on,
  the room it needs over that ground, how high above it a world may be entered,
  and the rows the game's own panel draws for it. The builder asks the registry
  and knows nothing of what a plane, a car or a horse is, and a game that
  registers nothing still builds a world.
- A world built in one game opens in another. What the code this package was
  lifted out of asked as one question - is this an id, and have I got one by
  that name? - is two questions here: the readers hold a world's vehicle to
  being an id and carry it, and whether a game has a kind by that name is the
  game's own to ask.
  A driving game's world is no longer a world a flight simulator would refuse
  whole over one field. A vehicle field that is not an id at all is refused,
  which nothing checked before.
- How high above the ground a world may be entered is a registered kind's own
  where a game says so, the builder's hundred feet to ten thousand being right
  for an aeroplane and a hundred feet of air under a car. What a world file is
  read back against is unchanged, so a world is read at the height it was saved
  at wherever it is opened.
- The editor's tools, as the palette offers them: the sixteen tiles and the
  order they stack in, the key each is chosen on and the pool a key may be moved
  into, the mark each tile carries, the brush and the stamp a stroke is laid
  with, and the step a drag is gathered at. Four of them bring a vocabulary of
  their own - the ten regions the lasso draws and how a shape meets the
  selection already there, the seven shapes Extrude lifts with its three stages
  and the two surfaces a lifted block has, the thirteen sculpt tools as the
  flyout and the cards offer them with the two brackets that resize a brush, and
  the sixteen handles a placement is moved, raised, spread and turned by.
- Every one of those names is on the builder's entry, because a game that writes
  a tool of its own builds it out of them.
- The chevrons that fold the tool column away remember the choice under a name
  the package owns, and a game that already stored that choice under a name of
  its own hands it over, so what its people folded away stays folded.
- The one tile that is a game's rather than the builder's - the vehicle, which
  the simulator this package was lifted out of calls INSERT PLANE - keeps that
  game's id, words, key and mark while it is parked on the builder's own list,
  because a world already saved carries the id and a key somebody moved is
  stored under it. The package's own names for it are not that game's.
- What the pointer does over a canvas: whether a press was a click or the start
  of a turn of the view, where on the ground it is pointing, which placement is
  under it, which several a dragged rectangle reaches, and which object a ray
  meets where a tall building would otherwise be picked as the ground behind it.
- A built element is a write into the ground rather than a thing in the scene,
  so a pick is by placement: each one is asked how strongly it reaches the
  point, through its own region or through the peak it was dropped as, worked
  out again from its own stream. Nothing is cast against anything, so the
  pointer can be followed every frame.
- Where a ray meets ground that is sampled on a grid is solved cell by cell
  rather than searched for, which is what lets a summit one vertex wide be
  pointed at: the ray's clearance over a cell is a quadratic with that vertex in
  it, where a march half a cell wide steps straight over it.
- What is drawn over a canvas rather than written into it: the outline traced
  round whatever is under the pointer and round whatever is in hand, at exactly
  the weight a click there needs, so what is outlined is what a click would
  take; the gumball on the thing in hand; the rectangle a dragged selection
  draws; where a world is entered from; the ring a landscape brush covers; the
  region a stroke sweeps, as wide on the screen as it will be on the ground;
  and the grid a snapped move lands on, drawn coarser as the view pulls back so
  that a cell is never a speck.
- Where the view stands while a canvas is built, which is not the camera a game
  plays through: a point on the ground, a distance, a yaw and a pitch, every one
  a plain number, moved by the wheel, by a drag, by the keys and by the rows of
  a panel. `Home` frames the whole canvas and `F` frames what is selected
  without touching the angles the view was arranged at.
- How far a game already draws its own world is the game's own figure and the
  floor under a canvas's far plane, so opening the builder never shortens what
  was on the screen, and the air over a canvas is thinned to a share of what the
  game plays in, so its four edges can be seen.
- What a copy of a placement is: a clone with a stream of its own, because two
  placements sharing one are the same thing drawn twice, and a name numbered
  past every name already taken on its stem.
- What going back puts back: whole worlds rather than acts reversed, capped at
  fifty, with a run that makes a sequence of presses one step - so one drag of a
  handle is one step, pushed when it is accepted and not while it is made.
- The build session itself, which is the editor's state machine and the one
  thing every tool, every panel and every press reads: whether the builder is
  open and which of its two screens is showing, the tool in hand and the tool a
  held key reaches without leaving it, the edit in hand and what has been
  committed, the placement picked up again and the several selected together,
  the clipboard, the region a lasso drew, the stages an extrusion passes
  through, the undo stack, and the two questions asked before work is settled or
  the builder is left.
- What a game hands a session, each with a getter beside its setter: the kinds
  its players travel in, the models somebody loaded, the worlds it ships, the
  moments work is kept without being asked about, and how far a snap moves. A
  session fetches nothing and reads no screen, and one handed none of them still
  builds a world.
- A world built in one game opens in another, which is now true of the editor
  as well as of the reader: a session reading a kept or loaded world holds its
  vehicle to being an id and carries whatever it says, and the tile that chooses
  one offers a card only for a kind this game registered. Reading a field and
  choosing one are two questions, and a builder that asked them at one
  tightness would either refuse other games' worlds or offer cards it has not
  got.
- Work kept without the question being asked, at whichever of three moments a
  game's settings named - the next press that draws, the way out, another tool -
  with a stroke tool's strokes joined into the one placement they would have
  been accepted by hand as, and nothing else joined, because a mountain or a
  strip is one thing where it stands.
- What the person sees while a canvas is open. The dock down its right side,
  which is one panel pointed at the edit in hand or at the live tool's own rows
  - the camera written out for Select, a draft's own ranges with the accept and
  cancel that settle it, the strip templates, the city's categories, the
  lasso's regions, Extrude's stages, the sculpt group's cards, the paint
  brush's three sections, the world's own elements folded one to a heading, the
  rows several selected placements share, the outliner, the files, and the two
  histories and two snaps pinned under the heading because they belong to the
  session rather than to any panel.
- The cards a canvas is started from, read off the environment registry rather
  than written out, so a world added to the registry is a card without an edit.
- The builder's own preferences, as declared rows under five headings: when
  work is kept without being asked about, how fast the view moves, how far a
  snapped move and a snapped turn land, which modifier reaches Select, and the
  key each tool is chosen on - each walked past the keys its neighbours hold,
  so two tools can never share one. A game passes the storage, the name they
  are kept under and the title the card carries, and one that stored them under
  a name of its own keeps what its people set.
- The list all four of those screens are walked with: one cursor over a set of
  rows, the eight keys that walk it - which are the eight a canvas moves its
  view on, so a hand that has just been building does not move - the three that
  choose, and the pointer that follows, with the one reading that tells a hand's
  movement from a row sliding under a resting mouse.
- The control reference: sixty-four rows saying what a canvas answers to, every
  one written from the table its handler reads rather than from a spelling of
  it, so the list cannot name an input the canvas does not answer to. A key
  somebody moved is a line that moves with it, and a game may ask for the lines
  and place them in a list of its own.
- The whole of what the builder reserves while it is open, read off those rows:
  every key, every combination, the pool a tool's key may be moved into, and
  the three the rows cannot carry because they are answered where there is no
  canvas. A game keeping clear of the builder's keys asks once.
- The worlds a game ships as a starting point: the folder's own list, read the
  way a world file is - never throwing, refused whole with the first problem
  named, and a folder nothing could be fetched from answering with no worlds
  and no problems rather than an error. The list carries a format name of its
  own and the reader accepts the older one, as the world file's does, and the
  folder and the suffix are a game's to name.
- The vehicle tile's cards are the registry's, which closes the last of the
  five places the builder knew what an aeroplane was. The row that says which
  kind a loaded model travels like offers the kinds a game registered and no
  others, and a game that registered none gets a tile that says so where its
  cards would be.
- Two more cuts into the support layer: what is written on a key, which is all
  the builder's settings wanted of a game's own binding screen, and the
  vocabulary a declared screen's rows are drawn in - a value stepped along its
  settings or over a span of numbers, a box, and the way out - which is all they
  wanted of a game's own settings screen.
- The drawing: what turns a built world into a scene. The ground, as one mesh a
  tile over an endless grid of them, with every join between two tiles closed
  and lit again over the band it moved rather than over the whole tile; the
  objects a tile stands, instanced a recipe at a time with the roads draped
  over the ground under them; the models a player loaded, read through the
  renderer's own loaders; the sky, the fog, the sun walking the day's arc and
  the fill under it; and the weather over all of it - a cloud deck, rain that
  follows the view, and lightning, every texture of it drawn on a canvas rather
  than fetched.
- A third entry, `/drawing`, and one call behind it: a game hands over a scene
  and a world and gets back the three of those standing in it and wired to each
  other, with one call a frame, one to follow a player across the world, one for
  each of the conditions a world outranks a game's settings with, and one that
  gives every bit of it back. A game that draws worlds of its own uses the three
  separately, or none of them.
- The renderer as an **optional** peer dependency, named by its bare name and
  never shipped: a game installs it or resolves it in a page's import map, and
  a game that only reads worlds installs nothing at all. The suite runs with
  nothing installed, which is why the six modules that name the renderer are
  held by reading them in Node and drawn for real in a headless browser by
  `tools/draw-check.mjs`.
- Three more cuts into the support layer, which closes the last of the six the
  boundary page named: the endless tile grid a world is laid on, the light at an
  hour and the sun's place in it, and the arithmetic of the deck, the rain and
  the strikes. Each had come half across with the world's own conditions and is
  whole now, with the drawing that reads the rest.
- A static server and a drawing check in `tools/`, neither run by the suite: the
  server has a second read-only root, so the check can draw one world through
  this package and the same world through the code it was lifted out of and
  compare the two frames pixel by pixel.
- **The builder's hands: one call puts the whole of it on a page.** A game
  hands over its renderer, its scene, its camera and the world the drawing gave
  it back, and gets a builder: the ten blocks of markup made rather than written
  into its HTML, the stylesheet, the pointer and the keyboard listened for, the
  tool column, the dock, the picker, the element editor, the preferences card,
  the control reference, the popup, the flyout and the two questions a canvas
  asks - and a handle to open it, drive one frame of it, hear what it did, and
  take every bit of it back off the page. A game writes no handler, no element
  and no style of its own.
- The ids and the ARIA labels are the ones the page this was lifted out of had,
  unchanged, so a page that styled or tested one of them by id still finds it.
- The styles with them: 158 rules, in the order that page had them, because a
  stylesheet is a sequence - fourteen of them hold every answer in the dock to a
  32 pixel floor for a fingertip, and four of those only work because they are
  declared below the rule they override. Every colour, the typeface and the two
  figures the column and the dock are built on are custom properties standing at
  the value they had, so a game puts its own on `:root` and the whole of the
  builder follows.
- Twenty-two more rows of what a game supplies, every one with a default: where
  the markup goes, whether the sheet is inserted, the window the builder
  listens on, when its surfaces come off for a picture, whether it may open at
  all, which world the game is holding, what the air over a canvas goes back to,
  the four storage names, the model reader, and the two marks a stepped row is
  drawn between.
- What the browser keeps between sessions that is too large for a key and a
  value: the models somebody loaded and the one world the builder last kept, in
  a database whose name, version and two stores a game may pass its own of - so
  a game that already kept models under a name of its own keeps them.
- The one world a file brought, kept as its own text under a key a game may
  pass, and read back through the format's own reader every time rather than
  trusted for having been kept.
- The keyboard is the builder's while it is on the screen, read in the capture
  phase, and a key it took is kept from a game's own listeners. Its three
  screens are modal over each other in one order: the preferences over whichever
  opened them, the element editor on its own, and a session over everything.
- A view check in `tools/`, not run by the suite and the companion of the
  drawing check: it serves the repository, mounts the builder over a real
  renderer in a headless browser, and works it the way a hand would - open the
  picker, start a canvas, choose a tool by a click and by its key, press on the
  ground, draw a stroke, step the history back, move the view by every press the
  gesture table names, save a world, and dispose.
- One import that opens the builder. The drawing and the mount are on the
  package's own entry beside everything else it carries, and each is still on a
  subpath of its own for a game that wants one without the other.
- The builder's art: a mark for every tool and every nested brush, the two
  panels the sub-palettes cut their icons from, the chevrons that bring a folded
  column back, the gear, the corner wedge that says a tile is a group, and a
  picture for every canvas the picker offers. Shipped in the package, so the
  builder opens with its icons on a machine that has never seen the drawings
  they were cut from, with the tool that refreshes them from the designer's own
  folder beside them.
- Where the art is served from, as one option at the mount. A game that keeps
  art of its own, or that loads the package from a CDN, says so once and every
  mark is read from there.
- A world to open on the first day, with the list its folder carries, both
  written under this package's own format names.
- A demo page, and the same page published at `demo/` on the documentation
  site. It is the whole of what a game writes: a renderer, a scene, a camera,
  one call that draws a world and one that mounts the builder over it, with no
  handler, element or style of the builder's in it. Saving downloads the file in
  the visitor's own browser; the page sends nothing anywhere.
- Three pages on the documentation site: the world file, the tools, and what a
  canvas answers to. The last is printed from the builder's own control rows, so
  the page cannot describe a gesture the canvas does not answer to.
- Navigation a person chooses, two ways: by 3D program, with a scheme for each
  of Blender, Rhino, SolidWorks, SketchUp, Maya, 3ds Max, Fusion, FreeCAD,
  Unity, Unreal Engine and Godot, every row of each checked against that
  program's own current documentation; or by camera control, one row at a time,
  which starts a scheme of the person's own from whichever program they were on.
  With nothing chosen the view answers to the presses it always answered to, and
  a preference stored before any of this existed reads as that one.
- The vocabulary those schemes are written in: twelve camera controls, each with
  the other names it goes by and a sentence saying what it does, and four
  styles, which are the orbit's own, what it turns about, what a zoom closes on,
  and which way the wheel comes nearer. The builder's settings and its control
  list both read these names, so the list reads the way the thing it names is
  spoken about elsewhere.
- The camera arithmetic those schemes need, each a named function over the same
  orbit: a look, a fly, a roll, an aim at a new point, a dolly, a frame of the
  whole canvas, a trackball orbit beside the turntable one, and the camera's own
  up, which is the world's own until something leans the view.
- Two rules every scheme is held to by the test suite. **One press, one meaning:**
  no press may answer two camera controls, and a scheme that takes a press the
  canvas already reads carries a line saying what it took. **Keys follow a
  program only where the key is free:** no scheme takes a key a tool, a command
  or the host is on, with the keys a fly reads while its press is held as the one
  written-out exception. Two things no scheme may cost: a right click still opens
  the popup, and Select's plain left click still picks.
- Four things a game may say about navigation: the scheme the builder opens on,
  which schemes it offers, a scheme of its own, and the keys it reserves. A game
  that says nothing gets the builder's own and the whole list.
- A fifth page on the documentation site, Navigation, carrying all of the above
  and naming the page each program's rows were read from.
- **Tools a game makes itself.** The tool list was closed: every tile was
  declared inside the package and nothing a game wrote could join them. A game
  now hands its own definitions to the mount and they stand on the palette
  beside the builder's own, each after the tile it named, on a key nothing else
  holds, with a row on the control reference and a row under `TOOL KEYS` on the
  builder's settings. A tool belongs to the mount it was given to, so two
  builders on one page share no tool list, and a mount given no tools is the
  builder exactly as it was.
- Two shapes a tool comes in. **Made of data:** a few cards and the rows they
  step, said in the same vocabulary the builder's own sections are said in, with
  the package doing every bit of the work its own inserting tools run on - so
  the commonest tool a game wants is a list and no code. **Written by hand:**
  handlers for the press, the drag, the release, the pointer's movement, the
  keys nothing else reads, the overlay and the panel, each handed one context
  object through which a game's code reaches the builder.
- Three rules a game's own tool is held to, so one cannot break the builder: a
  change outside an undo step is refused, a handler that throws is caught - the
  step undone, Select made live, the line said, the game told through an event
  with the error on it - and whatever a handler does inside one step, one undo
  puts all of it back, because it was one press. A panel is described as rows of
  data and drawn by the builder, so every tool's panel looks alike, works from
  the keyboard, and cannot carry a script.
- A game may leave one of the builder's own tiles out, by its id, when it has no
  use for it - a driving game has no runway - and the palette, the keys, the
  control reference and the settings lose it together. Never the one a canvas
  opens on, the way out or the bar a world is saved from. A world that already
  holds what a left-out tool made still draws it and still saves it.
- **The vehicle tile is a game's.** It used to be the one row of the package's
  own list that belonged to a game, carrying a flight simulator's words. It is
  now a ready-made definition made out of nothing but what the package
  publishes, with its id, its words, its key, its mark and both its subjects the
  game's to set - which is the proof that the parts a game builds a tool out of
  are enough. A game that does not ask for it has no vehicle tile and still
  builds a world. What makes a section the vehicle's is its declared role and
  never the word it names, so a driving game's section reads `Insert
  asset<mygame:car>` and the builder answers it the same way.
- **A game's own part of the world file.** One optional `host` part, on the
  world and on a placed thing, where each game keeps what its own tools make
  under a name it chose - a race's checkpoints, a flag's team. Nothing in it is
  ever run, a builder that does not know a name keeps that name's data and
  writes it back as it was read, a file holding none is written exactly as it
  was written before the field existed, and one holding some is written as
  version 2, so an older reader says the file was saved by a newer version
  rather than calling it broken. The environment runtime reads it, so a game
  finds what its own tool made without the builder being on the page.
- How the things a game's tool placed are drawn: a function handed the placement
  that gives back the object to show, made with the game's own renderer, with
  the thing drawn from its recipe like everything else where it gives back
  nothing.
- Every name the package publishes, written down and checked both ways round -
  a name gone, and a name published and not recorded - because a game writes its
  own tools out of them. From here a public name is dropped or renamed only with
  a major version.
- Two worked tools shipped beside the demo, which are three of the tiles on the
  live page: one made of data with three cards and a point the world holds, one
  written by hand that drags a line and stands posts along it, and the
  ready-made vehicle tile under the page's own words. The boundary check reads
  them and fails on an import that reaches into the package rather than naming
  its entry.
- Two more pages on the documentation site: Tools of your own, which is the
  whole guide, and The public names.
- Explore, which is the builder's second state: the world as built, the tools
  away, and a camera moved freely through it. It is a way of looking and not a
  way of playing - no vehicle, no physics, no goal, and nothing in it that
  changes a world, which a case holds by saving the same world byte for byte
  either side of it. One key and one button switch between the two states from
  either of them, the button being the one surface on the screen in both; the
  presses that turn the view are whichever scheme the person chose, with no tool
  in the way; and the view may look level and up and leave the ground, which a
  canvas holds it back from. It opens at the world's start point, looking the
  way that point faces, and holds the camera above the ground and within reach
  of the world so nobody gets lost. Offered and never imposed: a game with its
  own way of leaving build mode calls none of it and sees no change.
- The camera's own limits read off the state rather than written into each
  gesture, which is what lets explore be the same arithmetic under wider
  clamps rather than a second camera.
- A row on the builder's settings for the key explore is switched on, which
  steps clear of every key a tool holds, and a line on the control reference
  saying where it stands.
- A fixed menu down the left of every page of the documentation site, with the
  pages in two categories, the page being read marked, its own sections listed
  under it, and a bar with one button on a narrow screen. Every page is in it,
  and a case holds that both ways round.
- The project's own graphics, every photograph taken from the running builder:
  the builder over the sample world, explore, the panel, the picker, a tool a
  page made itself, a labelled diagram of the builder's screen, and a picture a
  link to the site shows. The tool that takes them is `tools/shots.mjs`, and the
  record it writes is what the suite holds the pages against.
- The roadmap the builder came with, carried over whole and written as this
  repository's own: the sculpt tools still to be drawn, the starter worlds, the
  export formats, the game mode builder and the three faults somebody found in
  the builder itself, each kept in the wording it was written in, with a line of
  its own wherever it named something that stayed behind. The work already
  finished is copied across beside them rather than moved, so the history
  travels with the code and stays where it was earned as well. With them, what
  the last three phases left for later - the five other ways a view is moved,
  the three explore wants and the six a game's own tools want - and the
  package's own two debts: the largest module divided along what it does, and
  the cases the port deferred to a module that has since arrived.
- The check that says a game has finished switching over: given a game's folder
  it reads the record of what this package took out of it and reports every
  leftover, each with the path it is at - a file that should be gone and is
  still there, a file that should pass the package's names on and still writes
  them itself, a method the package carries now still a method of the game's
  own, an import still reaching a removed module, a panel's id still made or
  styled in a page that no longer has one, and an import map and a manifest
  naming two different versions. It only reads, and a folder that never carried
  the builder comes back clean, so a game can keep it in its own suite for good
  and a copy can never come back unnoticed.
- A page for a game that already carries these modules inside it: the six
  commits that take it off its own copy and on to the package, what tells it
  what to do at each one, the readings that say it still does the same thing
  afterwards, and why the whole switch is worth making on a clone first.
- A test file for which role a loaded model fits - the formats it is read from,
  the size guessed off its bounds, the three roles it may fill, the step a
  person works it through, the placement it becomes and the base64 a file
  carries it as - and one for the vocabulary a tool's section is described in.
  Both modules came across with the rest of the placements and neither had a
  case of its own; the first has fifty-four public names, and fourteen of them
  were named anywhere in the suite before now.
- A recipe for a game that writes a format name of its own: declare the name,
  the suffix and the list its reader accepts in one module and bind them to the
  three calls that take them, rather than passing them at every call site.
- Two more sculpt tools, carried from the code this package was lifted out of
  after the copy was taken, which makes **every tool drawn by a region gesture
  built**. Hydraulic erosion rains a region, each drop running downhill from
  where it fell, cutting the slopes it crosses and laying what it carries in the
  hollows it slows in: the rain is worked once for the whole region rather than
  asked again at every vertex, every drop reads the ground as it stood, and the
  depth on the row is the deepest cut the stroke makes rather than a figure
  inside the arithmetic. Copy ground lays the ground from somewhere else on the
  canvas inside the region, turned, flipped and brought to the level of the
  ground it lands on - the drag draws where the patch goes and the rows say where
  it came from, so the band a region blends across is the patch's own edge.
- The group's flyout is the menu the tile that opens it says it is: items that
  say which one is chosen, one tab stop between them, the arrows and `Home`/`End`
  walking it with a wrap at either end, the focus moved into it when it opens and
  given back to the tile when it shuts. A held arrow walks the menu on rather
  than reaching the camera behind it, which is what kept the view from sliding
  under an open menu for as long as a key was down.
- `builder.keyboard`, the one reading a game that routes its own menu keys
  steps aside on: whether any of the builder's three screens is up and so
  reading the keyboard. Wider than `showing`, which is build mode, because the
  builder's own settings open over a game's own settings screen and the element
  editor opens on its own - either can have the keyboard with build mode nowhere
  on the screen. The reading and the routing it is a reading of are one answer
  rather than two that can drift.

- `saving`, the one event the builder asks a game rather than tells it: sent
  before a built world is kept, carrying the environment the build is of and the
  placements standing on it. Every listener runs first, and then the keep reads
  which world the game is holding - so a game whose own screen says what a build
  belongs to moves that screen where it is asked, rather than a moment too late
  and under the world the screen held before. It is the only event the builder
  waits on, and `BUILDER_EVENTS` names it between `closed` and `saved`.

### Changed

- The icon and the logo, redrawn now there is a builder to look at: a block
  standing on a slab, which reads at sixteen pixels as a thing placed on
  ground rather than as a shape on a stripe.
- The page a game switching over reads says what the stage that moves the
  drawing costs it: a game that passes the drawing's names on from a file of its
  own needs the renderer resolvable where its own tests run, where before that
  stage it may have needed nothing at all. The renderer stays an optional peer
  and no copy of it is shipped.

### Fixed

- The kinds a game registers its players travelling in, and the part of a world
  file a game's own tool keeps what it makes in. The builder's entry named five
  of the registry's nineteen names and eleven of the file part's twelve, and
  both are reached through the mount rather than through the runtime - a game
  hands in its registry where it mounts the builder, and reads back what its own
  tool kept from the world it opened. Both are published whole now, and the
  reading that holds every starred module's names is read off the entry's own
  source so a star written later is asked the same question in the same commit.
- A reading that held a drawing's white tile to being painted before the figure,
  which looked for a word boundary and found a backspace character: the pattern
  never matched, so the assertion under it passed whatever the drawing did.
- The parts of the drawing a game was told it could use. The module that wires
  them has said from the day it was written that each of its three is a game's
  own to reach and that a game with a scene full of its own uses whichever it
  wants - and no entry gave a game a name to reach any of them by, so the one
  thing the drawing promised was the one thing it could not do. The ground, the
  sky, the weather and the six modules under them are published now.
- The two of the view layer a game draws its *own* screen with: the rows every
  panel that edits a declared range is drawn from, and the store a kept world
  and a kept model library are read back through. Both were a game's own before
  this package took them and both are still read by a game outside the builder,
  so a game that switched over lost its own settings panel and its own kept
  world on the same day.
- The world a game keeps in the browser under a key of its own, which the
  runtime entry left out - the one module of that layer it did not carry. A
  game could read its kept world back on the day before it switched and not on
  the day after.
- The reading that holds a drawing's white tile to the artwork's square, carried
  across from the code this package was lifted out of: where in the drawing the
  tile sits is asked of the rect's own group rather than of the whole source,
  which is what lets all twenty-eight answer it, and a tile written last in its
  group is refused as well as one written after the figure.

- The control reference drew over the last two tiles of the column. The builder
  writes where the column ends for the list to stop short of, and it wrote it
  when a surface changed - while the column goes on growing after that, as each
  tile's mark arrives. It watches the column's size now. Nothing in the suite
  could see it, a standing-in page laying nothing out; the first photograph
  taken of the builder is what found it.
- A section of a game's own tool that handed over anything but words for its
  status drew `[object Object]` on the dock. A status is one line of words, and
  a declaration that is not is refused when the module loads rather than drawn.
  The worked flag tool declared one, which is how this was found.

- The heights a start point may be set at, where a registered kind declares a
  band of its own: the row was stepped fifty feet at a press whatever the band,
  which is the whole of a band of nought to twenty, so a game that registered
  somewhere its people walk or drive had a row that could read nothing but its
  two ends. Fifty feet is the builder's own band's step alone now, and a kind's
  own band is stepped off its own bounds.
- Four test cases that had been deferred to a phase and were still missing after
  it: three that build a world from a preset through its footprints, and one
  that reads a placement's rows through the dock. Each file's head note said
  the case arrived with a phase that had already passed, which is the one kind
  of comment that expires, so both notes were read again and both are true now.
- An import of the rain box that was never read, in the layer that draws the
  rain. It did not come across.
- The gear that opens the builder's preferences was written out as a toggle
  that is off, which reads out as a switch rather than as a button that opens a
  screen. It is a button here.

- What "a key the builder took is kept from a game's own listeners" actually
  reaches. The builder reads the keyboard in the capture phase and stops the
  press, which keeps it from every other object in the path and from nothing
  else: a game listening on the same window in the capture phase is reached
  anyway, whichever listener was installed first, because stopping propagation
  never stops a window's other listeners. A game that routes its own menu keys
  that way would have read every press on an open canvas as well, walking its
  own menu under the builder. The page says so now, in the row about the window
  the builder listens on, and `builder.keyboard` is the reading such a game
  returns on.
- `showing` said "on the screen at all" and answered for build mode alone, so a
  game asking whether any of the builder was up was told no while the builder's
  own settings or the element editor had the keyboard. It says which of the
  three screens it is about now, and names the reading that answers for all of
  them.

- The tool menu measured against the layout the last width caused. It is fixed
  with a left edge and no right one, so it fits into whatever the window leaves
  right of that edge - and the width was read with the previous layout's edge
  still written on it, so the sheet's own limit never bound: a menu opened wide
  and placed again on a phone's width measured a third of the glass and wrapped
  into eight lines of two where a page first opened there draws three lines of
  five. It did not settle either, each placement measuring the width the
  placement before it caused. The edge is cleared before the width is read now,
  and written back from it.
- A wrapped tool menu told the accessibility tree it was a column. The menu
  dropped the orientation the markup states while the sheet had wrapped it, a
  wrapped grid being no row - and a menu with no orientation stated is reported
  as a vertical one, so a reader was told Up and Down are the walk for a grid
  five across and three down. The stated value stands at every width now,
  because what it describes is the walk and the walk does not change with the
  wrap: all four arrows step one tool in the order the menu was built in.
- A tool menu taller than the window hung its last line below the glass, which
  is the fault the wrap mended turned through ninety degrees: three lines of
  five are 180 tall, and a window shorter than that left five of the fifteen
  tools out of reach with nothing to scroll them into it. The menu is held to
  the window's height the way it is held to its width, and what is over that
  height scrolls.
- The tool menu left standing open over the canvas while a press landed
  somewhere else. A press off the deselect popup shut the popup and a press off
  the tool menu shut nothing, so the menu stayed up over a canvas being drawn on
  and over a panel being opened. A press anywhere off the menu shuts it now, its
  own wedge excepted because the wedge is what toggles it - and only the press
  on the canvas is swallowed: every other press shuts the menu and then does
  whatever it was for.
- A press on the wedge that a wrapped tool menu draws a tile over went to the
  tile. The menu is placed under the wedge that opens it, and once the sheet
  wraps the fifteen tiles to five across and three down the tile in the corner
  covers that wedge, so pressing the wedge a second time to shut the menu chose
  the tool under the pointer instead. What lies under a pointer press is read
  now, and a press that landed on the wedge is the wedge's. A press from the
  keyboard has no point to read and is the tile's, as it was.
