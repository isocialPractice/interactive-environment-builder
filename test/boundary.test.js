import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  checkBoundary, layerOf, specifiersOf,
  LAYERS, PEERS, DRAWS, FLAT_LAYERS, TOP_ENTRIES,
} from '../tools/check-boundary.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** A throwaway package tree, so the check can be shown to fail as well as pass. */
function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'ieb-boundary-'));
  for (const [path, source] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, source);
  }
  return root;
}

/** Runs the check over a fixture and takes the fixture away again. */
function problemsFor(files) {
  const root = fixture(files);
  try {
    return checkBoundary(root).problems;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** A path in each layer, for the pair-by-pair checks below. */
const SOMEWHERE_IN = {
  support: 'js/support/thing.js',
  environment: 'js/environment/thing.js',
  build: 'js/build-mode.js',
  draw: 'js/terrain.js',
  view: 'js/view/thing.js',
};

test('this package breaks none of the five rules', () => {
  const { modules, problems } = checkBoundary();
  assert.deepEqual(problems, [], problems.join('\n'));
  assert.ok(modules.length > 0, 'the walk found no modules at all');
});

test('every module this package ships is in a layer, or is the entry', () => {
  for (const module of checkBoundary().modules) {
    const { layer, problem } = layerOf(module);
    assert.equal(problem, null, `${module}: ${problem}`);
    if (!TOP_ENTRIES.includes(module)) assert.ok(Object.hasOwn(LAYERS, layer), `${module} is in no layer`);
  }
});

test('every layer the flat table names is a layer the permissions table has', () => {
  for (const [module, layer] of Object.entries(FLAT_LAYERS)) {
    assert.ok(Object.hasOwn(LAYERS, layer), `js/${module} is put in \`${layer}\`, which is not a layer`);
  }
});

test('the boundary page names every flat module the table places', () => {
  const page = readFileSync(join(ROOT, 'docs', 'boundary.md'), 'utf8');
  const missing = Object.keys(FLAT_LAYERS).filter((module) => !page.includes(`js/${module}`));
  assert.deepEqual(missing, [], `in the table but not in docs/boundary.md:\n  ${missing.join('\n  ')}`);
});

test('a module with no layer is reported, and says what to do about it', () => {
  const problems = problemsFor({ 'js/unlisted.js': 'export const unlisted = 1;\n' });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /is in no layer: name it in FLAT_LAYERS and in docs\/boundary\.md/);
});

test('a folder that is not a layer is reported', () => {
  const problems = problemsFor({ 'js/elsewhere/thing.js': 'export const thing = 1;\n' });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /is in js\/elsewhere\/, which is not a layer/);
});

test('an import that leaves the package is reported', () => {
  const problems = problemsFor({
    'js/build-mode.js': "import { planeById } from '../../pilot-matter/js/planes.js';\n",
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /leaves the package/);
});

test('a bare specifier that is not the peer is reported', () => {
  const problems = problemsFor({ 'js/build-mode.js': "import x from 'lodash';\n" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /not a module this package may name/);
});

test('the renderer may be named by the drawing layers and by no other', () => {
  for (const [layer, path] of Object.entries(SOMEWHERE_IN)) {
    const problems = problemsFor({ [path]: `import * as THREE from '${PEERS[0]}';\n` });
    if (DRAWS.includes(layer)) {
      assert.deepEqual(problems, [], `${layer} should be allowed the renderer`);
    } else {
      assert.equal(problems.length, 1, `${layer} should be refused the renderer`);
      assert.match(problems[0], /may name/);
    }
  }
});

test("the renderer's own loaders are the same peer", () => {
  const problems = problemsFor({
    'js/asset-loader.js': "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';\n",
  });
  assert.deepEqual(problems, []);
});

test('every layer pair the table forbids is reported, and every pair it allows is not', () => {
  for (const [from, allowed] of Object.entries(LAYERS)) {
    for (const to of Object.keys(LAYERS)) {
      if (from === to) continue;
      const fromPath = SOMEWHERE_IN[from];
      const toPath = SOMEWHERE_IN[to] === SOMEWHERE_IN[from] ? null : SOMEWHERE_IN[to];
      const depth = fromPath.split('/').length - 2;
      const specifier = `${'../'.repeat(depth) || './'}${toPath.slice('js/'.length)}`;
      const problems = problemsFor({
        [fromPath]: `import { thing } from '${specifier}';\n`,
        [toPath]: 'export const thing = 1;\n',
      });
      if (allowed.includes(to)) {
        assert.deepEqual(problems, [], `${from} should reach ${to}`);
      } else {
        assert.equal(problems.length, 1, `${from} should not reach ${to}: ${problems.join(', ')}`);
        assert.match(problems[0], new RegExp(`${from} may not reach ${to}`));
      }
    }
  }
});

test('a module that imports the builder entry is reported', () => {
  const problems = problemsFor({
    'js/index.js': "export { thing } from './build-mode.js';\n",
    'js/build-mode.js': "import { VERSION } from './index.js';\nexport const thing = VERSION;\n",
  });
  assert.ok(problems.some((p) => /imports the builder's entry/.test(p)), problems.join('\n'));
});

test('a cycle is reported, whichever layer it is in', () => {
  const problems = problemsFor({
    'js/build-mode.js': "import { b } from './build-select.js';\nexport const a = b;\n",
    'js/build-select.js': "import { a } from './build-mode.js';\nexport const b = a;\n",
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^cycle: /);
});

test('the cycle the simulator has today would be caught here', () => {
  // environment-file -> element-editor -> properties-panel -> starter-worlds
  //                  -> environment-file, with the host's settings module -
  //                  which the first two cuts take out - standing aside.
  const problems = problemsFor({
    'js/environment-file.js': "import { editor } from './element-editor.js';\nexport const file = editor;\n",
    'js/element-editor.js': "import { panel } from './properties-panel.js';\nexport const editor = panel;\n",
    'js/properties-panel.js': "import { worlds } from './starter-worlds.js';\nexport const panel = worlds;\n",
    'js/starter-worlds.js': "import { file } from './environment-file.js';\nexport const worlds = file;\n",
  });
  assert.ok(problems.some((p) => /^cycle: /.test(p)), problems.join('\n'));
  // `properties-panel.js` is the build layer and `starter-worlds.js` the
  // environment layer, so that edge is allowed; the cycle is the whole of what
  // is wrong, and the check says exactly that.
  assert.ok(
    problems.some((p) => /may not reach/.test(p)),
    'the environment layer reaching the build layer should also be reported',
  );
});

test('the specifier reader finds every form and drops what is not a path', () => {
  const found = specifiersOf([
    "import a from './a.js';",
    "import { b } from '../support/b.js';",
    "export { c } from './c.js';",
    "export * from './d.js';",
    "import './side-effect.js';",
    "const e = await import('./e.js');",
    "import * as THREE from 'three';",
    'const text = `not a specifier from "./nope.js"`;',
  ].join('\n'));
  assert.deepEqual(
    found.map((f) => f.specifier).sort(),
    ['../support/b.js', './a.js', './c.js', './d.js', './e.js', './side-effect.js', 'three'],
  );
});
