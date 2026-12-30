// Every name the builder's entry carries that needs no renderer.
//
// `js/index.js` is the entry a host imports; this is that entry less the two
// names which reach the renderer a host supplies - the drawing and the mount.
// The split is the one Phase 14 made between `js/view/mount.js` and
// `js/view/builder.js`, for the same reason and with the same result: `three`
// is an optional peer and no copy is shipped, so a module that reaches it
// cannot be loaded where nothing is installed, and keeping that reach to the
// three lines of `js/index.js` is what lets everything below be imported and
// run by `npm test` on a bare checkout. `test/entry.test.js` holds every name
// here against the modules it comes from, and `test/drawing.test.js` holds the
// entry's own three lines against the two files they name.
//
// It carries the package's version, the name the format is written under
// - which is what a host checks to see that it resolved the package at all -
// the file dialogues a browser opens, the panel - the row builder every panel
// that edits declared ranges is drawn from, the keyboard half of typing a
// figure into one of those rows, and the element editor, which lists the
// elements a world was assembled from and moves their declared ranges - the
// vocabulary a tool's section says what it does in, the tools themselves - the
// palette's table, the regions the lasso draws, Extrude's shapes and stages,
// the sculpt group, and the gumball - and what the pointer does: which
// placement is under it, where on the ground it is pointing, what is drawn over
// the canvas rather than into it, where the view stands, what a copy of a
// placement is, and what going back puts back.
//
// The dialogues are here and not on the runtime entry on purpose. Reading and
// writing the document is the runtime's, and `js/environment-io.js` is the
// view layer: it reaches the browser's own save and open pickers, which a game
// that only reads worlds must not be able to open through the runtime. See
// `docs/boundary.md` for the layers.
//
// This and `js/index.js` are the two modules outside the layers
// `docs/boundary.md` sets out: a host imports the entry, and the entry reaches
// whatever it has to to answer it. The version and the format's own names live
// in `js/support/`, so the runtime entry can carry them without importing
// either.

export { VERSION } from './support/version.js';

// The rows every declared range and every screen of options is drawn from, which
// three layers read and which the port map says the host keeps as a file that
// only passes them on: its own settings screen and its own start fields are
// drawn with the same marks and the same entry kinds. Only three of the
// seventeen were reachable before Phase 20 rehearsed the switch, and those three
// by way of the panels that happened to re-export them.
export * from './support/panel-fields.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
  READABLE_FORMATS,
  readsFormat,
} from './support/format.js';
export {
  ENVIRONMENT_FILE_DESCRIPTION,
  ENVIRONMENT_FILE_TYPES,
  ENVIRONMENT_FILE_ACCEPT,
  environmentFileTypes,
  saveEnvironmentText,
  pickEnvironmentFile,
  pickAssetFile,
} from './environment-io.js';

// The three are re-exported whole, because they are the builder rather than a
// chosen face of it: a host draws the rows, reads the keys and holds the state
// itself, and every name each of them publishes is part of that.
//
// `js/element-editor.js` republishes eighteen of the panel's names under the
// names they always had, which is not a collision: both stars resolve to the
// one binding in `js/properties-panel.js`, so nothing is dropped. A name two of
// them declared of their own would be dropped, in silence, which is what
// `test/entry.test.js` holds against - the same check the runtime entry has.
export * from './properties-panel.js';
export * from './typed-value.js';
export * from './element-editor.js';

// What a tool's section does, as a verb, a kind and a subject. The tools
// themselves arrive later and every one of them declares its sections in these
// words, so it is here from the phase that brought it: a host writing a tool of
// its own - which is what Phase 17 opens - says what its section does in the
// same vocabulary as the builder's own. See `docs/host.md`.
export * from './mode-types.js';

// The tools. The table the palette is drawn from, the chevrons that fold it
// away, and the four tools with a vocabulary of their own: the regions the
// lasso draws, the shapes Extrude lifts and its stages, the sculpt group's
// marks and rows, and the handles a placement is moved, raised, spread and
// turned by.
//
// Whole, for the reason the panel is whole: a host that writes a tool of its
// own - Phase 17 - builds it out of these, and the owner's ask was for "the
// source code, methods, properties, classses, objects" to be what such a tool
// is made of. What answers the pointer and the keys on top of them is the layer
// Phase 14 brings.
export * from './build-tools.js';
export * from './build-palette.js';

// And how a game makes a tool of its own out of them, which is what Phase 17
// opened: one definition checked and frozen, a mount's whole list, and the
// vehicle tile made again from nothing but the names above and below it.
//
// `js/vehicle-tool.js` is here as the proof rather than as a convenience. The
// owner's ask was for a tool like the simulator's own vehicle tile to be
// makeable by a game out of "the source code, methods, properties, classses,
// objects" of this package; if that tile could not be made that way, the public
// parts would be short, and the answer would be to add to them rather than to
// keep a private way round.
export * from './custom-tools.js';
export * from './vehicle-tool.js';
export * from './host-tools.js';

