/**
 * Reading `css/builder.css` as rules, so the suite can ask what the sheet
 * declares and which of two rules wins, rather than only whether some text is
 * in the file.
 *
 * The host this package was lifted out of has this reader over its own page and
 * 44 cases built on it - the dock's row arithmetic, the floor the control list
 * keeps, the column a label is given under a finger, the order the coarse block
 * has to stand in. Rehearsing the switch found that the sheet moved here and
 * the reader did not: every one of those cases reads the host's `<style>`
 * block, so the stage that links this sheet broke all 44 at once and the
 * package's own suite held nothing about what the sheet lays out. It held the
 * ids the sheet styles, the custom properties it declares, and nothing else.
 *
 * Three faults the host's own reader had already been mended of, which is why
 * it is ported rather than written again:
 *
 * - a selector was put into a pattern unescaped, so a `.` matched any
 *   character;
 * - a property was matched unanchored, so a `min-width` answered a question
 *   about `width`;
 * - a rule inside an `@media` block could not be reached at all, which is the
 *   one place the label column has to be read from.
 *
 * What is different here: the host's rules are indented eight spaces inside a
 * page and these stand at the left margin of a sheet of their own, so
 * `ruleStarts` reads a rule at the start of a line.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** The sheet as written, which is what every reader below is given by default. */
export const SHEET = readFileSync(new URL('../../css/builder.css', import.meta.url), 'utf8');

/**
 * Every rule in a sheet: the selectors it was written for, what it declares,
 * where it sits, and whether an at-rule is wrapped around it. A rule written
 * for several things at once is read the same as a rule written for one, so
 * grouping two surfaces drawn the same way hides neither from a check that it
 * is drawn that way. The position is what lets a reader ask which of two
 * matching rules wins rather than only whether one exists; the nesting is what
 * stops a rule written for one screen reading as a rule for every screen.
 */
export function styleRules(css = SHEET) {
    // Comments come off first: a rule written under one would otherwise read as
    // a rule whose selector is the note above it.
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    let read = 0;
    let depth = 0;

    return [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule, order) => {
        // A rule's own braces balance, so the braces left over between one rule
        // and the next are the at-rules opening and closing around them.
        for (const character of stripped.slice(read, rule.index)) {
            if (character === '{') depth += 1;
            else if (character === '}') depth -= 1;
        }
        read = rule.index + rule[0].length;

        return {
            selectors: rule[1].split(',').map((selector) => selector.trim()),
            body: rule[2],
            order,
            nested: depth > 0
        };
    });
}

/** The declarations of the first rule an id is a selector of. */
export function styleRule(id, css = SHEET) {
    return styleRules(css).find((rule) => rule.selectors.includes(`#${id}`))?.body ?? null;
}

/** True when some rule written for a selector carries a declaration. */
export function styled(selector, declaration, css = SHEET) {
    return styleRules(css).some((rule) => rule.selectors.includes(selector) && declaration.test(rule.body));
}

/**
 * Every declaration a selector is left with, by property, from the rules
 * written for it at the top level, merged in source order so a later one wins -
 * which is what the cascade does with two rules of one specificity.
 *
 * The host's own reader took the first rule written for a selector, which was
 * right for a sheet where each selector had one. This sheet opens with a reset
 * naming every block, so `#build-dock` is written twice: the reset's `padding:
 * 0` and then the dock's own rule. A reader taking the first would answer every
 * question about the dock out of the reset, and `width` would read as though the
 * dock declared none.
 *
 * A rule inside an at-rule is left out: whether it applies at all is the
 * condition's to say, and `figure` asks for the condition by name.
 */
export function declarations(selector, css = SHEET) {
    const declared = new Map();
    for (const rule of styleRules(css)) {
        if (rule.nested || !rule.selectors.includes(selector)) continue;
        for (const part of rule.body.split(';')) {
            const at = part.indexOf(':');
            if (at === -1) continue;
            const property = part.slice(0, at).trim();
            const value = part.slice(at + 1).trim();
            if (property && value) declared.set(property, value);
        }
    }
    return declared;
}

