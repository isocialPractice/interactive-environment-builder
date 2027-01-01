/**
 * Files, models and the world the browser keeps.
 *
 * Everything that reaches outside the page for something and comes back with a
 * world or a model: the browser's own save and open dialogues, the folder of
 * worlds a game ships, the models somebody loaded, and the two places the
 * browser holds work between sessions.
 *
 * **The models are read through what the mount is handed**, not through an
 * import. The package's own reader is `js/asset-loader.js`, which names the
 * renderer the game supplies; a game with a pipeline of its own passes that
 * instead. Either way this module only ever asks `view.models`, which is what
 * lets every surface but the mount itself load in a plain runtime.
 *
 * Nothing here reaches a network of its own beyond the two `fetch` calls a
 * shipped world needs, and both answer rather than throw: a copy of a game with
 * no `worlds/` folder is a dock with no cards rather than an error anybody has
 * to handle.
 */

import {
    buildModeDrawing, setAssetLibrary, setFileStatus, beginAssetStep, writeAssetStep,
    finishAssetStep, cancelAssetStep, chosenLibraryAsset, requestRemoveAsset,
    removeAssetFromCanvas, setStarterWorlds, chosenStarterWorld,
    requestLoad, loadCanvas, sessionWorld, saveName, assetStep
} from '../build-mode.js';
import {
    assetDraft, assetFormat, assetHash, assetSize, libraryAsset, ASSET_FILE_LIMIT, ASSET_FILE_ACCEPT
} from '../asset-fit.js';
import {
    environmentDocument, environmentText, environmentFileName, cleanName, defaultEnvironmentName
} from '../environment-file.js';
import { saveEnvironmentText, pickEnvironmentFile, pickAssetFile } from '../environment-io.js';
import {
    readStarterWorlds as readWorldsIndex, starterWorldPath, starterWorld, starterRowWorld,
    starterWorldsIndex
} from '../starter-worlds.js';
import { loadedWorldOf, writeLoadedWorld } from '../loaded-world.js';
import { keepBuiltWorld, builtWorld } from '../element-editor.js';
import { showCanvas, redrawCanvas } from './canvas.js';
import { readKeptAssets, keepAsset, forgetAsset, readKeptWorld, keepWorld, forgetKeptWorld } from './store.js';
import { groundAt, heldEnvironment, terrainOf } from './session.js';

// --- The models somebody loaded ---------------------------------------------

/**
 * The models the browser kept, read back once the page is up and offered from
 * every insert menu, with the world the builder last kept put back on the
 * editor beside them.
 *
 * Answered after the page is up rather than before the first tile is laid, so
 * the world arrives while the game is still on whatever screen it opens on and
 * the ground is drawn again under it. Nothing has been played by then.
 *
 * Returns true when the editor is now holding the kept world.
 */
export async function restoreAssets(view) {
    const kept = await readKeptAssets(view.store);
    for (const asset of kept) {
        try {
            await view.models.registerAsset(asset);
            view.assets.push({ ...asset, size: assetSize(asset) });
        } catch {
            // Kept by a version that read it, and unreadable now: not offered.
        }
    }
    await adoptAssets(view, view.loadedWorld?.world?.assets ?? []);
    const restored = await restoreKeptWorld(view);
    assetsChanged(view);
    if (restored) {
        view.redrawEditor();
        view.applyEditor(false);
    }
    return restored;
}

/**
 * The world the builder last kept, put back on the editor as the build it is -
 * its placements, the environment's own rows as the canvas left them, its start
 * point, its vehicle, and the models it uses.
 *
 * Four things leave the preset in force instead, and none of them is an error:
 * the game is playing a world of its own, nothing is kept, what is kept is text
 * this version refuses, or a model it carries will not read. The first two are
 * the ordinary cases. The third lets the kept world go, because a world this
 * version cannot read is not one a later run of it will read either; the fourth
 * leaves it kept, because a model that failed to decode once may be the browser
 * rather than the file.
 *
 * The first is the game's own answer, `keepsWorld`: a game playing the world a
 * file brought has laid it already, and a build arriving from the database a
 * moment later would take the editor out from under it.
 *
 * Returns true when the editor is now holding the kept world.
 */
export async function restoreKeptWorld(view) {
    if (!view.keepsWorld()) return false;

    const text = await readKeptWorld(view.store);
    if (text == null) return false;

    const read = loadedWorldOf(text, { formats: view.formats });
    if (!read.loaded) {
        await forgetKeptWorld(view.store);
        return false;
    }

    const world = read.loaded.world;
    if (await adoptAssets(view, world.assets)) return false;

    keepBuiltWorld(view.editor, world.environment, view.wantsStrip(), world.placements,
        heldEnvironment(view, world.environment), world.world, world);
    return true;
}

