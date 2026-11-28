// Checks what the build actually produced, page by page.
//
// The site is prerendered, so the html in dist is exactly what a reader and a
// crawler receive — which makes it testable without a browser. Every fault
// below is one that has really happened here: a breadcrumb rendering
// "[object Object]", a translation key leaking into the page as literal text,
// every page claiming the home page as its canonical, a Spanish page carrying
// English navigation. Runs after every build (see the postbuild script), and
// fails the build rather than shipping a broken page.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

// Takes a directory so the checks can be pointed at a fixture and proved to
// fail, rather than being trusted because they happen to pass.
const OUTPUT_DIR = process.argv[2] ?? 'dist/juanmamoreno/browser';
const ORIGIN = 'https://juanmamoreno.com';
const SITE_NAME = 'Juanma Moreno Sánchez';

// Prefixes of translation keys. Seeing one in the rendered text means a key was
// never resolved and the reader is looking at "textsPage.intro".
const KEY_PREFIXES = [
  'seo.',
  'menu.',
  'textsPage.',
  'pressPage.',
  'cv.',
  'statement.',
  'quote.',
  'viewer.',
  'dossier.',
  'error.',
  'traits.',
  'sortMethod.',
  'viewTypes.',
  'critic.',
  'links.',
  'download.',
];

const failures = [];
const fail = (route, message) => failures.push({ route, message });

async function pages(dir, base = dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await pages(path, base)));
    else if (entry.name === 'index.html')
      found.push({ file: path, route: relative(base, dir).split('\\').join('/') });
  }
  return found;
}

