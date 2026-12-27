# Navigation

Which press moves the view over a canvas, and what each way of moving it is
called.

Every 3D program moves a camera, and almost no two of them move it on the same
press. Somebody who orbits with a middle drag all day in one program reaches for
a middle drag here, and finding that the view does not move reads as the editor
being broken rather than as the editor being a different editor. So the presses
are a table a person chooses, two ways: **by 3D program**, or **by camera
control**, one row at a time.

With nothing chosen the builder answers to its own table, which is the one it has
always answered to. Nothing below changes until somebody changes it.

## The camera controls

The common names for the ways a camera is moved in a 3D program or a game
engine. These are the names the builder's settings and its control list use, so
a row on either reads the way the thing it names is spoken about everywhere else.

| Control | Also called | What it does |
| --- | --- | --- |
| Orbit | Tumble, rotate view, arc rotate | Turns the camera round a point it keeps looking at |
| Pan | Track, truck and pedestal, slide | Slides the camera sideways or up and down without turning it |
| Zoom | | Brings the view nearer or takes it further off |
| Dolly | Push in and pull out | Moves the camera itself toward or away from what it looks at |
| Look | Free look, mouse look, look around | Turns the camera where it stands |
| Fly | Flythrough, free camera | Moves the camera any way it faces, while looking |
| Walk | First person | Moves along the ground at eye height, while looking |
| Roll | Tilt, bank | Turns the view round the line of sight |
| Move across the ground | Keyboard pan, walk the view | Walks the point the view turns about across the ground, level |
| Frame the selection | Focus, zoom selected, view selected | Brings what is selected into view |
| Frame all | Zoom extents, zoom to fit, view all | Brings the whole world into view, leaving the angles as they are |
| Reset the view | Home | Puts the starting view back, square to the canvas and framing the whole of it |

Two of those need a word about what they come to over a canvas:

- **A dolly and a zoom are the same move here.** The view over a canvas is an
  orbit, and an orbit's camera stands at a distance from what it looks at:
  moving the camera toward what it looks at and bringing the view nearer are the
  same arithmetic. The difference the two names carry in a program with a lens,
  one changing the lens and the other moving the camera, has nothing here to be
  a difference in, the field of view being a row on Select's panel rather than a
  gesture. Both names are in the list because both are asked for; one function
  answers them.
- **A walk is in the list and no scheme offered binds it.** A walk needs the
  height of the ground under the camera to hold the view at eye height over it,
  and over a canvas that ground is the host's. The builder's own move across the
  ground already crosses a canvas, and the view is held clear of the ground
  under it whatever a gesture does, so a walk over a canvas would be a move with
  a name on it. The row is kept so that the vocabulary is whole and so that a
  host with ground of its own has somewhere to put one.

## The styles

A style changes how a control behaves, not which press does it.

| Style | Values | What it changes |
| --- | --- | --- |
| Orbit style | **Turntable**, trackball | Turntable keeps the horizon level however far the view is turned. Trackball lets it lean |
| Orbit about | **The target**, the selection, the pointer | The point the view turns round |
| Zoom closes on | **The pointer**, the middle | Whether what is pointed at stays under the pointer while the view closes on it |
| Wheel zooms in | **Pushed away**, pulled back | Which way the wheel brings the view nearer |

The first value of each is the builder's own, which is what every scheme carries
unless it says otherwise. One does: SolidWorks's wheel goes the other way round.

**What a trackball orbit actually does here.** The camera's own up is tilted
from the world's by the pitch, so a horizontal drag about the camera's up comes
to a yaw of `cos(pitch)` and a roll of `sin(pitch)`. Near the horizon a trackball
drag is almost all yaw, which is a turntable; looking straight down it is almost
all roll, which is what a trackball does. In between it is both, and the horizon
leans, which is the whole of the difference between the two styles. `Home` puts
the view upright again.

## By 3D program

One scheme for each program below, following that program's own documented
presses.

Every row was checked against that program's own current documentation on
12-26-26, and the page read is named in the last column. **A row the page did
not settle is marked below rather than dropped**: a row nobody could check is
still what that program does as far as anybody here knows, and saying so is
better than quietly leaving the control off.

