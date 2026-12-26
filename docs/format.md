# The world file

A world the builder makes is one file. A game reads it back with one call, and
nothing in it is ever run.

```js
import { readEnvironmentDocument } from '@isocialpractice/interactive-environment-builder/environment';

const read = readEnvironmentDocument(text);
if (read.ok) {
  // read.world  - the environment, its elements, what was built on it
  // read.name    - what it was saved as
} else {
  // read.problems - the first thing wrong with it, said in a sentence
}
```

The reader is the runtime's, not the builder's, so a game that only reads worlds
installs nothing and pulls in no editor. See
[what a game supplies](host.md) for the options each call takes, and
[the boundary](boundary.md) for which layer each name lives in.

## What a file carries

| Field | What it is | Left out |
| --- | --- | --- |
| `format` | What the file is, so a JSON file that is something else is refused by name rather than half read. | Required |
| `version` | The version of the format it was written in. | Required |
| `base` | The canvas the world was built on. | Required |
| `name` | The world's name, as the builder and a game's own list show it. Up to 60 characters. | A name made from the canvas |
| `savedAt` | When the file was written. | Nothing is assumed about the time |
| `elements` | The canvas's own elements as the builder left them: each one's ranges, and the ranges it started from. | The canvas undisturbed |
| `placements` | What was built over the canvas, in the order it was committed. | Nothing built |
| `start` | Where the world is entered from: the point, the heading, and the height above the ground there. | No start point |
| `plane` | The vehicle the world is travelled in, by the id **the game** registered for it - a car, a horse, an aeroplane. | Nothing to travel in |
| `conditions` | The hour, whether the day turns, the weather, the fog and the sea. Each is optional, and one the world names outranks a game's own setting while that world is drawn. | The game's own settings throughout |
| `assets` | The models the world uses that somebody loaded, carried whole so the file opens on another computer. | No loaded models |

`schemas/environment.schema.json` is the same thing as a JSON Schema, and the
package exports it, so an editor can check a file while somebody is reading it:

```json
{ "$schema": "./schemas/environment.schema.json" }
```

## The name, and the files already written

`ENVIRONMENT_FORMAT` is the name the package writes, and
`ENVIRONMENT_FILE_SUFFIX` is the suffix it saves under:

| Name | Value |
| --- | --- |
| The format | `interactive-environment` |
| The suffix | `.environment.json` |
| Also read | `pilot-matter.environment` |

The reader takes both, and a game may add names of its own with the `formats`
option. That is D3's answer, and it is the only one under which a world already
saved still opens: a package cannot ship one game's name as its format, and a
change that refused the older name would have thrown away every world built
before it.

A game that wants its own name on what it writes passes `format` to
`environmentDocument` and `suffix` to `environmentFileName`. The package reads
its own name first either way.

## How a file is refused

A world is refused **whole**, with the first thing wrong with it named in a
sentence. There is no half-read world: a file read half way is a world nobody
built, and a game that drew one would be drawing something that was never saved.

Two readings are kept apart on purpose, and the difference matters most at the
vehicle:

- **Is this a thing a vehicle can be called?** The package's question. Every
  reader asks it, and a file whose vehicle field is not an id is refused.
- **Have I got one by that name?** The game's. No reader asks it. A world built
  in a driving game and opened in a flight simulator names a car; refusing it
  would throw away the ground and the buildings over one field. So the world
  opens, the field is carried, and it is written back untouched.

The same rule holds anywhere the file names something a game knows about and the
package does not.

## The worlds a game ships

A folder of worlds carries its own list, because a page with no build step has
no server to ask what a folder holds:

```json
{
  "format": "interactive-environment.worlds",
  "version": 1,
  "worlds": [
    {
      "id": "sample-valley",
      "name": "Sample Valley",
      "note": "A grass strip under wooded hills, with a town on the lake",
      "file": "sample-valley.environment.json",
      "picture": "sample-valley.png"
    }
  ]
}
```

The list says what the files cannot: the line that says what a world is, and the
picture of it. It is one request for all of them, so a dock draws fourteen cards
without fetching fourteen worlds.

**A shipped world is not a trusted one.** Every world a list names goes through
exactly the door a file somebody chose goes through, and is refused on exactly
the same terms. This repository's own suite reads every world it ships through
that door, so a world shipped that its own reader would refuse fails the suite
rather than the first person who opens it.

The fetching is the game's: nothing in the package reaches a network. A list
that is empty because the page could not reach it is a dock with no cards rather
than an error anybody has to handle.

## What is not in the file yet

A game that adds a tool of its own - a race's checkpoints and their order, say -
has nowhere to keep what that tool makes. By D10 the file gains one optional
`host` part, on a world and on a placed thing, where each game keeps its own
data under a name it chose. A builder that does not know the name keeps the data
and writes it back untouched, and nothing in it is ever run.

A file that holds none is written exactly as it is written today, so every world
made with the builder's own tools still opens wherever it opens now. That work
is Phase 17 of the port.
