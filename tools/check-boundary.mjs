#!/usr/bin/env node
/**
 * The boundary, as a check rather than as a page.
 *
 * `docs/boundary.md` says which side of the line each of the simulator's
 * modules lands on, which layer of this package it lands in, and what each
 * layer may import. This walks every `import` and `export ... from` under
 * `js/` and fails when one of five rules is broken:
 *
 * 1. a module belongs to no layer;
 * 2. a module imports a path that leaves the package;
 * 3. a module names a bare specifier other than the peer the host supplies;
 * 4. a module imports across a layer the table forbids;
 * 5. the imports make a cycle.
 *
 * **From Phase 17 it reads `examples/` as well**, under one rule of its own: a
 * file there may import the package's entry and nothing else of `js/`. The
 * examples are a game's own tools, written to be read and copied, and a game
 * reaches this package by its name rather than by a path into its insides - so
 * an example that reached into `js/` would be teaching the one thing
 * `docs/custom-tools.md` says not to do. See `EXAMPLE_ENTRIES`.
 *
 * It is run by `test/boundary.test.js`, so `npm test` runs it, and it can be
 * run on its own for the list:
 *
 *     node tools/check-boundary.mjs
 *
 * A tree with no modules in it passes. That is deliberate: the check is
 * written before the port starts, so the first module copied in is checked by
 * a rule that was already true rather than by one written to fit it.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../', import.meta.url)));

/**
 * What each layer may import, itself included. A layer absent from a list is a
 * layer that may not be reached from it, whichever direction the table is read
 * in. `docs/boundary.md` carries the same table in prose.
 */
export const LAYERS = Object.freeze({
  support: ['support'],
  environment: ['support', 'environment'],
  build: ['support', 'environment', 'build'],
  draw: ['support', 'environment', 'draw'],
  view: ['support', 'environment', 'build', 'draw', 'view'],
});

/** The layers allowed to name the renderer the host supplies. */
export const DRAWS = Object.freeze(['draw', 'view']);

/** The bare specifiers a module may name at all. */
export const PEERS = Object.freeze(['three']);

/**
 * The builder's entry. It is outside the layers: a host imports it and it
 * reaches whatever it has to to answer them.
 */
export const TOP_ENTRY = 'js/index.js';

/**
 * And the half of it that needs no renderer, which is outside the layers for
 * the same reason - it is the entry, less the drawing and the mount. The two
 * are one entry split so that `npm test` can import the larger half with
 * nothing installed; see `js/index.js` for why.
 */
export const ENTRY_PARTS = 'js/entry-parts.js';

/** The modules that are the entry rather than a layer of it. */
export const TOP_ENTRIES = Object.freeze([TOP_ENTRY, ENTRY_PARTS]);

/**
 * The files under `examples/` that stand for the package's name.
 *
 * An example is read as a game's own file, so what it may import of this
 * package is what a game may: the entry. A game writes the package's name;
 * these write the relative path to the same two files, because the examples are
 * served from this repository and nothing here is installed. Anything else
 * under `js/` is a path into the package's insides, which is the one thing a
 * host should never write.
 *
 * `js/entry-parts.js` is here as well as `js/index.js` because a tool definition
 * needs no renderer: a game keeping its tools in files that load with nothing
 * installed imports the `/editor` subpath, which is that file. See
 * `js/index.js`.
 */
export const EXAMPLE_ENTRIES = Object.freeze([TOP_ENTRY, ENTRY_PARTS]);

/**
 * Three folders whose contents are a layer outright, read in order.
 */
const LAYER_FOLDERS = Object.freeze([
  ['js/support/', 'support'],
  ['js/environment/', 'environment'],
  ['js/view/', 'view'],
]);

/**
 * The layer each module that sits directly under `js/` belongs to.
 *
 * The port's destinations are flat, as the plan's phases write them, so the
 * layer a flat module is in cannot be read off its path. It is decided here
 * instead, once, before the port starts - which is the whole point of settling
 * the boundary first. Every module the port is listed to bring is already in
 * this table, so a phase that copies one finds its layer decided rather than
 * deciding it under time pressure, and a module that arrives unlisted fails
 * the check until somebody says which layer it is in and writes that into
 * `docs/boundary.md`.
 */
