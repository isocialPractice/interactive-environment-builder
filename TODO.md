# Interactive Environment Builder TODO

Roadmap for Interactive Environment Builder, the browser builder a game lays
over its own world: a package with no build step, a host contract and a
documentation site. Items under `## Current` are the next work queue; the
remaining level 2 sections group planned work by theme and open with the
version update that applies when their items are completed.

Within a section, an item is listed before the items that need it, and an item
that needs another names it on an `After:` line; work the one it names first.
An item titled **Write plan** or **Implement plan** is too large for one run and
is worked as a plan, written to `.claude/prompts/` and implemented a phase at a
time with the `handle-big-tasks` skill.

Most of the work below came with the builder itself, out of the roadmap of
`pilot-matter`, the flight simulator the builder was ported from. An item that
arrived that way keeps the wording it was written in, its nested lines and its
`From:` line, so what it is for is the same sentence it always was. Where it
named something that stayed behind - a finished item it waited on, a module the
host owns, a file in the host's own folders - the item says so on a line of its
own rather than being quietly rewritten.

## Current

The work queued for the next run, moved here from the roadmap sections below.
Each item carries a nested `From:` line recording the section it came from, so
its context survives being archived.

- [x] Verify the documentation site deployed
  - From: version.control = null
- [x] Verify the site's own pages deployed with the format: three of them changed
      across the two runs before this one and nothing deployed either time, so
      the live site read a stale test count and carried eight of its readings
      rather than twelve. Check the test count on the home page, the twelve
      readings on the boundary page and the filled format rows on the host page.
      All three are live: the home page reads `pass 335`, the boundary page
      carries twelve readings, and the host page carries the format rows.
  - From: version.control = null
- [x] Verify the site's own pages deployed with the panel: the home page should
      read `pass 464`, the boundary page should carry fourteen readings and name
      `js/support/panel-fields.js` in its `settings.js` and `config.js` rows, and
      the host page should carry three filled rows under The screen - the field
      kinds, the two marks and the gradient bounds.
      Verified at Phase 10's figures, which is what was live when it was read:
      the home page reads `pass 844`, the boundary page carries twenty-two
      readings and names `js/support/panel-fields.js` five times, and the host
      page carries all three filled rows under The screen.
  - From: version.control = null
- [x] Verify the site's own pages deployed with the session: the home page should
      read `pass 1042`, the boundary page should carry twenty-five readings -
      the three Phase 11 added are one field read by two gates, a module one
      import short of its own phase, and three dead imports found by copying -
      and the host page should carry the five new rows under The world (whether
      the builder may open, the models somebody loaded, the worlds the game
      ships, when work is kept without asking, and how far a snap moves) and the
      new row under The screen (which modifier reaches Select).
      All three are live: the home page reads `pass 1042`, the boundary page
      carries all twenty-five readings including Phase 11's three, and the host
      page carries all six new rows.
  - From: version.control = null
- [x] Verify the site's own pages deployed with the dock: the home page should
      read `pass 1160`, the boundary page should carry twenty-eight readings -
      the three Phase 12 added are one word two screens declared separately, a
      bound that became a host's leaving its step behind, and a word on the
      screen made addressable where it may not be renamed - and its two cut rows
      should read `Cut, in Phase 6 and Phase 12` and `Cut, in Phase 12`. The
      host page should carry the six rows this phase filled: the worlds the game
      ships and when work is kept without asking under The world, and the keys
      the builder reserves, the list renderer, the control reference and the two
      storage rows under The screen and Storage.
      All of it is live: the home page reads `pass 1160`, the boundary page
      carries twenty-eight readings and both cut rows, and the host page carries
      all six filled rows.
  - From: version.control = null
- [ ] Verify the site's own pages deployed with the browser layer: the home
      page should read `pass 1406` and its entry table should carry five rows,
      `/mount` and `/css/builder.css` among them. The boundary page should carry
      thirty-five readings - the four Phase 14 added are a layer split into
      modules needing its calls written down, the whole layer loading where
      nothing is installed bar twenty lines, one folder of art that cannot be
      named in both a sheet and a page, and a stylesheet being a sequence rather
      than a set - and its method table's note should say the table was carried
      out rather than that Phase 14 will. The host page should carry the one
      call and the handle's own table under it, and every row but the five that
      wait on Phases 15, 16 and 17 should read Done.
  - From: version.control = null
- [ ] Verify the site's own pages deployed with the drawing: the home page
      should read `pass 1297` and its entry table should carry a third row,
      `/drawing`. The boundary page should carry thirty-one readings - the three
      Phase 13 added are six modules read as split that are whole, a drawing
      the suite cannot import and what that shape costs, and a deferred-case
      note that outlived the phase it named - and its module table should say
      **55 are the package's** and **7 split**, with `terrain.js`, `sky.js`,
      `weather.js`, `day-night.js`, `weather-math.js` and `world-tiles.js` all
      on the package's side. The host page should carry the `drawWorld` block
      under The one call, and its renderer rows should read Done rather than
      Phase 13.
  - From: version.control = null
- [ ] Verify the site's own pages deployed with the demo: the home page should
      read `pass 1426`, carry a **The demo** section linking `demo/`, and list
      four pages rather than two. The demo itself should answer at
      `https://isocialpractice.github.io/interactive-environment-builder/demo/`
      with the picker open and a picture on every card - the one thing no check
      here could read, the push that publishes it going out after the run that
      built it. The boundary page should carry thirty-seven readings - the two
      Phase 15 added are an entry that reaches the renderer being two files, and
      a relative address resolving against the page rather than against the
      package - say the entry is in two halves and name `js/entry-parts.js`.
      The host page's art rows should read Done, with a second row for `art`,
      and the two new pages, the world file and the tools, should be live with
      the control reference's sixty-four rows on the second.
      The demo itself is live and answers 200, which was the one thing Phase 15
      could not read for itself.
  - From: version.control = null
- [ ] Verify the site's own pages deployed with navigation: the home page should
      read `pass 1469` and list five pages rather than four. The new page,
      Navigation, should be live with the twelve camera controls, the four
      styles, the twelve schemes and the page each was read from, the three
      cells the documentation did not settle, and the note that a scheme is
      named for a program because it follows its presses. The boundary page
      should carry thirty-nine readings, the two Phase 16 added being a constant
      that becomes a choice having to leave the reader that owned it, and
      specificity having to be weighted rather than counted. The host page
      should carry four new rows under The screen, one for each thing a game may
      say about navigation. And the demo should still answer with its picker
      open, with `NAVIGATION` on its builder settings offering all twelve
      schemes.
  - From: version.control = null

- [ ] Verify the site's own pages deployed with a game's own tools: the home
      page should read `pass 1544` and list seven pages rather than five, with
      Tools of your own and The public names among them, and its entry table
      should carry a row for `/editor`. The new guide should be live with the
      twenty-line quickstart, the cheatsheet of every field of a definition and
      every part of the context, and the two worked examples. The boundary page
      should carry four more module rows - `custom-tools.js`,
      `vehicle-tool.js`, `host-data.js`, `host-tools.js` and
      `view/host-tools.js`. The host page's tool rows should read Done and its
      `host` row with them, and the tools page should no longer carry the
      vehicle tile as a row of the builder's own table. And the demo should
      answer with three tiles that are not the builder's - INSERT ROVER, INSERT
      FLAG and FENCE - each on its own key, with the flag's cards on the dock
      and the fence dragging a line on the ground.
  - From: version.control = null

- [ ] Verify the site's own pages deployed with explore, the graphics and the
      menu: every page should carry a fixed menu down the left, in two
      categories, with the page being read marked and its own level-2 sections
      listed under it, and a bar with one button under 768 pixels wide. The new
      page, Explore, should be live with its eight controls. The home page
      should read `pass 1599`, list nine pages rather than seven - the ninth,
      Switching a game over, added the night the switch was rehearsed - and
      carry the wide picture of the builder at the top; the tools page should
      carry the labelled diagram of the screen, the picker and the panel; and
      Tools of your own should carry the picture of a game's own tool with no
      `[object Object]` on its dock. A link to any page should preview
      `images/social-preview.png`. And the demo should answer with the EXPLORE
      button at the top of the screen, the eight lines of explore's controls
      under the dock, and `V` putting the tools away.
      If Jekyll refused the layout, mend it here and say so in the plan's
      Findings, so the new-repo skill's templates can be mended the same way.
  - From: version.control = null
- [ ] Set the repository's social preview picture on GitHub to
      `docs/images/social-preview.png`. It is done in the repository's settings
      in a browser - Settings > General > Social preview - which no run can
      reach. The site's own pages already name the same picture.
  - From: version.control = null

## The Builder

The package's own shape, and the debts the port left behind it. None is a
feature: one is a set of pure names published only behind the renderer, one is a
module that was copied whole on purpose and now wants dividing, two are cases the
port never wrote - one lot deferred to a module that has since arrived, one lot
never recorded as deferred at all - five are a browser reading that answers
differently on two runs of the same code, runs out of its own budget, draws a
frame a second run of the same code does not, measures no surface while a surface
is on the screen, or reads no accessibility tree where a role lives, and one is a
reading the leftover check does not make. All are this repository's work rather
than the port's; two were written down the night the roadmap was and the rest on
the nights the switch was rehearsed.

