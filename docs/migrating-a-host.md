# Switching a game over to the package

This page is for one kind of reader: somebody whose game already carries these
modules inside it, because the package was lifted out of a game that did, and
who wants to depend on the package instead of on its own copy.

A game starting fresh needs none of this. [What a game
supplies](host.md) is the page for that: one call, four things it cannot make
up, and nothing to undo.

## Why it is six commits and not one

The switch is about forty modules, a page's worth of markup and styles, a
hundred and fifty methods lifted out of a game's own main file, and the tests of
all of it. Done in one commit it is a change nobody can review and nobody can
undo: a fault found a week later is a fault in a commit that also moved
everything else.

Done in six it is six changes, each of which leaves the game working, each of
which is undone on its own, and each of which ends the same way:

> **the whole suite passing, and the page loading in a browser with no error in
> the console.**

Both, every time. More than half of what moves only exists in a browser - the
stylesheet's cascade, a real pointer capture, a real canvas, a real renderer and
the import map itself - so a stage that passes the suite and leaves the palette
blank has not passed.

## What tells you what to do

Not this page, and not a reading of the diff. **`port-map.json`**, which ships
with the package: one row for every file, method, markup block, style rule,
drawing, test and world the package took out of the game it was lifted from, and
what the game was to do with each original.

| The row says | The game does |
| --- | --- |
| `remove` | Deletes its copy. The package carries it now. |
| `re-export` | Keeps the file, and the file passes the package's names on, so not one of the game's own published names changes. |
| `rewire` | Keeps the file, and the file calls the package instead of doing the work. |
| `keep` | Keeps it outright. It is the game's own, and the package has a copy rather than the only copy. |
| `new` | Nothing. The package wrote it; there is no original. |

Two more fields matter while the switch is being made. `version` is the blob
hash each thing was taken at, so a file that changed in the game since then is a
change to carry across rather than a change to lose. `renames` says what the
package calls a name it renamed, which is almost always a name that was about
one kind of game - a vehicle that was an aeroplane, a strip that was a runway -
and never a value a saved world carries.

Three things about reading those two fields are worth knowing before the first
stage, each of them learnt the hard way:

- **A `remove` row is not permission to delete the path.** Read your own
  `exports` field first. A path your game publishes cannot go, whatever the row
  says: it keeps the path and passes the package's names on, the way a
  `re-export` row does.
- **A `re-export` row is work even though it looks like none.** It promises that
  every name the file passes on is a name an entry of the package gives. Check
  that promise before you start, because a name no entry gives means keeping the
  code behind it - which is the redundant source the whole switch is for
  removing.
- **A renamed property reads like no rename at all.** `renames` keys that carry a
  dot, such as `field.runways`, are properties of what a call gives back rather
  than names an import asks for. Nothing fails to resolve: your code reads
  `undefined`, and a test somewhere says a fresh field has no strips on it.
- **A name whose value your game wrote cannot be passed on at all.** The format
  name your worlds say they are, the suffix their files end in, the list your
  reader accepts, what your save dialogue calls a file: each is a value your game
  chose, and no package can pass it back to you. A file holding names like those
  is a `rewire` and not a `re-export` - it keeps them, declares them itself, and
  binds them to the calls that take them. Pass all of them on and your game
  writes the package's format name into its own worlds and refuses the ones it
  ships.

## The six stages

### 1. The package arrives, and nothing uses it yet

`package.json` names the package as a dependency **at an exact version**; the
page's import map names the same version; a test of the game's own holds the two
equal; and git stops looking at `node_modules`.

Nothing imports the package after this commit. That is the point: it is the one
stage that can be landed and left, and it turns every stage after it into a plain
edit.

Two things catch people here.

**An import map is not the `exports` field.** In Node a bare
`@isocialpractice/interactive-environment-builder/environment` resolves through
the package's `exports`. In a browser it resolves through the import map, which
knows nothing about `exports`. So a page with no build step needs **one entry
for each subpath it names**:

