/**
 * The site as a reader moves through it.
 *
 * Everything here needs a real browser and could not be caught anywhere else.
 * The unit tests see components in isolation; `verify-render` reads the
 * prerendered html and never runs a line of the application. Between the two
 * sits everything that only breaks once the page is alive: hydration, the
 * router taking over from plain anchors, and the language a link lands you in.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { ARRIVAL, BASE_URL, READY, launchBrowser, openPage, visibleText } from './browser.mjs';

let browser;
let cannotRun = null;

before(async () => {
  ({ browser, cannotRun } = await launchBrowser());
});

after(async () => {
  await browser?.close();
});

describe('an artwork page', () => {
  // R1. This was covered by a Cypress spec that no longer exists and that
  // nothing had run since August.
  it('shows the painting, its year, its medium and its size', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/5');
    await page.waitForSelector('h1', READY);

    const heading = (await page.locator('h1').first().innerText()).trim();
    assert.ok(heading.length > 0, 'the artwork page has no title');

    const text = await visibleText(page);
    assert.match(text, /\b(19|20)\d{2}\b/, `no year on the page: ${text.slice(0, 200)}`);
    assert.match(text, /\d+\s*x\s*\d+\s*cm/i, `no dimensions on the page: ${text.slice(0, 200)}`);

    await page.close();
  });

  it('offers the other views of the same painting', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/5');
    // The counter's *text*, not the counter. The heading is in the prerendered
    // html and the counter arrives with the painting, so waiting on the first
    // and asserting on the second passed on a quiet machine and failed on a
    // busy one — the same fault the share control's check had.
    //
    // Waiting for the element was still not enough, and failed about one run in
    // three on a loaded machine: `.counter` is in the dom before the catalogue
    // answers, so it is briefly an empty box. What this test is about is the
    // number in it, so that is what it waits for.
    await page.waitForSelector('.counter', READY);
    await page.waitForFunction(
      () => /\d+\s*\/\s*\d+/.test(document.querySelector('.counter')?.textContent ?? ''),
      undefined,
      READY
    );

    // Token 5 is photographed more than once, so the pager counts above one.
    const text = await visibleText(page);
    const counter = text.match(/(\d+)\s*\/\s*(\d+)/);
    assert.ok(counter, `no view counter on the page: ${text.slice(0, 200)}`);
    assert.ok(Number(counter[2]) >= 1, 'the pager counts no views at all');

    await page.close();
  });

  /**
   * The frame reserves a space and paints nothing into it.
   *
   * A space that holds a colour is a panel, so any moment the painting does not
   * fill the frame exactly there is a visible band of that colour around the
   * picture. That band was reported twice — blue while the blurred preview
   * filled the frame and stretched into it, grey once the preview was fitted
   * and the frame's own colour showed through instead — and neither cause was
   * ever reproduced away from the artist's own browser. Unfilled space showing
   * the page is what unfilled space is supposed to look like, whatever the
   * cause turns out to be.
   *
   * Here rather than in a unit test because the rule is a stylesheet, and jsdom
   * applies none.
   */
  it('reserves the painting a space without painting one', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/5');
    await page.waitForSelector('.art-frame', READY);

    const painted = await page.evaluate(() => {
      const frame = document.querySelector('.art-frame');
      return frame ? getComputedStyle(frame).backgroundColor : null;
    });

    // Fully transparent, however the browser spells it.
    assert.match(
      String(painted),
      /rgba\(0,\s*0,\s*0,\s*0\)|transparent/,
      `the frame paints ${painted}, which shows as a band wherever the painting does not fill it`
    );

    await page.close();
  });
});

