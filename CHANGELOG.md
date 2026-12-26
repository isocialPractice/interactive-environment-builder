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
