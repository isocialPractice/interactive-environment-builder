# Interactive Environment Builder

<img src="logo.svg" alt="Interactive Environment Builder logo" width="240">

Build 3D game environments in the browser - the ground, the objects, the roads
and the point a player starts from - and save them as one file the game reads
back, with the renderer supplied by the game.

![The builder over the sample world: the tool column at the left, the panel at the right, the control reference at the foot of the column, and the build and explore button at the top](images/builder.png)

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

4. **Check it works.** Run the test suite:

   ```shell
   npm test
   ```

   It reports `pass 1597` and `fail 0`, and the package's entry says which
   version it is:

   ```shell
   node -e "import('./js/entry-parts.js').then(m => console.log(m.VERSION))"
   ```

   It prints `1.0.0-alpha.0.0.0`.

## What the package exports

| Entry | What it is |
| --- | --- |
| `@isocialpractice/interactive-environment-builder` | The builder: what a game imports to open the editor. |
| `@isocialpractice/interactive-environment-builder/editor` | The same, less the two names that need a renderer. A game keeping its own tool definitions in files that load with nothing installed imports this. |
| `@isocialpractice/interactive-environment-builder/environment` | The environment runtime: what a game's own API reads a built world through. |
| `@isocialpractice/interactive-environment-builder/drawing` | The drawing: one call that turns a world into a scene. |
| `@isocialpractice/interactive-environment-builder/mount` | The mount: one call that puts the builder on a page, with its markup, its handlers and its styles. |
| `@isocialpractice/interactive-environment-builder/css/builder.css` | The builder's own styles, for a game that links the sheet itself. |

All of them are plain ES modules with no build step. The drawing and the mount
are the two that need a renderer, and both are on the builder's own entry as
well, so a game that opens the builder imports one thing; the runtime entry is
pure, so a game that only reads worlds installs nothing. Every name on every one
of them is written down in [the public names](api/index.md).

## The demo

[Try the builder in your browser](demo/). Build a world with the tools and save
it as a file, and press `EXPLORE` - or `V` - to look round what you made with
the tools away. Nothing is sent anywhere, and nothing is installed. The page that
does it is the whole of what a game writes: a renderer, a scene, a camera, one
call that draws a world and one that mounts the builder over it.

## Pages

| Page | What it answers |
| --- | --- |
| [What a game supplies](host.md) | Everything a game hands the builder: the renderer, its vehicles, its keys, its storage and its own tools. |
| [Tools of your own](custom-tools.md) | How a game adds a tile the package has never heard of: a list of cards and no code, or handlers handed one context object, and where its own data goes in the world file. |
| [Switching a game over](migrating-a-host.md) | For a game that already carries these modules inside it: the six commits that take it off its own copy and on to the package, what tells it what to do, and the check that says nothing is left behind. |
| [The public names](api/index.md) | Everything the package publishes, by the subpath it is on, recorded - because a game writes its own tools out of them. |
| [The world file](format.md) | What a built world is saved as, how it is read back, what it refuses, and what a game may put its own name on. |
| [The tools](tools.md) | The fifteen tools the builder ships, the sub-palettes under three of them, everything a canvas answers to, and the art that ships with it. |
| [Navigation](navigation.md) | Which press moves the view: the camera controls, the twelve schemes one for each 3D program the builder follows, the styles, and what a game may say about them. |
| [Explore](explore.md) | The builder's second state: the world as built, the tools away, and a camera that goes anywhere - what it answers to, where it starts, and how a game reaches it. |
| [The boundary](boundary.md) | Which code is the package's and which is a game's, module by module and method by method, and what each of the package's layers may import. |

More pages are added as the builder lands. The
[repository](https://github.com/isocialPractice/interactive-environment-builder)
holds the roadmap in `TODO.md` and the record of each release in
`CHANGELOG.md`.