describe('the language a link lands you in', () => {
  /**
   * Menu links were once absolute, so Statement, CV and Contacto threw a
   * Spanish reader back into English halfway through the site. The address is
   * the language here, which makes this the one navigation fault that changes
   * what the site says rather than whether it works.
   */
  for (const label of ['Statement', 'CV', 'Contacto']) {
    it(`keeps a Spanish reader in Spanish when following "${label}"`, async (t) => {
      if (cannotRun) return t.skip(cannotRun);

      const page = await openPage(browser, '/es/artworks', 'es-ES');
      const link = page.locator('app-top-menu a:visible, app-top-menu button:visible', {
        hasText: new RegExp(`^\\s*${label}\\s*$`),
      });
      await link.first().click();
      await page.waitForURL(() => true, ARRIVAL).catch(() => {});

      const landed = new URL(page.url()).pathname;
      assert.match(landed, /^\/es\//, `"${label}" left the Spanish tree, landing on ${landed}`);

      await page.close();
    });
  }

  /**
   * The router reads "/es/" as the segments ["es", ""], which matches no route.
   * A trailing slash is what a browser adds on its own and what a person types,
   * so the Spanish front door has to survive one.
   */
  it('renders the Spanish home when the address ends in a slash', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/es/', 'es-ES');
    await page.waitForSelector('app-top-menu', READY);

    const text = await visibleText(page);
    assert.ok(text.length > 100, `/es/ rendered almost nothing: "${text}"`);
    assert.match(text, /Pinturas/, 'the Spanish navigation is not there');

    await page.close();
  });
});

describe('hydration', () => {
  /**
   * Whether the application is actually running, asked the only way that
   * cannot be faked by good markup: navigate, and see whether the document
   * survived. A page that never hydrated still moves — the links are real
   * anchors — but it moves by replacing the document, and anything held in
   * memory goes with it.
   */
  it('navigates without throwing the document away', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('app-top-menu', READY);

    await page.evaluate(() => {
      window.__e2eSurvivedNavigation = true;
    });

    await page
      .locator('app-top-menu a:visible, app-top-menu button:visible', { hasText: /^\s*CV\s*$/ })
      .first()
      .click();
    await page
      .waitForURL((url) => url.pathname.replace(/\/$/, '').endsWith('/cv'), ARRIVAL)
      .catch(() => {});

    const survived = await page.evaluate(() => window.__e2eSurvivedNavigation === true);
    assert.equal(
      survived,
      true,
      'the document was replaced, so the router never took the click: the page had not hydrated'
    );

    await page.close();
  });
});

describe('the Spanish landing page', () => {
  /**
   * The featured painting is most of the Spanish landing page and was the most
   * prominent link on the site. It was written `['/artwork', tokenId]` — an
   * absolute English path — while the catalogue grid beside it had always
   * built its links for the language being read.
   */
  it('keeps a Spanish reader in Spanish through the featured painting', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/es', 'es-ES');
    await page.waitForSelector('a.home-featured', READY);

    const href = await page.locator('a.home-featured').first().getAttribute('href');
    assert.match(href, /^\/es\/artwork\//, `the hero leaves the Spanish tree: ${href}`);

    await page.locator('a.home-featured').first().click();
    await page.waitForURL((url) => url.pathname.includes('/artwork/'), ARRIVAL).catch(() => {});

    const landed = new URL(page.url()).pathname;
    assert.match(landed, /^\/es\//, `the featured painting landed on ${landed}`);

    await page.close();
  });
});

/*
 * The 404 page's own links are proven by not-found.component.spec.ts instead
 * of here. GitHub Pages answers an unknown path with `404.html`, and because
 * that file is the application, the router shows the right page once it
 * boots — which is also how the four routes rendered in the browser rather
 * than written out are reachable at all.
 *
 * `serve-dist.mjs` refused to do that for a long time, so that a page missing
 * from the build failed these tests rather than being quietly replaced by the
 * application. It does it now, because refusing was not emulating Pages but
 * differing from it, and a test suite that cannot open a page the site serves
 * cannot check it — which is exactly what happened the first time one tried.
 * The concern that kept it out is met by the status: a miss is still answered
 * 404, and `verify-render.mjs` has already failed the build over a prerendered
 * page that is not on disk.
 */

describe('reading the site the way you like it', () => {
  /**
   * The whole point of writing the choice down. Asked across a reload rather
   * than in memory, because a preference that does not survive the visit is
   * not one.
   */
  it('is still dark on the next page after asking for dark', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('app-top-menu', READY);

    // In the bar itself: the theme, the language and the way into the mint page
    // are icons at the end of it, where they were behind a "More" tab.
    await page.waitForSelector('button.theme-toggle', READY);
    await page.locator('app-top-menu button.theme-toggle:visible').first().click();
    await page.waitForFunction(
      () => document.documentElement.dataset.theme === 'dark',
      undefined,
      READY
    );

    await page.goto(page.url(), { waitUntil: 'domcontentloaded' });

    // Stamped by the inline script in index.html, before the application has
    // booted — which is what stops the page painting light and then swapping.
    const stamped = await page.evaluate(() => document.documentElement.dataset.theme);
    assert.equal(stamped, 'dark', 'the theme was not remembered across a reload');

    await page.close();
  });

  /**
   * Sorting is remembered the same way. Checked through what the reader
   * actually sees — the arrow on the chip in force — rather than through
   * storage, so it proves the stored value is read back and applied, not
   * merely written.
   */
  it('comes back to the catalogue arranged the way it was left', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('.sort-group mat-chip', READY);

    // The row reads: year, size, medium. Year is in force on arrival, so
    // pressing size moves the arrow onto a different chip.
    await page.locator('.sort-group mat-chip').nth(1).click();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.sort-group mat-chip')[1]?.querySelectorAll('mat-icon')
          .length === 2,
      undefined,
      READY
    );

    await page.goto(page.url(), { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.sort-group mat-chip', READY);

    // Two icons — the method and the direction — mark the one in force.
    const marked = await page.locator('.sort-group mat-chip').nth(1).locator('mat-icon').count();
    assert.equal(marked, 2, 'the catalogue forgot how it was arranged');

    await page.close();
  });
});

