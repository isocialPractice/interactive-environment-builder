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
- [ ] Verify the site's own pages deployed with the panel: the home page should
      read `pass 464`, the boundary page should carry fourteen readings and name
      `js/support/panel-fields.js` in its `settings.js` and `config.js` rows, and
      the host page should carry three filled rows under The screen - the field
      kinds, the two marks and the gradient bounds.
      Five phases have landed since this was queued and three of its figures have
      moved with them: the home page now reads `pass 844` and the boundary page
      carries twenty-two readings. Read the test count and the reading count as
      those, not as the ones above. The two named rows and the three filled rows
      are unchanged and are still what to look for, and the host page's The
      screen carries six more rows besides - the keys the camera and the
      selection claim, which press drives the view, and what the package asks
      nothing for.
  - From: version.control = null

## The Builder

Next version: minor.