const textOf = (html) => {
  const body = html.match(/<app-root[^>]*>([\s\S]*?)<\/app-root>/);
  if (!body) return '';
  return body[1]
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const checked = [];
/** Pages that name another page as the original they are a copy of. */
const pointsElsewhere = [];
for (const { file, route } of await pages(OUTPUT_DIR)) {
  const html = await readFile(file, 'utf8');
  const text = textOf(html);
  const spanish = route === 'es' || route.startsWith('es/');
  const url = route ? `${ORIGIN}/${route}/` : `${ORIGIN}/`;
  checked.push(route);

  // 1. The page says which page it is. Every route once claimed to be the home
  //    page, so this used to insist on the page's own address — but some
  //    paintings were photographed more than once and each photograph has its
  //    own token, so several addresses open one page. Those name the painting's
  //    own address instead of their own, which is what rel=canonical is for.
  //
  //    What is still checked is that the answer is a page that exists, in the
  //    same language, and that it is only an artwork page ever saying it.
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const canonicalRoute = (canonical ?? '').replace(`${ORIGIN}/`, '').replace(/\/$/, '');
  if (!canonical) {
    fail(route, 'no canonical');
  } else if (canonical !== url) {
    if (!/^(es\/)?artwork\/\d+$/.test(route)) {
      fail(route, `canonical is ${canonical}, expected ${url}`);
    } else if (!/^(es\/)?artwork\/\d+$/.test(canonicalRoute)) {
      fail(route, `canonical points outside the catalogue: ${canonical}`);
    } else if (canonicalRoute.startsWith('es/') !== spanish) {
      fail(route, `canonical points at the other language: ${canonical}`);
    } else {
      pointsElsewhere.push([route, canonicalRoute]);
    }
  }

  // 2. A title of its own, not the shell's default.
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  if (!title) fail(route, 'no <title>');
  else if (title === `${SITE_NAME}, artist.`) fail(route, `still has the index.html title`);

  // 3. Both languages declared, pointing at each other.
  const alternates = [...html.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)];
  if (alternates.length !== 3) fail(route, `${alternates.length} hreflang tags, expected 3`);
  const bare = (canonicalRoute || route).replace(/^es\/?/, '');
  const expectedEn = bare ? `${ORIGIN}/${bare}/` : `${ORIGIN}/`;
  const en = alternates.find(([, lang]) => lang === 'en')?.[2];
  if (en && en !== expectedEn) fail(route, `hreflang en points at ${en}, expected ${expectedEn}`);

  // 4. The page declares the language it is actually written in.
  //
  //    index.html says lang="en" and for a long time nothing ever said
  //    otherwise, so every Spanish page served under /es declared English.
  //    Nothing notices that from the inside: the words are right, the hreflang
  //    pair is right, and only a screen reader, a search engine and the
  //    hyphenation rules are told the wrong thing.
  const declared = html.match(/<html[^>]*\slang="([^"]*)"/)?.[1];
  const expectedLang = spanish ? 'es' : 'en';
  if (!declared) fail(route, 'the <html> element declares no language');
  else if (declared !== expectedLang) {
    fail(route, `declares lang="${declared}", but this page is ${expectedLang}`);
  }

  // 5. Objects rendered where a string belonged.
  if (html.includes('[object Object]')) fail(route, 'renders "[object Object]"');

  // 6. Translation keys that never resolved.
  for (const prefix of KEY_PREFIXES) {
    const leaked = text.match(new RegExp(`\\b${prefix.replace('.', '\\.')}[a-zA-Z]+`));
    if (leaked) fail(route, `unresolved translation key in the text: "${leaked[0]}"`);
  }

  // 7. Something actually rendered. A page of chrome and no content is the
  //    shape /artworks had when its data never arrived at build time.
  if (text.length < 120) fail(route, `only ${text.length} characters of text`);

  // 6b. An artwork page has an artwork on it.
  //
  //     A hundred and twenty characters of chrome was not a high enough bar.
  //     Sixty of these pages once shipped with no painting at all — no name, no
  //     image, nothing but the menu and the footer — because each page fetched
  //     the catalogue separately and those sixty requests did not arrive. They
  //     passed every check above: they had a canonical, a title, hreflang and
  //     three hundred characters of navigation. Google found them, could not
  //     tell thirty-four of them apart, and picked its own canonical for one.
  //
  //     So an artwork page is asked for the two things that make it that
  //     artwork's page: the painting's name in the title, and its picture.
  if (/^(es\/)?artwork\/\d+$/.test(route)) {
    if (/^(Artwork|Obra) · /.test(title ?? ''))
      fail(route, "no artwork on it: the title never got the painting's name");
    if (!/property="og:image" content="https?:\/\//.test(html))
      fail(route, 'no artwork on it: no picture is advertised');

    // And the painting itself, in the markup, which it was not: both of the
    // viewer's layers are written by the loader and the blurred preview under
    // them is a runtime binding, so with javascript off every one of these
    // pages was a letterbox with a caption under it. Advertising a picture to
    // a crawler while showing the reader none is the one failure this file
    // could not see, because og:image was all it asked for.
    if (!/<img[^>]+class="[^"]*art-viewer[^"]*"[^>]+src="https?:\/\//.test(html))
      fail(route, 'no artwork on it: the painting is not in the markup');

    // 6c. And the facts a machine reads rather than the ones a person does.
    //
    //     Two of them are in the structured data and nowhere else that
    //     survives a page being turned into plain text: the catalogue the
    //     painting belongs to, without which each page is an unrelated work by
    //     the same person, and whether it has sold, which on the page itself is
    //     a red circle. Both are written by the same call, so what this really
    //     catches is that call not having run on a page it should have.
    const markup = html.match(
      /<script[^>]*id="artwork-structured-data"[^>]*>([\s\S]*?)<\/script>/
    )?.[1];
    if (!markup) fail(route, 'no structured data describing the artwork');
    else {
      let described;
      try {
        described = JSON.parse(markup);
      } catch {
        fail(route, 'the artwork structured data is not valid json');
      }
      if (described && !described.isPartOf)
        fail(route, 'structured data does not say which catalogue the artwork belongs to');
      if (described && !described.offers?.availability)
        fail(route, 'structured data does not say whether the artwork can still be bought');
      // In the page's own language, like its canonical. Every Spanish artwork
      // page once described itself as the English one — the url of the English
      // page, and a trail reading Home > Paintings — because the address was
      // written out without the prefix.
      if (described?.url && spanish !== described.url.includes('/es/'))
        fail(route, `structured data calls this page ${described.url}`);
    }
  }

  // 6d. The page about running this product says nothing it should not.
  //
  //     It is the only page written to be read by somebody outside the work,
  //     and the only one whose subject is how the machinery is built — which
  //     makes it the one page where a useful detail and a dangerous one look
  //     alike. The service's own repository is private and stays unnamed; so do
  //     the addresses behind a guard, the names of credentials, and the cloud
  //     it runs on. This is a check rather than care, because the copy will be
  //     edited later by somebody who has forgotten this paragraph.
  if (/^(es\/)?about-certificates-project$/.test(route)) {
    const said = ` ${text} ${[...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).join(' ')} `;
    const neverHere = [
      'x-cron-hash',
      'CRON_PASS',
      'POLIGON',
      'juanmamoreno-backend',
      'juanmamoreno-contracts',
      'juanmamoreno-reels',
      'juanmamoreno-backups',
      'europe-west1',
      '/pendingmint',
      '/studio',
      '/mint',
      // Every guarded address, not the two that existed when this was written.
      // /catalogue arrived later and was not on this list, which is how a list
      // of secrets fails: quietly, by not growing.
      '/catalogue',
      '/publish',
      '/activity',
      // Named now that the page describes the architecture. Which cloud it runs
      // on, which database, which indexer and which model are nobody's business
      // and are exactly the details that make a page like this useful to the
      // wrong reader. The prose says "a document database", "object storage",
      // "a containerised service" and means it.
      'Google Cloud',
      'gcloud',
      'Cloud Run',
      'Firestore',
      'Alchemy',
      // Not /door. It was on this list when it was an address only its owner
      // knew; it is now the sign-in icon at the end of the bar on every page,
      // offered to everybody on purpose. Its security was never the secrecy of
      // the address — the guard decides what is drawn and the api decides what
      // happens — and leaving it here would fail the build on the menu.
    ];
    for (const secret of neverHere) {
      // An address is matched as a whole path, not as a substring: `/catalogue`
      // must not fire on `/catalogue.json`, which is a public file this page
      // names on purpose. Everything that is not a path stays a substring.
      const named = secret.startsWith('/')
        ? new RegExp(`${secret}(?![\\w.-])`).test(said)
        : said.includes(secret);
      if (named) fail(route, `names ${secret}, which is not for a public page`);
    }
  }

  // 8. Nothing in the page shows the build asked the reverse image search.
  //
  //    Angular carries the answers a build fetched into the markup, so a page
  //    that asked says so. This looks for that, because the cost of asking is
  //    not paid here: while that endpoint re-ran the search when its answer
  //    had aged, a build of 186 artwork pages was 186 billed Google calls, and
  //    a few days of building came to about ninety euros before anyone read
  //    the meter. The endpoint no longer searches — and this stays, because a
  //    build must not be able to make that mistake affordable again by
  //    accident.
  //    Looked for in what the build *carried*, not in what the page *says*.
  //    Angular writes the answers it fetched into a script of transferred
  //    state, which is where asking leaves its mark; the page about this
  //    product prints the address as a line in a map of the endpoints, which is
  //    a page naming a thing rather than a build having called it. Checking the
  //    whole html failed that page for describing itself accurately — and this
  //    is the stricter reading, not the looser one: a build that asked cannot
  //    hide the answer outside a script.
  const carried = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map((found) => found[1])
    .join(' ');
  if (/vision\/search/.test(carried))
    fail(route, 'the build asked the reverse image search; that belongs in the browser');

  // 9. The navigation is in the page's own language.
  if (spanish && / Paintings | Contact | About /.test(` ${text} `))
    fail(route, 'English navigation on a Spanish page');
  if (!spanish && / Pinturas | Contacto | Acerca de /.test(` ${text} `))
    fail(route, 'Spanish navigation on an English page');
}

// Every page a copy names must itself be a page, or the copies point nowhere.
const built = new Set(checked);
for (const [route, target] of pointsElsewhere) {
  if (!built.has(target)) fail(route, `names ${target} as the original, which was not built`);
  else if (pointsElsewhere.some(([from]) => from === target))
    fail(route, `names ${target} as the original, which is itself a copy`);
}

// 9. The catalogue file that is written for readers which are not people.
//
//    It is built from these same pages, so the only way it can disagree with
//    them is by being stale — which is what the count catches. The two other
//    rules are the ones that cost money to break: a price in it would answer
//    the question the site exists to start a conversation about, and a link
//    into object storage would let an agent in a loop run a bill up. Checked
//    here rather than trusted to the script that writes it, because a
//    generator that has stopped being run fails silently.
const feedPath = join(OUTPUT_DIR, 'catalogue.json');
const feedText = await readFile(feedPath, 'utf8').catch(() => null);
if (!feedText) {
  fail('catalogue.json', 'was not written; the catalogue feed is part of the build');
} else {
  const feed = JSON.parse(feedText);
  const paintings = checked.filter(
    (route) => /^artwork\/\d+$/.test(route) && !pointsElsewhere.some(([from]) => from === route)
  ).length;

  if (feed.count !== paintings)
    fail('catalogue.json', `lists ${feed.count} paintings, but ${paintings} pages were built`);
  if (feed.artworks?.length !== feed.count)
    fail('catalogue.json', `says ${feed.count} and carries ${feed.artworks?.length}`);

  const billed = feedText.match(/storage\.googleapis\.com|\.mp4|\.mov/);
  if (billed) fail('catalogue.json', `names ${billed[0]}, which is served at a cost`);

  const priced = feedText.match(/"(price|priceCurrency|lowPrice|highPrice)"\s*:|[€$£]\s?\d/);
  if (priced) fail('catalogue.json', `carries ${priced[0]}; prices are quoted by hand`);

  for (const artwork of feed.artworks ?? []) {
    const route = `artwork/${artwork.id}`;
    if (!built.has(route)) fail('catalogue.json', `lists ${route}, which was not built`);
  }
}

// 10. The file that says who the artist is, beside the one that says what the
//     paintings are. It is built from the cv page's own data, so the check is
//     that it still has a career in it in both languages, and the same two
//     rules every published file here is held to.
const artistPath = join(OUTPUT_DIR, 'artist.json');
const artistText = await readFile(artistPath, 'utf8').catch(() => null);
if (!artistText) {
  fail('artist.json', 'was not written; it is part of the build');
} else {
  const artist = JSON.parse(artistText);

  for (const language of ['en', 'es']) {
    const sections = artist.cv?.[language] ?? [];
    const entries = sections.reduce((count, section) => count + (section.items?.length ?? 0), 0);
    if (!entries) fail('artist.json', `has no ${language} cv entries`);
    if (!artist.statement?.[language]?.length) fail('artist.json', `has no ${language} statement`);
    if (!artist.summary?.[language]) fail('artist.json', `has no ${language} summary`);
  }
  if (!artist.representation?.url) fail('artist.json', 'no longer names the gallery');

  const billedThere = artistText.match(/storage\.googleapis\.com|\.mp4|\.mov/);
  if (billedThere) fail('artist.json', `names ${billedThere[0]}, which is served at a cost`);
  const pricedThere = artistText.match(/"(price|priceCurrency|lowPrice|highPrice)"\s*:|[€$£]\s?\d/);
  if (pricedThere) fail('artist.json', `carries ${pricedThere[0]}; prices are quoted by hand`);
}

const english = checked.filter((r) => !(r === 'es' || r.startsWith('es/'))).length;
console.log(
  `verify-render: ${checked.length} pages (${english} en / ${checked.length - english} es)`
);
if (pointsElsewhere.length)
  console.log(
    `verify-render: ${pointsElsewhere.length} of them are second photographs of a painting ` +
      `already listed, and name it as the original.`
  );

if (failures.length) {
  const shown = failures.slice(0, 25);
  console.error(`\n${failures.length} problem(s):`);
  for (const { route, message } of shown) console.error(`  /${route || ''} — ${message}`);
  if (failures.length > shown.length)
    console.error(`  …and ${failures.length - shown.length} more`);
  process.exit(1);
}
console.log('verify-render: every page has its own canonical, title, hreflang pair and content.');
