# Interactive Environment Builder

<img src="logo.svg" alt="Interactive Environment Builder logo" width="240">

Build 3D game environments in the browser - the ground, the objects, the roads
and the point a player starts from - and save them as one file the game reads
back, with the renderer supplied by the game.

## Getting Started

1. **Download.** Clone the repository:

   ```shell
   git clone https://github.com/isocialPractice/interactive-environment-builder.git
   cd interactive-environment-builder
   ```

2. **Install.** Nothing to install. The package declares no runtime dependency,
   and the renderer it draws with is an optional peer a game supplies, so
   Node.js 20 or later is all that is needed to run it here.
3. **Run.** Run the test suite:

   ```shell
   npm test
   ```

   It reports `pass 1406` and `fail 0`.

4. **Check it works.** Ask the package's entry for its version:

   ```shell
   node -e "import('./js/index.js').then(m => console.log(m.VERSION))"
   ```

   It prints `1.0.0-alpha.0.0.0`.

## What the package exports

| Entry | What it is |
| --- | --- |
| `@isocialpractice/interactive-environment-builder` | The builder: what a game imports to open the editor. |
| `@isocialpractice/interactive-environment-builder/environment` | The environment runtime: what a game's own API reads a built world through. |
| `@isocialpractice/interactive-environment-builder/drawing` | The drawing: one call that turns a world into a scene. |
| `@isocialpractice/interactive-environment-builder/mount` | The mount: one call that puts the builder on a page, with its markup, its handlers and its styles. |
| `@isocialpractice/interactive-environment-builder/css/builder.css` | The builder's own styles, for a game that links the sheet itself. |

All of them are plain ES modules with no build step. The last two are the ones
that need a renderer; the first two are pure, so a game that only reads worlds
installs nothing. From Phase 15 the mount and the drawing are on the builder's
own entry as well, so a game imports one thing.

## Pages

| Page | What it answers |
| --- | --- |
| [The boundary](boundary.md) | Which code is the package's and which is a game's, module by module and method by method, and what each of the package's layers may import. |
| [What a game supplies](host.md) | Everything a game hands the builder: the renderer, its vehicles, its keys, its storage and its own tools. |

More pages are added as the builder lands. The
[repository](https://github.com/isocialPractice/interactive-environment-builder)
holds the roadmap in `TODO.md` and the record of each release in
`CHANGELOG.md`.