| Program | Orbit | Pan | Zoom | And | Page read |
| --- | --- | --- | --- | --- | --- |
| **Builder** | Drag (Select), Right drag | Middle drag (Select), Shift and right drag | Wheel | `F` frames the selection. `Home` resets the view | its own |
| Blender | Middle drag | Shift and middle drag | Wheel. Ctrl and middle drag | Numpad `.` frames the selection. `Home` frames all | `docs.blender.org` manual, 3D viewport navigation |
| Rhino | Right drag | Shift and right drag | Wheel. Ctrl and right drag | | `docs.mcneel.com` user's guide, navigating viewports |
| SolidWorks | Middle drag | Ctrl and middle drag | Wheel, **the other way round**. Shift and middle drag | Alt and middle drag rolls. `F` frames all | `help.solidworks.com`, middle mouse button functions |
| SketchUp | Middle drag | Shift and middle drag | Wheel, toward the pointer | | `help.sketchup.com`, using your mouse |
| Maya | Alt and left drag | Alt and middle drag | Wheel. Alt and right drag | `F` frames the selection | `help.autodesk.com`, tumble, track, dolly, roll or zoom |
| 3ds Max | Alt and middle drag | Middle drag | Wheel. Ctrl, Alt and middle drag | | `help.autodesk.com`, 3ds Max mouse panel |
| Fusion | Shift and middle drag | Middle drag | Wheel | A double middle click frames all | `help.autodesk.com`, Fusion preferences reference |
| FreeCAD | Left drag with the middle held | Middle drag | Wheel | its CAD navigation, which is the default | `wiki.freecad.org`, mouse navigation |
| Unity | Alt and left drag | Middle drag | Wheel. Alt and right drag | Right drag looks, and `W/A/S/D` with `E` up and `Q` down fly while it is held. `F` frames the selection | `docs.unity3d.com`, scene view navigation |
| Unreal Engine | Alt and left drag | Alt and middle drag | Wheel. Alt and right drag | the same look and fly. `F` frames the selection | `dev.epicgames.com`, viewport controls |
| Godot | Middle drag | Shift and middle drag | Wheel. Ctrl and middle drag | the same look and fly. `F` frames the selection | `docs.godotengine.org`, introduction to 3D |

### What the documentation did not settle

Three cells, each marked unchecked in the scheme itself and kept as written:

- **SolidWorks's wheel direction.** The page says the wheel zooms and that the
  direction can be reversed in the view options, and does not say which way it
  starts. The scheme ships the program's long-standing direction, which is the
  opposite of everything else here.
- **Fusion's fit.** A double middle click is widely how the view is fitted and
  the page does not say so. The navigation bar's own `Fit` is documented; its
  press is not.
- **Godot's pan and its drag zoom.** The page gives the orbit, the wheel, the
  freelook and its keys, and leaves the pan to the editor settings, whose own
  description says the button is configurable. The scheme ships the Blender pair
  the editor is modelled on, which is what the page says it is modelled on.

A fourth thing the pages settled against the plan this was built from: all three
engines fly with `E` up and `Q` down, not two one way and one the other.

### The names are descriptions

A scheme is named for a program because it follows that program's presses, and
for no other reason.

This project is not affiliated with, endorsed by or connected to Blender, Robert
McNeel & Associates, Dassault Systèmes, Trimble, Autodesk, the FreeCAD project,
Unity Technologies, Epic Games or the Godot Engine project. It uses no logo,
icon or artwork of any of them, and copies no text from any of their
documentation: every row above was read and written out, and the page it was
read from is named so that anybody can check it.

## By camera control

One row for each control in the list, stepped through the presses on offer the
way a tool's key steps through its own pool. A press another row holds is passed
over, and `NONE` is always reachable, any number of controls being on nothing.

**Changing any row leaves the program's scheme and starts a scheme of your own
from it.** Every row is first filled in from whatever the program on screen puts
it on, so the scheme you start from is the one you were looking at, and then the
row you moved moves. Your scheme is kept when you choose a program again, so
going back to `CAMERA CONTROL` finds it where you left it.

The presses on offer, which is the whole vocabulary a scheme may name:

| Kind | On offer |
| --- | --- |
| A drag | The left, middle or right button, each on its own and with Shift, Ctrl or Alt |
| Two buttons | The left button with the middle held, which is FreeCAD's rotate |
| A double click | A double middle click |
| The wheel | On its own and with Shift or Ctrl |
| Nothing | `NONE` |

A control moved on a single key steps through `Home`, `End`, Page Up, Page Down,
Insert, the numpad's point, `0` and `5`, the backquote, and `F`. A control moved
on direction keys steps over whole sets: `W/A/S/D` and the arrows, `W/A/S/D`
alone, the arrows alone, `W/A/S/D` with `E` up and `Q` down, the same the other
way round, and none.

## The two rules a scheme is held to

### One press, one meaning

No scheme may leave a press that two camera controls answer to. Where two rows
could answer one press, one of them names more of it than the other and that one
is the reading: Blender's Ctrl and middle drag is its zoom rather than its orbit,
which names no Ctrl at all, and Fusion's double middle click fits the view rather
than panning, a double click naming more of a press than its modifiers do. A test
walks every scheme, every tool, every button and every set of modifiers and fails
on a tie.

