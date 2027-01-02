/**
 * A standing-in page - enough of a document for the view layer to draw itself
 * into, with no browser to draw it in.
 *
 * The host this package was lifted out of has two of these, one in its list
 * renderer's own test and one in its dock renderer's, each with only what that
 * renderer asks for. They are one here, because the view layer is nineteen
 * modules rather than two and they all draw into the same kind of element, and
 * because a surface that starts asking for something new should fail in one
 * place rather than grow a third stub.
 *
 * What it is **not** is a browser. It remembers what was set on an element and
 * reports it back; it lays nothing out, cascades nothing and raises nothing of
 * its own. Everything that needs a real one - what a rule actually does to a
 * box, what a pointer event actually carries, whether a canvas draws - is the
 * headless browser's, which `tools/view-check.mjs` drives.
 */

/** A box a laid-out element reports, for the one thing a click reads off the page. */
export function box({ left = 0, top = 0, width = 100, height = 20 } = {}) {
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
}

/**
 * One element. Its children are both `children` and what `append`,
 * `appendChild` and `replaceChildren` wrote, so a surface that uses any of the
 * three is read the same way.
 */
export function element(tag = 'div') {
    const classes = new Set();
    const self = {
        tag,
        id: '',
        dataset: {},
        children: [],
        attributes: new Map(),
        style: {},
        listeners: new Map(),
        classes,
        textContent: '',
        parent: null,
        type: '',
        hidden: false,
        src: '',
        alt: '',
        draggable: true,
        tabIndex: 0,
        value: '',
        title: '',
        rel: '',
        href: '',
        width: 0,
        height: 0,
        clientWidth: 640,
        clientHeight: 400,
        offsetWidth: 100,
        offsetHeight: 20,
        /**
         * Where this element's own top sits inside its offset parent. A flex row
         * the sheet has wrapped is read off nothing else - the items' tops are
         * what say there is more than one line - so a case that wraps a row sets
         * them, and everything laid out on one line reads the 0 a single row has.
         */
        offsetTop: 0,
        /** A box this element has been laid out at, and `undefined` while it has none. */
        box: null,

        /**
         * The first and last of the children, which a browser gives as elements
         * because a text node is not one. Every child here is an element, so
         * they are the ends of `children` - and they are the ends `syncFlyout`
         * reads the focus and the wrap off.
         */
        get firstElementChild() { return this.children[0] ?? null; },
        get lastElementChild() { return this.children[this.children.length - 1] ?? null; },

        get className() { return [...classes].join(' '); },
        set className(value) {
            classes.clear();
            for (const name of String(value).split(/\s+/).filter(Boolean)) classes.add(name);
        },
        classList: {
            add: (name) => classes.add(name),
            remove: (name) => classes.delete(name),
            contains: (name) => classes.has(name),
            toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); }
        },

        setAttribute(name, value) {
            this.attributes.set(name, String(value));
            // The browser mirrors a `data-` attribute onto `dataset`, and the
            // few attributes below onto a property of their own. A surface that
            // writes one and reads the other is reading the real page, so the
            // stub mirrors them too.
            if (name.startsWith('data-')) {
                this.dataset[name.slice(5).replace(/-([a-z])/g, (whole, letter) => letter.toUpperCase())] = String(value);
            }
            if (['type', 'src', 'alt', 'href', 'rel', 'title', 'value'].includes(name)) this[name] = String(value);
        },
        getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; },
        removeAttribute(name) { this.attributes.delete(name); },
        hasAttribute(name) { return this.attributes.has(name); },

        append(...kids) {
            for (const kid of kids) { kid.parent = this; this.children.push(kid); }
        },
        appendChild(kid) { kid.parent = this; this.children.push(kid); return kid; },
        replaceChildren(...kids) {
            for (const kid of this.children) kid.parent = null;
            this.children = [];
            this.append(...kids);
        },
        remove() {
            const at = this.parent?.children.indexOf(this) ?? -1;
            if (at >= 0) this.parent.children.splice(at, 1);
            this.parent = null;
        },
        contains(other) {
            if (other === this) return true;
            return this.children.some((kid) => kid.contains?.(other));
        },

        addEventListener(type, handler) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(handler);
        },
        removeEventListener(type, handler) {
            const held = this.listeners.get(type) ?? [];
            const at = held.indexOf(handler);
            if (at >= 0) held.splice(at, 1);
        },
        /**
         * Raises an event by hand, which is the only way one happens here. The
         * event itself is handed over rather than a copy of it, so a case can
         * read back what a handler did to it - `preventDefault` above all.
         */
        fire(type, event = {}) {
            if (event.target === undefined) event.target = this;
            for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
            return event;
        },
        /** How many listeners of a kind are held, which is what a dispose is read by. */
        listening(type) { return (this.listeners.get(type) ?? []).length; },

        /**
         * The focus, which the page tracks as a browser does: the element is
         * marked, and the document is told, so `document.activeElement` answers
         * what was focused last. A menu that moves the focus between its items
         * and gives it back to the tile it opened from is read off nothing else.
         */
        focus() {
            self.focused = true;
            if (globalThis.document) globalThis.document.activeElement = self;
        },
        blur() {
            self.focused = false;
            if (globalThis.document?.activeElement === self) globalThis.document.activeElement = null;
        },
        scrollIntoView() { self.seen = true; },
        getBoundingClientRect() { return this.box ?? undefined; },
        setCustomValidity(text) { this.validity = text; },
        reportValidity() { this.reported = true; },
        getContext() { return context(); },

        /** Every element under this one, this one included, depth first. */
        all() {
            return [self, ...this.children.flatMap((kid) => kid.all?.() ?? [kid])];
        },
        /** The one element under this with an id, or null. */
        byId(id) { return this.all().find((kid) => kid.id === id) ?? null; },

        querySelectorAll(selector) {
            return this.all().filter((kid) => kid !== self && matches(kid, selector));
        },
        querySelector(selector) {
            return this.querySelectorAll(selector)[0] ?? null;
        },
        /** The nearest element at or above this one the selector matches. */
        closest(selector) {
            let at = self;
            while (at) {
                if (matches(at, selector)) return at;
                at = at.parent;
            }
            return null;
        }
    };
    return self;
}

