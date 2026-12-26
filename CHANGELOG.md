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
