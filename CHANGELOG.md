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