**A press the canvas already reads is the camera's while a scheme that wants it
is chosen, and the scheme says what that costs.** Alt and a left drag orbits in
Maya, Unity and Unreal, and here it cuts a shape from the lasso's selection, from
Extrude's region and from what Erase has taken away. Under one of those schemes
the camera takes it, because a person has to be able to reach the view, and the
scheme carries a line saying what it took. That is the arrangement the hold for
Select is already under for Alt and Shift.

**Two things no scheme may cost**, whatever it does with the buttons:

- a right click still opens the popup on the selection;
- Select's plain left click still picks what it is let go of over.

Neither reads the scheme at all, which is what makes them impossible to lose.

### Keys follow a program only where the key is free

A scheme never takes a key a tool is on, a key the canvas reads for a command, or
a key the host says is its own. Where a program's key is taken, the control falls
back to the builder's own key for it; where that is taken too, the control has no
key and the control list says so.

The controls are resolved in the order the list above is written in, so where two
controls of one scheme want a key the earlier one gets it. Two places that shows:

- Blender frames all on `Home`, which is the builder's own key for resetting the
  view. Frame all is earlier in the list, so under Blender `Home` frames all and
  the reset has no key, which is also true of Blender itself.
- SolidWorks fits the view on `F`, which is the builder's own key for framing the
  selection. Under SolidWorks `F` frames all and the selection has no key.

**The fly is the one exception, and it is the only one.** A fly's keys are read
while the fly's press is held and at no other moment, and while it is held the
builder reads nothing else at all: not a tool's key, not a command's, not the
move's, not the host's. So `Q` and `E` fly in the three engines' schemes while
still choosing Select and Erase at every other moment, and `W/A/S/D` both fly and
walk the view in one scheme without clashing. A test holds that exception to
being exactly those keys and to every one of them sitting behind a held press.

## On the builder's settings

A `NAVIGATION` group, above `TOOL KEYS`:

| Row | What it holds |
| --- | --- |
| `NAVIGATION BY` | `3D PROGRAM` or `CAMERA CONTROL` |
| `PROGRAM` | The program whose presses the view follows |
| One row per control | The press, key or key set it is on |
| One row per style | Its value |

`RESET TO DEFAULTS` puts the builder's own scheme back, as it puts every other
row back. `CAMERA SPEED` stays where it is, under `VIEW`, and holds for every
scheme: it scales an orbit, a pan and the wheel together whichever presses they
are on.

The choice is kept with the builder's other preferences, under the host's own
storage key. **A value stored before any of this existed reads as the builder's
own scheme**, so an upgrade changes nothing for somebody who had already set
their preferences.

## What a host may say

Four things, each a row of [What a game supplies](host.md) and each with the
package's own answer behind it:

| Option | What it says |
| --- | --- |
| `navigation.default` | The scheme the builder opens on, for somebody who has never chosen one |
| `navigation.schemes` | Which schemes are offered, in the order wanted |
| `navigation.add` | A scheme of the host's own |
| `navigation.reserve` | The keys the host reads itself, which no scheme may take |

A host that says nothing gets the builder's own scheme and the whole list. The
builder's own is always in the list, first, whatever is offered: it is what a
stored value that means nothing reads as, so a list without it would have nothing
to fall back to.

## And in explore

The builder's second state - the world as built, with the tools away - reads the
same scheme. Whoever orbits with a middle drag because that is what Blender does
orbits with a middle drag there too, with no tool in the way: every press a
scheme gives Select it gives explore. What explore adds is its own way of
walking the camera about, which is the same under every scheme because no 3D
program puts it on one. See [Explore](explore.md).

Two things a canvas holds back are let go there: the view may look level and up,
and it may leave the ground. Both are limits the camera state carries rather
than arithmetic, so the orbit, the look, the fly and the pan are the one set of
functions in both states.

## What is left for later

Each of these is a way of moving a view that a program has and this one does not.
None is needed to build a canvas, and each is on the roadmap rather than in the
table above:

- **Touch.** A canvas reads a finger as a press and nothing more: no two-finger
  pan, no pinch to zoom, no twist to roll.
- **A view cube.** The corner widget that turns the view to a face or a corner of
  the world by being clicked.
- **The named views.** Top, front, right and the rest, on the numpad as most
  programs put them.
- **A parallel view.** Every scheme above is read over one perspective camera;
  several of these programs pan and rotate differently in an orthographic
  viewport, and some only pan there.
- **A roll on Select's panel.** The panel writes the camera's position, its
  target and its two angles; the lean a roll or a trackball orbit leaves is read
  by the renderer and not by a row.