```json
{
  "imports": {
    "three": "https://cdn.example.com/npm/three@0.160.0/build/three.module.js",
    "three/addons/": "https://cdn.example.com/npm/three@0.160.0/examples/jsm/",
    "@isocialpractice/interactive-environment-builder": "https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.0.0/js/index.js",
    "@isocialpractice/interactive-environment-builder/editor": "https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.0.0/js/entry-parts.js",
    "@isocialpractice/interactive-environment-builder/environment": "https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.0.0/js/environment/index.js",
    "@isocialpractice/interactive-environment-builder/drawing": "https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.0.0/js/world-view.js",
    "@isocialpractice/interactive-environment-builder/mount": "https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.0.0/js/view/mount.js"
  }
}
```

A subpath the map leaves out resolves in the suite and is a 404 on the page,
which is the worst of both: green tests, blank builder.

**The version is written twice, so a test holds the two equal.** One in
`package.json`, which is what the suite runs against; one in the import map,
which is what a browser loads. Nothing else can catch them drifting apart.

### 2. The environment runtime

Every import that reached a moved runtime module reads the package's
`/environment` entry instead. The game's own API passes the entry on, so the
names it publishes do not change by one. The files whose names were gathered
into one of the package's keep a re-export and nothing else. Then the moved
files are deleted.

Which entry an import should name is **a reading rather than a decision**: it is
whichever entry gives every name that import asks for. Work through the imports
before writing any of them, and a name that no entry of the package gives is a
fault in the package - open an issue rather than writing around it.

Point the imports at the package and **alias rather than rename**: a game whose
own word for a strip is a runway goes on saying runway, by importing
`startingStrip as flightStrip`. Renaming the game's own code is a different
change wearing this one's clothes, and it is a thousand lines rather than a
hundred.

Two parts of this stage are easy to leave until the suite finds them:

- **A test file goes with the module it is about.** A test that reads a moved
  module's own source text cannot wait for the last stage - it fails to load the
  moment the file goes - and a stage has to end with the suite passing. The port
  map gives every test file a phase; take the ones whose phase this stage
  carries, and leave a file whose other half is about the builder until the
  builder's stage.
- **An option can be renamed too.** The strip a world is asked for is `strip`
  where a flight simulator asked for a `runway`. Your own API can go on
  publishing the old name and pass the value through; the rename is at the one
  line where it reaches the package.

### 3. The vehicles, and the format's own name

The game registers its own kinds with the vehicle registry: an id, a name, a
picture, the footprint each needs and the panel fields each shows. The builder
asks the registry and never knows what any of them is. Write the registry in the
module your kinds already live in: a kind is an id, a name, a note, a mark, the
ground it stands on and the room it needs over it, and nothing of how one moves
or how one is drawn, both of which stay yours.

And the format name and file suffix the game writes are passed in, so files it
has already written still open and files it writes from now on are still its
own. The reader accepts whatever list you hand it: your own name alone keeps the
refusals your game made before the switch, and a longer list opens worlds built
in other games on the same builder.

**Four things the rehearsal settled here,** three of which are changes no name
tells you about:

1. **Bind the format in one place, not at every call.** The three calls that
   take it - the writer's `format`, the reader's `formats`, the namer's `suffix`
   - are called from everywhere, and a call that forgot one writes a world under
   a name nothing of yours reads. The file that published those names is the one
   place to bind them, which is why it is a `rewire`.
2. **Your reader stops refusing a kind you have not got.** `isPlaneId` in the
   game this was lifted from answered two questions - whether a value is a thing
   a vehicle can be called, and whether this game has one by that name - and the
   package asks only the first of a file. A world naming a car opens in a flight
   simulator, which is what lets one file serve every game. What your game does
   about a kind it cannot find is its own, asked with `vehicleKnown` where it
   matters; the game this was lifted from flies its trainer, as it always did for
   a plane it could not find.
3. **A row read back carries the file's half of itself.** A row of a world has
   five fields the file holds and three the panel puts on it: its label, its
   note and whether it is open. The package's layers keep those apart, so its
   reader hands back the five and the panel decorates them where it draws them.
   Read a row's label anywhere and read it as `row.label ?? yourOwnLabel(row.type)`.
4. **A model's `fliesLike` is held to being an id**, not to naming a kind you
   registered, for the same reason as 2.

### 4. The drawing

