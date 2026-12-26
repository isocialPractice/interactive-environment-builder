/**
 * The field vocabulary every panel that edits declared ranges is drawn in: what
 * kind a field is when it is chosen rather than stepped, the marks a stepped
 * reading sits between, and how far a gradient end may be drawn from the colour
 * it was laid down in.
 *
 * These were the host's. `js/properties-panel.js` read the two marks off its
 * settings screen and the two field kinds off its flight configuration, which
 * is one of the two cycles `docs/boundary.md` names: the file reader reached
 * the editor, the editor reached the panel, and the panel reached out of the
 * package and back in again. Cut here, by the package declaring its own.
 *
 * They are in the support layer because three layers read them and none may
 * import the others: the panel draws rows with them, the file reader holds a
 * shade to its bounds with them, and the layer a host mounts writes them onto
 * the screen. See `docs/boundary.md` for the layers.
 *
 * The two marks are the one thing here a host may have a say in, and
 * `docs/host.md` records it: a game whose own panels are written in different
 * characters should draw the builder's rows in the same ones rather than in two
 * sets. The call that takes them is the mount, which arrives with the layer a
 * host mounts; until then these are the pair every panel is drawn between. The
 * two field kinds and the shade bounds are never a host's: the kinds are the
 * words a world file carries, and a second pair of bounds would be a shade the
 * panel refuses and the file reader takes.
 */

/**
 * A field that is one of a list rather than a value, and one that is simply on
 * or off. Both are chosen rather than stepped, which is what a panel reads them
 * off to know how to draw them.
 *
 * They are the words the element registry declares a range's `kind` with, so
 * they are also the words a world file carries. Changing either would refuse
 * every world already written that holds one.
 */
export const CHOICE_FIELD = 'choice';
export const TOGGLE_FIELD = 'toggle';

/**
 * How a stepped reading reads in a list: the value between the marks that say
 * it is stepped rather than chosen.
 *
 * One pair for every panel the package draws, so the builder is written in one
 * set of characters.
 *
 * The two characters are the single angle quotation marks, U+2039 and U+203A.
 * They are written here as themselves rather than as escapes, so a reader of
 * this file sees the mark the row is drawn with; the file is UTF-8, as every
 * file in this package is.
 */
export const OPTION_LEFT_MARK = '‹';
export const OPTION_RIGHT_MARK = '›';

/**
 * How far either end of a gradient can be moved, as a multiple of the colour
 * the preset laid it down in.
 *
 * A colour is stepped along its own hue rather than around the wheel: the arrow
 * keys lighten and darken an end of a gradient and nothing else. Two keys
 * cannot walk a colour wheel and leave an element recognisable, and the
 * gradient helper exists precisely so no element shifts colour dramatically
 * across the ground it covers - a panel that let one do it with two presses
 * would be undoing the thing it is editing.
 *
 * It is here rather than with the panel that draws it because the file reader
 * holds a saved shade to the same bounds, and the reader is the environment
 * layer, which may not reach the build layer. One pair of bounds, read by both:
 * a shade the panel refuses and the reader takes would be a world that opens
 * holding a colour no press could have reached.
 */
export const SHADE_RANGE = { kind: 'scalar', low: 0.2, high: 2, default: 1 };