/**
 * Enough of a selector for the ones the view layer asks for: an id, a class, a
 * tag, and an attribute test - alone or one after another.
 */
function matches(node, selector) {
    for (const part of String(selector).trim().split(/\s+/).pop().match(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|^[a-z]+/gi) ?? []) {
        if (part.startsWith('#')) {
            if (node.id !== part.slice(1)) return false;
        } else if (part.startsWith('.')) {
            if (!node.classes?.has(part.slice(1))) return false;
        } else if (part.startsWith('[')) {
            const found = part.match(/\[([\w-]+)(?:="([^"]*)")?\]/);
            if (!found) return false;
            const name = found[1].startsWith('data-')
                ? found[1].slice(5).replace(/-([a-z])/g, (whole, letter) => letter.toUpperCase())
                : null;
            const value = name ? node.dataset?.[name] : node.getAttribute?.(found[1]);
            if (value == null) return false;
            if (found[2] !== undefined && value !== found[2]) return false;
        } else if (node.tag !== part) {
            return false;
        }
    }
    return true;
}

/** A 2D context that remembers what it was asked to draw and nothing else. */
export function context() {
    const drawn = [];
    return {
        drawn,
        setTransform(...args) { drawn.push(['setTransform', ...args]); },
        clearRect(...args) { drawn.push(['clearRect', ...args]); },
        beginPath() { drawn.push(['beginPath']); },
        moveTo(...args) { drawn.push(['moveTo', ...args]); },
        lineTo(...args) { drawn.push(['lineTo', ...args]); },
        closePath() { drawn.push(['closePath']); },
        stroke() { drawn.push(['stroke']); },
        fill() { drawn.push(['fill']); },
        arc(...args) { drawn.push(['arc', ...args]); },
        rect(...args) { drawn.push(['rect', ...args]); },
        save() { drawn.push(['save']); },
        restore() { drawn.push(['restore']); },
        setLineDash() {},
        strokeStyle: '', fillStyle: '', lineWidth: 1, globalAlpha: 1
    };
}

/**
 * A page: a document with a body and a head, and the window's own few readings
 * the surfaces take. Hands back what to put back.
 */
export function page() {
    // The window the builder listens on, which in a browser is `globalThis`
    // itself. Handed over as the mount's own `win`, so a game that mounts in a
    // frame of its own - and a case with no browser at all - says which.
    const win = {
        listeners: new Map(),
        devicePixelRatio: 1,
        innerWidth: 1280,
        innerHeight: 800,
        addEventListener(type, handler) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(handler);
        },
        removeEventListener(type, handler) {
            const held = this.listeners.get(type) ?? [];
            const at = held.indexOf(handler);
            if (at >= 0) held.splice(at, 1);
        },
        listening(type) { return (this.listeners.get(type) ?? []).length; },
        fire(type, event = {}) {
            for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
            return event;
        }
    };

    const body = element('body');
    const head = element('head');
    const root = element('html');
    root.style = { properties: {}, setProperty(name, value) { this.properties[name] = value; } };

    const document = {
        body,
        head,
        documentElement: root,
        activeElement: null,
        listeners: new Map(),
        createElement: (tag) => element(tag),
        addEventListener(type, handler) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(handler);
        },
        removeEventListener(type, handler) {
            const held = this.listeners.get(type) ?? [];
            const at = held.indexOf(handler);
            if (at >= 0) held.splice(at, 1);
        },
        listening(type) { return (this.listeners.get(type) ?? []).length; },
        fire(type, event = {}) {
            for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
            return event;
        },
        querySelectorAll: (selector) => body.querySelectorAll(selector).concat(head.querySelectorAll(selector)),
        querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; },
        // What is under a point, which only a browser really knows. Empty until
        // a case stands something there: `atPoint` is the stack the next reading
        // answers with, so a case that never sets one reads a press as landing
        // on nothing, which is every press but the one the wrap puts over the
        // wedge.
        atPoint: [],
        elementsFromPoint() { return this.atPoint; }
    };

    return { document, body, head, root, win };
}