Next version: minor.

- [ ] **The names that need no renderer but are published only behind one**:
  `js/water.js` imports nothing at all and its seven names are pure arithmetic -
  the swell, the sheen and the colour the water throws back - and the only
  published paths that give them are `.` and `./drawing`, both of which reach
  `js/terrain.js` and so reach `three`
  - **What it costs a host**: a game that passes the water names on from this
    package cannot resolve them in Node without the renderer installed, which is
    why stage 4 of the host switch makes `three` a development dependency of a
    simulator that had none at all. Measured on the rehearsal's clone: a test
    importing the host's own `js/water.js` for one constant came back "Cannot
    find package 'three' imported from .../js/terrain.js", and so did the handle
    the stage-5a test reads.
  - **Why it is this package's**: `js/entry-parts.js` says in its first line that
    it is the entry "less the two names which reach the renderer", and these are
    not among them. The entry pulls them in through `export * from
    './world-view.js'`, which stars eleven modules of which ten do reach it.
  - **Done when**: the pure half of the drawing is reachable with nothing
    installed - on `./editor` if that path is the right home for it, or on a path
    of its own if the name reads wrong - `test/entry.test.js` holds every one of
    those names against the module it comes from, `node tools/public-names.mjs`
    reports not one published name dropped, and `docs/host.md` says which path a
    game takes the water arithmetic from. Then the switch's stage 4 points the
    host's pass-through at it and gives the development dependency back.
- [ ] **The menu's focus read in a browser**: five cases drive the flyout's menu
  on the standing-in page and one reads the walk in Node, and what none of them
  reads is the page's own accessibility tree - a role being invisible to Node,
  and `tools/view-check.mjs` being where a real browser's reading of this layer
  goes
  - **What to read**: that the flyout is announced as a menu with its items,
    that the item in hand is the one announced as checked, that `Tab` from
    inside it leaves the builder's surfaces rather than walking the tiles, and
    that the ring a keyboard leaves on the palette's tile after `Escape` is
    there while a pointer's press leaves none.
  - **Why it is not the page fixture's**: the fixture tracks the focus because a
    menu cannot be read without it, and it is still a record of what the code
    set rather than of what a browser does with a `tabindex` of -1 on a button
    inside a container that is `display: none`.
- [ ] **Split `js/build-mode.js`**: 3,585 lines in one module, nearly half as
  long again as the next largest, divided along what it does rather than by
  line count
  - **Why it is whole**: the port copied it whole on purpose, so nothing moved
    inside it while it was being read line by line against the source. That
    reading is finished, and the record of it is `port-map.json`.
  - **The lines to cut along**: the session and its state; the draft and its
    confirms; each tool's own press and what it lays; the placements it
    commits and the history it steps; the files it saves and loads; and the
    vehicle's half, which Phase 17 already handed to a host's own tool. A cut
    across the state machine itself is not one of them.
  - **Done when**: every module under `js/` is under about a thousand lines,
    `node tools/check-boundary.mjs` reads the new modules with no cycle,
    `node tools/public-names.mjs` reports not one published name dropped, and
    the suite passes with no case rewritten.
- [ ] **Write the deferred cases whose module has since arrived**:
  twenty-eight cases and eight halves are named at the heads of twelve test
  files as waiting for something a later phase would bring, and every one of
  those modules is built
  - **Where they are**: `save-load.test.js` (six on the kept world, one on the
    dock), `world-entry.test.js` (nine on the dock, the panel and the overlay),
    `placed-mountain.test.js` (four on the dock), `paint.test.js` (two whole
    and two halves), `surfaces.test.js` (one whole and two halves),
    `erase.test.js` (one whole and two halves), `build-picking.test.js` (one),
    `environment-elements.test.js` (one), `footprinted.test.js` (one),
    `footprints.test.js` (one), `templates.test.js` (one assertion) and
    `properties-panel.test.js` (half a case).
  - **What they waited for**: `js/loaded-world.js`, `js/build-panel.js`,
    `js/view/panel-view.js`, `js/build-camera.js`, `js/environment/presets.js`,
    `js/build-tools.js` and the view layer. All of them are here, so nothing
    these notes name is still coming.
  - **Done when**: each case is written, or its note is rewritten to say which
    side of `docs/host.md` owns it and why a package cannot hold it, and no
    note anywhere in `test/` names a phase of the port in the future tense.

- [ ] **Write the asset step's own cases**: nine names the step a person works
  a loaded model through is driven by - `beginAssetStep`, `writeAssetStep`,
  `setAssetStepName`, `finishAssetStep`, `cancelAssetStep`, `setAssetLibrary`,
  `chooseLibraryAsset`, `requestRemoveAsset` and `removeAssetFromCanvas` - are
  named in no case of this suite
  - **How it was found**: rehearsing stage 3 of the switch. The module they fit
    into, `js/asset-fit.js`, had the same gap and was mended the same night;
    these nine are the step rather than the fit, and they live in
    `js/build-mode.js` with the dock rows in `js/build-panel.js`.
  - **Where the cases are**: in the game the builder was lifted out of, as three
    of the twenty-three in its own `test/assets.test.js` - a loaded model as a
    card on every insert menu it fits, the step after loading with its rows and
    its name, and the SAVE / LOAD list with its REMOVE question. The port map
    records them under that file as stage 5's to carry.
  - **Done when**: each of the nine is read by a case here, and no name of
    `js/build-mode.js`'s asset step is named only by the module that declares
    it.

- [ ] **Steady `the keys move the camera` in the browser check**: it fails on
  about one run in three of `node tools/view-check.mjs` with the same code, and
  passes on the other two; every other one of the seventy-four checks passes
  every time
  - **What was seen**: four runs on 12-27-26, one after another, with nothing
    changed between them: fail, pass, pass, and one more pass. The failing run
    reported `the keys move the camera: false is not true` and nothing else, so
    it is that one check and not the page.
  - **Why it is probably the check**: the presses are dispatched on a schedule
    of the page's own while the browser runs its clock forward as fast as it
    can, so a press can land before the frame that would have moved the camera
    by it. The four pointer gestures in the same run moved every time, and they
    are read after a frame rather than after a press.
  - **Done when**: ten runs in a row pass, and the check reads the camera after
    the frame that answered the press rather than after the press.
  - **Seen again 12-27-26**, on the night stage 2 of the switch was rehearsed:
    the same one check, with the four pointer gestures moving every time.
  - **And 12-28-26**, on the night stage 4 was rehearsed: one failing run in
    five, the other four reporting `ok`, 74 checks, no failure and no console
    error, with all four pointer gestures moving on every one of the five.
  - **And 12-29-26**, on the night stage 5a was rehearsed: one failing run in
    three, the other two reporting `ok`, 74 checks and no console error. Seen on
    four nights out of four now, and the one check is the same one every time.

- [ ] **Give the browser check a budget its own run fits in**: `--wait` defaults
  to 90 seconds of the browser's clock and the run no longer finishes in it, so
  the check reports `the page said nothing` and reads as a break in the builder
  rather than as a check that ran out of time
  - **What was seen**: two runs on 12-27-26 at the default, both reporting `the
    page said nothing`; the picture each wrote showed the builder loaded, a world
    drawn, the palette, the dock and a game's own tool live, with the status line
    partway down the script. The same code at `--wait 240000` ran to the end and
    reported every check.
  - **Why**: the script the page walks has grown with every phase that added to
    the builder, and the default has not moved. A budget that is too small fails
    the way a broken page does, which is the part worth mending: the two should
    not read alike.
  - **Done when**: the default fits the run with room to spare, and a run that
    does exceed it says so as a budget rather than as silence.

- [ ] **Take the flight's picture on a frame a second run reaches too**: the
  picture a browser run writes of a flight lands on one of at least three
  frames, so two runs of the same code are as far apart as two stages are, and
  a comparison of one against one measures the run rather than the code
  - **What was seen**, on the night stage 5a of the switch was rehearsed: seven
    pictures of the same flight, three of one commit and four of the next, which
    group into **three** frames by `shot-compare.mjs`'s own reading. Two of the
    three groups hold pictures of both commits; the third holds one picture. Two
    runs of the *same* commit, one after the other, came back 281 pixels past a
    threshold of 8 with a worst channel difference of 138 - larger than the
    difference either commit has from the other.
  - **Why**: the picture is taken when the browser's virtual time budget runs
    out, so it is of whatever frame the page had reached, and the ground streams
    a tile a frame. One run has laid a tile that another has not, which is the
    cluster the difference always falls in - the lower left of the picture,
    where the ground nearest the camera is.
  - **What was done instead**, because the stage needed a reading that night:
    `shot-compare.mjs --group` takes a set of pictures and groups them by which
    frame each is, and the reading is that two stages drew the same flight when
    every group holds pictures of both. That is honest and it costs three
    browser runs a stage. The builder's picture needs none of it: it is drawn on
    a title screen with nothing streaming and is reproducible to the byte.
  - **Done when**: three runs of one commit land on one frame, so that a pair
    can be compared again; either by waiting for the ground to settle before the
    picture is taken, or by taking it at a frame count rather than at a clock.
  - Beside it, and cheaper: the grouping reading above has no test of its own.

