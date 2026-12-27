# Interactive Environment Builder

`Ctrl + click` to [read the docs](https://isocialpractice.github.io/interactive-environment-builder/) or to [try the demo](https://isocialpractice.github.io/interactive-environment-builder/demo/).

<img src="assets/logo.svg" alt="Interactive Environment Builder logo" width="240">

Build 3D game environments in the browser - the ground, the objects, the roads
and the point a player starts from - and save them as one file the game reads
back, with the renderer supplied by the game.

![The builder over the sample world: the tool column at the left, the panel at the right, the control reference at the foot of the column, and the build and explore button at the top](docs/images/builder.png)

## Getting Started

1. **Download.** Clone the repository:

   ```shell
   git clone https://github.com/isocialPractice/interactive-environment-builder.git
   cd interactive-environment-builder
   ```

2. **Install.** Nothing to install. The package declares no runtime dependency,
   and the renderer it draws with is a peer a game supplies, so Node.js 20 or
   later is all that is needed to run it here.
3. **Run.** Open the builder in a browser:

   ```shell
   npm run serve
   ```

   Then go to `http://localhost:8080/`. The page makes a world, mounts the
   builder over it, and the renderer comes from a CDN, so there is still
   nothing to install.

4. **Look at what you built.** Press the `EXPLORE` button at the top of the
   screen, or the `V` key. The tools go away and the camera is yours: `W/A/S/D`
   or the arrows to move, `Page Up` and `Page Down` to rise and fall, `Shift` to
   go faster and `Alt` to go slower, a double click to go to a thing, `F` to
   frame it and `Home` to go back where you started. Press the button or `V`
   again and every tool is back exactly as you left it - nothing in explore
   changes the world. See [Explore](docs/explore.md).

5. **Check it works.** Run the test suite:

   ```shell
   npm test
   ```

   It reports `pass 1597` and `fail 0`, and the package's entry says which
   version it is:

   ```shell
   node -e "import('./js/entry-parts.js').then(m => console.log(m.VERSION))"
   ```

   It prints `1.0.0-alpha.0.0.0`.

## The demo

[Try it in your browser](https://isocialpractice.github.io/interactive-environment-builder/demo/):
build a world with the tools, and save it as a file. Nothing is sent anywhere -
saving downloads the file in your own browser - and nothing is installed.

The page that does it is `index.html` in this repository, and it is the whole of
what a game writes: a renderer, a scene, a camera, one call that draws a world
and one that mounts the builder over it. There is no handler of the builder's in
it, no element of the builder's, and no rule of the builder's in its styles.

## Documentation

The full documentation is on the
[site](https://isocialpractice.github.io/interactive-environment-builder/).

| Page | What it answers |
| --- | --- |
| [What a game supplies](docs/host.md) | Everything a game hands the builder: the one call that mounts it, the renderer, its vehicles, its keys, its storage and its own tools. |
| [Tools of your own](docs/custom-tools.md) | How a game adds a tile the package has never heard of: a list of cards and no code, or handlers handed one context object, and where its own data goes in the world file. |
| [The public names](docs/api/index.md) | Everything the package publishes, by the subpath it is on, recorded - because a game writes its own tools out of them. |
| [The world file](docs/format.md) | What a built world is saved as, how it is read back, and what a game may put its own name on. |
| [The tools](docs/tools.md) | The fifteen tools the builder ships, the sub-palettes under three of them, and everything a canvas answers to. |
| [Navigation](docs/navigation.md) | Which press moves the view: the camera controls, the twelve schemes one for each 3D program the builder follows, the styles, and what a game may say about them. |
| [Explore](docs/explore.md) | The builder's second state: the world as built, the tools away, and a camera that goes anywhere - what it answers to, where it starts, and how a game reaches it. |
| [The boundary](docs/boundary.md) | Which code is the package's and which is a game's, and what each of the package's layers may import. |

## License

MIT. See [LICENSE](LICENSE).