/**
 * `document`, `CSS` and the window's own readings in force while a body runs,
 * put back afterwards however the body ends.
 */
export function withPage(body) {
    const shim = page();
    const held = hold();
    stand(shim);
    try {
        return body(shim);
    } finally {
        put(held);
    }
}

/** The globals the surfaces read while a page is standing in. */
const GLOBALS = ['document', 'CSS', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'HTMLInputElement'];

/** What each of them was, so it can be put back however the body ends. */
function hold() {
    const held = {};
    for (const name of GLOBALS) held[name] = { had: Object.hasOwn(globalThis, name), was: globalThis[name] };
    return held;
}

function stand(shim) {
    globalThis.document = shim.document;
    globalThis.CSS = { escape: (value) => String(value).replace(/["\\]/g, (ch) => '\\' + ch) };
    globalThis.devicePixelRatio = 1;
    globalThis.innerWidth = 1280;
    globalThis.innerHeight = 800;
    globalThis.HTMLInputElement = class HTMLInputElement {};
}

function put(held) {
    for (const [name, { had, was }] of Object.entries(held)) {
        if (had) globalThis[name] = was;
        else delete globalThis[name];
    }
}

/**
 * The same, for a body that answers a promise: the globals stay in force until
 * it settles rather than until it is called.
 */
export async function withPageAsync(body) {
    const shim = page();
    const held = hold();
    stand(shim);
    try {
        return await body(shim);
    } finally {
        put(held);
    }
}