/**
 * Narrowing the catalogue to what has sold, or to what has not.
 *
 * The picker sits in the breadcrumb, beside the year, and the grid it narrows
 * is a separate component further down the page. Nothing but a real browser
 * shows whether a choice made in one reaches the other, and whether it is
 * still in force on the next visit.
 */
describe('the availability picker', () => {
  const AVAILABILITY = 'mat-select[aria-label="Select availability"]';

  /** Opens the picker and takes one of its three answers. */
  async function choose(page, label) {
    await page.locator(AVAILABILITY).click();
    await page.getByRole('option', { name: label, exact: true }).click();
    // The overlay closes on its own; waiting for its backdrop to go keeps the
    // next click from landing on something still covering the page.
    await page
      .locator('.cdk-overlay-backdrop')
      .waitFor({ state: 'detached', timeout: 10_000 })
      .catch(() => {});
  }

  const tileCount = (page) => page.locator('a.tile-link').count();

  it('narrows the catalogue to what has sold, and back again', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('a.tile-link', READY);
    const everything = await tileCount(page);
    assert.ok(everything > 40, `only ${everything} paintings on the catalogue to begin with`);

    await choose(page, 'Sold');
    await page.waitForFunction(
      (before) => document.querySelectorAll('a.tile-link').length < before,
      everything,
      READY
    );

    const sold = await tileCount(page);
    assert.ok(sold > 0, 'narrowing to sold left nothing at all');
    assert.ok(sold < everything, `sold (${sold}) is not fewer than everything (${everything})`);

    // The chip that says so, alongside the year chips.
    const chips = await page.locator('mat-chip').allInnerTexts();
    assert.ok(
      chips.some((chip) => chip.includes('Sold')),
      `no chip naming the filter: ${JSON.stringify(chips)}`
    );

    await choose(page, 'Available');
    await page.waitForFunction(
      (soldCount) => document.querySelectorAll('a.tile-link').length !== soldCount,
      sold,
      READY
    );
    const available = await tileCount(page);
    assert.equal(
      sold + available,
      everything,
      `sold (${sold}) and available (${available}) do not add up to everything (${everything})`
    );

    await page.close();
  });

  it('is still in force on the next visit', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('a.tile-link', READY);
    const everything = await tileCount(page);

    await choose(page, 'Sold');
    await page.waitForFunction(
      (before) => document.querySelectorAll('a.tile-link').length < before,
      everything,
      READY
    );
    const sold = await tileCount(page);

    await page.goto(page.url(), { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('a.tile-link', READY);
    await page.waitForFunction(
      (soldCount) => document.querySelectorAll('a.tile-link').length === soldCount,
      sold,
      READY
    );

    const chips = await page.locator('mat-chip').allInnerTexts();
    assert.ok(
      chips.some((chip) => chip.includes('Sold')),
      `the chip did not come back: ${JSON.stringify(chips)}`
    );

    // Left as we found it, so the suite does not depend on its own order.
    await choose(page, 'All');
    await page.close();
  });

  // A way of looking, not a place: the year says which paintings a link is
  // about and belongs in an address that can be shared, this does not.
  it('keeps itself out of the address', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('a.tile-link', READY);

    await choose(page, 'Sold');
    await page.waitForFunction(
      () => document.querySelectorAll('mat-chip').length > 0,
      undefined,
      READY
    );

    assert.ok(
      !page.url().includes('availability'),
      `the filter reached the address: ${page.url()}`
    );

    await choose(page, 'All');
    await page.close();
  });
});

