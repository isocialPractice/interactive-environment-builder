# Interactive Environment Builder

`Ctrl + click` to [read the docs](https://isocialpractice.github.io/interactive-environment-builder/).

<img src="assets/logo.svg" alt="Interactive Environment Builder logo" width="240">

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

## Documentation

The full documentation is on the
[site](https://isocialpractice.github.io/interactive-environment-builder/).
Two pages matter while the builder is being ported into this repository:

| Page | What it answers |
| --- | --- |
| [The boundary](docs/boundary.md) | Which code is the package's and which is a game's, and what each of the package's layers may import. |
| [What a game supplies](docs/host.md) | Everything a game hands the builder: the one call that mounts it, the renderer, its vehicles, its keys, its storage and its own tools. |

## License

MIT. See [LICENSE](LICENSE).