- [ ] **Measure the builder's surfaces in a browser with the builder open**: the
  browser reading says a surface is there, is shown and has so many children,
  and says nothing about the size it came out
  - **What was seen**, on the night stage 5b of the switch was rehearsed: the
    stage moves every rule that lays the builder out into a sheet of this
    package's, and nothing in any reading would have said whether a surface came
    out the size it was drawn to. The fault that stage found - thirty rules
    tuned under a reset a sheet carried away from a page does not bring - shows
    up in a browser as a dock two pixels wide of its own figure and a tile wider
    than `--build-tile`, and in nothing else.
  - **What was done that night**: a `layout` step was added to the probe, which
    reads each surface's box and its computed `box-sizing`, `padding`, `border`
    and `margin`, and the first tool tile's with them. It confirmed the reset is
    in force - `box-sizing: border-box` on every surface and `padding: 0` on the
    lists - and read **identically, field for field, before and after the
    stage**, which is the before-and-after the stage needed.
  - **What it does not read**: the geometry. Every width and height came back
    `0`, because at the point in the run the step is taken the surfaces are
    hidden: the probe opens the builder, chooses a canvas, draws, undoes and
    leaves, and the dock it reads has no rows by then. The computed styles are
    there whether a surface is shown or not, which is why that half reads at
    all.
  - **Done when**: the probe measures each surface while the builder is open on
    a canvas with the palette, the dock and the control list on the screen, so a
    dock that comes out its border too wide fails a reading rather than passing
    one. The figures to hold it against are in
    `test/builder-sheet.test.js`, derived from the sheet: 300px for the dock,
    60px for a tile, 274px for the row a side dock gives a panel.

- [ ] **Have the leftover check read the fields the port renamed, not only the
  names**: `host/check-host.mjs` has six readings and not one of them looks at
  the `renames` table's keys with a dot in them, which are the renamed
  properties and options rather than the renamed exports
  - **Why it matters**: a renamed export that a host misses does not resolve,
    and a renamed *field* reads as the default and says nothing. Two have been
    found so far by rehearsing the switch and both would have shipped: a field's
    strips moved from `runways` to `strips`, which had the host reading
    `undefined` off every field it built, and a world's ask moved from `runway`
    to `strip`, which would have laid every world in a flight simulator with
    nowhere to land, with a green suite either time. The map records both; what
    catches a host that did not carry one is nothing.
  - **What it would read**: for each dotted key, whether the host still writes
    the old word where the description reaches the package - the object literal
    handed to a call the map names, and the property read off what that call
    gives back. Narrow enough that `runway` as the host's own word for the thing
    is never reported, which is the whole difficulty: the check has to say where
    rather than whether.
  - **Done when**: a seventh reading reports a host that kept an old field at
    the seam, the `before` fixture holds one and the `after` fixture holds none,
    and the two fields already found are both caught by it.

## Sculpt Environment

Shaping the ground by brush and by shape, the way a game engine's landscape
tools do. Every stroke is a placement like the rest - a tool, a path or a
region, and a brush - replayed in order over the ground, so a sculpted world is
still a description generated by algorithm and repeated on every tile. Fifteen
tools are built: thirteen came across with the port - the brush tools whole, and
every region tool but two - and the two that were left, Hydraulic erosion and
Copy ground, were built in `pilot-matter` after this package was copied and
carried here on 12.30.2026 with their drawings and their arithmetic. **Every tool
declared with the region gesture is built now.** What is left is in the order it
is most used, and what bounds a run of them is the gesture each is drawn with:
the paths, the lines and the clicks each bring a gesture of their own, which is
the work these items are in the order of.

Next version: minor.

- [ ] **Canyon**: a path drawn on the ground carved into a channel - its floor
  width, depth, wall steepness and how far its walls wander - the floor falling
  gently along the path
  - The `canyon` element carves a path it chose itself; this carves one drawn
    by hand, with the element's `carveProfile` and `widenPath`, so the two read
    alike.
- [ ] **Ridge**: a path raised into a crest - its height, how steep its flanks
  and how sharp its top - the canyon's inverse
- [ ] **Slope**: a ramp between two points clicked, the ground between them
  graded evenly from the first height to the second over a set width and
  blended into the ground beside it, as engines' ramp tools do
- [ ] **Crater**: a click making a bowl of a set width and depth with a raised
  rim and its spoil thrown out round it, under a seed so no two are alike
- [ ] **Cliff**: a line drawn on the ground made into a drop of a set height,
  the high side kept and the low side cut away
  - The ground is sampled every 80 m, so a cliff is as sheer as one sample's
    step; the panel says so rather than promising a vertical face.
- [ ] **River bed**: a path carved into a bed that falls along its length,
  filled with water and banked with sand, so a river is one stroke rather than
  a canyon, a water stroke and a sand stroke
  - After: Canyon, whose carve it reuses
- [ ] **Grade to a road**: a road or runway over uneven ground, with the
  ground under it levelled along its length and sloped into the ground beside
  it at a set angle, as engines' landscape splines do, so a road no longer
  drapes over every bump
  - Pick the road, then the side slope; the graded ground moves with the road
    while it is moved.
- [ ] **Stamps**: a library of landforms made by algorithm - a volcano, a
  butte, an atoll, a dune field and a crater field - placed by a click and
  scaled, turned and lifted by the gumball

### The tool menu's wrap, carried on 12.31.2026

The sheet wraps the group's menu onto as many lines as the glass leaves, which
is what puts all fifteen tools in reach on a phone. Three things the wrap leaves
open came with it, each read in Chromium against the host this was lifted out of
and each true of this package, whose `syncFlyout` and `#build-flyout` are the
same surface. The resize half of the first was mended with the carry; what is
below is what was not, and all three were settled on 01.01.2027, carried with the
host's own answer to each.

Next version: patch.

- [x] A menu opened at one width and measured at another is measured wrong
  - **Settled**: the `left` standing from the last layout is cleared before the
    width is read, which makes the measurement the sheet's own answer for this
    window, and the clamp writes the `left` back from it. The order is the whole
    of the mend. Read by driving the menu at two widths rather than by reading
    the order of two lines: the fixture gives `#build-flyout` a browser's
    shrink-to-fit width, and the menu opened at 1280 and placed again at 320
    lands where a page first opened at 320 puts it, with a second placement
    moving it no further.
  - **Issue**: `#build-flyout` is `position: fixed` with a `left` and no
    `right`, so it shrink-to-fits to the window less whatever `left` the last
    layout wrote - and `syncFlyout` reads `offsetWidth` with that stale `left`
    still on the element, so `max-width: calc(100vw - 8px)` never binds. Opened
    at 1280, shut, the window narrowed to 320 and opened again, the host's menu
    measured 146 wide and drew eight lines of two where a page first opened at
    320 draws 312 wide and three lines of five. It does not settle either: six
    syncs by hand walked `left` 174, 170, 166, 162, 158, 154 - four pixels a
    pass - because each pass measures the width the pass before caused.
  - **Goal**: the width is measured against the glass and not against the last
    layout - the `left` cleared, or the row given a `right`, or the width read
    off the sheet's own `max-width` - so one sync settles it whatever width the
    menu was last opened at.
  - **Done when**: a case opens the menu at one width, reopens it at another,
    and finds the same layout a page first opened at that width draws, and a
    second sync changes nothing.
  - From: the host's own reading of 12.31.2026, section `stale`
- [x] A wrapped menu tells the accessibility tree it is a column
  - **Settled**: the value the markup states stands at every width, and
    `syncFlyout` no longer writes it at all. There is no third answer to state -
    an explicit `aria-orientation="undefined"` is reported as vertical exactly as
    the attribute's absence is, and the roles whose default is none (`grid`,
    `radiogroup`, `group`) would cost the tile's `aria-haspopup="menu"` and the
    popup beside it their matching semantics. What the value describes is the
    walk, and the walk does not change with the wrap: all four arrows step one
    item in `sculptFlyoutTools` order at 320 as at 1280, which `horizontal` is
    true of - `ArrowRight` steps to the tile on its right everywhere but at the
    end of a line - while `vertical` would promise `ArrowDown` reaches the tile
    beneath, five items on in a row of five.
  - **Issue**: dropping `aria-orientation` does not leave the orientation
    unstated. `role="menu"` defaults to vertical in ARIA, so a tree reports
    `orientation: "vertical"` for a menu drawn five across and three down - read
    through CDP's `Accessibility.getFullAXTree` against the host, where a wide
    window reports `"horizontal"` and a narrow one `"vertical"`. A reader is
    told Up and Down are the walk while all four arrows walk it, which is what
    the single row's `horizontal` was wrong about in the other direction.
    Everything else the tree reports is right: fifteen `menuitemradio` items,
    each named, exactly one checked, under a menu named `Sculpt tools`.
  - **Goal**: decide what a wrapped grid should say, since `aria-orientation`
    has no value for one - either an explicit value that matches the walk the
    keys really do, or a role whose default fits a grid.
  - From: the host's own reading of 12.31.2026, section `tree`
