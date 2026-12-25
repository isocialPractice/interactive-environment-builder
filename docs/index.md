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

2. **Install.** Nothing to install. The package declares no runtime dependency
   and a game supplies its own renderer, so Node.js 20 or later is all that is
   needed to run it here.
3. **Run.** Run the test suite:

   ```shell
   npm test
   ```

   It reports `pass 4` and `fail 0`.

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

Both are plain ES modules with no build step.

## Pages

More pages are added as the builder lands. For now the
[repository](https://github.com/isocialPractice/interactive-environment-builder)
holds the roadmap in `TODO.md` and the record of each release in
`CHANGELOG.md`.