export const FLAT_LAYERS = Object.freeze({
  // The runtime: what a built world is, and the file it is kept in.
  'environment-file.js': 'environment',
  'host-data.js': 'environment',
  'objects.js': 'environment',
  'templates.js': 'environment',
  'prefabs.js': 'environment',
  'roads.js': 'environment',
  'shapes.js': 'environment',
  'start-point.js': 'environment',
  'outliner.js': 'environment',
  'world-conditions.js': 'environment',
  'starter-worlds.js': 'environment',
  'asset-fit.js': 'environment',
  'loaded-world.js': 'environment',
  'vehicles.js': 'environment',

  // The builder: no pointer, no key event, no document.
  'build-camera.js': 'build',
  'build-clipboard.js': 'build',
  'build-help.js': 'build',
  'build-history.js': 'build',
  'build-list.js': 'build',
  'build-mode.js': 'build',
  'build-overlay.js': 'build',
  'build-palette.js': 'build',
  'build-panel.js': 'build',
  'build-picker.js': 'build',
  'build-picking.js': 'build',
  'build-select.js': 'build',
  'build-tools.js': 'build',
  'custom-tools.js': 'build',
  'builder-settings.js': 'build',
  'element-editor.js': 'build',
  'explore.js': 'build',
  'extrude.js': 'build',
  'gumball.js': 'build',
  'host-tools.js': 'build',
  'lasso.js': 'build',
  'mode-types.js': 'build',
  'navigation.js': 'build',
  'properties-panel.js': 'build',
  'sculpt-tools.js': 'build',
  'typed-value.js': 'build',
  'vehicle-tool.js': 'build',
  // The mount's options as a list of names, which is in this layer rather than
  // the view's for the reason it is on the `./editor` entry: it reaches
  // nothing, and a game checking the spelling of its own options should not
  // have to install a renderer to read it.
  'mount-options.js': 'build',

  // The view: what reaches the document, the pointer or the browser's storage.
  // `environment-io.js` is here and not with the runtime it sits beside,
  // because it opens the browser's file pickers: a game that only reads worlds
  // must not be able to reach one through `js/environment/index.js`.
  'environment-io.js': 'view',

  // The drawing: what turns an environment into a scene.
  'asset-loader.js': 'draw',
  'ground-material.js': 'draw',
  'object-mesh.js': 'draw',
  'sky.js': 'draw',
  'terrain.js': 'draw',
  'terrain-normals.js': 'draw',
  'water.js': 'draw',
  'weather.js': 'draw',
  'world-record.js': 'draw',
  // The one call that draws a world, which is the three above wired to each
  // other. Written new here: the host this package was lifted out of does the
  // wiring inside its own main.js.
  'world-view.js': 'draw',
  // And the wiring on its own, which names none of the three: the handle a game
  // gets back, made either around three this package built or around three the
  // game already had. In this layer because it is the drawing's own shape, and
  // in a file of its own because it needs nothing installed.
  'drawn-world.js': 'draw',
});

const slash = (p) => p.split(sep).join('/');

/** Every `.js` file under a folder, as paths relative to `root`, with `/`. */
function modulesUnder(dir, root) {
  const found = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return found;
  }
  for (const entry of entries.sort()) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) found.push(...modulesUnder(path, root));
    else if (entry.endsWith('.js')) found.push(slash(relative(root, path)));
  }
  return found;
}

/**
 * The layer a module belongs to, or null for the builder's entry.
 *
 * @param {string} module A package-relative path such as `js/build-mode.js`.
 * @returns {{ layer: string | null, problem: string | null }}
 */
export function layerOf(module) {
  if (TOP_ENTRIES.includes(module)) return { layer: null, problem: null };
  for (const [folder, layer] of LAYER_FOLDERS) {
    if (module.startsWith(folder)) return { layer, problem: null };
  }
  const parts = module.split('/');
  if (parts.length === 2) {
    const layer = FLAT_LAYERS[parts[1]];
    if (layer) return { layer, problem: null };
    return {
      layer: null,
      problem: 'is in no layer: name it in FLAT_LAYERS and in docs/boundary.md',
    };
  }
  return { layer: null, problem: `is in js/${parts[1]}/, which is not a layer` };
}

/**
 * Every specifier a module imports, with the line it was written on.
 *
 * The text is read rather than parsed, so a specifier that is not a plain
 * module path is dropped rather than reported: what this check is for is the
 * shape of the graph, and a string that holds a space or a newline is not an
 * edge of it.
 */