- [x] A menu taller than the window hangs its last line below the glass
  - **Settled**: a `max-height` of the same window less the same 8px the
    `max-width` is held to, with `overflow-y: auto`, so the clamp and the sheet
    agree on both axes and what is over the height is scrolled. The case reads
    the height off the width rather than off a figure typed in it, so the two
    cannot drift. The x axis is left unwritten - one axis set to `auto` computes
    the other to `auto` as well, and the wrap is what keeps the content inside
    `max-width`, so that bar has nothing to show.
  - **Issue**: the same shape as the fault the wrap mended, turned through
    ninety degrees. At 320 wide the wrapped menu is 180 tall and the top clamp
    pins it at 4, so 184 is the height below which the last line is cut off: 190
    and 184 hold all fifteen tiles, 170 and 140 leave five below the glass, and
    at 140 a press reaches only ten of the fifteen. The menu's `overflow-y` is
    visible, so there is nothing to scroll them into reach, and the clamp cannot
    answer it - it holds the top on the glass and the overflow is below.
  - **Goal**: a `max-height` of the window less the margin the clamp keeps, with
    `overflow-y: auto`, so a menu taller than the glass scrolls rather than
    running off it - read against the clamp's own margin the way the `max-width`
    is, so the two cannot drift.
  - From: the host's own reading of 12.31.2026, section `tall`

## Starter Worlds

Worlds shipped with the package as environment files, built with the builder's
own tools, so somebody opening it has a world to fly, drive or walk over and to
take apart on the first day. `worlds/` carries the folder's own list and the
first shipped world, `Sample Valley`, and `js/starter-worlds.js` reads them.
The three below are the worlds the sculpt tools are laid with. Each was written
in `pilot-matter`'s own terms, where a world was somewhere to fly and a game
mode was flown over it; the world itself is the package's sample content and
the reason named for it is a host's.

Next version: minor.

- [ ] **Valley airfield**: a starter world of an airfield in a river valley,
  a town of a dozen buildings and its roads beside it, fields of grass and
  paint, and hills all round
  - After: dropped. It named **Starter worlds on SAVE / LOAD**, which did not
    move: that work is finished and what it built is here already, as
    `worlds/index.json` and `js/starter-worlds.js`.
- [ ] **Coastal towns**: a starter world of two towns on a coast, each with an
  airstrip, a road between them and islands off the shore - the ground the
  quest mode's first stages are flown over
  - After: dropped, for the reason on **Valley airfield**.
  - The quest mode it names is `pilot-matter`'s and did not move. What the
    package ships is the ground.
- [ ] **Mountain pass**: a starter world of a high airfield, a canyon through
  a range and a valley strip beyond it, for the canyon and the dead stick
  flying
  - After: dropped, for the reason on **Valley airfield**.
  - The flying it names is `pilot-matter`'s and did not move. What the package
    ships is the ground.

## Navigation

How a view is moved over a world, and what a game may say about it. Twelve
camera controls, four styles and twelve schemes are built, eleven of them named
for a 3D program because they follow its presses, and a host chooses between
them in `js/navigation.js`. The items here are what the phase that built it
left for later, one line each, written down the night it ended.

Next version: minor.

- [ ] **Touch**: a canvas reads a finger as a press and nothing more - no
  two-finger pan, no pinch to zoom and no twist to orbit
  - Both states want it at once and want it answered the same way: the build
    camera over a canvas and explore's camera over a world, which share one
    orbit, one look, one fly and one pan between them. Solving it for one and
    not the other is two readings of a finger.
  - A scheme is the place a press is declared, so a touch is a press of a shape
    the schemes have no word for yet: that word is the first part of the work,
    before any handler.
- [ ] **The named views**: top, front and right on the numpad, where most of
  the programs the schemes are named for put them
  - The smallest of these, and the one every scheme already has a row shaped
    for: a key that aims the camera rather than moving it.
- [ ] **A view cube**: the corner widget that turns the view to a face or a
  corner by being clicked
  - After: The named views, whose aims it is the picture of
- [ ] **A parallel view**: an orthographic viewport, which several of these
  programs pan and rotate differently in and some only pan in
  - The scheme is where that difference is declared, so a row gains a reading
    for the view it is answered in. What the renderer is handed is a host's.
- [ ] **A roll on Select's panel**: the panel writes the camera's position, its
  target and its two angles, and not the lean a roll or a trackball orbit
  leaves behind
  - So a view rolled under one of the schemes that rolls cannot be written down
    and read back, which makes it the one camera reading a saved world loses.

## Explore

The state where the tools go away and the camera is the only thing on the
screen: level, up, and off the ground, over the world as it stands rather than
over a canvas being worked. It writes nothing, and every surface build mode has
stands down while it is open and comes back exactly as it was. The items here
are what the phase that built it left for later.

Next version: minor.

- [ ] **Saved viewpoints**: a view somebody liked, kept and come back to, the
  way a 3D program keeps named cameras
  - A view is a target, a distance and two angles, which is already what the
    panel writes, so what is new is the list and where it is kept. A world's
    own file is one answer and the browser's store is the other, and which it
    is decides whether a viewpoint travels with the world.
- [ ] **A path**: a view moved along a line through the world, for showing a
  world off rather than for inspecting it
  - After: Saved viewpoints, whose kept views are the points a path runs
    through
- [ ] **A walk mode**: following the ground at eye height rather than flying
  - This is the step where a limit on the camera starts turning into physics,
    so it wants a decision before it wants an afternoon: what a slope too steep
    to climb does, what a wall does, and whether any of that is the package's
    at all when a game has a character controller of its own.

## Tools of Your Own

The parts a game makes a tool of its own with, the way `pilot-matter` makes
Insert Plane: a definition, a tile on the palette, a key, a panel on the dock
and somewhere in the world file to keep what the tool makes. All of it is
built, with two worked examples and a guide. The items here are what the phase
that built it left for later.

Next version: minor.

- [ ] **A `move` handler called while a drag is live**: the pointer routes a
  held button to `drag` alone, so a tool cannot track where the pointer is
  under a button it is already holding
  - Which means a tool that wants to show one thing where the drag started and
    another where the pointer is now has to work the second out of the drag's
    own reading rather than being told it.
- [ ] **A host tool's own art drawn into the palette's white tile**: a game
  must draw its tile by hand today, over the same white rounded square the
  builder's own thirty-three marks are drawn on
  - What the package already holds is the square itself and the check that
    every mark sits under it, in `test/build-art.test.js`. What it does not
    hold is a way to hand a figure in and have the square drawn round it.
- [ ] **A tile that opens a group of a host's tools**: a game's tools folded
  behind one tile, as the builder's own sculpt tools are behind theirs
  - The flyout exists and the builder's own group uses it; what is missing is
    the declaration that puts a host's tools in one.
- [ ] **Every built-in tool made again from the public parts**: the builder's
  own tools declared the way a host's are, so there is one way to make a tool
  rather than two
  - The point of it is not tidiness: a part the builder's own tools reach for
    and a host's cannot is a part the guide cannot describe, and it is found
    this way or not at all.
- [ ] **A tool shared as a package of its own**: one tool published, installed
  and registered by a game that did not write it
  - It needs a way for a tool to say what it depends on - which version of the
    builder's parts it was written against, and what it expects of the world
    file - before anything can be installed safely.
  - After: Every built-in tool made again from the public parts, which is what
    settles the parts a shared tool may use
- [ ] **A screen on which a person makes a tool without writing code**: the
  definition a game writes by hand today, filled in on a screen instead
  - The largest of these and the last: it is a builder for the builder, and it
    cannot be designed until the parts it fills in are settled.
  - After: A tool shared as a package of its own, whose declaration is what
    such a screen would be writing

## Export Formats

A built world written out in formats other programs read, so it can be
finished, rendered or played elsewhere - a game engine above all. Each export
is written in the page from what the world is drawn with, and never sent
anywhere. The items came across as they were written, in a host's own words: a
"pilot" in them is whoever is using the builder, and the folder an export lands
in is the browser's to offer.

Next version: minor.

- [ ] **Export the world as glTF**: EXPORT GLB on the SAVE / LOAD dock writing
  the built world as one binary glTF 2.0 file - the ground of the canvas's
  extent in its covers' and paint's colours, its water, runways, roads,
  objects and the pilot's own models - through three's `GLTFExporter`, each
  piece a named node (`ground`, `water`, `runway/<name>`,
  `objects/<prefab>/<n>`) and the objects of one recipe sharing one mesh
  - glTF is metres with +Y up by its own definition, which is what the
    builder draws in, so nothing is converted. Blender and Godot open it as it
    is, Unity through its glTF package, and Unreal Engine 5 through its glTF
    importer.
  - Held by reading the file back with `GLTFLoader` and comparing its nodes
    and triangles with the world's, and by the Khronos glTF Validator where it
    is to hand.