/** The same, for a sheet read inside one `@media` block, where every rule is that block's. */
function declarationsWithin(selector, css) {
    const declared = new Map();
    for (const rule of styleRules(css)) {
        if (!rule.selectors.includes(selector)) continue;
        for (const part of rule.body.split(';')) {
            const at = part.indexOf(':');
            if (at === -1) continue;
            const property = part.slice(0, at).trim();
            const value = part.slice(at + 1).trim();
            if (property && value) declared.set(property, value);
        }
    }
    return declared;
}

/**
 * A selector's specificity, as the count of ids, of classes and of element
 * names it carries - the three the cascade weighs, in that order. An attribute
 * test and a pseudo-class weigh as a class does and a pseudo-element as an
 * element does, which is enough for a sheet written by hand.
 */
export function specificity(selector) {
    const ids = (selector.match(/#[\w-]+/g) ?? []).length;
    const classes = (selector.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) ?? []).length;
    const elements = (selector.replace(/[#.][\w-]+|\[[^\]]*\]|::?[\w-]+/g, ' ').match(/[a-zA-Z][\w-]*/g) ?? []).length;
    return [ids, classes, elements];
}

/** Below zero when the first selector loses, above when it wins, zero on a tie. */
export const compareSpecificity = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * What a rule body is left declaring for one property: the value of its last
 * declaration of it, and whether that one was marked important. A body naming a
 * property twice is left with the second, the way the cascade leaves it. Null
 * when the body does not name it at all.
 */
export function declaredValue(body, property) {
    const written = [...body.matchAll(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, 'gi'))];
    if (!written.length) return null;
    const value = written.pop()[1].trim();
    return {
        value: value.replace(/\s*!\s*important$/i, '').trim(),
        important: /!\s*important$/i.test(value)
    };
}

/**
 * The body of an `@media` block, as a sheet of its own, so the rules written
 * for one screen are read apart from the rules written for every screen. Read
 * by counting braces rather than by a pattern, because the block holds rules
 * and a rule holds braces.
 */
export function media(condition, css = SHEET) {
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const want = condition.replace(/\s+/g, ' ').trim();

    for (const found of stripped.matchAll(/@media([^{]*)\{/g)) {
        if (found[1].replace(/\s+/g, ' ').trim() !== want) continue;
        let depth = 1;
        let at = found.index + found[0].length;
        const from = at;
        while (at < stripped.length && depth > 0) {
            if (stripped[at] === '{') depth += 1;
            if (stripped[at] === '}') depth -= 1;
            at += 1;
        }
        return stripped.slice(from, at - 1);
    }
    return null;
}

/**
 * One figure the sheet declares, so a case derives a figure rather than
 * repeating a reading of it. `inside` names an `@media` condition, so the rule
 * asked for is the one that condition declares rather than the base rule of the
 * same selector: there are two `.dock-row` rules, and the columns a mouse is
 * given and the columns a finger is given are different answers to one
 * question.
 *
 * With no `inside`, the rule asked for has to be a rule of the sheet itself. A
 * selector only an at-rule declares would otherwise answer out of that at-rule
 * as though every screen got it - `.dock-row > .dock-label` is written once,
 * inside the coarse block - so that question is refused rather than answered
 * quietly.
 */
export function figure(selector, property, { inside = null, css = SHEET } = {}) {
    if (inside != null) {
        const block = media(inside, css);
        assert.ok(block, `css/builder.css should carry an @media ${inside} block`);
        const within = declarationsWithin(selector, block).get(property);
        assert.ok(within, `${selector} should declare ${property} inside ${inside}`);
        return within;
    }

    const written = styleRules(css).filter((rule) => rule.selectors.includes(selector));
    assert.ok(
        written.length > 0 && written.some((rule) => !rule.nested),
        `${selector} is declared inside an at-rule, so the condition has to be named`
    );

    const value = declarations(selector, css).get(property);
    assert.ok(value, `${selector} should declare ${property}`);
    return value;
}

/**
 * The first length a value names: a single value whole, the top of a box
 * shorthand, and the width of a `border`. Never the second - `padding: 12px
 * 8px` is twelve across and eight down, so a reader taking the second answers
 * about the other axis.
 *
 * Read off the front rather than by hunting `px`, because a zero length is
 * written without a unit: `0 12px 8px` names three lengths and two say `px`.
 */
export function firstLength(value) {
    const first = String(value).trim().split(/\s+/)[0] ?? '';
    const found = first.match(/^(-?\d+(?:\.\d+)?)(px)?$/);
    assert.ok(found && (found[2] || Number(found[1]) === 0), `${value} should open with a length in pixels`);
    return Number(found[1]);
}

/**
 * A named side of a box shorthand, expanded the way CSS expands one, so a
 * caller that means the padding across a row says which side rather than
 * counting values. `0 12px 8px` is 0 above, 12 either side and 8 below.
 */
const BOX_SIDES = ['top', 'right', 'bottom', 'left'];
export function boxSide(value, which) {
    const parts = String(value).trim().split(/\s+/);
    const box =
        parts.length === 1
            ? [parts[0], parts[0], parts[0], parts[0]]
            : parts.length === 2
              ? [parts[0], parts[1], parts[0], parts[1]]
              : parts.length === 3
                ? [parts[0], parts[1], parts[2], parts[1]]
                : parts.slice(0, 4);

    const at = BOX_SIDES.indexOf(which);
    assert.ok(at >= 0, `${which} is not a side of a box`);
    return firstLength(box[at]);
}

/**
 * The sheet with its comments blanked and every index kept, for a reader that
 * needs where a rule is written as well as what it says. The sheet's comments
 * quote the rules they explain - the coarse block's own note writes
 * `.dock-pick { min-height: 32px }` inside a sentence about source order - so a
 * search over the sheet as written can answer out of prose.
 */
export const BLANKED = SHEET.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));

/**
 * A selector or a property made literal for a regex. The class has to close
 * after the characters it lists: with the `]` escaped it is one of them, and
 * with it bare the class closes early and every selector goes through
 * unescaped, its dots matching any character.
 */
export const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Where a selector is written as a rule of the sheet, every place it is.
 * Matched at the start of a line - the sheet's own rules stand at the left
 * margin, where the host's stood eight spaces in - and only where the next
 * character ends the selector, so `.dock-pick` is not found inside
 * `.dock-pick:disabled`.
 */
export function ruleStarts(selector, css = BLANKED) {
    const written = new RegExp(`\\n${literal(selector)}(?=[ ,\\n{])`, 'g');
    return [...css.matchAll(written)].map((found) => found.index);
}

/**
 * The value an element carrying a set of classes is left with for one property:
 * the important one if any rule marked it so, and otherwise the last written
 * among those of the highest specificity, which is the order the cascade
 * settles them in. Null when no rule declares it.
 *
 * Which rule wins is a different question from whether a rule exists, and it is
 * the question a colour has to be read by.
 */
export function cascaded(classes, property, css = SHEET) {
    const wanted = new Set(classes);
    const matching = [];

    for (const rule of styleRules(css)) {
        for (const selector of rule.selectors) {
            // Only the rightmost compound says what a rule is written to style;
            // everything left of it is the context it wants that thing in.
            const subject = selector.split(/\s*[>+~]\s*|\s+/).pop();
            const parts = (subject.match(/\.[\w-]+/g) ?? []).map((part) => part.slice(1));
            if (!parts.length || !parts.every((part) => wanted.has(part))) continue;

            // Past that, a rule reaching this element through anything but its
            // own classes cannot be settled from a set of classes alone, so say
            // so rather than answer around it.
            assert.equal(
                selector.replace(/\.[\w-]+/g, '').trim(),
                '',
                `cascaded() cannot weigh "${selector}" against a class set alone: it reaches .${classes.join('.')} through more than its classes`
            );

            matching.push({ rule, selector });
        }
    }

    const declared = matching
        .map((candidate) => ({ ...candidate, declared: declaredValue(candidate.rule.body, property) }))
        .filter((candidate) => candidate.declared);

    for (const candidate of declared) {
        assert.equal(
            candidate.rule.nested,
            false,
            `cascaded() cannot weigh "${candidate.selector}" against a class set alone: it is written inside an at-rule, which decides whether it applies at all`
        );
    }

    const winner = declared
        .sort(
            (a, b) =>
                Number(a.declared.important) - Number(b.declared.important) ||
                compareSpecificity(specificity(a.selector), specificity(b.selector)) ||
                a.rule.order - b.rule.order
        )
        .pop();

    return winner ? winner.declared.value : null;
}
