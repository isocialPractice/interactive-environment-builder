# Explore

A built world is worth looking at. Build mode is for making one: the tools are
down the left, the panel is down the right, the outlines of what is selected are
over the picture, and the view is held above what is being worked on. None of
that is how you look at the thing you made.

![The sample world with the tools away: nothing on the screen but the world and the button that goes back to building](images/explore.png)

**Explore is the builder's second state.** The tools go away, the panels go
away, the outlines go away, and the camera is yours to move anywhere in the
world. Press `V`, or the button at the top of the screen, and you are in it;
press either again and you are back where you were building, with the same tool
in hand, the same thing selected, the same panel open and the view exactly where
you left it.

## It is a way of looking, not a way of playing

There is no vehicle to drive in explore, no physics, no goal and no score.
Nothing in it can be won or lost, and nothing in it changes the world: no click,
drag or key alters a single placement, the selection or the undo history. Build
a world, explore it for an hour, come back and save it, and the file is the same
to the byte as if you had never left build mode.

That is deliberate and it is checked. A game built on this package supplies its
own way of playing a world - flying it, driving it, walking it - and the package
does not try to guess what that is. What it offers is a way of *seeing*.

## The controls

| Control | What it does |
| --- | --- |
| `Double Click` | Goes to what was clicked and frames it |
| `W/A/S/D or ↑/←/↓/→` | Moves forward, left, back and right, the way the camera faces |
| `PageUp/PageDown` | Moves up and down |
| `Shift+a Move Key` | Moves faster |
| `Alt+a Move Key` | Moves slower, for a close look |
| `F` | Frames what the pointer is over, or the whole world when it is over nothing |
| `Home` | Goes back to where explore started |
| `V` | Goes back to build mode |

`Esc` also steps out of explore, as it steps out of everything else the builder
opens over a canvas.

**And the presses that turn the view are the ones you already chose.** Explore
reads the same navigation table build mode does - see
[Navigation](navigation.md) - so whoever orbits with a middle drag because that
is what Blender does orbits with a middle drag here. Under the builder's own
table that is a left drag to turn the view, a middle drag or `Shift` and a right
drag to slide it, and the wheel to move toward whatever the pointer is over.

Explore lets the camera go where build mode holds it back. It may look level and
up, turn where it stands, and leave the ground - none of which a canvas allows,
because over a canvas what is being built is under the view and a view level
with it cannot be worked in.

### Why these keys and not others

Every key explore reads either does the same thing in build mode or does nothing
there at all. `F` frames in both. `Home` is the starting view in both. `W/A/S/D`
and the arrows move the view in both. `PageUp` and `PageDown` are nobody's key
on a canvas.

What explore does **not** use is any key a tool is on. An earlier draft of this
put down and up on `Q` and `E` and the way back on `R`, and all three are taken:
they are Select's key, Erase's and Runway's. A key that chose a tool in one
state and moved a camera in the other would be the worst kind of key there is.

`V` is one of exactly three letters a canvas reads for nothing - `V`, `Y` and
`Z` - and `Ctrl` with `V` is still the canvas's paste, because the switch is read
only with no modifier held.

### Moving the key

`EXPLORE KEY` is a row under `VIEW` on the builder's own settings - the gear on
the tool column, or `O`. It steps through those three letters and then through
every key a tool's row steps through, passing over any a tool is holding, so the
two can never land on one key. The button's label and the control reference both
say whichever key it is on now.

## Where it starts

Explore opens at the world's **start point** when the world has one, standing on
it and looking the way it faces - which is where a game that loaded the world
would put the player. A world with no start point opens on a view of the whole
of it.

Come back to explore later in the same session and it resumes where you last
looked. Open a different world and it starts again, because the view it kept
belonged to somewhere else.

`Home` goes back to wherever explore started, whatever has happened since.

## Nobody gets lost

The camera is held above the ground under it and within reach of the world, by a
margin taken from the world's own width. A view taken down a slope is lifted to
stand on the ground rather than inside it, and a view taken past the edge stops
at the margin, far enough out to look back at the whole world and near enough
that the world is not a speck.

That is a limit on where the camera may be and not physics. Nothing collides,
nothing falls, and nothing is pushed.

## For a game

Explore is offered and never imposed. A game with its own way of leaving build
mode - a cockpit, a driver's seat, a walking player - goes on using it, and
nothing in the builder opens explore on its behalf. The one thing the package
puts on the screen by itself is the button, which sits on the canvas's own chrome
beside the tool column and the control reference.

A game that wants explore from a menu of its own reaches it on the handle
`mountBuilder` hands back:

```javascript
const builder = mountBuilder({ renderer, scene, camera, world });

builder.explore.enter();          // the tools away, the world to be looked at
builder.explore.leave();          // and back, exactly as it was
builder.explore.toggle();         // one or the other, from either state
builder.explore.on;               // whether explore has the canvas
builder.explore.state;            // 'build' or 'explore'
builder.state;                    // the same reading, on the handle itself
builder.explore.controls;         // every control explore answers to
builder.explore.lines();          // the same, as the lines above, with the key where it stands

builder.on('explored', ({ state }) => {
    // 'build' or 'explore', every time the state changes - by the key, by the
    // button, or by one of the calls above.
});
```

Every name behind those calls is on the package's entry as well, for a game that
draws explore's controls in a help list of its own or wants to read the limits a
world is explored under: see [the public names](api/index.md).

| What a game may want | Where it is |
| --- | --- |
| The two states, as words | `BUILD_STATE`, `EXPLORE_STATE`, `BUILDER_STATES` |
| The key, and the keys its row steps through | `EXPLORE_KEY`, `EXPLORE_KEY_POOL` |
| Every key explore reads, so a game can keep clear of them | `EXPLORE_KEYS` |
| The controls, as a table and as lines | `EXPLORE_CONTROLS`, `exploreHelpLines()` |
| The limits a world of a given width is explored under | `exploreLimits(size)` |
| What the button says for a state | `exploreButton(state)` |

The builder reserves `V` whichever navigation scheme is chosen, so no scheme can
take it - the same rule that keeps a scheme off a tool's key. A game that needs
`V` for itself reserves it at the mount (`navigation.reserve`) and moves the
switch, or leaves explore alone and never shows the button.

## What is left for later

- **Touch.** Explore reads a finger as a press and nothing more. The build
  camera has no two-finger pan, pinch or twist either, and the two want solving
  together.
- **Saved viewpoints.** A view you liked, kept and come back to, the way a 3D
  program keeps named cameras.
- **A walk mode.** Explore flies; it does not follow the ground at eye height.
  That is a short step from what is here, and it is the step where a limit on
  the camera starts turning into physics, so it waits for a decision rather than
  an afternoon.
- **A path.** A view moved along a line through the world, for showing a world
  off rather than inspecting it.