Whatever drew a built world calls the package's drawing, with the renderer
supplied by the game, and the moved files are deleted. A game that drives the
parts rather than the one call - its own ground tiles, its own sky - imports
them by name from `/drawing`; a game that wants the wiring calls `drawWorld` and
keeps the handle.

Take the parts if you already drive them. Moving to the one call is a change of
its own, worth making on its own merits once the switch is behind you, and the
smaller diff now is the one your tests can read. Taking the parts does leave you
one thing to do in stage 5 that taking the one call does not - the builder is
mounted over the *handle* and not over the three - and that is the first
paragraph of stage 5 below.

**Four things the rehearsal settled here,** and the first two are the only
places in the whole switch where the rule "alias, do not rename" does not hold:

1. **A method rename cannot be aliased.** Stage 2's rule works because an import
   can take the package's name under your own word. A method on a class the
   package hands you has no import to alias: `terrain.getRunways()` is `strips()`
   here and nothing can make it answer to the old name, so your call sites
   change. The mercy is that this one fails loudly - `is not a function`, on the
   frame it is called from. The port map lists every one of them.
2. **The fields of the description you hand over are the package's words, and
   this one fails silently.** The world a ground is built from names the strip it
   wants under `strip`; the game this was lifted from wrote `runway`. Nothing
   fails to resolve: `world.strip ?? false` reads false, every world is laid
   with nothing to arrive on, and the suite stays green, because the ground that
   comes back is a perfectly good world. Read the port map's `renames` table for
   the keys with a dot in them - those are the fields rather than the names -
   and carry every one. If your game has a word of its own, bind it once where
   the description is written rather than at each call.
3. **A test whose subject is now the package's source belongs to the package.**
   Your suite will hold readings of these modules that nothing else holds - how
   a tile is settled before it is drawn, what a cloud deck is mirrored by,
   whether a model may fetch anything but the file it came in. Those are worth
   more than they look, and they die the day you delete the module. Send them to
   the package before the stage that deletes it, and keep in your own suite only
   the claims that are about your game: what *your* code asks of the package. For
   a case in a file that has not reached its own stage yet, read the module out
   of the installed package until that stage comes.
4. **Your Node suite may need the renderer from here on, where it needed
   nothing.** The package names `three` as an optional peer and ships no copy of
   it, so every module of the drawing is unresolvable where nothing is installed.
   A browser does not care - your import map still names whatever CDN it named
   before - but a *test* of yours that follows a name into the drawing does, and
   so does one that follows a name into a file of yours that passes the
   drawing's names on. The game this was lifted out of had no dependencies at
   all and a suite that ran on a bare checkout; one test of its water, which
   imports its own `js/water.js` for a single constant, stopped resolving at this
   stage, because that file now passes seven names on from `/drawing`. Add the
   renderer to your development dependencies at the same version your page loads,
   and keep it there: a game whose drawing comes out of this package does depend
   on the renderer that package draws with.

### 5. The builder

The game's main file mounts the builder with one call and passes its seams: the
storage keys, so what its players saved is still read; the keys the game
reserves for itself; and its own settings primitives.

**If you took the parts in stage 4, the first line of this stage is the one that
stops you.** `mountBuilder` needs a `world`, and what it means by that is the
handle `drawWorld` hands back - not your ground, your sky and your weather. A
game that kept driving its own three has none, and nothing in stage 4 told it
so, because stage 4 never mounted anything. Ask for the handle around the three
you already have:

```js
import { drawnWorld, mountBuilder } from '<the package>';

const world = drawnWorld({ terrain, sky, weather });
const builder = mountBuilder({ renderer, scene, camera, world });
```

