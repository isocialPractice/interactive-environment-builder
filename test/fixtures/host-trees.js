/*
 * Two games, on either side of the switch, as the text of their files.
 *
 * They are the fixture `check-host` is read against, and they are held here as
 * text rather than as files in the repository for one reason: Node reads every
 * `.js` under a folder named `test` as a test file, and a game written after
 * the switch imports the package by its name, which resolves nowhere until it
 * is installed. Written into a folder of their own when a test asks for them,
 * they are the same two trees and nothing tries to run them.
 *
 * `before` holds one of each of the six things the check looks for; `after`
 * holds none. Between them they are the switch's whole promise: a game that
 * finished it carries no second copy of anything, and a game that half
 * finished it is told which half.
 *
 * Both stand in for the copy of the simulator the switch was rehearsed on,
 * which was deleted when the rehearsal ended. A test that needed that copy
 * could be run once; these are run by every suite from here on.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * A game that still carries the builder: a removed module and a removed drawing
 * still there, a name one file should pass on still written in it, two of a
 * second file's still written in it, two methods the package carries now still
 * methods here, two imports still reaching into the copies, four readings of a
 * panel's id in the page, and an import map naming a version no dependency does.
 *
 * It also holds one file that is **not** a leftover and is here to say so:
 * `js/environment-file.js`, which writes the format name itself. The port map
 * marks that file `rewire` since Phase 20, because the name a game writes into
 * its worlds is the game's own and a pass-through cannot carry a value a game
 * wrote - so a `rewire` file is meant to hold code of its own. A check that
 * reported it would be a check telling every game to stop writing its own name.
 */
export const BEFORE = Object.freeze({
    "assets/builder/plane.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 31.13 31.13\"><rect id=\"button\" class=\"tile\" x=\".5\" y=\".5\" width=\"30.13\" height=\"30.13\" rx=\"2\" ry=\"2\"/></svg>\n",
    "index.html": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Sample Game</title>\n<style>\n    #build-palette { position: absolute; left: 0; }\n    #build-overlay { pointer-events: none; }\n</style>\n</head>\n<body>\n    <canvas id=\"scene\"></canvas>\n    <div id=\"build-palette\"></div>\n    <div id=\"build-dock\"></div>\n\n    <script type=\"importmap\">\n    {\n        \"imports\": {\n            \"three\": \"https://cdn.example.com/npm/three@0.160.0/build/three.module.js\",\n            \"@isocialpractice/interactive-environment-builder\": \"https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.2.3/js/index.js\"\n        }\n    }\n    </script>\n    <script type=\"module\" src=\"js/main.js\"></script>\n</body>\n</html>\n",
    "js/aircraft.js": "// The game's own, and still reaching into both of the copies above.\nimport { ELEMENTS_BY_ID } from './environment/elements.js';\nimport { BUILD_MODE } from './build-mode.js';\n\nexport const used = [ELEMENTS_BY_ID, BUILD_MODE];\n",
    "js/build-mode.js": "// A module the port map marks `remove`: the package carries it now, and a game\n// that still has its own copy has two.\nexport const BUILD_MODE = 'its own copy of the editor';\n",
    "js/environment/elements.js": "// Another, from the runtime the package took with it.\nexport const ELEMENTS_BY_ID = Object.freeze({});\n",
    "js/environment-file.js": "// A file the port map marks `rewire`, holding the format name this game writes\n// and binding it to the package's own writer. Code of its own, and no leftover.\nimport { environmentDocument } from '@isocialpractice/interactive-environment-builder/environment';\n\nexport const ENVIRONMENT_FORMAT = 'sample-game.environment';\n\nexport const writeWorld = world => environmentDocument(world, { format: ENVIRONMENT_FORMAT });\n",
    "js/main.js": "/*\n * The game's own page class, cut down to the four methods this fixture needs:\n * two the port map marks as moved, which the package carries now, and two it\n * marks `rewire`, which stay and call the package instead of doing the work.\n */\nexport class Game {\n    constructor() {\n        this.assets = [];\n    }\n\n    async restoreAssets() {\n        this.assets = [];\n        this.assetsChanged();\n    }\n\n    assetsChanged() {\n        return this.assets.length;\n    }\n\n    drawPalette() {\n        return 'the palette, drawn by hand';\n    }\n\n    animate() {\n        this.drawPalette();\n    }\n}\n",
    "js/units.js": "// A file several of whose names the package took, still writing them here.\nexport const FEET_PER_UNIT = 3.28084;\n\nexport function altitudeTo(units, value) {\n    return units === 'feet' ? value * FEET_PER_UNIT : value;\n}\n\n// And the game's own, which stays whatever happens.\nexport const KNOTS_PER_UNIT = 1.94384;\n",
    "package.json": "{\n    \"name\": \"sample-game\",\n    \"version\": \"0.0.0\",\n    \"type\": \"module\",\n    \"scripts\": {\n        \"test\": \"node --test\"\n    }\n}\n",
});