/**
 * Puts what the browser keeps for the next session in step with what the editor
 * is holding: the built world written as the environment document it would be
 * saved to a file as, or nothing kept where the editor has let go of one.
 *
 * A game playing a world of its own keeps nothing, by its own `keepsWorld`: that
 * world already has a home of its own, so a copy here would be the same world
 * twice over with the models in it twice as well. What was kept before it is let
 * go of rather than left, the build it holds not being the world being played
 * any more.
 *
 * Returns whether a world is now kept.
 */
export async function syncKeptWorld(view) {
    const world = view.keepsWorld() ? builtWorld(view.editor) : null;
    if (world == null) {
        await forgetKeptWorld(view.store);
        return false;
    }

    const document = environmentDocument(world, {
        name: defaultEnvironmentName(world.environment),
        library: view.assets,
        format: view.formatName
    });
    return keepWorld(environmentText(document), view.store);
}

/** The library handed on to everything that offers it, and every model read so far drawn in place of its box. */
export function assetsChanged(view) {
    setAssetLibrary(view.builder, view.assets);
    terrainOf(view)?.redrawObjects();
    view.syncOverlays();
}

/**
 * Assets a world carried, taken into the library: each checked against the hash
 * its id is drawn from, read into its model, and kept - an identical one
 * already held is left as it is. Resolves to null, or to why one was refused,
 * nothing kept.
 */
export async function adoptAssets(view, assets = []) {
    for (const asset of assets ?? []) {
        if (await assetHash(asset.bytes) !== asset.hash) return `asset ${asset.name} is not the model its hash names`;
    }
    for (const asset of assets ?? []) {
        if (view.assets.some(held => held.id === asset.id)) continue;
        try {
            await view.models.registerAsset(asset);
        } catch (error) {
            return `asset ${asset.name} could not be read: ${error?.message ?? error}`;
        }
        await keepAsset(asset, view.store);
        view.assets.push({ ...asset, size: assetSize(asset) });
    }
    return null;
}

/**
 * LOAD ASSET on SAVE / LOAD: a model chosen, read in the page - its format by
 * its name, refused past the file limit before it is read and past the triangle
 * limit after - and taken to the step after loading, shown on the canvas where
 * the camera looks. Refused with why, nothing changed.
 */
export async function loadAssetFromBuilder(view) {
    const picked = await pickAssetFile(view.elements.assetFileInput, {
        accept: ASSET_FILE_ACCEPT, limit: ASSET_FILE_LIMIT
    });
    if (!picked || !buildModeDrawing(view.builder)) return;
    const refuse = why => {
        setFileStatus(view.builder, `could not load ${picked.name}: ${why}`, { refused: true });
        view.syncOverlays();
    };
    const format = assetFormat(picked.name);
    if (!format) return refuse('it is not a GLB, glTF, OBJ, STL or SVG');
    if (picked.tooLarge) return refuse(`it is larger than ${ASSET_FILE_LIMIT / 1048576} MB`);
    if (!picked.bytes) return refuse('it could not be read');
    let read;
    try {
        read = await view.models.readModel(format, picked.bytes);
    } catch (error) {
        return refuse(error instanceof view.models.AssetRefused
            ? error.message
            : `it could not be read: ${error?.message ?? error}`);
    }
    const hash = await assetHash(picked.bytes);
    const draft = assetDraft({
        fileName: picked.name, format, raw: read.raw, triangles: read.triangles, hash, bytes: picked.bytes
    }, view.vehicles);
    if (!beginAssetStep(view.builder, draft)) return;
    view.assetRead = read.object;
    // Brought in close enough to see it: a house is a speck across a whole
    // canvas, and the step is about how it looks.
    const reach = Math.max(draft.size.width, draft.size.height, draft.size.depth);
    if (view.buildCamera) {
        view.buildCamera = { ...view.buildCamera, distance: Math.min(Math.max(reach * 3, 60), 6000) };
    }
    showAssetPreview(view);
    view.syncOverlays();
}

/** The model in the step after loading, on the canvas where the camera looks, taken as the step now says. */
export function showAssetPreview(view) {
    if (view.assetPreview) view.scene.remove(view.assetPreview);
    view.assetPreview = null;
    const step = assetStep(view.builder);
    if (!step || !view.assetRead) return;
    const model = view.models.placedModel(view.assetRead, {
        up: step.up, facing: step.facing, scale: step.scale, anchor: 'base'
    });
    const target = view.buildCamera?.target ?? { x: 0, z: 0 };
    model.position.set(target.x, groundAt(view)(target.x, target.z), target.z);
    view.scene.add(model);
    view.assetPreview = model;
}