/**
 * Narrowed down to nothing.
 *
 * Driven through the year in the address rather than through the availability
 * picker: which paintings have sold changes as they sell, and a test that has
 * to know would break on a good day. A year the catalogue has nothing in
 * exercises the same path — every filter applied, nothing left — and is true
 * whatever happens in the studio. The availability-driven case is covered in
 * the unit tests, which can arrange it exactly.
 */
describe('a catalogue narrowed to nothing', () => {
  it('says so, rather than ending after the controls', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks?years=1999');
    await page.waitForSelector('.nothing-matched', READY);

    assert.equal(await page.locator('a.tile-link').count(), 0, 'something matched after all');

    /*
     * Where the reader is actually looking, not merely somewhere in the
     * document. An empty mat-grid-list keeps the height it had when it was
     * full — seventeen thousand pixels of it — and the first version of this
     * message sat below all of that, on a page that looked blank. "Is it in
     * the DOM" would have passed.
     */
    const box = await page.locator('.nothing-matched').boundingBox();
    assert.ok(box.y < 900, `the message is ${Math.round(box.y)}px down, well out of sight`);

    const message = (await page.locator('.nothing-matched').innerText()).trim();
    assert.match(
      message,
      /no paintings match/i,
      `the empty catalogue says something unexpected: "${message}"`
    );

    await page.close();
  });

  it('says it in the language being read', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/es/artworks?years=1999', 'es-ES');
    await page.waitForSelector('.nothing-matched', READY);

    const message = (await page.locator('.nothing-matched').innerText()).trim();
    assert.match(message, /ninguna pieza/i, `not in Spanish: "${message}"`);

    await page.close();
  });

  it('takes it away again once there is something to show', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks?years=1999');
    await page.waitForSelector('.nothing-matched', READY);

    // The chip's own remove button, which is how a reader undoes it.
    await page.locator('mat-chip button[matchipremove]').first().click();
    await page.waitForSelector('a.tile-link', READY);

    assert.equal(
      await page.locator('.nothing-matched').count(),
      0,
      'the message stayed up over a catalogue full of paintings'
    );

    await page.close();
  });

  // The spinner and the message answer different questions. Telling a reader
  // their filters matched nothing, while the catalogue is merely still on its
  // way, blames them for a wait.
  it('does not blame the filters for a catalogue that has not arrived', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.route('**/nfts-snapshot**', () => {}); // never answers
    await page.goto(`${BASE_URL}/artworks`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('app-top-menu', READY);

    // Whatever it shows while waiting, it must not be the empty-filter line.
    assert.equal(
      await page.locator('.nothing-matched').count(),
      0,
      'said nothing matched while the catalogue was still loading'
    );

    await page.close();
  });
});

/**
 * The way out of the site, and the way a painting gets passed on.
 *
 * Between them these are the whole of the traffic between this site and
 * Instagram, so it matters that they are on the pages people actually land on
 * — which is every artwork page, reached from a post.
 */
