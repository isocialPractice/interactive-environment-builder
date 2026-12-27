/**
 * The documentation site's menu - the one fixed at the left of every page.
 *
 * What can go wrong with a menu is not that it looks wrong: it is that it
 * describes a site that is not there. A page added without a line in
 * `docs/_data/menu.yml` is a page nobody can reach from anywhere but the home
 * page's table; a line naming a page that was renamed is a link to a 404. Both
 * fail here, in the same commit as the change, rather than on the live site a
 * run later.
 *
 * It is a reading of the files rather than a build: Jekyll is what turns them
 * into pages, and whether it accepted the layout is read off the live site by
 * the next turn - see `TODO.md`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const slash = (p) => p.split(sep).join('/');

/**
 * Every Markdown page under `docs/`, as the paths the menu names them by.
 *
 * A folder or file whose name starts with `_` is Jekyll's own - the layout, the
 * includes and this menu itself - and is not a page.
 */
function pagesUnder(folder = 'docs') {
    const found = [];
    for (const entry of readdirSync(join(ROOT, folder)).sort()) {
        if (entry.startsWith('_') || entry.startsWith('.')) continue;
        const path = join(ROOT, folder, entry);
        if (statSync(path).isDirectory()) found.push(...pagesUnder(slash(join(folder, entry))));
        else if (entry.endsWith('.md')) found.push(slash(relative(join(ROOT, 'docs'), path)));
    }
    return found;
}

/**
 * The menu's entries, read out of `docs/_data/menu.yml`.
 *
 * Read with a reader of its own rather than a YAML library, because the file is
 * four shapes of line - a title, a page, a url and a category's `pages` - and a
 * dependency for four shapes of line is a dependency a package with none would
 * be adding to its suite. A line this does not understand fails the first case
 * below rather than being skipped, which is the one thing a hand-written reader
 * has to get right.
 */
function menuEntries() {
    const rows = [];
    let group = null;

    for (const line of read('docs/_data/menu.yml').split('\n')) {
        const text = line.replace(/\s+$/, '');
        if (text === '' || text.trimStart().startsWith('#')) continue;

        const indent = text.length - text.trimStart().length;
        const body = text.trimStart();

        if (body.startsWith('- title:')) {
            const row = { title: body.slice('- title:'.length).trim(), under: indent > 0 ? group : null };
            rows.push(row);
            continue;
        }

        const row = rows.at(-1);
        if (body === 'pages:') { group = row.title; row.group = true; continue; }
        if (body.startsWith('page:')) { row.page = body.slice('page:'.length).trim(); continue; }
        if (body.startsWith('url:')) { row.url = body.slice('url:'.length).trim(); continue; }

        assert.fail(`docs/_data/menu.yml: this reader does not understand "${body}"`);
    }

    return rows;
}

test('every page in docs/ is in the menu, and every entry names a page that is there', () => {
    const entries = menuEntries();
    const listed = entries.filter((entry) => entry.page != null).map((entry) => entry.page);
    const pages = pagesUnder();

    assert.deepEqual([...listed].sort(), [...pages].sort(),
        'a page with no line here is a page nobody can reach from another page');
    assert.equal(new Set(listed).size, listed.length, 'and each is listed once');

    // Every entry says something and goes somewhere, and a category has pages
    // under it rather than a page of its own.
    for (const entry of entries) {
        assert.ok(entry.title.length > 0, 'an entry with no title');
        if (entry.group === true) {
            assert.equal(entry.page ?? entry.url, undefined, `${entry.title} is a category and a page at once`);
            assert.ok(entries.some((row) => row.under === entry.title), `${entry.title} is a category with nothing under it`);
            continue;
        }
        assert.ok(entry.page != null || entry.url != null, `${entry.title} goes nowhere`);
    }
});

test('the demo is in the menu, at the address the site publishes it under', () => {
    const demo = menuEntries().find((entry) => entry.url === '/demo/');
    assert.ok(demo, 'the menu does not reach the demo');
    // And the workflow is what puts it there, read rather than assumed.
    assert.match(read('.github/workflows/pages.yml'), /mkdir -p _site\/demo/);
});