/** A row of the step changed: written back, and the model on the canvas taken again. */
export async function assetStepChanged(view, config) {
    const was = assetStep(view.builder);
    const step = writeAssetStep(view.builder, config);
    if (!step) return;
    if (step.format === 'svg' || (!['glb', 'gltf'].includes(step.format) && was?.color !== step.color)) {
        try {
            view.assetRead = (await view.models.readModel(step.format, step.bytes, {
                color: step.color, height: step.height, scale: step.scale
            })).object;
        } catch {
            // Read once already; a height that will not extrude keeps the last.
        }
    }
    showAssetPreview(view);
    view.syncOverlays();
}

/** `ADD`: the asset kept - in the browser and in the library - and offered from every insert menu it fits. */
export async function addAssetFromBuilder(view) {
    const asset = finishAssetStep(view.builder);
    if (!asset) return;
    if (view.assetPreview) view.scene.remove(view.assetPreview);
    view.assetPreview = null;
    view.models.keepModel(asset, view.assetRead);
    view.assetRead = null;
    const kept = await keepAsset(asset, view.store);
    view.assets = [...view.assets.filter(held => held.id !== asset.id), asset];
    setFileStatus(view.builder, `added ${asset.name}${kept ? '' : ' - the browser will not keep it after a reload'}`);
    assetsChanged(view);
}

/** `CANCEL` on the step: the model dropped. */
export function cancelAssetFromBuilder(view) {
    if (!cancelAssetStep(view.builder)) return;
    if (view.assetPreview) view.scene.remove(view.assetPreview);
    view.assetPreview = null;
    view.assetRead = null;
    view.syncOverlays();
}

/** REMOVE ASSET: the asset chosen on ASSETS taken away - asking first when the canvas uses it. */
export function removeAssetFromBuilder(view) {
    const chosen = chosenLibraryAsset(view.builder);
    if (!chosen) return;
    const asked = requestRemoveAsset(view.builder, chosen.id);
    if (asked?.confirm) view.confirmOpened();
    else if (asked?.remove) removeAsset(view, asked.remove);
    view.syncOverlays();
}

/** An asset taken away: from the canvas, the browser, the library and the models read. */
export async function removeAsset(view, id) {
    const asset = libraryAsset(view.assets, id);
    const changed = removeAssetFromCanvas(view.builder, id);
    await forgetAsset(id, view.store);
    view.models.forgetModel(id);
    view.assets = view.assets.filter(held => held.id !== id);
    if (changed) redrawCanvas(view);
    setFileStatus(view.builder, `removed ${asset?.name ?? 'the asset'}`);
    assetsChanged(view);
}

// --- The worlds a game ships -------------------------------------------------

/**
 * The worlds a game ships, fetched once and handed to the two screens that list
 * them: SAVE / LOAD's cards, and a game's own list of worlds.
 *
 * A folder that cannot be reached is not an error anybody reads about - it is a
 * copy of the game with no shipped worlds in it. The list is refused whole
 * where it is there and malformed, and that is worth saying once, because it is
 * a fault in the repository rather than in anything the person did.
 */
export async function readStarterWorlds(view) {
    const index = starterWorldsIndex(view.starterFolder);
    let read = { ok: true, worlds: [], problems: [] };
    try {
        const response = await fetch(index, { cache: 'no-cache' });
        if (response.ok) read = readWorldsIndex(await response.text(), { formats: view.formats, suffix: view.suffix });
    } catch {
        read = { ok: true, worlds: [], problems: [] };
    }

    if (!read.ok) console.warn(`${index}: ${read.problems[0]}`);
    view.starters = read.worlds;
    setStarterWorlds(view.builder, view.starters);
    view.syncOverlays();
    return view.starters;
}

/**
 * A shipped world fetched and read, in the shape a chosen file is read in -
 * `{ name, loaded }` or `{ name, refused }` with why - so everything after this
 * point is the path a file somebody chose already takes.
 *
 * A shipped world is read through `readEnvironmentDocument` like any other:
 * being in the repository is not a reason to trust it, and a world this version
 * would refuse should be refused in front of the person rather than half opened.
 */
export async function fetchStarterWorld(view, world) {
    const name = world?.name ?? '';
    const path = starterWorldPath(world, view.starterFolder);
    if (path == null) return { name, refused: 'the list names no file for it' };

    let text;
    try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (!response.ok) return { name, refused: `the world could not be read (${response.status})` };
        text = await response.text();
    } catch (error) {
        return { name, refused: error?.message ?? 'the world could not be read' };
    }

    const read = loadedWorldOf(text, { formats: view.formats });
    return read.loaded ? { name, loaded: read.loaded } : { name, refused: read.problems[0] };
}

/** A shipped world chosen from a game's own list of them. */
export async function loadStarter(view, row) {
    const world = starterWorld(view.starters, starterRowWorld(row));
    if (world == null) return null;
    return fetchStarterWorld(view, world);
}

// --- The file dialogues -------------------------------------------------------