/**
 * The same game after the six stages. Nothing marked `remove` is there, the two
 * files that stay pass the package on and hold only what was always the game's,
 * the moved methods are gone and the rewired two are one call each, the page
 * makes and styles none of the builder, and the import map and the dependency
 * name one version.
 */
export const AFTER = Object.freeze({
    "index.html": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Sample Game</title>\n<style>\n    #scene { display: block; }\n</style>\n<link rel=\"stylesheet\" href=\"https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.2.3/css/builder.css\">\n</head>\n<body>\n    <canvas id=\"scene\"></canvas>\n\n    <script type=\"importmap\">\n    {\n        \"imports\": {\n            \"three\": \"https://cdn.example.com/npm/three@0.160.0/build/three.module.js\",\n            \"@isocialpractice/interactive-environment-builder\": \"https://cdn.example.com/npm/@isocialpractice/interactive-environment-builder@1.2.3/js/index.js\"\n        }\n    }\n    </script>\n    <script type=\"module\" src=\"js/main.js\"></script>\n</body>\n</html>\n",
    "js/aircraft.js": "// The game's own, reaching the package by its name rather than by a path into\n// a copy of its insides.\nimport { ELEMENTS_BY_ID } from '@isocialpractice/interactive-environment-builder/environment';\n\nexport const used = [ELEMENTS_BY_ID];\n",
    "js/environment-file.js": "// The same file after the switch: the format name this game writes is still its\n// own, and every other name it published is the package's, passed on.\nimport { environmentDocument } from '@isocialpractice/interactive-environment-builder/environment';\n\nexport const ENVIRONMENT_FORMAT = 'sample-game.environment';\n\nexport const writeWorld = world => environmentDocument(world, { format: ENVIRONMENT_FORMAT });\n\nexport { readEnvironmentDocument, environmentText } from '@isocialpractice/interactive-environment-builder/environment';\n",
    "js/main.js": "/*\n * The same page class after the switch. The two methods the port map marks as\n * moved are gone; the two it marks `rewire` stay, and each is now one call.\n */\nimport { mountBuilder } from '@isocialpractice/interactive-environment-builder';\n\nexport class Game {\n    constructor() {\n        this.builder = mountBuilder({});\n    }\n\n    drawPalette() {\n        return this.builder.drawPalette();\n    }\n\n    animate() {\n        this.builder.update(1 / 60);\n    }\n}\n",
    "js/units.js": "// The names the package took, passed on from it.\nexport {\n    FEET_PER_UNIT,\n    altitudeTo,\n} from '@isocialpractice/interactive-environment-builder/environment';\n\n// And the game's own, which stayed.\nexport const KNOTS_PER_UNIT = 1.94384;\n",
    "package.json": "{\n    \"name\": \"sample-game\",\n    \"version\": \"0.0.0\",\n    \"type\": \"module\",\n    \"dependencies\": {\n        \"@isocialpractice/interactive-environment-builder\": \"1.2.3\"\n    },\n    \"scripts\": {\n        \"test\": \"node --test\"\n    }\n}\n",
});

/** The two by the name a test asks for them under. */
export const HOST_TREES = Object.freeze({ before: BEFORE, after: AFTER });

/**
 * One of them written into a folder of its own under the system's temporary
 * folder, which is returned. The caller removes it.
 */
export function writeHostTree(which) {
    const tree = HOST_TREES[which];
    if (!tree) throw new Error(`no host tree called ${which}`);
    const folder = mkdtempSync(join(tmpdir(), `ieb-host-${which}-`));
    for (const [path, text] of Object.entries(tree)) {
        const file = join(folder, ...path.split('/'));
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text);
    }
    return folder;
}
