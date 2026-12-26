/**
 * The field vocabulary every panel that edits declared ranges is drawn in: what
 * kind a field is when it is chosen rather than stepped, the marks a stepped
 * reading sits between, how far a gradient end may be drawn from the colour
 * it was laid down in, and what a row of a *declared* screen is - a row whose
 * settings are written out as a list rather than read off a range.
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
 *
 * ## The two kinds of row, which are not the two kinds of field
 *
 * A **range** is declared by the element registry and drawn by
 * `js/properties-panel.js`: bounds, a default, and a step read off the bounds.
 * An **option** is declared by a screen and drawn from the seven readings at
 * the foot of this file: a list of settings each with its own label, or a span
 * of numbers with a step named outright. The builder's own settings are
 * options, and nothing a world file carries is.
 *
 * Both were the host's, and the second was the larger half of cut 1: a screen
 * of the builder's own read its list, its labels and its stepping off a flight
 * simulator's settings panel. What came across is the seven readings and
 * nothing of the screen they were read on.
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

/**
 * What a row of a declared screen is: a value stepped along its own settings,
 * a box that is simply on or off, and the way out at the foot of the list.
 *
 * They are the row's `kind`, which is what the layer that draws a list reads
 * it off to know what to put on the screen - as against `CHOICE_FIELD` and
 * `TOGGLE_FIELD` above, which are what a *range* declares itself as. A screen
 * declares an option; an element declares a range; a row is drawn from either.
 */
export const OPTION_ENTRY = 'option';
export const TOGGLE_ENTRY = 'toggle';
export const BACK_ENTRY = 'back';

/**
 * A row that does something rather than holding a value: the picker's `START`,
 * the settings' `RESET TO DEFAULTS`.
 *
 * It is here because two of the builder's own screens declared it separately,
 * under one name and with one value, and each published it. Two declarations of
 * one word is a word that can be changed in one place and not the other; worse,
 * both being published meant the builder's entry would have carried neither,
 * since a name two modules declare is dropped from a star re-export in silence.
 * The port is what found it: nothing in a simulator imports its own builder's
 * entry, so nothing there could.
 */
export const ACTION_ENTRY = 'action';

/**
 * How a box reads in a list: the box itself, so what it is set to is legible
 * without the row having to be under the cursor.
 */
export const TOGGLE_ON_MARK = '[X]';
export const TOGGLE_OFF_MARK = '[ ]';

/** The option answering to an id, or null for an id the screen has no option by. */
export function screenOption(id, options = []) {
    return (options ?? []).find(option => option.id === id) ?? null;
}

/**
 * True for an option stepped along a span of numbers rather than a list of
 * settings. A list declares `values`; a span declares `min`, `max` and `step`.
 */
export function isSpanOption(option) {
    return option != null && !option.values;
}

/**
 * True when the value is one the option can be left on: one of its listed
 * settings, or a number inside its span and on one of its steps. A reading
 * between two steps is refused rather than snapped to the nearest, because a
 * value the screen never offered is a value from somewhere else - which is
 * what makes this the one check a stored preference is read back through.
 */
export function isOptionValue(id, value, options = []) {
    const option = screenOption(id, options);
    if (!option) return false;
    if (!isSpanOption(option)) return option.values.some(entry => entry.value === value);

    return Number.isFinite(value)
        && value >= option.min
        && value <= option.max
        && Number.isInteger((value - option.min) / option.step);
}

/**
 * What is written beside an option, for the value it is currently on.
 *
 * A listed setting reads as its own label. A number reads as itself, zero
 * filled to the width the option asks for, signed where a `+` carries meaning,
 * and followed by the option's units exactly as they are declared - spacing
 * included, so a reading is punctuated where it should be.
 */
export function optionValueLabel(id, value, options = []) {
    const option = screenOption(id, options);
    if (!option) return '';
    if (!isSpanOption(option)) {
        return option.values.find(entry => entry.value === value)?.label ?? '';
    }
    if (!Number.isFinite(value)) return '';

    const digits = String(Math.abs(value)).padStart(option.pad ?? 0, '0');
    const sign   = value < 0 ? '-' : (option.signed && value > 0 ? '+' : '');
    return `${sign}${digits}${option.unit ?? ''}`;
}

/**
 * The next value along from the one given.
 *
 * A list wraps round both ends, so an option chosen from one has no dead stop
 * at either, and a value the option has never held starts the walk from its
 * first setting rather than refusing to move. A span stops at its ends
 * instead, because the ends of a span mean something a list's do not: past the
 * fastest a view can be moved is not the slowest.
 */
export function cycleOptionValue(id, value, step = 1, options = []) {
    const option = screenOption(id, options);
    if (!option) return value;

    if (isSpanOption(option)) {
        const from = isOptionValue(id, value, options) ? value : option.default;
        return Math.min(Math.max(from + step * option.step, option.min), option.max);
    }

    const values = option.values;
    const at = values.findIndex(entry => entry.value === value);
    const index = at < 0 ? 0 : (((at + step) % values.length) + values.length) % values.length;
    return values[index].value;
}

/**
 * How a row reads in the list: a box as the box it is, an option as its label
 * and the setting it is on between the marks that say it is stepped rather
 * than chosen, and anything else as its label alone.
 *
 * A row being typed into is not being stepped, so the marks that say it is
 * come off for as long as the typing is in hand. What sits between them is
 * the caret or the range the last press was refused against, and either of
 * those inside a pair of step marks reads as a value the row is on.
 */
export function optionEntryText(entry) {
    if (entry.kind === TOGGLE_ENTRY) {
        return `${entry.value ? TOGGLE_ON_MARK : TOGGLE_OFF_MARK} ${entry.label}`;
    }
    if (entry.kind !== OPTION_ENTRY) return entry.label;

    if (entry.typing) return `${entry.label}  ${entry.valueLabel}`;
    return `${entry.label}  ${OPTION_LEFT_MARK} ${entry.valueLabel} ${OPTION_RIGHT_MARK}`;
}
