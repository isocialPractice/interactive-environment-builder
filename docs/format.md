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

## A game's own part of the file

A game that adds a tool of its own will sometimes make something the rest of the
file has no place for: a race's checkpoints and the order they are passed in, a
depot's stock, which team a flag belongs to. One optional part of the file is
the game's.

```json
{
  "format": "interactive-environment",
  "version": 2,
  "base": "highlands",
  "host": { "mygame": { "meetingPoint": [120, -40] } },
  "placements": [
    { "type": "object", "prefab": "mygame-flag-tall", "recipe": { "parts": [] },
      "config": { "at": [60, -20], "heading": 0, "scale": 1 },
      "host": { "mygame": { "team": "red" } } }
  ]
}
```

`host` is on the document and on a placed thing. Each game keeps its data under
a name it chose - lower case words, hyphens inside a word, which is the half of
a tool's id before the colon. Four rules hold it together:

1. **Nothing in it is ever run.** It is plain JSON: objects, arrays, text,
   finite numbers, `true`, `false` and `null`. A function, a class instance, an
   `undefined` or a cycle is refused, on the way in and on the way out.
2. **A reader that does not know a name keeps that name's data and writes it
   back as it was read.** A world made in one game opens in another, is edited,
   and is saved with the first game's data untouched.
3. **A file that holds none is written exactly as it was written before the
   field existed**, as `version` 1, so every world made with the builder's own
   tools still opens wherever it opens now.
4. **A file that does hold some is written as `version` 2**, so a reader from
   before the field existed says the file was saved by a newer version rather
   than calling it broken - which is what any reader here does with a field it
   does not know.

A field that is wrong refuses the file rather than being read without it: a
checkpoint whose order was dropped is a race that runs the wrong way round,
which is worse than a file that says it is broken.

Reading it back needs no builder. The runtime entry carries both reads, so a
game finds what its own tool made in the world it is about to run:

```js
import { hostDataOf, hostPlacements } from '@isocialpractice/interactive-environment-builder/environment';

const meetingPoint = hostDataOf(world, 'mygame')?.meetingPoint;
const flags = hostPlacements(world, 'mygame');   // [{ placement, at, data }]
```

Writing it is [tools of your own](custom-tools.md#where-your-own-data-goes).