It builds nothing, draws nothing, and gives nothing back on `dispose`, which is
exactly what you want around three your game made and still drives. `weather`
may be left out. The whole of it is in
[what a game supplies](host.md#a-game-that-already-draws-its-own-world).

A tile the game had of its own - a vehicle, a checkpoint, anything the package
has never heard of - it makes itself, as [tools of your own](custom-tools.md)
describes: the package's ready-made definition, or one of the game's, under the
id, the label, the hint, the key and the mark the tile already had. Declared in
one small file of the game's own, it is the same tile in the same place on the
same key.

#### Declare the seams in one module, and check their spelling

**The options are the piece of this stage that goes second and alone**, after
the styles. Like them they wait on nothing: nothing reads the options until the
mount lands, so the module can be written, proved and committed while the
modules the values live in are still here to be read against - which is the only
window in which that comparison exists at all.

Write them all in one module, which makes the mount one line:

```js
import { builderMountOptions } from './builder-mount.js';

this.builder = mountBuilder({
  renderer: this.renderer, scene: this.scene, camera: this.camera,
  world: drawnWorld(this),
  ...builderMountOptions(this)
});
```

**The storage names are the ones to be careful with**, and there are four: the
builder's own preferences, the fold of the tool column, the world a file brought,
and the database the models and the kept world are in. Each is a name that
game's players already have things filed under, and each is read by the package
only because the game hands it over. Hand one over wrongly and nothing is wrong
anywhere: the option is a parameter with a default, so the builder reads the
package's own name instead and everything that player kept is simply not there.
The modules those names are declared in are modules this stage deletes, so hold
each option equal to the constant it comes from while both exist:

```js
import { BUILDER_SETTINGS_KEY } from '../js/builder-mount.js';
import { BUILDER_SETTINGS_STORAGE_KEY } from '../js/builder-settings.js';

assert.equal(BUILDER_SETTINGS_KEY, BUILDER_SETTINGS_STORAGE_KEY);
```

Those cases go with the modules they read, in stage 6.

**And check that every name is one the mount takes.** The mount refuses a name
it does not know, so a misspelling is caught the first time the page opens; a
test over the one module says it sooner:

```js
import { unknownMountOptions } from '<the package>/editor';

assert.deepEqual(unknownMountOptions(builderMountOptions(stubGame())), []);
```

`MOUNT_OPTIONS` is the whole list. Both are on `./editor`, which names no
renderer, so the check runs wherever the game's own tests run.

**Most options a game thinks it has to pass, it does not.** Every row of
[what a game supplies](host.md) that can have a default has one, and the
defaults were read off the game this package was lifted out of - so its art
folder, its shipped-worlds folder, the marks a stepped row sits between, its
tile reach, its far plane and how much fog is left over a canvas are all what
the package already does. Ten of the thirty-four were left out on that ground in
the switch this page is written from, and the eighteen passed were the four
storage names, the vehicles, the four the format is named by, the game's own
tile, the sheet, the keys it reserves, the five answers it is asked for and the
unit a height is read in. Hold the ten you leave out equal to your own figures
in the same test, so the day either side moves one it is a failed case rather
than a change nobody sees.

#### The ordering the mount forces, and the fields you stop declaring

The mount goes where it can go, not where the editor state used to be made, and
three things follow from that in a game's own setup.

**The world is built before the mount and the editor after it.** `mountBuilder`
asks for a drawn world, so the ground, the sky and the weather come first - and
the editor, which is what a build's moved elements live on, comes into being
inside the mount. A game that built its first ground *from* the editor's
placements builds it from the environment's own instead, which is the same ground:
a fresh editor gives the environment's own placements. The one case that differs
is a world a file brought, which is put on the editor after the mount and laid
over the first ground:

```js
const builder = mountBuilder({ renderer, scene, camera, world, ...options });

if (theLoadedWorldIsTheOneChosen) {
  builder.hold(builder.session.loadedWorld);
  builder.draw();                       // the ground laid again, from the file's world
}
```

It costs one extra build of the ground, in that one case, at startup.

**A value the mount reads is settled before the mount.** `controlsOpen` is the
one in this switch: a game that knows its machine has no keyboard opens the
canvas's control list collapsed, and the answer is read once where the help state
is made. Whatever your game's equivalent is, move it above the mount.

**And a game that lists the world a file brought has to read it before there is a
builder to ask.** The mount reads that key itself and hands the reading back on
`builder.session.loadedWorld`; a game's own screens are built before there is a
renderer to mount with. Read the key yourself, once, with `readLoadedWorld` from
the runtime entry - and then **keep no copy**: from the mount onwards ask the
session, which is the reading the builder keeps in step as a world is adopted. Put
the reading in the module that declares the key and the formats, so there is one
spelling of each.

#### Which fields of your class are the builder's: read them, do not list them

Every field the builder owns stops being declared in your own setup, because the
session declares it. The temptation is to write out that list by hand from the
declarations under your builder's own comments. **Read it off
`createViewSession({})` instead.** In the switch this page is written from the
hand-written list had fourteen names in it and the session carries forty-three;
the one it missed, `this.starters`, was declared under a comment about the game's
own shipped worlds and read by the game's own settings panel. A field missed is a
read of `undefined` after the switch, with nothing failing anywhere.

Two things to know when you read it:

- **The record carries calls as well as state.** Besides the fields, the session
  carries the calls the surfaces make of each other, which the mount fills in -
  and some are named after methods your game keeps. In this switch three were:
  `syncOverlays`, `leaveBuilder` and `syncKeptWorld`. Keep only the keys whose
  value is not a function.
- **`builder` is the one name the handle and a field of the session share**, if
  you call your handle `this.builder` as this game does. Every use of the handle
  is `this.builder.<something>`; a leftover use of the old state passes it bare
  into a function. That is the line to read for.

Then check each deletion against the reading rather than against a line range: a
run of declarations that has grown a line of the game's own since you wrote the
anchor should stop you, not be carried off with the rest.

#### The keyboard: the builder's listener is on your window too

The builder reads the keyboard in the capture phase while any of its three
screens is up - build mode, its own settings, the element editor - and stops the
press. That keeps it from everything else in the event's path: your aircraft,
your camera, anything that listens on the way back up, and your own bubble
listeners on the same window. **It does not keep it from a capture listener of
yours on that same window**, whichever of the two was installed first, because
stopping propagation never stops a window's other listeners.

If your game routes its own menu keys that way - one capture listener on
`window` that decides who reads the press - it goes on being reached over an open
canvas, and every press there is read twice. What that looks like depends on
what your listener does with a key it does not recognise. In the switch this page
is written from the game's title screen took *every* key, on the grounds that
there was no flight yet for one to be part of, and the title stays up under a
canvas opened from it: after the switch the arrows would have walked the start
menu under the builder and Enter would have started the flight out from under it.

Ask the handle and step aside:

```js
window.addEventListener('keydown', (e) => {
  if (builder.keyboard) {
    // The one key that is still yours over a canvas, if you have one.
    if (theShutter(e.code)) takeAPicture();
    return;
  }
  // ... your own routing, exactly as it was
}, true);
```

`builder.keyboard` is wider than `builder.showing` on purpose: `showing` is build
mode, and the builder's own settings open over your settings screen while the
element editor opens on its own, so either can have the keyboard with build mode
nowhere on the screen.

Two things to get right about the key you keep:

- **It must be a key the builder reads for nothing.** The builder's listener runs
  before yours and acts on every key it recognises, so a shared key is one press
  doing two things. Ask `reservedBuildKeys({ pool: TOOL_KEY_POOL })` for the whole
  list and hold your key clear of it in a test, the same way you hold your own
  reserved keys clear of the tiles.
- **Everything else goes.** The rest of what your listener did for the builder -
  a figure being typed into its dock, the move keys let go on a release, the keys
  let go when the window loses focus - is the package's now, and in this switch
  that was two whole listeners (`keyup` and `blur`) with nothing of the game's
  left in either.

Then every method the port map marks as moving leaves the main file, the
builder's markup and styles leave the page, and the editor's own modules are
deleted.

This is the largest stage, and the one to break into commits of its own if it
will not go in one. Three pieces of it stand on their own, in this order: the
game's own tile and the handle it is mounted over, the styles, and the options
above. What is left after those three is the cut-over itself, which cannot be
split: the markup the mount makes carries the same ids the game's page had, so
the blocks leave the page in the commit the mount lands in.

**The styles are the piece of it that goes first and alone.**
They wait on nothing: the markup keeps its ids and the game's own code goes on
reaching for them, so only where the rules are read from changes. One `<link>`
at the pinned version in place of the builder's rules in the page's own block,
proved on its own, and the rest of the stage after it.

#### Half of what your methods did becomes a listener, and two of them have to

Most of the 25 methods the map marks `rewire` split cleanly: the builder's half
goes, the game's half stays in the method and calls the handle. Two do not, and
the reason is not taste. It is the order the builder does things in, and a line
left in the method would run at the wrong moment.

**Keeping a built world: the panel has to move before the keep reads it.** The
keep records which world your game is holding - `chosenEnvironment`'s answer - as
the world the build belongs to, and the editor compares it against what your game
holds later to decide whether the build is laid at all. So a game whose own
screen settles that question has to move the screen onto the world being kept,
and there is exactly one moment it can: the `saving` event, which goes out
*before* the keep and is the only event the builder waits on. `saved` is after,
and nothing later changes what was recorded. Miss it and every build is kept
under the world your panel held a moment earlier, and none of them is ever laid -
with nothing failing.

```js
builder.on('saving', ({ environment }) => {
  // Your own screen, onto the world being kept, while it is still in time to be read.
  chooseWorld(this.screen, environment);
});
```

**Leaving a canvas: take the answer the event gives you rather than working it
out again.** The builder puts the canvas away and lays the world it was working
on as the endless grid your game plays over, and `left` carries `rebuilt` -
whether the ground actually moved. A game that asks its own world call again
instead is told "no change", because the world it is asking for is the one the
builder just put there, and anything that turned on the ground having moved
quietly stops happening. Here that was a player put back at a world's own start:
a world built, left, and no longer opened at its start, with every test still
passing.

```js
builder.on('left', ({ canvas, rebuilt }) => {
  if (!canvas) return;
  this.layYourOwnWorld({ rebuilt });   // pass it through, do not re-derive it
  this.putThePlayerBack();
});
```

Both of these are in the host contract's rows as well. The general rule behind
them: **where the builder asks you something, answer it where it asks; where it
tells you something, read what it told you.** A line of the old method that did
either at another moment is a line that has to move.

#### Taking the styles out of the page

Where a selector list named a game's own panel and a builder's in one list, the
builder's selectors come out and the game's stay. There were 13 such lists in
the game this package was lifted out of and 151 rules that were the builder's
alone, and the sheet carries both halves of the first and all of the second.

**Six rules are not the sheet's and must stay until the picker is the
package's.** They are the starter cards' pictures, one per canvas, naming the
game's own art folder in a `url()`. A sheet resolves a `url()` against its own
address, which after the switch is wherever the package is served from, so the
package writes those pictures onto the rows from script instead - and it is the
package's *view layer* that writes them, which a game does not use until the
mount lands. Keep the six through this commit and lose them with the picker.

**And a game's own tests of the builder's layout keep working, pointed at the
sheet.** A game that measured the dock's row, the floor its control list keeps
or the column a label is given read all of it out of its own page. What a
browser assembles is the page *and* the sheets it links, so read the sheet in
beside the page and every such reading goes on asking what it asked. Three
things to know when you do:

| What | Why |
| --- | --- |
| Read the sheet in at the indent your own rules stand at | A reading about *where* a rule is written - a block's closing brace, a rule's own line - is matched at that indent |
| Put `var(--build-*)` back from the sheet's `:root` | Every colour and the two figures are custom properties standing at the value your page wrote out, and a reading asking what colour something is wants the colour a browser paints |
| Merge the rules written for a selector instead of taking the first | The sheet opens with a reset naming all eleven blocks, so `#build-dock` is written twice in it and the first of the two declares no width. Merging in source order is what the cascade does with two rules of one specificity |

A reading that asks **where in the sheet** a rule is written cannot survive
this, and should not try: a page and a sheet read as one string have no shared
source order, and an `@media` condition your game also uses is now written
twice. Those readings belong to whoever owns the sheet, which is the package,
and the package holds them. Drop them here and keep the rest.

#### Deleting the methods: a line range is not a method

The cut-over deletes every method the port map marks as moving - 151 of them in
the game this page is written from - and the quick way to do it is by line range,
since `methodRuns` in `check-host.mjs` reports one for every method. **Do not
delete a run.** A run is read from a method's own signature line to the next
method's signature line, so it carries whatever documentation is written above
the method that **follows** it. If your methods carry their own docblocks, every
docblock belongs to the run of the method before the one it describes.

In the switch this page is written from, **14 methods the game keeps had their
documentation inside a removed method's run**. Deleting runs would have stripped
it, in the same commit as 3,322 lines of real deletion, with nothing failing: a
docblock is a comment and no test reads one.

Delete a **span** instead - from the first line of a method's own documentation
through the line its body closes on - and check the work the way this switch did:
for every method you keep, the number of lines of documentation above its
signature and the number of lines of body under it are the same before and after
the cut. That is a reading your own suite can hold and it costs one pass over the
file.

The same artifact is worth knowing about when you compare versions: a docblock
grown above one method reports the method before it as changed, with not a
character of it changed. Read the difference before you carry anything.

### 6. What is left over

Each only where the port map says the package carries it now: the tests whose
subject moved, the drawings, the schema, the starter worlds, and any copy step
that fed them. The game's docs say where the builder lives now. The tests that
stay are the game's side of the seam, and they are worth keeping: they say what
the game asks of the package, which is the thing a version of the package can
break.

## The check that says it is finished

The switch is not finished by reading the diff. Six things are easy to
half-finish and none of them stops the game loading:

1. a file deleted in one commit and still imported in another;
2. a file that should pass the package's names on and still writes them itself;
3. a method lifted out and left behind in a second copy;
4. an import that still reaches a removed module;
5. a panel's id still styled by a page that no longer makes it;
6. an import map and a `package.json` naming two different versions.

So the package ships the reading:

```shell
node node_modules/@isocialpractice/interactive-environment-builder/host/check-host.mjs .
```

It reads `port-map.json`, reports every leftover it finds with the path it is
at, and exits non-zero when it found any. It only reads.

An import is reported at the line its statement begins on, however many lines
the statement runs over - which is worth saying because for one version it was
not. Every import naming more than two or three things is written across lines,
and the reading was taken a line at a time, so an `import` at the head of a list
and a `from` at its foot were two lines with a specifier on neither. In the
game this page is written from that was all twenty of its main file's imports
of removed modules and ninety-three across the whole of it, every one of them
reported as nothing. If you kept the check from a version before this one, run
it again.

Better than running it by hand is keeping it, which is the one test worth adding
before the switch rather than after:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkHost, report } from '@isocialpractice/interactive-environment-builder/check-host';

