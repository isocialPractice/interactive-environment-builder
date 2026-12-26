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
- [ ] Verify the site's own pages deployed with the session: the home page should
      read `pass 1042`, the boundary page should carry twenty-five readings -
      the three Phase 11 added are one field read by two gates, a module one
      import short of its own phase, and three dead imports found by copying -
      and the host page should carry the five new rows under The world (whether
      the builder may open, the models somebody loaded, the worlds the game
      ships, when work is kept without asking, and how far a snap moves) and the
      new row under The screen (which modifier reaches Select).
  - From: version.control = null

## The Builder

Next version: minor.
