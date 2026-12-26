/**
 * What is written on a key.
 *
 * One reading, `keyLabel`, and the table it reads out of. It is here because
 * the builder's own settings draw a row per tool saying which key chooses it,
 * and a row that named a key by its code - `BracketLeft` over `[` - is a row
 * nobody can act on.
 *
 * This was the host's. `js/builder-settings.js` read it off a flight
 * simulator's key bindings, which is the second of the two cuts
 * `docs/boundary.md` names: the builder's settings reached out of the package
 * for one function and brought a whole binding screen's worth of a game with
 * it. Cut here, by the package declaring the one reading it wanted.
 *
 * It is in the support layer because it is a word rather than a behaviour:
 * nothing here reads an event, holds a binding or decides what a press does.
 * The keys the builder answers to are `js/build-tools.js`'s and
 * `js/build-camera.js`'s; this only says how one of them reads in a list.
 *
 * A host supplies nothing. A game with bindings of its own draws its own rows
 * with its own labels, and this is what the builder's rows are drawn with, so
 * the two never disagree about what the builder's keys are called.
 */

/**
 * What is written on a key, where the code is not simply the letter on it.
 *
 * The two sides of a modifier read as one key, because that is what a keyboard
 * shows, and somebody who held the left Shift does not want a row saying so.
 *
 * The four arrows are the arrow characters themselves, U+2191 and the three
 * after it, written here rather than as escapes so a reader of this file sees
 * what the row is drawn with. The file is UTF-8, as every file in this package
 * is.
 */
export const KEY_LABELS = Object.freeze({
    ArrowUp:      '↑',
    ArrowDown:    '↓',
    ArrowLeft:    '←',
    ArrowRight:   '→',
    ShiftLeft:    'Shift',
    ShiftRight:   'Shift',
    ControlLeft:  'Ctrl',
    ControlRight: 'Ctrl',
    AltLeft:      'Alt',
    AltRight:     'Alt',
    MetaLeft:     'Meta',
    MetaRight:    'Meta',
    Space:        'Space',
    Escape:       'Esc',
    Enter:        'Enter',
    NumpadEnter:  'Num Enter',
    CapsLock:     'Caps',
    Backquote:    '`',
    Minus:        '-',
    Equal:        '=',
    BracketLeft:  '[',
    BracketRight: ']',
    Backslash:    '\\',
    Semicolon:    ';',
    Quote:        '\'',
    Comma:        ',',
    Period:       '.',
    Slash:        '/'
});

/**
 * What is written on the key a code names.
 *
 * `KeyW` is the W key and `Digit4` is the 4 key, which is most of the keyboard
 * and is read off the code rather than listed. A numpad key is named for the
 * pad it is on, because the pad has a second 4 on it. Anything this does not
 * know is shown as the code itself: a row naming a key nobody can place is
 * worse than one naming it awkwardly, and both are better than a blank row.
 */
export function keyLabel(code) {
    if (typeof code !== 'string' || code.length === 0) return '';
    if (code in KEY_LABELS) return KEY_LABELS[code];
    if (/^Key[A-Z]$/.test(code))   return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^Numpad.+$/.test(code))   return `Num ${code.slice(6)}`;
    return code;
}