test('the layout keeps what the theme gives a page, and names the menu it draws', () => {
    const layout = read('docs/_layouts/default.html');
    // The three the Primer theme would otherwise have given the page, which a
    // layout of our own replaces: a layout that dropped the SEO tags would be a
    // site with no titles, and one that dropped the sheet would be a site with
    // no styles at all.
    assert.match(layout, /\{% seo %\}/, 'the SEO tags');
    assert.match(layout, /assets\/css\/style\.css/, 'the theme\'s own stylesheet');
    assert.match(layout, /\{% include head-custom\.html %\}/, 'and the favicon link');

    // The menu's own two files, and the list it is drawn from.
    assert.match(layout, /assets\/site-menu\.css/);
    assert.match(layout, /assets\/site-menu\.js/);
    assert.match(layout, /site\.data\.menu/);

    // And the page itself, reachable by keyboard and named for a screen reader.
    assert.match(layout, /class="skip-link" href="#content"/, 'a skip link, first on the page');
    assert.match(layout, /<nav id="site-menu" class="site-menu" aria-label="Site">/);
    assert.match(layout, /<main id="content"/);

    for (const path of ['docs/assets/site-menu.css', 'docs/assets/site-menu.js', 'docs/_includes/site-menu-link.html']) {
        assert.ok(read(path).length > 0, `${path} is empty`);
    }
    // Nothing is loaded from another site: every address the menu writes is the
    // site's own.
    assert.equal(/https?:\/\//.test(read('docs/assets/site-menu.css')), false, 'the menu loads nothing from elsewhere');
});

test('the menu is set to the side, which is where this site\'s pages want it', () => {
    // More than six pages, nested in categories, each long enough that a reader
    // wants its sections listed - which is the side, by the skill's own order.
    assert.match(read('docs/_config.yml'), /^menu_position: side$/m);
    assert.ok(pagesUnder().length > 6, 'and the reason it is the side is still true');
});

test('nothing in docs/ ships in the package', () => {
    // The site is read on the web and never installed, so a game that installs
    // the package gets none of it. `npm pack --dry-run` is what finally says so
    // and Phase 21 reads that list again; what is held here is the manifest it
    // reads, because a folder added to `files` is how `docs/` would get in.
    const files = JSON.parse(read('package.json')).files;
    for (const entry of files) {
        assert.equal(/^docs/.test(entry), false, `${entry} would ship the site`);
    }
    assert.deepEqual(files, [
        'js/',
        'css/',
        'host/',
        'assets/',
        'schemas/',
        'worlds/',
        'port-map.json',
        'LICENSE',
        'README.md',
        'CHANGELOG.md',
    ]);
});

// --- The pictures -----------------------------------------------------------------

/** Every picture a page names, by the page that names it. */
function picturesNamed() {
    const found = [];
    for (const page of ['README.md', ...pagesUnder().map((path) => `docs/${path}`)]) {
        const text = read(page);
        for (const [, alt, src] of text.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)) {
            found.push({ page, alt, src });
        }
        for (const [, src, alt] of text.matchAll(/<img src="([^"]+)"[^>]*?alt="([^"]*)"/g)) {
            found.push({ page, alt, src });
        }
    }
    return found;
}

/**
 * The two marks a page names at the site's root rather than in `docs/`: the
 * workflow copies them up from `assets/`, so the one address works on the site
 * and the same file is not kept twice.
 */
const COPIED_UP = Object.freeze(['logo.svg', 'icon.svg']);

test('every picture a page names is there, and says what it shows', () => {
    for (const { page, alt, src } of picturesNamed()) {
        if (/^https?:/.test(src)) continue;
        const at = COPIED_UP.includes(src) ? `assets/${src}` : page === 'README.md' ? src : `docs/${src}`;
        assert.ok(statSync(join(ROOT, at), { throwIfNoEntry: false }),
            `${page} names ${src}, which is not there`);
        // Alt text that says what the picture shows rather than what it is
        // called: a reader who cannot see it is told the same thing.
        assert.ok(alt.length >= 12, `${page}: ${src} carries no alt text worth reading`);
    }
    // And the step that copies those two up, read rather than assumed.
    assert.match(read('.github/workflows/pages.yml'), /cp assets\/logo\.svg assets\/icon\.svg _site\//);
});

test('every photograph in the docs is one the shot tool took, and is small enough to serve', () => {
    // The record is written by `tools/shots.mjs` and never by hand, so a
    // picture in the folder that is not in it is a picture nobody can take
    // again - which is how a screenshot of a builder that no longer looks like
    // that survives.
    const record = JSON.parse(read('docs/images/index.json'));
    const taken = new Set(record.pictures.map((picture) => picture.file));

    for (const entry of readdirSync(join(ROOT, 'docs/images'))) {
        if (!entry.endsWith('.png')) continue;
        // The social preview is composed from one of the photographs rather
        // than taken, so it is not a scene - see the Findings for Phase 18.
        if (entry === 'social-preview.png') continue;
        assert.ok(taken.has(entry), `docs/images/${entry} is in the folder and not in the record`);
    }

    for (const picture of record.pictures) {
        const at = join(ROOT, 'docs/images', picture.file);
        const found = statSync(at, { throwIfNoEntry: false });
        assert.ok(found, `the record names ${picture.file}, which is not there`);
        assert.ok(found.size <= 400 * 1024, `docs/images/${picture.file} is ${Math.round(found.size / 1024)} KB`);
    }

    // And the social preview itself, at the size a link preview wants it.
    const preview = statSync(join(ROOT, 'docs/images/social-preview.png'), { throwIfNoEntry: false });
    assert.ok(preview, 'the social preview is not there');
    assert.ok(preview.size <= 400 * 1024, 'the social preview is larger than a picture in the documentation may be');
    const bytes = readFileSync(join(ROOT, 'docs/images/social-preview.png'));
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1280, 640],
        'the social preview is 1280 by 640, which is what a link preview asks for');

    // The site's pages name it, so a link to any of them shows it.
    assert.match(read('docs/_includes/head-custom.html'), /og:image/);
});

test('the icon and the favicon are the sizes the graphics rules give', () => {
    const icon = readFileSync(join(ROOT, 'icon.png'));
    assert.deepEqual([icon.readUInt32BE(16), icon.readUInt32BE(20)], [256, 256], 'icon.png is 256 by 256');
    assert.ok(statSync(join(ROOT, 'docs/favicon.ico'), { throwIfNoEntry: false }), 'the favicon is not there');
    // Both are exports of the one source, which is the SVG.
    assert.match(read('assets/icon.svg'), /viewBox="0 0 64 64"/);
    assert.match(read('assets/logo.svg'), /viewBox="0 0 256 64"/);
    // The demo page carries the same mark as its own icon.
    assert.match(read('index.html'), /<link rel="icon" type="image\/svg\+xml" href="assets\/icon\.svg">/);
});