- [ ] **Export the ground as a heightmap**: EXPORT HEIGHTMAP writing the
  ground as a 16-bit greyscale PNG and a raw `.r16`, with a JSON sidecar of the
  metres per sample, the lowest and highest heights and the scale an engine's
  landscape is given to rebuild it; and the covers - grass, sand, snow, water
  and paint - as one weight-map PNG to a layer, for an engine's landscape paint
  layers
  - Sized to a resolution engines' landscapes take - Unreal's 505, 1009, 2017
    or 4033 square, Unity's 513, 1025, 2049 or 4097 - chosen on export, the
    ground resampled to fit. A canvas writes 8 bits, so the 16-bit PNG is
    written chunk by chunk, deflated with `CompressionStream`.
  - Held by reading the PNG back - its header, its depth and samples across
    it - against the ground.
- [ ] **Export the placements**: EXPORT PLACEMENTS writing every object, road
  piece, runway and the start point as JSON and CSV - its name, prefab or
  asset, position, heading and scale - in the frame the chosen engine uses:
  Unreal's centimetres with +Z up, Unity's metres with +Y up on its
  left-handed axes, or glTF's own, so a host can stand its own models where the
  builder's stood
  - A test turns a placement into each frame and back again.
- [ ] **Export for a game engine**: an EXPORT FOR ENGINE step on the SAVE /
  LOAD dock choosing Unreal Engine, Unity, Godot or Blender, writing the glTF,
  the heightmap, its weight maps and the placements at that engine's
  resolutions and in its frame, into a folder the pilot picks - one download to
  a file where the browser has no folder picker - with a short `README.txt` of
  the import steps for that engine
  - After: Export the world as glTF, Export the ground as a heightmap, and
    Export the placements