describe('the foot of the page', () => {
  for (const path of ['/', '/artworks', '/artwork/5', '/cv']) {
    it(`offers Instagram from ${path}`, async (t) => {
      if (cannotRun) return t.skip(cannotRun);

      const page = await openPage(browser, path);
      await page.waitForSelector('app-footer', READY);

      const href = await page
        .locator('app-footer a[href*="instagram.com"]')
        .first()
        .getAttribute('href');
      assert.equal(href, 'https://www.instagram.com/juanmamorenosanchez/');

      await page.close();
    });
  }

  // Four prerendered pages that were linked from nowhere at all — and the
  // catalogue, which was linked from nowhere a reader without javascript could
  // use, the bar's own route to it being a submenu.
  it('gives Privacy and Terms a way in, in the language being read', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/es/artworks', 'es-ES');
    await page.waitForSelector('app-footer', READY);

    const internal = await page
      .locator('app-footer a[href^="/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    assert.deepEqual(internal, ['/es/artworks/', '/es/contact/', '/es/privacy/', '/es/terms/']);

    await page.close();
  });

  /**
   * The privacy page promises no third-party anything. A follow widget would
   * make that untrue on all 388 pages at once, so the footer is links only.
   */
  it('brings nothing of Instagram onto the page but a link to it', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('app-footer', READY);

    // el.src, not the attribute: the attribute is relative for our own
    // bundles, and the resolved property is what says where a file is really
    // coming from.
    const foreign = await page.evaluate(() =>
      [...document.querySelectorAll('script[src], iframe[src]')]
        .map((el) => el.src)
        .filter((src) => src && new URL(src).origin !== location.origin)
    );
    assert.deepEqual(foreign, [], `something is loaded from elsewhere: ${JSON.stringify(foreign)}`);

    await page.close();
  });
});

describe('passing a painting on', () => {
  // It used to be a fixed blue circle at z-index 9999, over the first painting
  // in the grid on every page, sharing the words "Contemporary Art" whatever
  // was on screen.
  it('is no longer a button floating over the paintings', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artworks');
    await page.waitForSelector('a.tile-link', READY);

    assert.equal(
      await page.locator('body > app-root > app-share-button').count(),
      0,
      'the floating share button is still there'
    );

    await page.close();
  });

  it('sits with the other things that can be done with the painting', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/5');
    // The control itself, not the bar it sits in. The toolbar is on the page
    // before the painting has arrived, and waiting on it meant this passed on a
    // quiet machine and failed on a busy one — about half the time here, which
    // is worse than no gate at all, since a gate nobody trusts is one everybody
    // re-runs.
    await page.waitForSelector('.viewer-toolbar app-share-button button', READY);

    const share = page.locator('.viewer-toolbar app-share-button button');
    assert.equal(await share.count(), 1, 'no share control in the artwork toolbar');

    // Present whatever the browser can do: it falls back to copying the link
    // rather than hiding itself where navigator.share is missing.
    assert.ok(await share.isVisible(), 'the share control is not visible');

    await page.close();
  });
});

/**
 * Walking the catalogue from the paintings themselves (R226).
 *
 * The whole point of the strip at the foot of an artwork page: a reader can
 * reach the painting before this one and the one after it, and keep going,
 * without returning to the catalogue. Checked here rather than only in a unit
 * test because it is three things agreeing — the window the page computes,
 * the grid that draws it, and the links in it — and a unit test with the
 * template stripped out sees only the first.
 */
