# Interactive Environment Builder TODO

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
      should read `pass 1583`, list eight pages rather than seven, and carry the
      wide picture of the builder at the top; the tools page should carry the
      labelled diagram of the screen, the picker and the panel; and Tools of
      your own should carry the picture of a game's own tool with no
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

Next version: minor.