- [ ] **The export guide**: a docs page, `docs/export.html`, walking through
  the import into each engine on a placeholder world - Unreal Engine 5 (the
  glTF importer for the meshes, a Landscape imported from the `.r16` at the
  sidecar's scale, and the placements stood by a short editor script), Unity
  (its glTF package and a Terrain import), Godot 4 and Blender - linked from
  the features page
  - After: Export for a game engine

## The Game Mode Builder

A sibling to the builder where a game's own mode is made rather than a world: a
world chosen or built, the objective's pieces placed on it, its stages set, and
the mode saved to a file. It is too large for one run, so it is worked as a
plan. It came across from a host's roadmap and names that host's own modes,
its `js/game-modes.js` and its `GAME MODES` menu; none of those moved, and
where a mode is played is a host's question. What the package would own is the
screen a mode is laid out on, the file it is saved as, and the pieces as
placements.

Next version: minor.

- [ ] **Write plan: Interactive Build Game Mode**: write
  `.claude/prompts/game-mode-builder-plan.prompt.md`, the plan for a GAME MODE
  BUILDER beside the builder, where a mode is made, saved to a file and played
  - What the plan has to settle:
    - Where it opens - the builder's palette, the host's own menu, or both -
      and how a mode's world is chosen: a preset, the kept build, a file, a
      starter world, or one built on the spot with the builder's own tools.
    - The objective's pieces as placements - gates and rings, checkpoints, a
      landing target, pickup and drop points, a search marker, corridor walls
      and a survey landmark - and which of them the package declares against
      which a host registers, now that a game's own tool keeps what it makes
      under `host` in the world file.
    - A mode's stages and what each is passed or failed on: its time, its
      budget, and its weather and time of day.
    - The game mode file: a format of its own beside the environment file,
      with a schema, carrying its world or naming it, read back whole or
      refused with its first problem named as the environment file is.
    - Where a made mode is played, which is a host's: what the package hands
      over and what a host does with it, written into `docs/host.md` as a row
      like the rest.
    - Export, as far as it goes: the mode and its world as glTF, every
      objective piece an empty named node carrying its settings in glTF
      `extras`, beside the game mode file, so an engine can rebuild the mode.
      Blender and Godot keep `extras` on import; the plan finds out what
      Unreal's importer keeps, and carries what it drops in the placements
      export instead.
    - Three to five phases, each a run's worth, in the order they unblock each
      other.
  - After: **Export for a game engine**, under Export Formats. The second name
    this carried in `pilot-matter` was **The track builder**, under its own
    `Game Modes UI/UX`, which did not move and is the host's; the course tool it
    was to build on is a host's to supply, or the plan declares one of its own.
  - The objectives it was to reuse are `js/game-modes.js`'s, which is the
    host's module and did not move. The plan settles what a package can
    declare in its place.
- [ ] **Implement plan: Interactive Build Game Mode**: implement
  `.claude/prompts/game-mode-builder-plan.prompt.md` a phase at a time - its
  session recorded in the plan when it is first queued, one phase to a run with
  the `handle-big-tasks` skill, no code review until its last phase lands, then
  a review in a session of its own from the context file that last phase writes
  - Make the built game mode and its world exportable to a game engine, as the
    plan settles it.
  - After: Write plan: Interactive Build Game Mode

## Post Interactive Build

The polish the builder was handed over with: the three things left after a
plan of its own finished, each written as an issue, a goal and what it is done
when. All three are the city tool's and the roads it lays.

Next version: minor.

- [ ] `alt-click-turns-piece`: `Alt` held at a click turns the piece in hand instead of putting it down
  - **Issue**: A piece armed in Insert City is placed facing the way the view
    looks, to the nearest ten degrees: `insertObject` in `js/build-mode.js`
    takes its heading from `arrivalHeading(viewBearing(...))` in `js/main.js`,
    and a second click moves the piece in hand keeping the heading it had. So
    the only way to turn a piece before it is accepted is to orbit the camera
    round to the angle wanted, and the only way after is to accept it and
    reach for the gumball.
  - **Goal**: With Insert City live and a piece in hand, a click with `Alt`
    held turns that piece by one step where it stands rather than moving it, so
    a run of road or a row of houses is laid at the angle wanted without moving
    the view. The step follows the angle snap the dock's `ANGLE` switch holds,
    and the preview in `js/main.js` turns with it. `Alt` is free for this tool:
    it is the lasso's cut, the extrude region's cut and Erase's restore, none
    of which is live beside Insert City. A switch and the held key go in
    `js/builder-settings.js`, and the gesture gains a row in
    `js/controls-help.js` beside the two Insert City already has, mirrored in
    `CHEATSHEET.md`, `docs/cheatsheet.html` and `docs/controls/index.html`.
  - **Done when**: A test places a piece, clicks with `Alt` held, and reads the
    heading stepped with the piece still in hand at the point it was put down.
  - **In this package**: `js/main.js` did not move. The heading is taken in
    `js/view/pointer.js` and the preview is turned in `js/view/overlay.js`,
    both calling the same `arrivalHeading(viewBearing(...))`. The control row
    goes in `js/build-help.js` rather than `js/controls-help.js`, and the one
    page it is mirrored on is `docs/tools.md`, which holds the control
    reference whole; there is no `CHEATSHEET.md` here.
- [ ] `roads-own-section`: The road pieces fold under a section of their own on Insert City
  - **Issue**: The six road pieces carry `category: 'infrastructure'` in
    `js/prefabs.js`, so `INFRASTRUCTURE` on the Insert City dock opens on a
    grid holding a power station, a water tower, a substation, a fire station
    and a hospital with STRAIGHT, CURVE, T-JUNCTION, CROSSROADS, ROUNDABOUT and
    DEAD END among them. Roads are laid differently from everything else in
    that grid, snapping end to end unless `Shift` places one free, and laying a
    run of them means finding them again among the buildings every time.
  - **Goal**: A `roads` category of its own in `PREFAB_CATEGORIES` in
    `js/prefabs.js`, carrying the six pieces, so `DOCK_CITY` in
    `js/build-panel.js` folds a `ROADS` section beside `INFRASTRUCTURE` with
    nothing else to change: the dock builds its sections from the categories
    and `prefabsIn` already answers per category.
  - **Done when**: `test/city.test.js` reads the six road prefabs under the
    roads category and none of them under infrastructure, and
    `test/roads.test.js` still snaps them to each other.
- [ ] `interstate-road-pieces`: An interstate family of road pieces that join each other
  - **Issue**: Every road in `js/prefabs.js` is a single carriageway at
    `ROAD_WIDTH` 12, built from `asphalt`, `dashes` and `arc`: STRAIGHT, CURVE,
    T-JUNCTION, CROSSROADS, ROUNDABOUT and DEAD END. There is nothing to lay a
    trunk road with, so a city has streets inside it and no road running out of
    it.
  - **Goal**: A family of interstate pieces beside the six, each a `road` kind
    recipe whose `connectors` join the others of its family through `snapRoad`
    in `js/roads.js`: a divided straight and a divided curve, an entrance ramp
    and an exit ramp, an overpass standing clear of the piece crossing under
    it, and an interchange where two of them meet. They are drawn from the same
    `ribbon` parts the six are, at a width of their own with a median between
    the carriageways, and one piece tapers from that width to `ROAD_WIDTH` so
    the family meets the streets. Each is offered under the roads section of
    the catalogue.
  - **Done when**: `test/roads.test.js` snaps each piece of the family to every
    piece it should meet, and `test/city.test.js` reads the new recipes through
    `readRecipe` with bounds matching the footprints they declare.

## User Feedback

Faults somebody using the builder found and reported, each rewritten as work a
run can do. The three below came with the code: they were raised against
`pilot-matter`'s own builder, every module each one names is in this package,
and so each is this repository's to fix. The pictures their **Evidence** lines
name are in `pilot-matter`'s own local inbox and did not move; what each shows
is written out beside it, so the item stands without them.

Next version: patch.

- [ ] `extrude-water-on-top`: Water drawn over an extrusion is buried under it rather than lying on its top
  - **Issue**: `ELEMENT_ORDER` in `js/environment/elements.js` lays `water`
    before `extrude`, so a water stroke drawn on an extruded top is composed
    into the ground the extrusion has not yet been raised from. `bankMeasure`
    in `js/environment/footprinted.js` settles the stroke's line from that
    lower ground, `drawWater` cuts the ground down to it, and the extrusion
    then levels and repaints every vertex over the top of it. Measured in Node
    on 11.21.2026: a 300 unit extrusion with a water stroke across its top
    comes out at height 328.7 in the extrusion's own grey, with the water line
    left at -1.5, so the water a renderer finds is 330 units under the surface
    it was drawn on.
  - **Goal**: A water stroke drawn over an extrusion rests on the extruded
    surface. The order is what decides it, and the two kinds of water are told
    apart rather than the whole order moved: a drawn body, the one
    `footprintSettles` names `waterLine`, is composed after the extrusions, so
    its bank and its cut read the raised ground, while a preset's sea keeps the
    place it has, since a sea laid after an extrusion would flood a building
    standing on a shore.
  - **Repro**: Open a canvas, extrude a shape, choose the cover tool's water
    and draw a stroke across the extruded top, then accept the edit.
  - **Evidence**: `extrude-water-on-top.png` in `pilot-matter`'s own inbox
    (local only, and it did not move; the stroke shown on the plateau while it
    is drawn, and the plateau dry with water on the lower ground beside it
    after the mouse is released)
- [ ] `extrude-paint-on-top`: A Free Paint stroke over an extrusion leaves no colour once it is released
  - **Issue**: Free Paint shows over an extruded top while the stroke is being
    drawn, through `strokeRibbon` in `js/build-overlay.js`, and the top is its
    own colour again once the mouse is released. The element pipeline is not
    the cause: measured in Node on 11.21.2026, a paint stroke over a 300 unit
    extrusion composes as painted, because `ELEMENT_ORDER` in
    `js/environment/elements.js` lays `paint` after `extrude`. So the stroke is
    either not being committed over an extruded surface or is committed
    somewhere the redraw does not read it, which puts it in `layStroke` in
    `js/build-mode.js` and the stroke gesture and redraw in `js/main.js`.
  - **Goal**: A Free Paint stroke drawn on an extruded surface keeps its colour
    once it is accepted, as a stroke on ordinary ground does, and the ground
    under it is redrawn in that colour while the draft is still in hand.
  - **Repro**: Open a canvas, extrude a shape, choose Free Paint and drag a
    stroke across the extruded top, then release.
  - **Evidence**: `extrude-paint-on-top.png` in `pilot-matter`'s own inbox
    (local only, and it did not move; the stroke shown in colour while it is
    drawn, and the extruded top back to its own grey after the mouse is
    released)
  - **In this package**: `js/main.js` did not move. The stroke gesture is in
    `js/view/pointer.js` and the redraw it asks for is in `js/view/canvas.js`,
    so those two are where the half the issue puts outside `layStroke` is read.
- [ ] `build-water-spot-removal`: Drawn water carries a repeating pale blotch instead of reading as water
  - **Issue**: The glint on water is laid per vertex. `waveSpecular` in
    `js/water.js` is a function of where a point is and what time it is, and
    `animateWater` reads it at the field's own vertices, which stand 80 units
    apart on a 16,000 unit canvas. `WAVE.wavelength` is 380, so one crest spans
    under five vertices, and the crossing train at `WAVE.angle` with
    `crossScale` 1.7 beats against that lattice. `WATER_SHEEN` is very nearly
    white and `SHEEN_STRENGTH` is 0.5, so a lit vertex becomes a pale blob a
    cell wide once it is interpolated across its triangles, and the blobs
    repeat in a fixed pattern rather than moving as light on water does.
  - **Goal**: Water reads as water: the glint broken up so nothing repeats at
    the sampling's own spacing, through a noise term in the phase or an offset
    per place so neighbouring vertices are not lit together; the sheen narrowed
    or weakened so a lit vertex is a glint rather than a patch; and the whole of
    it scaled by how open the water is, which `waterSurface` in
    `js/environment/elements.js` already measures and `animateWater` already
    reads for the swell. `WAVE`, `WATER_SHEEN`, `SHEEN_STRENGTH`,
    `waveSpecular` and `waterColor` in `js/water.js` are where it is decided,
    and the module is pure, so the pattern is measurable in Node.
  - **Done when**: A test reads the specular across a tile's vertices and finds
    no repeat at the sampling's spacing, and a canvas screen shot of a drawn
    pond reads as an even surface with glints on it.
  - **Evidence**: `build-water-spot-removal.png` in `pilot-matter`'s own inbox
    (local only, and it did not move; a drawn pond mottled with pale patches,
    the callouts marking them)

## Complete

- [x] **Hydraulic erosion**: a region rained on - drops running downhill,
  cutting gullies and laying sediment in the valleys - for a set number of
  drops under a seed, bounded so one stroke finishes in a second or so
  - **Settled**: `DROPS`, `RUN`, `DEPTH`, `SEDIMENT` and `SEED`, and the two
    figures that bound what a stroke costs are the first two - 2,000 drops of an
    8,000 unit run is 200,000 readings of a field, which is the most a stroke is
    allowed to ask for. The rain is worked **once for the whole region** rather
    than asked again at every vertex, which is what the item asked for; every
    drop reads the ground as it stood, so the answer does not depend on the order
    the rain fell in, and drops still gather into channels without it because a
    path is steepest descent. `DEPTH` is the answer's **scale** and not a figure
    in the arithmetic: the run is worked in slopes and the answer is then scaled
    so the deepest cut the stroke makes is exactly the depth on the row -
    measured against the cut **the region will keep**, since the drops fall
    across the square the tiling put round the figure and a steep piece of ground
    outside it would otherwise set the scale for everything inside (54.26 units of
    cut where 60 was asked for).
  - **Ported**: built in `pilot-matter` after this package was copied, and
    carried here on 12.30.2026 with `sculpt-hydraulic.svg`, `sculptRaindrops`
    and the four cases that read it.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Copy, paste and mirror ground**: a region's ground copied and pasted
  elsewhere, turned, or mirrored across a line, as engines' region tools do
  - **Settled**: `AWAY`, `HEADING`, `TURN`, `MIRROR` and `MATCH`. **The drag
    draws where the ground is pasted and the rows say where it came from**,
    because the band at a region's edge is what every region tool blends across
    and the edge that wants blending is the patch's - drawn the other way the
    band would feather the ground being read, and nothing would say how the patch
    met what it landed in. It reads the ground as it stood, since a patch whose
    source overlaps it would otherwise smear the copy along the offset, and the
    colour travels with the height. `MATCH` brings the patch's own level to the
    ground under the middle of the patch, read through the one `regionLevel` a
    pit's floor and a plateau's top are read through.
  - **Ported**: built in `pilot-matter` after this package was copied, and
    carried here on 12.30.2026 with `sculpt-copy.svg` and the four cases that
    read it.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **The flyout is the menu its tile says it is**: `#build-flyout` was a
  `role="group"` of toggle buttons while the tile that opens it carried
  `aria-haspopup="menu"`, so a reader told a menu opens found a group
  - **Settled**: `role="menu"` with the axis it is drawn on, `menuitemradio`
    items that say which one is checked, a **roving tab stop** so `Tab` leaves
    the menu rather than walking it a tile at a time, the arrows and
    `Home`/`End` walking it with a wrap at either end, the focus moved into it
    when it opens and given back to the tile when it shuts, and `Escape` through
    the branch every other Escape in the builder goes through. Which item each
    key reaches is `flyoutMenuStep` in `js/sculpt-tools.js`, read in Node; the
    focus, the stop and the choosing are `js/view/palette.js`'s, read on the
    mounted builder in `test/builder.test.js`. **A held key is answered**, which
    is not a detail: `ArrowRight` is `KeyD`'s equal on the canvas and `Home` puts
    the hold back, so a repeat turned away at the door fell through to the camera
    and slid the view behind the open menu - 5,450 units after a 700ms hold, in
    the simulator's own measurement.
  - **Ported**: built in `pilot-matter` after this package was copied, and
    carried here on 12.30.2026 - into `js/sculpt-tools.js`, `js/view/palette.js`,
    `js/view/keys.js`, `js/view/markup.js` and `css/builder.css`, with five cases
    driving the mounted menu and one reading the walk.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Dig**: a region dug into a pit of a set depth, with a flat floor and
  walls at a set slope, and the choice to fill it with water to a set level
  - **Settled**: the region gesture arrives with it, as the section said it
    would. A region is drawn by a drag that spans one, through the same
    `shapeFootprint` the lasso and Extrude draw their shapes with, and the
    `SHAPE` row offers the four drag shapes that declare no fields of their own
    - ellipse, rectangle, free and triangle - because a sculpt panel's subject
    is the tool and a second set of shape rows would push a tool's own figures
    off a dock that has 136px of scrolling room at 320 x 560. The other six are
    reached through the lasso, which the tile minds. `RADIUS` and `SPACING`
    leave the panel for a region tool and `SHAPE` and `EDGE` take their place,
    headed `REGION` rather than `BRUSH`; `[` and `]` step the band where they
    stepped the radius. Dig's own rows are `DEPTH`, `SLOPE`, `WATER` and the
    depth the water stands at, and it carries no `EDGE`: the wall **is** the
    region's band, which is the depth over the tangent of the slope, so two
    rows settle it and a third naming it again would be a third to disagree.
    It cuts and never fills, `Ctrl` raises the same profile as a mound, and
    the water - the one surface a sculpt tool lays besides height, with Dunes'
    sand and Coastline's - is held to the ground the pit was cut out of and
    never written for a mound.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Hills**: a region filled with rolling hills - how many, their heights
  and widths as ranges, and a seed - lower, rounder and more of them than
  Mountain's one peak
  - **Settled**: `COUNT`, `HEIGHT` and `WIDTH` as spans the hills are drawn
    from, and `SEED`. Each hill is a smoothstep dome **added** to the ground
    rather than written over it, so a field of them laid on a slope rolls along
    the slope, and they add where they overlap. They are placed across the
    square the region's figure covers, not `footprintBounds`'s - that one
    carries the band outward for the tiling while a region's weight rises
    inward from its boundary, so a quarter of that box is ground the region
    never weighs, and five of six single-hill seeds read a peak of 0.00 there.
    `Ctrl` sinks the same domes into hollows.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Plateau**: a region raised flat-topped to a set height, with steep
  walls and a scree slope at their feet - a mesa, or a shelf on a mountainside
  - **Settled**: Dig read the other way up, with one more thing in it - the
    band is two slopes end to end rather than one. `HEIGHT`, `WALL`, `SCREE`
    and `APRON`, the share of the rise the talus at the wall's foot carries;
    the band is the scree's share over the tangent of its angle plus the rest
    over the wall's, so Plateau carries no `EDGE` either. It raises and never
    cuts, which is what makes a plateau drawn over a mountainside a shelf on
    the mountain rather than a lid over it, and `Ctrl` sinks the same profile
    into a quarry bench. An `APRON` of nothing is a sheer-walled mesa.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Dunes**: a region of sand ridged across a wind heading - the dunes'
  spacing, height and how far they wander - laid with sand as it is drawn
  - **Settled**: `HEADING`, `APART`, `HEIGHT`, `WANDER` and `SEED` - a
    transverse dune field, the crests square to the wind. The heading is read
    through `bearingToDirection`, the one pair everything in the project that
    turns a bearing into a direction over the ground goes through, so a field
    laid on 090 lies the way a strip laid on 090 does. The crests are a cosine
    taken from nothing at the trough to the whole height at the crest, so the
    dunes sit on the ground rather than cutting into it; the wandering is the
    world's own fractal noise read **along** a crest rather than across it, so
    one crest leaves the line gradually instead of breaking into dabs, and is
    held to half the spacing, which is as far as a crest can go before it meets
    the one beside it. `APART` is floored at two samples of the ground, under
    which a crest and its trough fall between the same pair of vertices. The
    sand is the `sand` element's own gradient rather than a second one declared
    here. The row is `APART` and not `SPACING`, which is the brush's name: a
    tool declaring one of the shared names has its row dropped from the panel
    by `sculptPanelRows`, by design.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Coastline**: a region kept as land and the ground beyond it lowered
  under the sea, with a beach of a set width falling to the water and sand laid
  on it, so an island is one stroke
  - **Settled**: `SEA`, `DEPTH` and `BEACH`, the band. It is the one pass that
    writes ground its region does not reach, and that is the tool rather than
    an oversight: what a coastline decides is which ground is land, so
    everything else on the tile is sea. One expression over the weight covers
    all three parts - the sea floor at nothing, the ground as it stands at one,
    the beach between - which is what leaves no step where a separately written
    sea floor would have one. The sand is laid where the band is above the
    water, the water's own colour below it. A live selection **bounds where it
    acts** rather than reducing the land, so the clip is handed to the pass
    apart from the region: read off the product, ground a lasso cut away weighs
    nothing and would be flooded, which is the opposite of what the lasso was
    asked for. `Ctrl` takes the region under instead, which is a lake.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Hold a drawn tile mark to the palette's white square in Node**: every
  mark drawn in the repository for a palette or flyout tile carries the
  artwork's own rounded square - `x=".5" y=".5" width="30.13" height="30.13"
  rx="2"`, `.tile{fill:#fff;stroke:#3c6482;}` - and nothing in the suite says
  so, so a mark drawn without one would ship as a dark figure on the column's
  navy and read as a tile that failed to load
  - **Issue**: a test proposed, not a defect found - all fourteen marks carry
    the square today. `test/build-art.test.js` holds each built sculpt tool's
    mark to being tracked, square and on the art's 31.13 viewBox, every one of
    which a tile-less mark passes. The tile itself was settled for the five new
    marks only by reading them as rendered pixels in Chromium, 38 to 57% of
    each light against 4 to 8% navy, which is a check that runs only when the
    UI/UX tester runs.
  - **Goal**: beside the viewBox assertion in `every built sculpt tool has its
    own mark in the repository`, assert the mark's source carries that rect and
    that its `.tile` class fills `#fff`. `sculpt.svg`, the group's own tile,
    carries one as well; `builder-settings.svg` and `tool-flyout.svg` do not
    and must not, being marks drawn over a tile rather than tiles.
  - **Settled**: the square is asserted off two lists rather than one, so a
    mark arriving either way is held. `assertDrawsTheTile` in
    `test/build-art.test.js` reads the `<rect class="tile">` out of a mark's
    own source, holds its five attributes - `x=".5"`, `y=".5"`,
    `width="30.13"`, `height="30.13"`, `rx="2"` - and reads what the drawing's
    stylesheet fills `.tile` with, asserting `#fff`. It is called per tool
    beside the viewBox assertion in `every built sculpt tool has its own mark
    in the repository`, so a tool joining `BUILT_SCULPT_TOOLS` brings a tiled
    mark with it; and over `BUILDER_DRAWN` in a test of its own, `a mark drawn
    here draws the palette's white tile under its figure`, which is what covers
    `sculpt.svg` and what holds `builder-settings.svg` and `tool-flyout.svg` to
    carrying **no** tile - those two being figures over white already rather
    than tiles: the gear on the white band across the head of the column, which
    `main.js` and the band's own rule both call not a tile, and the wedge in
    the corner of a group's own tile. The copied marks are left alone on
    purpose: the artwork's exporter gives that same rect a numbered class of
    its own per file - `cls-2`, `cls-4`, `st6` and so on - rather than `.tile`,
    and `every tool mark is drawn on the art's own square tile` already holds
    all of them to the square viewBox.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: UI/UX Override - the sculpt region gesture
- [x] **A tile is held to being drawn under the figure, not just to being
  there**: `a mark drawn here draws the palette's white tile under its figure`
  asserts the square's geometry and its fill but never where in the drawing it
  sits, so the half of its own name that says **under** is unchecked
  - **Issue**: SVG paints in document order. A mark whose
    `<rect class="tile">` is the last child of its `<g>` rather than the first
    paints the white square *over* the figure, and every assertion added in
    1.73.1 passes: `tileRect` finds the rect wherever it is, the five
    attributes match, and `.tile` is still filled `#fff`. The tile then reads
    as a blank white square in the column, which is the same "that tile failed
    to load" the test was written to stop, arrived at from the other side. The
    mutation run of 10 that settled the release never moved a rect, so this is
    the one direction it did not probe. Every mark carries the rect first
    today - `<g id="sculpt-coastline"><rect id="button" class="tile" .../>` and
    so on - so nothing fails now.
  - **Goal**: have `assertDrawsTheTile` read the rect's index in the source
    against the first figure element after it (`<path`, `<circle`, `<polygon`,
    `<ellipse`) and assert the rect comes first, with a message naming the
    white square covering the figure. Then add the moved-rect mutant to the
    run so the new assertion is shown to have teeth. `NOT_A_TILE`'s two are
    unaffected: they carry no rect to order.
  - **Settled**: the geometry and the fill moved into `assertTheTile`, which
    every tile in the folder is now held by, and `assertDrawsTheTile` is that
    plus the one question only a mark drawn here can be asked: it searches the
    source for the first `<path`, `<circle`, `<polygon` or `<ellipse` and
    asserts the rect's own offset is below it, failing with "draws its tile
    after the figure, so the white square covers the figure it sits under". The
    ordering is asked of the drawn marks alone, as the goal scopes it: eleven
    of the fourteen copied marks - the ones on the older exporter's 31.13 tile -
    open with the dark panel their tile was cut out of, whose border is a
    `<path` drawn before the rect, so the same assertion over the folder would
    fail on those eleven correct drawings. `NOT_A_TILE`'s two are unaffected, as
    stated. The mutant is in the run twice, once down each list the assertion
    is reached by - the square moved to the end of its group in
    `sculpt-raise.svg`, caught by `every built sculpt tool has its own mark in
    the repository`, and in `sculpt.svg`, whose tile no built tool's id reaches,
    caught by `a mark drawn here draws the palette's white tile under its
    figure`.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Code Review Override - the white tile a mark is held to
- [x] **The nineteen copied marks carry the same white square and nothing
  holds them to it**: the release held the fourteen drawn tiles to the
  artwork's square and left the copied marks to `every tool mark is drawn on
  the art's own square tile`, which holds them to a square viewBox only - the
  very check 1.73.1 was queued because a tile-less mark passes it
  - **Issue**: `assets/builder/select.svg`, `paint.svg`, `city.svg` and the
    rest each draw the identical rect - `x=".5" y=".5" width="30.13"`
    (or `30.1`) `height="30.13" rx="2" ry="2"`, filled `#fff`, stroked
    `#3c6482` - and a copied mark that arrived without one would ship as a
    dark figure on the column's navy exactly as a drawn one would, with the
    suite silent. The release's reason for leaving them - the exporter's class
    name - explains why `tileRect` cannot find them, not why they need no
    check. 19 of the 33 drawings in the folder are unheld.
  - **Goal**: find the rect by its geometry and its `id="button"`, which every
    mark in the folder shares across both exporters, rather than by a class
    name, then resolve that rect's own class out of the drawing's `<style>`
    and assert the fill. The two tile sizes the art ships on, `30.13` and
    `30.1`, both pass - `every tool mark is drawn on the art's own square
    tile` already allows both viewBoxes and is the test to extend. The panels
    the lasso and Extrude cut icons from, the folded tab, and `NOT_A_TILE`'s
    two are not tiles and stay out of it.
  - **Settled**: the rect is found by `id="button"` in place of
    `class="tile"` - all 28 tiles in the folder carry it and the five
    non-tiles carry none, so the same `tileRect` now reaches both exporters and
    `NOT_A_TILE`'s assertion that the two carry no square still holds. Its fill
    is resolved by reading the class off the rect and walking the drawing's own
    `<style>`, taking the last rule naming that class that names a fill: the
    cascade and the grouped selector lists both matter, since `water.svg` fills
    its tile in `.cls-1,.cls-2{fill:#fff;}` and then names `.cls-2` again for
    the stroke alone, and `accept.svg` does the same the other way up. The tile
    is held to its drawing's own square rather than to a list of sizes - the
    viewBox side less the half unit inset on each side, so `31.13` wants
    `30.13` and `31.1` wants `30.1` and neither passes the other's figure,
    which is tighter than the fixed `width="30.13"` it replaces. `every tool
    mark is drawn on the art's own square tile` calls it for all fifteen
    non-bar tools, which is the fourteen copied marks and `sculpt.svg`; the two
    cut-from panels, the folded tab and `NOT_A_TILE`'s two stay out, as the
    goal says. Six mutants hold it: the square taken out of `select.svg`; its
    class in `runway.svg` swapped for one the same drawing fills navy, the
    geometry untouched; the tile dropped from the rule that fills it white in
    `water.svg` and in `accept.svg`, one exporter each; `city.svg`'s square
    drawn to the other exporter's size; and `extrude.svg`'s drawn from the
    corner rather than inset.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Code Review Override - the white tile a mark is held to
- [x] **Half the palette's tiles may be drawn over their figures and nothing
  says so**: the ordering assertion 1.73.2 added is asked of the fourteen marks
  drawn here, and the fourteen copied from the artwork - which is the other
  half of the same palette - are held to the square's geometry and its fill
  without ever being asked where in the drawing it sits
  - **Issue**: the release closed the geometry and the fill gap for the copied
    marks and left the ordering gap open on exactly those marks, so a copied
    tile moved to the end of its group - `select.svg`'s
    `<rect id="button" class="cls-2" x=".5" y=".5" width="30.13" .../>` written
    after `<path id="select-arrow">` instead of before it - paints the white
    square over the figure and passes the whole suite. That is the same blank
    tile the two items of 1.73.1 and 1.73.2 were both queued for, reached from
    the one direction still unguarded, on 14 of the 28 tiles. The reason the
    release gives for the scope is true as far as it goes but does not reach
    this far: the eleven copied marks on the older exporter's 31.13 tile open
    with a `<g id="Panel">` whose border `<path>` is drawn before the rect, so
    `FIGURE` against the whole source would fail them - but `city.svg`,
    `plane.svg` and `accept.svg`, the three on 31.1, carry no such group and
    would pass it today, so the choice was between fourteen marks held by a
    check that cannot see them and eleven held by none.
  - **Goal**: ask the ordering of the rect's own group rather than of the whole
    source, which every tile in the folder answers: all 28 write
    `<rect id="button">` as the first child of the `<g>` that encloses it - the
    sculpt marks inside `<g id="sculpt-raise">` and the like, the copied marks
    inside `<g id="select-built-area">` and the like - while the Panel border
    that defeats `FIGURE` sits in a sibling group entirely. So have
    `assertTheTile` assert the rect is the first element after its nearest
    enclosing `<g ...>` open tag, fold `assertDrawsTheTile`'s `FIGURE` reading
    into it or drop it as the weaker form of the same question, and let the
    assertion run for all 28 tiles. Then extend the mutation run with a copied
    mark's square moved to the end of its group - `select.svg` for the 31.13
    exporter and `city.svg` for the 31.1 one - so the new reach is shown to
    have teeth on both. `NOT_A_TILE`'s two carry no rect at all and are
    unaffected.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Code Review Override - the half of the palette the tile order is
    asked of
- [x] **`assertTheTile` reads a tile's width with a pattern that also reads
  `stroke-width`**: `/\bwidth="([\d.]+)"/` matches inside a hyphenated
  attribute name, because `\b` sits between the `-` and the `w`, so the figure
  the assertion compares against the viewBox is whichever of the two the
  exporter wrote first
  - **Issue**: nothing fails today - all 28 tile rects style themselves by
    class and carry no inline `stroke-width`, and every one writes `width`
    fifth, after `id`, `class`, `x` and `y`. But a rect exported as
    `<rect id="button" class="cls-2" stroke-width=".5" x=".5" y=".5"
    width="30.13" height="30.13" rx="2" ry="2"/>` reads `.5` where it means
    `30.13` and fails with `${path}'s tile fills its drawing across, leaving no
    navy gutter`, which names the one thing that is not wrong with it. The
    attribute order is the artwork's to change and this checkout has already
    taken marks from two exporters that differ in more than that. The pattern
    it replaced, `/\bwidth="30\.13"/`, was immune because it matched a literal:
    the exposure arrived with the capture. `height` has no hyphenated
    counterpart in SVG and `x`, `rx` and `ry` are reached with no boundary
    inside `rx`/`ry`, so `width` is the only one of the five.
  - **Goal**: guard the name in `assertTheTile` - `/(?<![-\w])width="([\d.]+)"/`
    reads `30.13` off the rect above where `\bwidth` reads `.5` - and add an
    inline `stroke-width` before the `width` of one tile to the mutation run as
    a drawing that must still pass, which is the direction a mutant normally
    does not cover. While that helper is open, give `viewBoxSide` returning
    null a message of its own: `insetSide(null)` is `Number(null) - 1`, so a
    drawing whose viewBox is not `0 0 W H` is compared against the string
    `"-1"` and reported as a navy gutter rather than as a drawing with no
    viewBox to measure from. `a shipped drawing links nothing outside itself`
    asserts a viewBox exists but not its shape, so the two readings disagree
    about what counts.
  - **Ported**: built in `pilot-matter`, and copied here with the code it is the
    record of, rather than moved, so the history travels with the builder and
    stays where it was earned as well.
  - From: Code Review Override - the half of the palette the tile order is
    asked of