/**
 * A file chosen in the dialogue, read: `{ loaded }` for a world, `{ refused }`
 * with why for anything else, or null for a dialogue closed with nothing in it.
 */
export async function chooseEnvironmentFile(view) {
    const picked = await pickEnvironmentFile(view.elements.environmentFileInput);
    if (!picked) return null;
    if (picked.tooLarge) return { name: picked.name, refused: 'the file is larger than an environment file may be' };
    if (picked.text == null) return { name: picked.name, refused: 'the file could not be read' };
    const read = loadedWorldOf(picked.text, { formats: view.formats });
    return read.loaded ? { name: picked.name, loaded: read.loaded } : { name: picked.name, refused: read.problems[0] };
}

/** A world written to a file under its name, as the browser offers: `{ saved, name }`, `{ cancelled }` or `{ error }`. */
export function writeEnvironment(view, world, name) {
    const document = environmentDocument(world, { name, library: view.assets, format: view.formatName });
    return saveEnvironmentText(
        environmentFileName(document.name, { suffix: view.suffix }),
        environmentText(document),
        { description: view.description }
    );
}

/** What a save came to, as the line that says so, and whether it is a refusal. */
export function saveOutcome(saved) {
    if (saved.saved) return { text: `saved ${saved.name}`, refused: false };
    if (saved.cancelled) return { text: 'not saved', refused: false };
    return { text: `could not save: ${saved.error?.message ?? 'the browser refused the file'}`, refused: true };
}

/** SAVE ENVIRONMENT on the builder's dock: what the canvas holds, under the name on the panel. */
export async function saveEnvironmentFromBuilder(view) {
    const world = sessionWorld(view.builder);
    if (!world) return;
    const name = cleanName(saveName(view.builder)) || defaultEnvironmentName(world.environment);
    const outcome = saveOutcome(await writeEnvironment(view, world, name));
    setFileStatus(view.builder, outcome.text, { refused: outcome.refused });
    view.emit('saved', { reason: 'file', world, name, refused: outcome.refused });
    view.syncOverlays();
}

/**
 * LOAD ENVIRONMENT on the builder's dock: with something built on the canvas,
 * `REPLACE THE BUILT WORLD` first, whose `YES` goes on to the file; with
 * nothing, the file at once.
 */
export function loadEnvironmentFromBuilder(view) {
    const asked = requestLoad(view.builder);
    if (asked?.confirm) view.confirmOpened();
    else if (asked?.load) view.loadIntoCanvas();
    view.syncOverlays();
}

/**
 * LOAD STARTER on the builder's dock: the shipped world whose card is pressed,
 * opened on the canvas in place of what is there - and asked about first,
 * through the same `REPLACE THE BUILT WORLD` a file is asked about through.
 * Which world the question is about travels with it, so `YES` opens the world
 * that was asked about rather than whatever card is live by the time it is
 * answered.
 */
export function loadStarterFromBuilder(view) {
    const world = chosenStarterWorld(view.builder);
    if (world == null) return;
    const asked = requestLoad(view.builder, world.id);
    if (asked?.confirm) view.confirmOpened();
    else if (asked?.load) view.loadIntoCanvas(world.id);
    view.syncOverlays();
}

/**
 * The file chosen and read into the canvas in place of what was there, kept as
 * the world the browser holds, and the ground drawn from it - or refused with
 * why, the canvas as it was.
 */
export async function loadIntoCanvas(view, starter = null) {
    const world = starter == null ? null : starterWorld(view.starters, starter);
    const chosen = world == null ? await chooseEnvironmentFile(view) : await fetchStarterWorld(view, world);
    if (!chosen || !buildModeDrawing(view.builder)) return;
    if (chosen.refused) {
        setFileStatus(view.builder, `could not load ${chosen.name}: ${chosen.refused}`, { refused: true });
        view.syncOverlays();
        return;
    }
    const assetsRefused = await adoptAssets(view, chosen.loaded.world.assets);
    if (assetsRefused) {
        setFileStatus(view.builder, `could not load ${chosen.name}: ${assetsRefused}`, { refused: true });
        view.syncOverlays();
        return;
    }
    assetsChanged(view);
    if (!loadCanvas(view.builder, chosen.loaded.world, chosen.loaded.name)) return;
    const kept = adoptLoadedWorld(view, chosen.loaded);
    view.draftHolder = null;
    showCanvas(view, chosen.loaded.base);
    setFileStatus(view.builder, `loaded ${chosen.loaded.name}${kept ? '' : ' - too large to keep after a reload'}`);
    view.syncOverlays();
}

/** The world a file brought made the one the browser holds. True when it was kept. */
export function adoptLoadedWorld(view, loaded) {
    view.loadedWorld = loaded;
    return writeLoadedWorld(view.storage, loaded.text, view.loadedWorldKey);
}