// And the parts a tool of a game's own is **made** of, named one at a time.
//
// The owner's ask of 12-25-26 was that a tool like the simulator's own vehicle
// tile be makeable by a game "using the source code, methods, properties,
// classses, objects, etc." of this package. Most of those parts are already on
// this entry whole - the panel's rows, the typed values, the tools' own tables,
// the lasso's regions, Extrude's shapes, the gumball's arithmetic, the pointer's
// answers and the session itself. These are the ones that were not, because
// they are the environment runtime's: a game that only reads worlds reaches
// them on `/environment`, and a game that writes a tool needs them here too.
//
// Named rather than starred, because the runtime entry and this one both carry
// the version and the format's names: a star would drop one copy of each, in
// silence, which is the failure `test/entry.test.js` was written for. The list
// is `docs/api/index.md`, and a case there holds the two equal - from this phase
// a public name is dropped only with a major version.
export {
    // What a declared range is, which is what a section's `ranges` are written
    // in and what the renderer draws a row from.
    scalar, choice, toggle, color, getElement, isElementId, resolveConfig, ELEMENTS_BY_ID
} from './environment/elements.js';
export {
    // A thing standing on the ground: what a card's recipe becomes, and the
    // bounds a tool holds one inside.
    OBJECT_TYPE, OBJECT_RANGES, placeObject, objectConfig, objectFootprint, keepObjectOnCanvas
} from './objects.js';
export {
    // A group of them, which is what a card places when it puts down more than
    // one thing at once.
    GROUP_TYPE, GROUP_RANGES, placeTemplate, groupConfig, groupReach
} from './templates.js';
export {
    // The catalogue a card may name instead of carrying a recipe of its own.
    prefabById, prefabsIn, PREFAB_CATEGORIES, readRecipe, recipeBounds
} from './prefabs.js';
export {
    // A region of the ground: what the lasso draws, what a footprint is, and
    // the arithmetic a tool does on one.
    isFootprint, footprintBounds, footprintWeight, footprintReach, moveFootprint, combineFootprints
} from './environment/footprints.js';
// The kinds a game registered its players travelling in, and the part of the
// file a tool keeps what it makes in - D2 and D10. Both whole, because both are
// reached through the mount rather than through the runtime: a game hands in its
// registry where it mounts the builder, and reads back what its own tool kept.
// Five of the registry's nineteen names were reachable before Phase 20 rehearsed
// the switch, which is the same fault the panel's rows had - a face of a module
// chosen by whoever wrote the line, where the whole module is what a host needs.
export * from './vehicles.js';
export * from './host-data.js';
export * from './lasso.js';
export * from './extrude.js';
export * from './sculpt-tools.js';
export * from './gumball.js';

// What the pointer does, and what going back puts back.
//
// `js/build-select.js` answers which placement is under a point and whether a
// press was a click; `js/build-picking.js` where on the ground the pointer is
// pointing, which every tool that places or draws asks first;
// `js/build-overlay.js` what is drawn over the canvas rather than written into
// it - the outlines, the gumball, the marquee, a stroke being laid and the snap
// grid; `js/build-camera.js` where the view stands and which press moves it;
// `js/build-clipboard.js` what a copy of a placement is; and
// `js/build-history.js` the stack an undo comes off.
//
// Whole, for the reason the tools are whole. None of them touches the pointer,
// the keyboard or the document: each says what a press *means* and what is to
// be drawn, and the layer that listens and draws is Phase 14's. A host that
// mounts its own handlers, or writes a tool of its own, reads every one of
// these names.
export * from './build-select.js';
export * from './build-picking.js';
export * from './build-overlay.js';
export * from './build-camera.js';
export * from './build-clipboard.js';
export * from './build-history.js';

// The session itself: whether the builder is open, which of its two screens is
// showing, the tool in hand, the edit in hand and what has been committed, the
// two questions asked before work is settled, the selection, the world's own
// entry and conditions, and the lists a game hands in - the kinds its players
// travel in, the models they have loaded and the worlds it ships.
//
// Whole, for the reason the tools are whole: it is the state machine a host
// drives, and the layer that drives it from the pointer and the keyboard is
// Phase 14's. 210 names, and not one of them collides with another module's -
// `test/entry.test.js` is what holds that true as later phases add to it.
export * from './build-mode.js';

// What the person sees, and how a session begins: the dock down the right of a
// canvas, the cards a canvas is chosen from, the builder's own preferences, the
// control reference, and the cursor all four of those screens are walked with.
//
// Whole, for the reason the tools are whole. None of them touches the pointer,
// the keyboard or the document either: the dock says what the panel is pointed
// at and what its rows read, the picker says which cards there are and which is
// chosen, the settings say what a preference is and where it is kept, the help
// list says what a canvas answers to, and the list says what a press does to a
// cursor. What listens and draws is Phase 14's.
//
// `js/starter-worlds.js` is not here: the list of worlds a game ships is the
// environment layer, so it is on the runtime entry, where a game that only
// reads worlds can reach it without pulling the builder in.
export * from './build-list.js';
export * from './build-panel.js';
export * from './build-picker.js';
export * from './builder-settings.js';
export * from './build-help.js';

// Which press moves the view, and what each way of moving it is called: the
// twelve camera controls, the scheme for each 3D program whose presses the
// builder follows, the four styles, and the one question a handler asks of a
// press.
//
// Whole, for the reason the camera is whole. It is a table rather than a
// behaviour - no pointer, no key event and no arithmetic - and a game that
// offers its own menu of navigation reads every row of it. See
// `docs/navigation.md`.
export * from './navigation.js';

// And the builder's second state: the world as built, the tools away, and a
// camera the person moves freely through it.
//
// Whole, for the reason the camera is whole: it is the state, the limits and
// the controls, with no document and no pointer in it. What a game calls is
// `builder.explore` on the handle the mount hands back - enter, leave, toggle,
// which state is current, and the `explored` event - and these are the names
// behind it, for a game that draws explore's controls in a help list of its own
// or reads the limits a world is explored under. See `docs/explore.md`.
export * from './explore.js';

// Every option the mount takes, as a list, and the reading that says which of a
// game's own are not on it. Here as well as on the mount's own entry because
// `./mount` and the package's entry both reach the renderer a game supplies, and
// a game checking the spelling of a list of names should not have to install
// one: the check belongs in that game's own test over the module its options
// are declared in, which is where `docs/migrating-a-host.md` puts it. The mount
// refuses an option it does not take, so this is the same answer read earlier.
export * from './mount-options.js';