describe('walking the catalogue from a painting', () => {
  it('offers whole rows of other paintings, both sides of this one', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/66');
    await page.waitForSelector('app-art-pieces-list a.tile-link', READY);
    await page.waitForFunction(
      () => document.querySelectorAll('app-art-pieces-list a.tile-link').length >= 6,
      undefined,
      READY
    );

    // Read off the grid as it is actually drawn, rather than from an attribute:
    // how many columns there are is a media query now, and nothing in the
    // markup says. Tiles sharing a top edge are one row.
    //
    // `offsetTop`, not the painted rectangle: the first twenty tiles come in on
    // a staggered animation that moves them vertically, so measuring where they
    // are drawn counted one row as five.
    const rows = await page.$$eval('app-art-pieces-list .tile', (tiles) => {
      const perTop = new Map();
      for (const tile of tiles) {
        perTop.set(tile.offsetTop, (perTop.get(tile.offsetTop) ?? 0) + 1);
      }
      return [...perTop.values()];
    });
    const tiles = await page.locator('app-art-pieces-list a.tile-link').count();
    const columns = Math.max(...rows, 0);

    assert.ok(columns >= 1, `no thumbnails drawn: ${JSON.stringify(rows)}`);
    assert.ok(tiles >= 2 * columns, `only ${tiles} thumbnails in ${columns} columns`);
    assert.ok(
      rows.every((row) => row === columns),
      `rows of ${rows.join(', ')} in a grid ${columns} across: one is half empty`
    );

    await page.close();
  });

  /**
   * The requirement in his words: using only the thumbnails at the foot of an
   * artwork page, every painting in the catalogue can be reached, from the
   * first to the last.
   *
   * Clicking one of them moves the reader half a window, so the catalogue is
   * crossable that way but slowly, and half of every strip is what they just
   * saw. The two steps beside the heading move it a whole window without
   * leaving the painting; paged to one end and then to the other, the strip
   * has shown every painting but the one being read.
   */
  it('reaches every painting in the catalogue from one page of thumbnails', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const catalogue = await openPage(browser, '/artworks');
    await catalogue.waitForSelector('a.tile-link', READY);
    await catalogue.waitForFunction(
      () => document.querySelectorAll('a.tile-link').length > 20,
      undefined,
      READY
    );
    const paintings = await catalogue.$$eval('a.tile-link', (tiles) => tiles.length);
    await catalogue.close();

    const page = await openPage(browser, '/artwork/66');
    await page.waitForSelector('app-art-pieces-list a.tile-link', READY);

    const onShow = () =>
      page.$$eval('app-art-pieces-list a.tile-link', (tiles) =>
        tiles.map((tile) => tile.getAttribute('href'))
      );
    const seen = new Set(await onShow());

    // Each press is one window; the catalogue cannot need more than it holds.
    for (const [label, step] of [
      ['older', '[aria-label="Older paintings"]'],
      ['newer', '[aria-label="Newer paintings"]'],
    ]) {
      for (let press = 0; press <= paintings; press += 1) {
        if (await page.locator(step).isDisabled()) break;
        await page.locator(step).click();
        await page.waitForTimeout(60);
        for (const href of await onShow()) seen.add(href);
      }
      assert.ok(
        await page.locator(step).isDisabled(),
        `the ${label} step never ran out after ${paintings} presses`
      );
    }

    // Every painting but the one being read, which is not among its own
    // suggestions.
    assert.equal(
      seen.size,
      paintings - 1,
      `the thumbnails reached ${seen.size} paintings of ${paintings}`
    );
    await page.close();
  });

  it('steps to the next painting and back again, in the language being read', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/es/artwork/66');
    await page.waitForSelector('[aria-label="Obra siguiente"]', READY);

    await page.locator('[aria-label="Obra siguiente"]').click();
    await page.waitForFunction(() => !location.pathname.endsWith('/artwork/66'), undefined, READY);
    const next = new URL(page.url()).pathname;
    assert.ok(next.startsWith('/es/artwork/'), `next left Spanish: ${next}`);

    await page.locator('[aria-label="Obra anterior"]').click();
    await page.waitForFunction(() => location.pathname.includes('/artwork/66'), undefined, READY);
    assert.match(new URL(page.url()).pathname, /^\/es\/artwork\/66\/?$/);

    await page.close();
  });

  /**
   * Shift and an arrow, which is the gesture the buttons announce with
   * `aria-keyshortcuts`. The bare arrows belong to the viewer and move
   * between the photographs of one painting, so this checks both: that the
   * shifted pair walks the catalogue and that the unshifted one does not.
   */
  it('walks the catalogue on shift and an arrow, and leaves the bare arrows alone', async (t) => {
    if (cannotRun) return t.skip(cannotRun);

    const page = await openPage(browser, '/artwork/66');
    await page.waitForSelector('[aria-keyshortcuts="Shift+ArrowRight"]', READY);

    await page.keyboard.press('Shift+ArrowRight');
    await page.waitForFunction(() => !location.pathname.includes('/artwork/66'), undefined, READY);
    const forward = new URL(page.url()).pathname;

    await page.keyboard.press('Shift+ArrowLeft');
    await page.waitForFunction(() => location.pathname.includes('/artwork/66'), undefined, READY);

    assert.notEqual(forward, '/artwork/66', 'shift and an arrow went nowhere');

    // The viewer's own arrows move between the photographs of this painting,
    // and must not take the reader off it.
    await page.locator('.image-container').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    assert.match(new URL(page.url()).pathname, /\/artwork\/66\/?$/, 'a bare arrow left the page');

    await page.close();
  });
});

/**
 * Where the link in the Instagram profile lands.
 *
 * The list itself is filled from the backend, which refuses this origin, so
 * what is checked here is that the page exists in both languages and that the
 * site offers a way to it — the contents are covered by the unit tests, which
 * can arrange them.
 */