const ROOT = new URL('../', import.meta.url);

test('no copy of the builder is left in this repository', () => {
    const found = checkHost(ROOT.pathname);
    assert.deepEqual(found.leftovers, [], report(found));
});
```

A copy cannot come back unnoticed after that, which is what the switch was for.

## What must be the same before and after

Each of these is a reading taken before the first stage and again after each
one, and compared rather than looked at. A suite says the game still works; only
these say it still does **the same thing**.

| Reading | Why it is this one |
| --- | --- |
| Every name the game's own `exports` give, entry by entry | Its published API is the one thing the switch may not change by a single name. |
| Every world it ships, read with its own reader **and built to its ground**, both hashed | A writer that drifted from its reader is a hash that moved, rather than a bug found later in somebody's saved world. Hash the ground and not only the description: two descriptions that differ by a word the panel puts on a row build the same field, and a reading that stops at the description cannot tell you which of the two you are looking at. Round every number and read every object's keys in one order before you hash, or floating point and key order will report a difference at every stage and you will stop believing it. |
| What a browser stored before, read after: the settings, the folded palette, a kept draft | Under the game's own keys, which is what the storage seam is for. |
| A world saved before opening after, and one saved after opening before | Both directions. One of them passing is not the format holding. |
| Every camera press | The package ships the game's own table as a default, so nothing a player learned should move. |
| The palette: the same tiles in the same order on the same keys | Including a tile the game makes itself, and a key a player moved for it. |
| The page in a browser, before and after | The game starts, the builder opens on its key, a tool draws, an undo undoes, the world saves, leaving the builder returns to the game, and the console is clean. |

## Make the whole switch on a copy first

Clone the game into a scratch folder, pack the package with `npm pack`, install
it into the clone from the file, and make all six stages there. Nothing comes
from a registry and nothing touches the game.

It costs an afternoon and it buys two things. A fault in the package is found
while the package can still be mended, rather than after a version of it is
published and a game is depending on it. And the diff of each stage, taken off
the copy, is the patch the real switch applies - so the real switch is six
patches and six checks rather than six pieces of reasoning done twice.