export function specifiersOf(source) {
  const found = [];
  const patterns = [
    /(?:^|[\s;}])(?:import|export)\b[\s\S]*?\bfrom\s*['"]([^'"\n]+)['"]/g,
    /(?:^|[\s;}])import\s*['"]([^'"\n]+)['"]/g,
    /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(source))) {
      const specifier = match[1];
      if (!/^[@a-zA-Z0-9._/-]+$/.test(specifier)) continue;
      const line = source.slice(0, match.index).split('\n').length;
      found.push({ specifier, line });
    }
  }
  return found.sort((a, b) => a.line - b.line || a.specifier.localeCompare(b.specifier));
}

/**
 * Walks the package's own modules and reports every rule broken.
 *
 * @param {string} [root] The package's root. Defaults to this repository's.
 * @returns {{ modules: string[], problems: string[] }}
 */
export function checkBoundary(root = ROOT) {
  const modules = modulesUnder(join(root, 'js'), root);
  const examples = modulesUnder(join(root, 'examples'), root);
  const problems = [];
  const graph = new Map();

  for (const module of modules) {
    const { layer, problem } = layerOf(module);
    if (problem) problems.push(`${module} ${problem}`);
    const source = readFileSync(join(root, module), 'utf8');
    const edges = [];

    for (const { specifier, line } of specifiersOf(source)) {
      const where = `${module}:${line}`;

      if (!specifier.startsWith('.')) {
        const peer = specifier.split('/')[0];
        if (!PEERS.includes(peer)) {
          problems.push(`${where} imports '${specifier}', which is not a module this package may name`);
        } else if (layer && !DRAWS.includes(layer)) {
          problems.push(`${where} imports '${specifier}', which only ${DRAWS.join(' and ')} may name`);
        }
        continue;
      }

      const target = slash(relative(root, resolve(dirname(join(root, module)), specifier)));
      if (target.startsWith('..') || !target.startsWith('js/')) {
        problems.push(`${where} imports '${specifier}', which leaves the package`);
        continue;
      }
      edges.push(target);

      if (!layer) continue; // The entry reaches what it has to.
      const { layer: targetLayer, problem: targetProblem } = layerOf(target);
      if (TOP_ENTRIES.includes(target)) {
        problems.push(`${where} imports the builder's entry, which only a host does`);
      } else if (targetProblem) {
        problems.push(`${where} imports ${target}, which ${targetProblem}`);
      } else if (!LAYERS[layer].includes(targetLayer)) {
        problems.push(`${where} imports ${target}: ${layer} may not reach ${targetLayer}`);
      }
    }
    graph.set(module, edges);
  }

  // The examples, under the one rule of their own. They are not a layer and
  // are not in the graph: nothing under `js/` may import one, so an example
  // cannot be part of a cycle in the package.
  for (const example of examples) {
    const source = readFileSync(join(root, example), 'utf8');
    for (const { specifier, line } of specifiersOf(source)) {
      const where = `${example}:${line}`;
      if (!specifier.startsWith('.')) {
        problems.push(`${where} imports '${specifier}', which an example may not name`);
        continue;
      }
      const target = slash(relative(root, resolve(dirname(join(root, example)), specifier)));
      if (target.startsWith('examples/')) continue;
      if (!EXAMPLE_ENTRIES.includes(target)) {
        problems.push(`${where} imports '${specifier}', which reaches into the package: an example imports its entry`);
      }
    }
  }

  problems.push(...cyclesIn(graph).map((cycle) => `cycle: ${cycle.join(' -> ')}`));
  return { modules, examples, problems: problems.sort() };
}

/** Every cycle in the graph, each as the run of modules that closes it. */
function cyclesIn(graph) {
  const state = new Map();
  const stack = [];
  const cycles = [];
  const visit = (node) => {
    state.set(node, 'open');
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 'open') cycles.push([...stack.slice(stack.indexOf(next)), next]);
      else if (!state.has(next)) visit(next);
    }
    stack.pop();
    state.set(node, 'closed');
  };
  for (const node of graph.keys()) if (!state.has(node)) visit(node);
  return cycles;
}

const runDirectly = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) {
  const { modules, examples, problems } = checkBoundary();
  const counted = `${modules.length} module${modules.length === 1 ? '' : 's'} and ${examples.length} example${examples.length === 1 ? '' : 's'}`;
  if (problems.length === 0) {
    console.log(`boundary: ${counted}, no problems`);
  } else {
    for (const problem of problems) console.error(problem);
    console.error(`boundary: ${problems.length} problem${problems.length === 1 ? '' : 's'} in ${counted}`);
    process.exitCode = 1;
  }
}
