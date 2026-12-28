# Requirements

What this site is supposed to do, written so it can be checked. Each entry is a
behaviour someone asked for and a note of what proves it still works.

The point is regression: features get quietly lost in refactors, and a list of
"this must be true" outlives the conversation the feature came from. When a
change adds or alters a behaviour, add or amend the entry in the same commit.

Status: **met** means there is a check that would fail if it broke.

---

## Catalogue

### R1 — Every artwork has its own page · met
`/artwork/{tokenId}` shows the piece, its year, medium and dimensions, and the
other views of the same painting.
*Proven by:* `e2e/navigation.test.mjs` ("shows the painting, its year, its
medium and its size", "offers the other views of the same painting")

### R2 — The grid links to the artworks · met
The catalogue tiles are real anchors, so the artwork pages have inbound links
and can be opened in a new tab.
*Proven by:* `art-pieces-list.component.spec.ts` "links every tile to its own
artwork page"

### R3 — The catalogue opens with a mouse · met
Clicking a tile navigates. A link is draggable and a browser that has begun a
drag fires no click, which a synthetic click cannot detect.
*Proven by:* the mouse e2e run in CI

---

## Images

### R4 — Full-resolution download · met
The original file, untouched. On every artwork page, and on every certificate
still waiting to be written — the same button in both places, so "the original"
means the same file and the same sizes wherever it is asked for.
*Proven by:* `download-button.component.ts` (`downloadFull`), and a measured
download in review. Nothing automated would notice if the artwork pages stopped
offering it; the waiting list is covered by R99.

### R5 — Medium-resolution download · met
At least **2500 px** on the shorter side and at most **5 MB**. Never enlarges an
original that is already smaller. Asked for as a submission requirement.
*Proven by:* `src/app/domain/artwork/image-sizes.spec.ts` (13 tests)

### R6 — Tiles never blink · met
A tile that has shown a painting never returns to blank.
*Proven by:* hydration + the `.loaded` class removal; measured at 0 blank ms

---

## Language

### R7 — Every page exists in both languages · met
`/about` and `/es/about`, each prerendered in its own language.
*Proven by:* `scripts/verify-render.mjs`, 194 pages each

### R221 — A page says which language it is written in · met
`<html lang="es">` on the Spanish half, `lang="en"` on the English, in the
prerendered html rather than after hydration — the site is readable without
javascript, so the attribute has to be right in what is served.

`index.html` carries `lang="en"` and nothing ever said otherwise, so all 402
pages declared English. Nothing on the page looked wrong: the words were
Spanish, the canonical was right and the hreflang pair was right. What took the
site's word for it were a screen reader, which pronounces Spanish with English
phonemes when told the page is English; a search engine deciding what to serve
a Spanish reader; and `hyphens`, which breaks words by the rules of the
language it is told.

It is set in the language guards, which are already where the language is
settled before anything renders, and through the `DOCUMENT` token rather than
the global, because a build has no `document` and the prerender is the moment
that matters. The tag is the bare subtag — `es`, not the `es-ES` the dictionary
is keyed by, which names no region anybody has registered.

**The build now refuses a page that declares the wrong one**, which is the only
thing that would ever notice: `verify-render` reads every page's `<html>` and
compares it against the tree the page was written to.
*Proven by:* `language.guard.spec.ts` "the language the page declares" (4
tests — es on a Spanish page, en on an English one, the reader's own choice on
a page whose address says nothing, and the bare subtag rather than the
dictionary key); `scripts/verify-render.mjs` check 4, over all 402 pages;
`e2e/small-phone.test.mjs` "says it is Spanish"

### R223 — The architecture diagram is readable on a phone · met
The drawing on the product page is 700 units wide and was scaled to whatever
the page gave it, so on a 390px phone it rendered at 0.53 and its labels came
out between 4.8 and 5.9 pixels: the whole diagram in view and not one word of
it readable. It keeps its own width now and the reader moves across it, which
is the only thing that works for a landscape drawing on a narrow screen.
Nothing changes above 700px, where it already had the room.

Measured rather than assumed: the detector reported "9px body text", which is
the value in the stylesheet. What a reader sees is that number times the
scale the viewBox is drawn at, and that is the number that was wrong.

**And the type inside it was raised** once it could no longer shrink: the box
names to 12, the map rows and addresses to 11, the notes and the zone labels
to 10. The zone labels were also drawn at 0.55 of the ink, which is #848484 on
white and 3.7:1; at 0.7 they are 6.1:1 and still the quietest thing in the
drawing. Every label was then measured against the box it sits in: the line
under a box's name stays at 9, alone, because "búsqueda inversa y textos"
already fills its box edge to edge and at 10 it crossed the border by a pixel.
Growing it means redrawing the box, which is a change to the diagram rather
than to its type.
*Proven by:* `e2e/small-phone.test.mjs` "no page scrolls sideways on a 320px
phone" (the diagram scrolls inside its own box, so the page does not)

### R224 — Text is never set in the hairline colour · met
`--catalog-faint` is the colour of a 1px rule: #a3a3a3 on the light ground is
2.5:1 and #6b6b68 on the dark one is 3.4:1. Both are right for a rule and far
under the 4.5:1 that text needs, and nine places had taken it for a third,
fainter level of writing — the texts page's dates and kinds, the home page's
footnote, the download button, five labels in the photograph tool. They use
`--catalog-soft`, which is 5.1:1 and 6.7:1.

The site has two levels of text, the ink and the soft, and that is now written
where the colour is defined. A third level that is fainter than the second and
still legible does not exist on a white ground: the second is only 5.1:1 to
begin with.

**And a third level is not made with `opacity` either.** The studio's own
pages were dimming text by fading the element — ten declarations between
0.55 and 0.8 across the certificates, the atelier, the sketches, the
catalogue admin and the photograph tool — which produces a grey no token
knows about and no theme can tune. Measured in the browser it fell to 3.7:1
on the sketches and 3.8:1 on the certificate form, and it compounded: the
hint beside a field label sat inside the label's own fade and came out at
0.56 of the ink. They all say `color: var(--catalog-soft)` now. `opacity`
fades a whole element; it is not a colour.

**The studio's pages are held to the same floor as the reader's.** Nothing
below 0.8rem — the certificate form's labels were 11.5px, uppercase,
letter-spaced and faded, on the form that mints a certificate — and prose is
measured in `ch` rather than `rem`, because a measure set against the root
font is not a measure of the text it holds: 44rem of 0.8rem prose runs to 110
characters a line. The atelier's longest line went from 139 characters to 89.

**What a field says before anything is typed is text too.** Placeholders were
left to the browser, which draws them at about 3.8:1, and two of them on the
mint form were specimens rather than prompts — a title and a full description
that read as a half-filled certificate. `::placeholder` takes the soft ink,
and they name their shape instead.
*Proven by:* the colours themselves, and `styles.scss`, which says so where
`--catalog-faint` and `::placeholder` are declared; and the design detector
run against every guarded page as rendered, which reported low contrast on
the certificates and the sketches, text below 12px on four pages, and lines
of 111 to 139 characters on the atelier, and now reports none of them

**And the floor is the whole site's, not the studio's.** The public half —
the half strangers read — had opted out of it in twelve places: the version
line under the home page at 11.2px, the viewer's hints, the dates and kinds
on the texts page, the essay's own
apparatus, the links modal, the certificate project's captions, Material's
form-field hint under the one form a stranger uses to write to the artist,
and the architecture diagram's own small print at 9 and 10 pixels — which is
drawn at 1:1, so those were 9 and 10 real pixels, the smallest type anywhere
on the site.
*Also proven by:* the same detector run against the public pages at 393 and
1280, which reported text under 0.8rem on six of them and now reports none

### R227 — A line of reading text has a length · met
A paragraph set across the whole container runs to 121 characters on a
desktop, and the texts page's source lines to 162 — roughly twice the 45 to 75
a reader's eye tracks without losing its place at the end of a line. The
statement, the texts, the terms, the privacy note and the contact page were
each a single column edge to edge, which is what a document looks like before
anybody has designed it.

What made it invisible is that the site already knew the answer and had
written it down nine times: nine stylesheets set a measure of their own, in
nine different values — 34em, 40em, 32rem, 42rem, 44rem, 48rem, 60rem, 62rem,
62ch, 70ch — while the five pages that are nothing but reading set none at
all. There is one now, `--measure`, and it is in `ch` rather than `rem`,
because a measure set against the root font is not a measure of the text it
holds.

The artwork page is not all reading — the viewer and the thumbnail strip share
its container — so the two pieces of prose on it, the record of where the
painting has been and the line above the strip, carry the measure themselves
and keep their centring.
*Proven by:* `--measure` and the `.prose` rule in `styles.scss`, and the five
templates that ask for it; measured in the browser at 1280, where every one of
those paragraphs was 110 to 162 characters and none now exceeds 70

### R222 — Nothing on a phone is cut off, out of reach, or out of line · met
The narrowest screen the site is built for, where two things were lost without
a word — and the ordinary one, where two more were merely crooked.

**The viewer toolbar.** Eight forty-pixel controls are 320 pixels exactly, so
the row was wider than the phone and the button that opens the next painting
sat past the right edge — on the page whose whole purpose is moving through the
catalogue, and with no sideways scroll to reach it. The centre group is allowed
to be narrower than its buttons now and wraps instead; the targets keep their
size, because fixing the arithmetic by shrinking them would have made them too
small to press.

**A long Spanish heading.** The section headings are uppercase and tracked out
at 0.14em, and a Spanish compound is one unbreakable word:
DESCONTEXTUALIZADAS is wider than a 320px screen, so the heading was cut off
mid-word. In Spanish only, which is why nobody reading the English half ever
saw it. The same for this repository's own name in the product page's title.

`hyphens: auto` is asked for first and is the right break where a browser can
make it; Chrome on Windows ships no Spanish dictionary, so it does nothing
there and the word breaks without a hyphen rather than disappearing.

**And the toolbar is one row, evenly spaced, rather than three groups.** A
`1fr` grid column cannot be narrower than what is in it, so once the back
button and the walk pair wanted more than the room left over they stopped
sharing it evenly: the middle group slid eleven pixels off centre on a 393px
screen with a wide gap beside it, and took a third row at 320. It began when
the walk gained its second button and the end became wider than the start, and
it is the three-cluster look rather than anything being unreachable. Below the
small breakpoint the three zones give their buttons to the bar itself, which
spaces and wraps them as one row: steps of 40 to 46 pixels against a 40-pixel
button, where they ran 40 to 57, and two rows at 320 rather than three. Above
that breakpoint the three zones stand, because back on the left and the walk
on the right is worth having wherever there is room for it.

**And the three settings in the menu drawer sit on the left edge of the words
above them.** The rule that indents them named the theme toggle, which was the
only icon there when it was written — "the lone icon button", it said. Two
more arrived beside it and neither was indented, so a column of left-aligned
words ended in the moon on the text's edge and the globe and the spanner
sixteen pixels to its left.
*Proven by:* `e2e/small-phone.test.mjs` (7 tests — every toolbar control inside
the viewport, the toolbar in as few rows as it needs and evenly spaced on an
ordinary phone, the drawer's settings on the words' own left edge, no sideways
scroll, no heading with an unreachable end, and the page declaring Spanish)

### R8 — Links keep the reader's language · met
Menu, breadcrumb, catalogue and artwork links carry the `/es` prefix when in
Spanish — and so do the two that did not: the featured painting on the landing
page, which was the most prominent link on the site, and the four ways out of
the 404, which are reached by someone who has already gone wrong once.
*Proven by:* `language-url.service.spec.ts`, `not-found.component.spec.ts`
(3 tests), `e2e/navigation.test.mjs` "the language a link lands you in",
"keeps a Spanish reader in Spanish through the featured painting"

### R9 — The switcher moves between the two trees · met
Switching changes the address, not just the words, and the choice is remembered
and beats the browser's own language.
*Proven by:* `top-menu.component.spec.ts` "goes to the Spanish address and
remembers the choice"

### R9b — The switcher works on every page · met
Including the mint page and the door, which exist at one address only and so
have no twin to move to. There the switcher changes the words where it stands,
the label follows, and the choice is still remembered. It used to navigate to
`/es/mint`, be redirected straight back, and change nothing.
*Proven by:* `top-menu.component.spec.ts` "on a page whose address carries no
language" (2 tests)

---

## Writing

### R10 — Each artwork may carry an essay · met
Shown after the technical details, in the reader's language, as HTML from the
backend, links opening in a new tab.
*Proven by:* `artwork-critic.component.spec.ts` "shows the essay with no way to
change it", and the prerendered essay text in `scripts/verify-render.mjs`

### R76 — A push runs the checks it is about to fail · met
`.githooks/pre-push` runs lint and the type check before a push leaves the
machine, and refuses it if either fails. `npm install` points git at that
directory through the `prepare` script, so it installs itself.

It is here because the backend had two deploys fail on formatting alone, each
costing six minutes to be told something eslint says in ten seconds — and both
times the checks had been run locally, one of them read wrongly, because
`npm run lint | tail -1` prints a blank line when everything passes. A check
whose result has to be read can be misread; an exit code cannot.

Only the fast half. The 427 tests, the prerender and its two verifiers stay in
CI, where taking minutes costs nothing. `git push --no-verify` goes past it,
deliberately.
*Proven by:* `.githooks/pre-push`, confirmed to exit 1 against an unformatted
file and 0 once it was formatted

### R78 — The years menu is a menu, not a page · met
Paintings → By Year lists every year the artist has worked in — nineteen of
them, and one more every year. As a plain Material menu it measured exactly the
height of the window at every size tried: 800px on a desktop, 700 on a laptop,
844 on a phone. Material caps a panel at the viewport less forty-eight pixels,
which for a list this long is no cap at all, so opening it replaced the page
rather than covering part of it.

It now shows about seven years at a time and scrolls to the rest — `min(22rem,
60vh)`, so a short window gets a shorter menu rather than one that overflows it.
Every year stays reachable, which matters more than the height: a menu that hid
the early work and could not be scrolled to it would be the worse fault.

The rule lives in the global stylesheet rather than the component's, because a
menu panel is drawn in an overlay outside the component that declares it, and
is reached by the class the panel carries.
*Proven by:* `e2e/years-menu.test.mjs` (5 tests, including "leaves most of the
page visible behind it", "scrolls to the years it cannot show at once", "gets
shorter on a short window rather than overflowing it"), three of which were
confirmed to fail with the cap removed. It is an end-to-end test because nothing
below a real browser can see the effect: jsdom applies no stylesheet, and the
panel is not inside the component under test.

### R77 — A reel can be made again from the page it waits on · met
A *Regenerate* button on each waiting reel asks for the video to be made afresh,
with whatever the render does now. It exists because how a reel is framed, where
its shots are pointed and how the camera moves are all read from the painting,
and all of that changes as the way of reading it improves — without this, seeing
a change on a reel already made meant discarding it and waiting weeks for the
queue to come round again.

**It takes minutes, and the page does not wait on the request.** What marks it
done is the reel coming back with a later date, so the page asks the list every
fifteen seconds until it does. That is deliberate rather than convenient: a
render outlives the request that started it, so a dropped connection, a reload or
a closed tab costs nothing and the video still arrives. Only an outright refusal
to start is reported as a failure.

While it runs the button says so and cannot be pressed twice, and the card
carries a line saying roughly how long and that leaving the page is safe. When
the new one arrives, any unsaved edits to that reel's boxes go with the old
video: they belonged to a caption that has since been rebuilt from the essay as
it now reads.
*Proven by:* `publish.component.spec.ts` "making a video again" (6 tests,
including "keeps asking the list while it waits", "stops saying so once the new
one has arrived", "will not ask twice for the same one"), and backend B31

### R74 — Every artwork page has its artwork on it · met
A page under `/artwork/:id` carries the painting's name in its title and
advertises its picture. The build refuses to publish one that does not.

It exists because sixty of them shipped without either. Each page fetched the
whole 430 kB catalogue for itself — three hundred and ninety requests for one
document over a deploy — and sixty of those did not arrive inside the eight
seconds a prerendered route is given. A page whose catalogue never came fell
back to an empty store and was written out with nothing on it: no name, no
picture, nothing but the menu and the footer. They passed every check there
was, because three hundred characters of navigation clears the hundred and
twenty the content check asks for.

Google found them. It filed thirty-four English pages as duplicates of each
other, declined to index sixty-six, and chose its own canonical for
`/es/artwork/153/`, which was one of the empty ones.

Both halves are fixed: the catalogue is fetched once for a whole build and
shared by every page, so there are no longer three hundred and ninety chances
to be the request that fails; and the check above means a page like that cannot
be published again even if some other cause produces one.
*Proven by:* `scripts/verify-render.mjs` check 6b, confirmed to fail — and to
exit 1 — against a page of the exact shape the sixty had

### R75 — One painting, one address · met
Some paintings were photographed more than once and each photograph has its own
certificate, so several token ids open the same page: same name, same picture,
same essay, differing only in the address at the top. Twenty-four of the
hundred and eighty-six are copies in that sense.

Each of those names the painting's own page — the frontal view the catalogue
puts a tile on — as its canonical, and its hreflang pair moves with it, because
a canonical and an hreflang that disagree are worse than neither. The sitemap
lists only pages that stand for themselves, since submitting a page the site
itself calls a copy is how a sitemap comes to contradict the pages it lists.

The build checks that a page naming another as the original names one that was
actually built, in the same language, and that the original is not itself a
copy.
*Proven by:* `seo-title.strategy.spec.ts` "a page that is a second photograph of
a painting" (4 tests), `scripts/verify-render.mjs` check 1, and the sitemap,
which lists 342 of the 390 pages

### R11 — A build never commissions an essay · met
Nothing does any more, on any request a reader or a build can make: the route
that used to write one when asked for a missing essay no longer writes at all
(backend B5). The `?generate=false` the build used to pass went with it — there
is no longer a behaviour to ask it not to perform.
*Proven by:* backend `critics.controller.spec.ts` "never writes an essay for a
reader who asks for one"

### R72 — Only an essay the artist has read is on the page · met
A model writes the first draft and nothing about that makes it publishable. On
a page it is published whether or not anyone meant it to be: read, quoted,
indexed, and attributed to him. So an essay reaches a reader only once he has
been over it, and the twenty he has been over are the twenty that ship — the
rest of the catalogue's pages carry the painting, its details and its images,
and no text.

The gate is the backend's (B4), which is the only place it can be: the page
cannot hide what a reader can ask the API for directly. What is here is the
page not asking for what it cannot have and not announcing what it is missing.
The spinner that used to say an essay was being written is gone with the
writing: it would have promised something never coming, and on an artwork whose
draft exists but is unreviewed it would have announced the draft. The thirty
second poll went with it — a question already answered, re-asked by every
reader on a hundred and fifty pages for as long as the tab stayed open.

The artist reads everything, through the authenticated route he already used to
learn whether an essay had been edited.
*Proven by:* `artwork-critic.component.spec.ts` "when there is no essay to
read" (4 tests), and backend B4

---

## Search and machines

### R12 — Every page is readable without JavaScript · met
402 pages prerendered with their own canonical, title, description and hreflang
pair.

**And an artwork page shows the painting.** It did not. Both of the viewer's
image layers are written by the loader and the blurred preview beneath them is
a runtime binding, so the markup held no picture at all: with javascript off,
all 186 paintings in both languages were a letterbox, a title and a caption,
while `og:image` went on advertising a picture to crawlers. The viewer now
renders the painting straight into the html and drops it the instant a real
layer exists — the same url the loader starts from, so a reader with javascript
downloads nothing extra and sees it sooner.

**And it is the web copy, not the original.** This is the only image that
reader is ever given and the one they keep, so sending the photograph at full
resolution would mean megabytes on a phone for a page that used to send none.
`getNftWebUrl` takes the cached copy first and falls back to the original only
where there is no other.

**The landing page had the same fault with a kinder face.** Its painting is
stacked — a blurred thumbnail with the full picture over it at opacity 0,
raised by a class the component adds once the image reports it has decoded.
Nothing reports anything with no javascript listening, so the full image sat in
the same html, already downloaded, behind the blur of the placeholder it was
there to replace. `@media (scripting: none)` raises it, which costs a reader
with javascript nothing.

Nothing could have caught any of it. `verify-render` reads the html as text and
cannot see that an element is present and invisible, and every other test ran a
browser with scripting on. Both gaps are now closed: the build looks for the
painting in the markup, and a suite runs with javascript disabled.
*Proven by:* `scripts/verify-render.mjs`, which fails the build;
`e2e/without-javascript.test.mjs` (4 tests — the painting visible, named, and
not the full-resolution original on an artwork page, its measurements still
written there, the landing page's painting shown rather than the blur over it,
and the catalogue showing the paintings it lists); `artwork.spec.ts`
"getNftWebUrl" (2 tests)

### R13 — Artwork pages carry structured data · met
`VisualArtwork` and `BreadcrumbList`, plus `Person` site-wide.

The `VisualArtwork` says two things the page cannot say to a machine on its own.

It names the catalogue the painting belongs to, at one address every page
repeats, so that the hundred and eighty-six of them describe one body of work
rather than a hundred and eighty-six unrelated paintings by the same person.

It names the painting's certificate — `identifier` for the token, `sameAs` for
where to read it. A claim that a painting is the artist's own, made on the
artist's own website, is worth what any such claim is worth; the same claim
written into Ethereum, with the address to go and read it, is one that can be
followed and checked without asking him. Both are ordinary schema.org
properties, so nothing has to understand a blockchain to follow them (R105).

And it says whether the painting has sold, in a word from a fixed vocabulary.
On the page that is a red dot, which is a colour and a border radius: it
survives neither being read aloud nor being turned into plain text, and those
are the two ways anything but a browser arrives. The word is now beside the dot
as well, out of sight (R103).

All of it is written in the page's own language and about the page's own
address. It was not: a Spanish artwork page gave the url of the English one and
a trail reading Home > Paintings, while its own canonical said /es/. The address
was written out without the prefix, and the test that looked localised was
passing in a Spanish url the app never passed.

The build refuses a page missing either fact, or naming an address in the wrong
language, because all of it is written by the same call and a page without it is
a page where that call did not run.
*Proven by:* `seo-title.strategy.spec.ts` "describes the artwork and who made
it", "places the artwork in a trail from the home page", "places the artwork in
the catalogue the rest of the paintings are in", "says the painting can still be
bought", "says a sold painting has sold", "names the certificate on the chain,
and where to read it"; and `scripts/verify-render.mjs`, which fails the build

### R105 — A painting says where it is written down · met
A seal in the row of icons above the painting, and behind it what the chain
holds: the work's own line — title, year, medium, size — the day the artist
recorded it, the certificate's number, the contract it lives in, and the
transaction that carries the date. All three link out to Etherscan, so nothing
on this page has to be taken on trust.

**A seal rather than a lock or a tick, and the difference is the point.** A lock
would say the record is sealed, and no token is frozen. A tick would say
somebody else checked it, and nobody did. This is the artist's own account of
his own painting, written where it cannot be unwritten — which is what a
certificate of authenticity has always been.

It says the recording was irreversible, and that is exact: the transaction is in
its block permanently and no one can unmake it. What is not fixed is what
`tokenURI` returns today, which the owner may amend until a token is frozen and
none are — so the sentence describes the act, which is irreversible, rather than
the mutability of the current metadata.

**It says what it does not certify, on the screen and on the paper.** A record
of who made a painting reads, to anybody who has not thought about it, like a
record of who owns it — and this one is a token, which makes the misreading
easier still. So the last thing in the panel and the last thing on the printed
page is the artist’s own sentence: that it guarantees the authorship of the
physical work and nothing else, by binding it permanently and irreversibly to a
block of Ethereum through a contract he owns and only he can sign, and that it
gives no information of any kind about who owns the work. It is set small and
quiet, because it is a qualification and not the subject, and it is on the paper
as well as the screen because the paper is what outlives the website.

The date is the only part fetched, and the panel is written twice — with it and
without it — because everything else is known without asking anybody. The date
is shown in UTC rather than the reader's own zone: a block timestamp is UTC and
Etherscan shows UTC, and a panel whose purpose is to be checked against
Etherscan must not name a different day than Etherscan does.

**The certificate can be printed**, and the printed one abbreviates nothing. On
screen `0x6E8b…5548` is a tidy label; on paper it is useless, and a certificate
that has been printed has left the internet behind. So the page carries the
token, the contract address and the transaction hash written out in full, over
the painting at print density and at a higher jpeg quality than a catalogue
page — one painting on one page, kept and looked at closely, is worth the bytes
that thirty of them are not. It carries the same sentence the panel does, in
full, rather than a shortened one written for paper.

**One page, always** (R106). Everything but the painting is measured first and
the painting is given what is left, which is the opposite of how it was built:
a fixed share of the page for the image put it on two sheets, because the
sentence runs to five or six lines and one line either way decided it. The
address at the foot is pinned to the bottom margin rather than written in the
flow, so a rounding error in a line height cannot carry it onto a second sheet
on its own.

**It is the painting's certificate, whichever photograph is on screen.** Every
photograph of an artwork is its own token with its own certificate, and the seal
used to open whichever one was being looked at — so pressing it on a detail gave
a certificate of that detail, with the detail's own photograph printed in it,
which is a true document about the wrong thing. It opens the frontal view now,
and the current one where a painting has been photographed again ([R114](#r114)),
falling back to what is on screen only for an artwork that has no frontal view
at all.

Every artwork has one. The catalogue is read out of the contract, so a painting
on this site is a painting with a certificate, and there is no empty state.
*Proven by:* `certificate-dialog.component.spec.ts` (5 tests, including the
panel with no date and the sentence saying what the certificate does not
certify), `art-piece.component.spec.ts` (4 on which certificate the seal opens:
the painting rather than the detail being looked at, the current frontal view
where there is more than one, the painting's own measurements, and the fallback
for an artwork with no frontal view), and driven in Chrome against a running site: the seal opens the panel,
the three links are right, and the download produces a pdf whose `/MediaBox`
reads 210×297mm over a single page, carrying that sentence in the language the
page was read in, and no line of it drawn left of the margin — which is how it
shipped once, centred on the left edge of its own column and running half off
the sheet, a fault the page count cannot see. None of it is visible to jsdom,
which has no canvas to draw a pdf with

### R106 — Paper that goes in a folder is A4; the book is square · met
The cv, the statement, the technical sheet and the certificate are 210×297. The
dossier, and only the dossier, keeps the 210×210 it was designed as.

The square is right for the one of them that is a book of paintings and wrong
for the four that are documents: a cv is posted to a gallery, a certificate is
filed with the papers for a painting, and a square sheet in a folder of A4 is
the one that gets bent. They had all inherited the dossier's format because
there was only ever one.
*Proven by:* every one of them downloaded from a running site and read back —
`/MediaBox` is 210×297mm on the four and the dossier's builder is the only
caller that asks for no format, which is the square

### R107 — A painting's frame is the right shape before any image loads · met
The frame takes its shape from **the photograph**, not from the canvas, and it
does so in the prerendered html — so the shape is right on the first painted
frame and never changes afterwards.

The two are not the same shape and the difference is visible: a canvas measured
130 x 130 is photographed 80 x 82. Reserved square, that is an empty strip down
each side of the blurred preview which closes when the full file lands. It is
also the only thing that can be right for a second photograph — a detail, a
corner, a canvas caught half-finished — which is a different crop and so a
different shape, where the measurements describe the whole canvas either way.

**The photograph's shape is already in the catalogue.** Every certificate
carries a two-kilobyte thumbnail of its own painting, and a JPEG holds its
dimensions in the header of its frame — so reading them is a walk along the
markers and four bytes, with nothing to decode, nothing asynchronous and no
canvas. That is what makes it work at all: it answers during a prerender, in
Node, where there is nothing to decode an image with.

Measuring it in the browser instead cannot work, which was the first attempt
and was thrown away: the preview is painted on the first frame, out of the
prerendered html, before any javascript has run. Measured in Chrome it was on
screen at 150ms while the probe had not started at 1.3s.

The blurred preview also fills its frame rather than fitting inside it, which
is now belt and braces rather than the fix — it keeps an artwork whose
thumbnail cannot be read from showing a gap while it falls back to the
measurements. Two per cent of crop on something already blurred cannot be seen;
a moving edge can.
*Proven by:* `jpeg-size.spec.ts` (11 tests, including a progressive frame, a
Huffman table that looks like a frame, and a segment claiming no length, which
would hang the walk rather than answer wrongly), and measured in Chrome on a
throttled connection: a square canvas, a portrait crop and a painting whose
photograph matches its measurements all hold one shape from first paint to
full image

### R108 — There is a page about how the product is run · met
`/about-certificates-project`, in both languages, prerendered like everything
else and deliberately absent from the menu.

It is written for somebody deciding whether to hire the person running this,
which is a different reader from the one the rest of the site is for — so it
arrives with the address in hand rather than being come across by a gallery.

**Every word of it is his.** The text is exported to a file, edited by him, and
put back where it came from — which is why the order of the page is his too: how
the work is kept honest comes first, before where he is coming from and before
what was built, because that is the part somebody deciding whether to hire him
is reading for. A block he wrote as four paragraphs renders as four, because a
blank line is a paragraph in the file he is handed.

Some of his Spanish is deliberately in English — tests, blockchain, dev, product
owner, mint, bucket, storage — and those words stay as he wrote them in both
columns. Translating them would be correcting him about his own trade.

**It shows the thing itself, and the addresses of it.** Four photographs of the
site, taken from the build that published them, each opening the real page in a
new tab — an article about something that exists should be one press away from
the thing. Each sits under the paragraph it illustrates rather than in a block
at the foot: the home page under the opening, the certificate under the
certificates, the catalogue under the catalogue, and a painting's own page
beside the section about the data that page carries. Gathered together they
were a gallery of screenshots, read after the text that gave them a reason. And two maps: the routes a reader can walk to, and the endpoints
the service answers.

**Both maps leave out everything behind the credential, and say so.** A map is
a useful thing to publish and a list of the doors is not, so the administration
routes are one sentence at the foot rather than a list — a partial map that
admits to being partial, instead of a gap nobody can see. The one address the
maps do print that used to fail the build is `/vision/search`: the check that
watches for a build having asked the billed image search was reading the whole
page, and a page that merely names the address is not a build that called it.
It reads the transferred state now, which is where asking actually leaves its
mark, and is the stricter reading rather than the looser one.

**How it is put together is drawn, not only described.** Prose cannot show a
shape, and the shape is his argument: a site written to disk, a cloud that is a
service and three things around it, and — outside both boxes — the chain and the
permanent storage, which are the two nobody can take away. The picture says
what his three paragraphs say and nothing else: an arrow he did not describe is
a claim he did not make. The picture is inline svg in one
colour taken from `currentColor`, so it reads on either ground; every word in it
is a translation key, so the diagram is bilingual, searchable and readable
aloud, like the page around it. It names what each part does and never what it
is bought from.

**It has a section about readers that are not people**, because the shape it
has just described is what makes that possible: a site written to disk is a site
a machine can read without running it, and [R111](#r111) is that taken one step
further. It says what the catalogue publishes for machines, and what an assistant can
now call — the address, the three tools, and the two limits the interface was
built to: read-only but for one way of making contact, and nothing served that
costs money per request. Proved in the service’s own repository, at B50.

**It says plainly that most of the code is written by an agent**, to a
specification and a review. That is the page's argument rather than its
disclaimer: an agent will let a requirement rot, a cost run or an abstraction
spread, and the requirements file and its proofs are what make working that way
safe.

**The build refuses it if it says anything it should not.** It is the only page
whose subject is the machinery, which makes it the one page where a useful
detail and a dangerous one look alike: the service's repository is private and
stays unnamed, as do the addresses behind a guard, the names of credentials and
the cloud it runs on. Checked rather than trusted, because the copy will be
edited later by somebody who has forgotten why.
*Proven by:* `project.component.spec.ts` (8 tests, including the order the
sections come in — his order — that a block written as several paragraphs
renders as several, that the maps name no address behind the credential, that
each photograph opens the live page in a new tab, and that only the public
repository is linked), and `scripts/verify-render.mjs`, which fails the
build on a named list of things that page may never contain — verified by
planting one in the built page and watching it fail

### R109 — The bar is pages, then three icons · met
Six places to go, then the theme, the language and the way into the workshop —
each an icon with a label and no word.

They had been gathered behind a "More" tab so that three settings would stop
competing with six pages for the reader's eye. As icons they no longer compete:
a word in a row of words asks to be read and a symbol at the end of one does
not, so the tab was doing work its own contents could do. Every one of them is
a press shorter for it.

The last icon is the only one that changes. **Signed in it opens the workshop
menu** — every private address in the site hangs off that one menu, so there is
one place to add the next and one place a reader can be certain is not theirs.
**Signed out it is the door**, which is the only way in and tells nobody
anything: the guard on each route decides what is drawn and the api decides
what happens, so an unmarked door costs nothing.

That replaced a third state, where the door appeared only on a browser that had
signed in before. It was there so that signing out could not take away the way
back; with the door shown to everybody there is no state left in which the way
back is hidden.
*Proven by:* `top-menu.component.spec.ts` (14 tests, including that each of the
three carries an icon and a label and no word, that a reader is shown the door
and nothing behind it, and that the theme names what it will switch to rather
than what is already showing)

### R208 — A painting's page says what has happened to it · met
Between the technical sheet and the essay: where the painting was shown, what it
won, when it was sold. One line per event, oldest first, reading
`Expuesta en · Transeúntes, Harz Mensa, Halle Saale (2008)` — the verb, the
thing, and the year last in brackets the way the cv page puts the country last.
An exhibition links to that show's own place on the cv page.

It exists because the sheet says what the painting is and the essay says what it
is about, and neither says what has become of it. Where a work has been
exhibited and that it has been sold is what a catalogue entry carries in any
serious collection, and until now it was in his head.

**Oldest first**, because a record reads as a life rather than as a log: shown,
shown again, sold. Sorted where it is drawn rather than trusted from the api:
the order a record reads in is a property of the record, not of the request
that fetched it, and a line added today about a show in 2016 arrived at the end
of the list and stayed there.

**And within a year, the sale is last**, with the collection it went to — a
painting is shown, shown again, and then it goes, whichever order the lines
were typed in. Two of the same kind in one year keep the order they were
entered in: a month was asked for and taken out again as more precision than
anybody has, and a stable sort gives the rest for nothing.

Whoever sorts for display sorts before writing back as well. A line is removed
by its position, so a list drawn in one order and stored in another takes away
the wrong line.

**Naming anybody is optional**, and the verb drops its preposition when nobody
is named — "Vendida a" with nothing after it is not a sentence, so a line with
no name reads `Vendida (2026)`. That a painting was sold, and when, is a fact
worth keeping on its own.

**The form asks what the kind needs and nothing else**, which is two shapes
rather than five. A show and a prize are on the cv already, so they cite the
entry and take its year and its name from it, and there is nothing further to
ask: no year, no note, nobody to name. A sale and a collection are about
somebody, so they ask who, when, and leave room for a note, and offer no cv
entry because they cite none. The form used to ask every question of every
kind — who, of a show that had already said where; a cv entry, of a sale that
cites none; a note, of a prize already written up on the cv.

It opens on the show, which is what forty-eight of the sixty-five lines
written so far are; it opened on the sale, which is the fullest form and a
quarter of them. And what is sent is built from the kind rather than from
whichever boxes still hold a value, so a note typed against a sale cannot ride
along on the prize the kind was changed to.

**"Acquired by" is gone.** It said what "in the collection of" says and asked
the same two questions, so the only thing it added was a decision about which
of two identical lines to write. Nothing had ever been stored under it.

**And it is one question with two answers, not two boxes.** A private collector,
or an institution typed by name. The collector is a choice rather than something
to type because it is a phrase and not a name: typed once it would arrive in one
language and print English on the Spanish page. An institution is a proper noun
and the same sentence in both, so one box fills both — stored as English alone,
which is what the api keeps when there is no different Spanish, and printed
unchanged on either page, as a name should be. It was two boxes, one per
language, and the Spanish one wanted a translation of a name.

**It was a year in its own column** with the sentence beside it, which read as
two sparse columns rather than as one record, and it ran straight into the essay
underneath. One line an entry now, with room under the list.

**The heading is centred**, like the technical sheet above it and the essay's own
line below. It was left-aligned because the style it wears is shared with the
certificates pages, where the same heading names a panel rather than a section
of a painting's page — so the one heading on that page that was not centred was
this one.

**And so are the lines, a size below the essay.** The record is what has become
of the painting, not the page's argument about it: at body size in a block
against the left edge it was the loudest text under the picture, and the only
block there that did not sit on the page's centre line. It wears the caption's
size — the same fluid step the essay uses, one notch down — so the column reads
heading, sheet, record, essay without a change of voice.

**Absent for a reader when there is nothing to say.** Most of the catalogue has
no record and a heading over an empty list is worse than no heading. He sees it
either way, because an empty record is the one he needs in order to add a first
line to it.

**In the prerendered html.** `prebuild` writes every record into
`record-fallback.constants.ts` and the page is drawn from that, so a painting
carries its own provenance with no javascript — the same rule as the essay above
it. One request brings the whole catalogue up to date afterwards, because every
artwork page needs its own record and the lot is a few kilobytes. A build that
cannot reach the api keeps the records it has rather than stripping them off
every page.

**And nothing is fetched while the pages are being built.** A build renders 402
pages, each its own application, so a request in a component is 402 requests —
measured at 384 calls to the api in one build before this was guarded, for an
answer the build had already written into the bundle. Worse, the answer replaced
that bundled copy, so a deploy that was still rolling answered with nothing and
left the provenance off every page. The cv is bundled for the same reason and is
guarded the same way.

**No price, and nowhere to type one.** Nothing on this site says what a painting
costs; a record says that a painting was sold and when, which is what provenance
publishes. The form has no field for a figure and the api has nowhere to keep
one, each proved by a test that looks for it.

**The exhibition picker offers the cv and nothing else.** The point of a link is
that it is a link; free text would be a second list of shows that disagreed with
the first inside a year. An exhibition carries no year of its own either — it
takes the year of the show it cites, because two years that can disagree
eventually do.

**Who it went to is asked only for a sale, and asked once.** It was two boxes,
one per language, on the form whatever had happened — so a show that already
said where it was asked who as well, and a prize asked who had awarded it when
the cv entry it cites is the answer. They were also prefilled with the two
words for the collector nobody names, in both languages, before anything had
been chosen.

A sale now asks one question with two answers: the private collector, which is
a phrase and so a choice — typed, it would arrive in one language and print
English on the Spanish page — or an institution, which is a proper noun and so
one box, stored as English alone, because the api keeps no Spanish that repeats
its English and a name reads the same on both pages. Left empty it is nobody,
which is the line that reads `Vendida (2026)`. Nothing is carried onto a kind
that cannot have it: choose an institution and then change the line to a show,
and no name is written down.

*Proven by:* `record.spec.ts` (14 tests, including that the oldest comes first
however the api ordered them, that a year ends with its sale and with the
collection it went to, that two shows in one year keep the order they were
entered in, and that a prize and the
institution that took the painting are said in one line, that an exhibition
addresses the cv entry it cites, and that the verb drops its preposition when
the line names nobody); `artwork-record.component.spec.ts` (18, including that the form opens on a
show with nothing to fill in but which one, that each kind asks only for what
it needs, that nothing the kind did not ask for is sent, that
who is asked for every kind whose verb governs a name and no other, that an
institution is named from one box in both languages at once and on an
acquisition as well as a sale, that a sale saves with nobody named, that a name is not
carried onto a line that cannot have one, that the form opens on the collector
nobody names with nothing to type, and that no month is asked for,
including that a reader with nothing to read gets no section at all and nothing
to press, that the artist gets one even when it is empty, that a new line is
sent on top of the lines already stored, and that there is nowhere to type a
price); `artwork-record.service.spec.ts` (6, including that the api is asked
once however often it is asked, that the bundled records survive an api that
cannot be reached, and that nothing at all is fetched while the pages are being
built — the one that would have caught the 384 calls); and the backend's own
`artwork-record.service.spec.ts`

### R207 — The cv is data, in both languages, and not in this repository · met
The career — the solo shows, the collective shows, the awards and residencies,
the conference, the education — comes from `GET /cv/entries` rather than from an
array in this repository, and each entry carries its own English and Spanish
instead of pointing at a translation key.

**An entry's id says nothing, and its address says everything.** The ids are
sixteen opaque hex characters. They were `2024-el-valle-inquietante` first,
which was readable and wrong twice over: the id carried the year and the title,
both of which he can correct, so it would have gone on saying 2024 about a show
moved to 2025 — and it looked derivable, so something would eventually have
computed one rather than looked it up, and a corrected typo would have detached
every painting from its exhibition history. What a readable id was buying was an
address, which wants the opposite rule, so `/cv#2024-el-valle-inquietante` is
built from the year and the English title as the page is drawn and is the `id`
of the entry's own paragraph. The anchor follows the title; the id never moves.
A stale anchor costs a scroll, a stale id costs a painting's history. The
English title in both languages, so one anchor addresses the entry wherever it
is linked from.

It exists because the one document on this site that changes several times a
year was the one he could not change. Adding a show meant an edit, a commit and
a deploy of four hundred pages, and the labels the entries pointed at lived in
`en.json` and `es.json`, which only a deploy could change either. Writing it
from the site itself is [R219](#r219), which is the half that makes that true in
practice rather than in principle. It also exists so that a painting has
something to point at: an exhibition on a painting's page is an id into this
list, which is [R208](#r208).

**The page is still whole without javascript.** `prebuild` writes the api's
answer into `cv-fallback.constants.ts` and the prerendered page is drawn from
that, so the career is in the html before any request is sent and a show added
since appears a moment later. A build that cannot reach the api keeps the copy
it already has: a cv a week old is worth having and an empty one is not.

**Where the line falls between a key and a field.** The five headings and the
six countries are still translation keys, because a closed set the page names is
the page's own words and nobody adds a seventh country from a phone. Everything
he can add to — titles, venues, award names — is data. Spanish absent means the
same as English, which is most of the cv: the titles are Spanish proper nouns
that an English page shows unchanged.

**Links became fields.** They were `<a>` tags inside the titles, rendered with
`innerHTML`, which is why anything that was not a browser had to strip them —
`artist.json` did, and so did the printed cv. Three faults went out with them:
one anchor had never been closed, nine opened one reused window instead of a new
tab, and *Interpaisajes* lost the second of its two links, an entry carrying one
per field. Nine dead keys went out of both dictionaries with them.
*Proven by:* `cv.spec.ts` (15 tests, including that Spanish falls back to
English and never the other way, that a kind nothing sits under gets no heading,
that the order the api gave is not re-sorted, and that an anchor owes nothing to
the opaque id and is the English title in both languages); `cv-entries.service.spec.ts` in the
backend; and the prerendered `/cv` and `/es/cv` compared line by line against
the pages the old array rendered — same entries, same order, same links bar the
one recorded above

### R219 — The cv is written from the cv page, by him and nobody else · met
An add beside every heading and a pencil on every line, for the one person
signed in: a form of ten fields **in a window over the page**, which adds an
entry, corrects one, or takes one off the cv. Seeded entries and
entries added since are equally editable, because a stored document overrides
the seed by id.

**A year, an English title and a country, and nothing else is required.** A
conference has no venue, an online show has no city, most of the list has no
link at all, and Spanish left blank means *the same sentence as the English* —
which is most of the cv, the titles being Spanish proper nouns an English page
shows unchanged. A field he left blank is left out of the request rather than
sent empty, because an empty venue is stored as a venue and renders as a stray
comma.

**A window rather than a block under the section.** It opened there because
the page was `mat-grid-list` and a tile clipped anything taller than its row,
so a form inside one was drawn with its bottom cut off. That put eight fields
between the line being corrected and the next section, pushed everything
after it down the page, and on a phone opened a form mostly below the fold.
The page has no tiles any more (R244) and the window says plainly that one
thing is being done until it is finished or abandoned — and a modal cannot
leave two forms open, which the old one needed a rule to prevent.

**The kind is a select even though the section already said it.** Opening from
under "Solo shows" opens on `solo`, which is the answer nine times in ten; but
a kind nothing sits under yet has no section to open from at all — which would
have made the first conference the one thing unaddable from the site that
holds the conferences.

**A write asks the api again rather than patching what the page holds.** The
order is the api's: by kind, newest first, and within a year the order the seed
was in, which is his. An entry spliced in here would land wherever this code
guessed and be somewhere else after the next reload.

**A refusal is passed on in the api's own words where they say something.**
Deleting an entry a painting still cites is refused, and the refusal names the
paintings — which is what says which records to edit first, where "it could not
be deleted" would have sent him through a hundred and eighty-six pages. A 500
is not passed on, because "Internal server error" on his cv page is noise.

**A reader is shown a cv and nothing else**, which is also what the four
hundred prerendered pages contain: nobody is signed in while they are being
built, so none of this is in the html. The api verifies the same credential on
every write, which is what makes it safe; not drawing it is what keeps the page
a cv.
*Proven by:* `cv.component.spec.ts` (6 tests, including that a reader has
nothing to press, that the window is handed the whole entry rather than the
line the page drew, and that nothing opens for an entry that is no longer
there);
`cv-entry-form.component.spec.ts` (10 tests, including that a blank field is
left out, that a Spanish repeating its English is not stored twice, and that
the refusal naming the paintings reaches him intact); `cv.service.spec.ts` (9
tests, including that a write asks the api again and that nothing is asked at
all during the prerender); and `cv-entries.service.spec.ts` in the backend

### R110 — The cv can be read as a life rather than a table · met
The same career, as three or four paragraphs instead of a list. A dossier can
carry either.

**The button for it is off the cv page, and has been since 18 September 2026.**
What the brief writes is correct about every fact and empty of the person, and a
soulless biography is worse than none: the list at least does not pretend to be
about anybody. Everything behind it stays — the api writes one and keeps it, and
the dossier switch still offers it — so this entry is about a capability that
works and a button that is parked, not about a button on a page. Turning it back
on is uncommenting one line in `cv.component.html` and putting
`CvProseButtonComponent` back in that component's `imports`, which the comment
there says. This paragraph exists because the entry read "beside the download on
the cv page, a second button offers…" for seven weeks after the button stopped
being there.

They are two things for two readers. A gallery wants the list — it is scanned,
not read, and being a table is the point of it. Somebody deciding whether to
open the list at all wants the paragraph.

**Downloading is anybody's; writing it is his.** The api writes it and keeps it,
because it costs a model call and a cv changes a few times a year, so writing
one per visit would pay again for an answer nobody had changed — and a public
page that spends money per press is one somebody eventually holds F5 on. It is
also a biography of a living person written by a machine, so he reads it before
anybody else does. Until he has written one the page offers nothing, because an
empty offer is worse than no offer.

The list is rendered here and sent with the request. That was once a necessity,
because the cv lived in this repository and nowhere else; since [R207](#r207) it
lives in the api too, so this is now a choice — the biography is written about
the list he was looking at when he asked for it. The titles in that list are his
words now rather than translation keys: two of them used to reach the model
unresolved, as `cv.awards.fag`.

**The cv downloaded on its own opens with his name and one line placing him**;
inside a dossier it does not, because the cover has already said both and the
reader has come through twenty pages of paintings to reach it.
*Proven by:* `cv-prose.service.spec.ts` (6 tests, including what the list looks
like by the time a model sees it, and that an award reaches it by its name
rather than as a key or a tag), and the downloaded cv read back from the file:
A4, and carrying the name, the year, the city and the gallery

### R103 — Nothing on the site says what a painting costs · met
Not the page, not the structured data, not the offer that says the painting is
for sale. The offer carries where to ask — the painting's own page, which is
where the button that opens the enquiry sits — and no figure at all.

This is a decision rather than an omission waiting to be filled in. A price is
answered to whoever asks for it, and a published one is an anchor far easier to
set than to move.
*Proven by:* `seo-title.strategy.spec.ts` "never says what anything costs"

### R14 — The sitemap lists what exists · met
Generated from the prerendered output, with `lastmod`.
*Proven by:* `scripts/generate-sitemap.mjs` runs in the build

---

## Texts

### R15 — Writing about the work is referenced, not copied · met
`/press` links to each piece of outside writing with publication, author and
date. Nothing is reproduced: those texts belong to the outlets that ran them.
It lived at `/texts` until the texts he writes himself took that address, and
the references moved to `/press`.
*Proven by:* `press.component.spec.ts` "renders one entry per published
reference", "links out to every source in a new tab"

### R263 — The texts he writes are published in full, in both languages · met
`/texts` lists the texts the artist has written, each a link to its own page at
`/texts/:slug` where the essay is kept in full, signed with the one fixed
byline, its footnotes rendered from the `[n]` markers in the body. He writes one
language and the backend translates the other on save; the build prerenders
every text so each page is whole in the html without javascript, and a text
minted since appears a moment later. Writing, editing and deleting are behind
his wallet.
*Proven by:* `footnotes.spec.ts` for the `[n]` parser; `text.component.spec.ts`
"links a [n] marker down to its footnote by the page’s own path, not a bare #"
and "shows the title and the fixed byline"; `texts.component.spec.ts` "lists one
entry per text, with a title and a preview, each linking to its page"; and
`texts.service.spec.ts` "loads the list once and finds a text by its slug"

---

## Studio

### R16 — One wallet, and only one · met
The studio opens only for **one Ethereum address**: the certificates
contract's own `owner()`. Any other wallet is refused, including one that
signed this site's exact words correctly a moment ago. The browser decides
nothing — it checks the address and the age so the interface can say something
useful, and the api recovers the signature on every request, which is the half
that counts.

**A Google account is no longer a way in.** It was, for a year, beside the
wallet; see R38 for why it went and what it was costing. A Google token minted
for the site is now refused by the api outright, whatever account it belongs
to, because the only audience the guard still admits is the Google Cloud SDK's
— which is the night's credential and not one a browser can be issued.

Measured against the deployed api rather than argued: a throwaway key signing
this site's exact words, under both of the conventions wallets use, and a
stranger naming his address in the text while signing with their own key, are
all refused 403, while his own credential answers 200 on the same endpoint in
the same minute.
*Proven by:* `admin-auth.service.spec.ts` ("refuses any other wallet", "treats
a Google token as no credential at all", "ignores a Google token left in
storage by the door that used to exist"), and the backend's own
`admin.guard.spec.ts`, which is where the signature and the audience are
actually checked (its B15)

### R17 — Signing in is remembered · met
The token is kept in localStorage and a returning visit is signed in without a
prompt.
*Proven by:* `admin-auth.service.spec.ts` "remembers the session"

### R18 — The page a certificate is prepared on is not public · met
Every guarded address is never prerendered, is excluded from the sitemap, is
disallowed in robots.txt and carries `noindex`, in both languages — the Spanish
twin redirects rather than 404ing, so it is as much a way in. The addresses a
page was called before are disallowed too, because they still redirect.

**The list failed twice the same way, and is no longer a list.** `/pendingmint`,
`/catalogue` and `/activity` were missing until 1.95.0; `/atelier` and `/pieces`
then went behind the guard and were never added either, and `/certificates` and
`/parts` arrived after that. Each time robots.txt was right about every address
anybody thought of, which is how a hand-kept list fails: quietly, by not
growing. A test now reads the route table, takes every route carrying
`adminOnly`, and asserts robots.txt disallows it in both languages.
*Proven by:* `app-routing.module.spec.ts` "disallows every guarded address, in
both languages"; `app.routes.server.ts`, `robots.txt`, `verify-render` (none of
them appears among the built pages)

> **Not a security boundary.** The site is static: the bundle is public and
> localStorage belongs to the reader, so the guard decides what the interface
> shows and nothing more. Anything these pages are given to hold must be
> protected by the backend verifying this token — signature included — on every
> request.
>
> `/publish` is the first page where that matters rather than being
> hypothetical, and it is why every route behind it is guarded on the backend
> too: the guard here decides whether the page is drawn, and the backend decides
> whether anything happens. Reaching the page without the account gets an empty
> list, because the requests it makes are refused.

### R73 — Reels are watched before they go out · met
A page of his own at `/publish` lists the reels the nightly run has made and not
published: the video, the caption it would go out with, and the date it was
made. Each can be published as it stands, thrown away, or downloaded.

**Instagram has no draft an API can write to.** Publishing is a media container
followed by a `media_publish` call, and a container left unpublished is invisible
in the app, cannot be edited, and expires in a day. So there is no "save it as a
draft and edit it in the app later" to build. Downloading the file and posting it
from the phone is the way to edit one, which is why the page offers the file: the
video is at a public url in the bucket, which is how Instagram fetches it anyway.

**The caption is his to rewrite before it goes out, in two halves.** The
technical sheet in one box and the critic in another, because they are two
different things: one is generated from the catalogue and the other is his
writing. What is on screen when he presses publish is what is sent, recorded
and published, saved or not. Each reel keeps its own edits.

**The critic box holds the essay's own markdown, and can be saved.** A second
button, *Update critic*, writes it back over the essay through the same route
the artwork page uses — so a correction made here is a correction everywhere the
essay is read, not just on one video. The two are deliberately separate acts:
publishing changes nothing about the essay, and saving publishes nothing.

That box has to hold the markdown rather than the caption's copy of it. The
copy has been flattened and trimmed to fit Instagram, and saving it back would
truncate the essay, drop its links, and have the truncation translated into the
other language. The caption is composed from the body on the way out instead.

**A reel can go out with no critic at all.** Clearing that box publishes the
technical sheet alone: not every painting has a critic, and one that has none is
still worth showing. The character count says so before the button is pressed,
so a caption half its usual length is a thing seen on the page rather than
afterwards on Instagram. Saving an empty critic over a stored one is still
refused — the two acts stay separate, and publishing without a critic must not
empty the essay on the artwork's own page.

**Neither box is filled with nothing by accident.** A reel made before the
caption was kept in two parts carries only the composed text, and the page drew
two blank boxes for it —
which is what he opened it and found. The backend fills the halves in now, and
the page splits the caption itself if they are still missing, so an old reel, an
old backend or an oddly written document all give him something to edit rather
than nothing. That is about a box the page failed to fill, which is a different
thing from a box he emptied on purpose.

A count sits under the pair, warning rather than blocking: past 2200 characters
the backend trims the essay at a sentence, which is what it has always done, so
nothing is lost by pressing publish.

**An empty queue and a server that did not answer are told apart.** Both leave
the page with nothing on it and only one of them means everything is working;
saying "nothing is waiting" when the request failed is the reassuring answer and
the wrong one.

After publishing or discarding one the list is asked for again, so a reel that
has gone cannot be published twice from a stale page.

**Discard asks twice.** It deletes a video that took minutes of ffmpeg to make
and its button sits beside the one that publishes; the first press arms it and
says "Really discard?", the second does it. Reaching for publish disarms it
rather than counting as the confirmation.
*Proven by:* `publish.component.spec.ts` (23 tests, including "a reel with no
critic" (3 tests — the empty half sent rather than held back, the page saying
the caption will be the sheet alone, and an empty critic still refused a save),
"offers the sheet and the critic separately, to edit", "publishes what he rewrote, not what was
drafted", "updating the critic" (5 tests, including "publishes nothing"), "a reel that arrives without its halves" (3 tests, including "never shows an empty box"),
"warns that a long caption will be trimmed, and still publishes", "keeps each
caption to its own reel", "tells an empty queue apart from a server that did not
answer", "asks again once one has been dealt with", "asks before throwing one
away", "forgets an armed discard when the other button is used"), and backend
B26 and B29

---

## The studio

### R20 — A photograph can be squared up · met
The studio takes a photograph of a painting and the painting's real width and
height, finds its four corners, and returns it as a rectangle of exactly those
proportions. Corners that were found wrong can be dragged.

The corners are found by separating painting from wall — the wall being one
flat colour, the painting differing from it in colour or in carrying texture —
and fitting the four sides of that silhouette, then moving each side onto the
boundary at full resolution. Deliberately *not* by looking for strong straight
lines: a painting's rim against the wall is frequently the faintest line in the
photograph, while the boldest belongs to the composition inside it.
*Proven by:* `detect-corners.spec.ts` (a painting the same tone as its wall; a
painting whose internal cross outvotes its outline), `quad.spec.ts`
(`correctedSize`), `prepare-photo.spec.ts` (`warpPerspective`, `preparePhoto`)

> Measured on real paintings from the catalogue, projected onto a wall across
> three wall tones, two framings and two lighting conditions: 23 of 24 found
> within 15px on a 1600px photograph, most within 3px. Measured again on a
> canvas laid on textured stone, as the artist photographs them: clean stone and
> realistic moss within 3px; a shadow gap along the rim leaves about 9px of it
> in the crop, since whether a dark seam belongs to the painting is genuinely
> ambiguous; moss covering half of one side needs correcting by hand. Any corner
> can be dragged, so a miss costs a moment rather than the result.

### R21 — No pixel is invented · met
The corrected image is never enlarged beyond the detail the photograph holds
along either axis: the largest rectangle of the right proportions that fits
inside the measured edges. Nothing is generated — every pixel is resampled from
the photograph, never synthesised by a model.
*Proven by:* `quad.spec.ts` "never enlarges either axis", `prepare-photo.spec.ts`
"never enlarges the photograph it was given"

### R25 — A side that the lens bent can be described as a curve · met
Four corners describe a painting seen at an angle and nothing more: a lens bows
the long sides, and a stretcher that has taken a bow bows them for real. Each
side carries the two control points of a cubic Bézier, dragged like the corners
and drawn as the curve they make.

A control point moves square to its side and in no other direction. Free in two
dimensions it could also slide *along* the side, which bends nothing: it changes
how fast the side is travelled, so the correction reads faster through one
stretch of the painting and slower through the next, and one part comes out
bigger than it is with its neighbour smaller. Nothing showed it — the outline
still ran through the corners and still looked like the edge of the canvas — and
the certificate was of a distorted painting. A bow is held as two distances from
the chord, so the slide cannot be expressed rather than merely being discouraged,
and the control points follow a corner that moves without being carried.

The bow rides on top of the homography rather than replacing it. A patch fitted
to the four sides interpolates evenly between them and loses the foreshortening
that makes the far edge of a leaning canvas shorter than the near one, so the
perspective stays where it was and each side's departure from its own straight
chord is added to it. Every departure is zero at a corner, which is what keeps
the corners exactly where the correction put them.
*Proven by:* `edge-bows.spec.ts` — straight sides produce byte-identical output
to having no bows at all, the corners do not move, a card photographed through a
bend comes back more than twice as close to the original as ignoring the bend
does, and the curve drawn on screen departs from its chord by exactly what the
warp underneath it applies. `edge-bows.spec.ts` "a bow never moves anything along
the side it bends" (5 tests — every side swept across the whole picture with an
enormous bow, the component along it zero to nine decimal places, and the
component across it not zero). `quad.spec.ts` "a bow can only leave the chord
sideways" (5 tests) and `photo-prep.component.spec.ts` "a handle cannot stretch
the painting along a side" (3 tests — a long drag along a side changes nothing,
the part square to it survives whole, and a bend outlives the corner beside it
being moved)

### R26 — Handles are wide enough to aim with · met
The corner rings are drawn at 46 px, and hold that size on screen however far
the picture is magnified under them. The handle is what the pointer sits on
while the corner underneath it is what has to be judged, so a wide ring is
grabbed anywhere along its edge and the hand stays clear of the point it is
setting. The cross marks the exact pixel.

The width was on a slider from 20 to 110 px, remembered between sessions, and
the artist never touched it: magnifying the picture is what it was standing in
for, and once the ring held its size through that there was nothing left for the
slider to do. A control nobody moves is a control in the way.
*Proven by:* `photo-prep.component.spec.ts` "aiming" and "going in closer"

### R93 — A photograph that arrived on its side can be stood up · met
A button above the stage turns the photograph a quarter turn clockwise, as many
times as it takes. A camera that recorded nothing about which way up it was held
hands over a painting lying on its side, and there is nothing else in the studio
that can put it right.

The pixels themselves are turned, so everything downstream — the warp, the
brush, the fingerprint — goes on working in one set of coordinates. The corners
turn with them and are renamed as they go: the corner that was at the bottom
left is the top left afterwards, which is the corner the straightening squares
to the top left of the certificate. Leaving them would give a certificate of a
sideways painting squeezed into the shape of an upright one. The brushed area
and every change kept with it come round too, since the mask lives in the
straightened rectangle and the painting arrives in it a quarter turn round.

**A second press while the first is still turning is ignored.** Half of a turn
happens after an await — the canvas is drawn, then the bitmap is decoded — so
two quick presses both read the same photograph and the same corners. The
picture came round once, both having worked out the same quarter turn from the
same place, and the brushed area came round twice, because that half is not
worked out from the picture but applied to whatever is there. A mask ninety
degrees out from the painting it was drawn on is the exact fault the paragraph
above exists to prevent, and nothing reports it: it is a corner brightened that
nobody asked for.
*Proven by:* `quad.spec.ts` "turnClockwise" (4 tests — the whole frame stays the
whole frame, a bent side stays the only bent side, four turns return),
`selection.spec.ts` "turning a selection with the photograph" (3 tests) and
`photo-prep.component.spec.ts` "the rotate button pressed twice" (2 tests: one
turn of the picture, and the brushed area round exactly once with it)

### R94 — The picture can be gone into without taking the page with it · met
The stage magnifies up to four times, and the corner rings keep the size they
had on screen while the picture grows under them — so a ring covers a quarter as
much painting at four times as it does at one. The outline and the rings thin in
step, because a line drawn over the very edge being matched hides the thing that
going in close was for. Zooming the browser was the way round this before, and
it takes every control on the page with it.
*Proven by:* `photo-prep.component.spec.ts` "going in closer" (4 tests — the
bounds, the transform on the stage, the ring drawn at half its width when the
picture is doubled, and no transform at all when the whole photograph is shown)

### R102 — The varnish can be taken off, and the brushwork left on · met
A tick in the studio takes the glints a gloss surface returns off the
photograph: 2,235 of them on one 2006 canvas, covering a third of a per cent of
the picture and making the whole of it read as though it were behind glass. Off
by default, and a tick rather than a slider — a glint taken off by half is a
dimmer glint, not a mended one.

What is measured is the least of the three channels, because what is reflected
is the lamp rather than the paint and white light lifts all three at once. What
it is compared against is the best of four openings, along the horizontal, the
vertical and both diagonals: a stroke, however fine, is long in one direction,
survives the opening that runs along it and registers as nothing, where a glint
is small in every direction and survives none. Against a single square opening
instead, this found a quarter of the picture and took the fine strokes out of a
splash of wine with it.

What goes back is the average of the neighbours that are not themselves glare,
over a mask grown and softened first — mend only the core and the bright rim
stays where it was, which reads worse than the glint did. The size a glint is
looked for at is taken from the photograph, since a speck is the same size on
the canvas and a different number of pixels in every photograph of it.
*Proven by:* `shine.spec.ts` (14 tests — nothing found on a clean painting, a
glint found and mended to the paint around it in the paint's own colour, its rim
covered, a fine stroke left alone in each of the four directions, a broad light
passage left alone, and the rest of the picture untouched to the byte) and
`prepare-photo.spec.ts` "taking the shine off" (4 tests, including that it
happens before the sliders)

### R101 — Measurements that do not match the corners are questioned · met
The studio compares the shape the four corners describe with the shape the typed
height and width describe, and says so when the two disagree by more than six
per cent: how far the painting would be stretched, and what it measures with the
corners where they are — both ways round, since the artist knows which of the
two numbers they measured properly.

A word and never a refusal, and only while "square the picture up to these" is
on; with it off the picture keeps the corners' own shape and there is nothing to
warn about. Six per cent is wide enough to sit out an angled photograph and
narrow enough to catch a measurement that is simply wrong.

It exists because of one: a canvas 23 cm across and 30,7 tall, typed in as
27,33 × 23. The corners were on the canvas and the correction did exactly what
it was asked — it squares the picture to the numbers, so it is the picture that
gives — and the painting came out an eighth too wide with nothing said. The
photograph proves the point: opposite edges of the canvas in it differ by under
1.2%, so the camera was square-on and what it saw is what the painting is.
*Proven by:* `quad.spec.ts` "squaringMismatch" (6 tests, on the measured corners
of that photograph — agreement, an angled photograph tolerated, the eighth
caught, both ways of putting it right, and the same answer whichever way up the
painting stands) and `photo-prep.component.spec.ts` "measurements that do not
match the corners" (5 tests)

### R100 — A waiting certificate can be corrected where it waits · withdrawn
Every row on the waiting list opened into the fields the studio asks for and
saved them against that certificate, because nothing on the list had reached
the chain and every fault the migration's audit found was a typed one.

Withdrawn with the waiting list itself (R84). A prepared certificate is still a
record the api can amend; there is no longer a page here that does it, and a
certificate wrong enough to matter is prepared again.
*Proven by:* nothing — the page this described has been removed
*Withdrawn because:* the list it hung on could not do the thing it existed for
### R99 — The photograph can be taken back off a prepared certificate · withdrawn
Every certificate on the waiting list carried the download button the artwork
pages carry, offering the full stored file and the medium size — because a
prepared certificate is the one place the photograph exists in full and cannot
be reached.

Withdrawn with the waiting list itself (R84): there is no page that lists a
prepared certificate any more, so there is nowhere for the button to be. The
file is still in the originals bucket under the token id.
*Proven by:* nothing — the page this described has been removed
*Withdrawn because:* the list it hung on could not do the thing it existed for
### R98 — The sliders stay where they were left · met
Brightness, temperature, whites, darks and colour keep their positions between
photographs and between sessions, so the next picture opens with the correction
already set. A studio is one room with one set of lights: the correction one
photograph needs is very nearly the correction the next one needs, and starting
every picture at nought meant finding the same numbers again each time.

Written down when the artist moves a slider, and when they say the photograph
needed nothing — both are statements about the room. Never written down when
the component zeroes the sliders itself, which it does to keep a change where it
was made; that is bookkeeping, and saving it would throw the settings away the
moment a brush was picked up.
*Proven by:* `photo-prep.component.spec.ts` "the sliders stay where they were
left" (6 tests — written down, still there for the next photograph and for a
fresh page, being told the photograph needed nothing remembered too, the
brush's zeroing not remembered, and nought when nothing was ever stored)

### R96 — The view is moved with the hand, not with the scrollbars · met
Holding the space bar and dragging moves the magnified picture under the
pointer, the distance dragged and the direction dragged — the hand tool every
other program has. Held rather than switched on, because panning happens in the
middle of placing a corner and a mode you have to leave and come back to is a
mode you forget you are in.

The space bar already means something, so it is taken only where it is worth
taking: a photograph on the stage, magnified past one, and the focus not in a
box being typed into, a list, or a checkbox. Buttons and sliders give it up,
which is the one real cost, and Enter still presses a button. Nothing is
brushed and no corner is dragged while the hand has it.
**The hand is its own class now**, `photo-viewport.ts`, the way `photo-brush.ts`
and `photo-rights.ts` already were. It held the magnification, whether the hand
was down and where the view was when it went down, inside a component of 1577
lines doing seven jobs — so none of it could be asked anything without a
photograph, a canvas and a real pointer. Moving it turned up one rule that was
only ever implicit: a pointer-up lets go of the view without putting the hand
away, because the space bar is still held and the next drag pans again. Putting
it away there would have dropped out of hand mode mid-gesture, and nothing would
have failed.
*Proven by:* `photo-viewport.spec.ts` (17 tests — the key claimed only when
there is a magnified photograph, left alone while typing and when there is no
photograph at all, released on keyup, the view moved by exactly the distance
dragged the other way, the hand kept through a pointer-up while the key is down,
both hand and grab dropped on losing the window, and the magnification bounded
at either end); and `photo-prep.component.spec.ts` "moving the view" (7 tests,
including that no mark is left by a brush that is in hand)

### R97 — The two ends of the scale move separately, and the colour with them · met
Whites, darks and colour are three sliders where whites and darks were one.
That one stretched both ends away from mid grey together, and a canvas
photographed against a lit wall generally needs one of them: whites that have
gone grey over blacks that are already black, so moving both was a choice of
which to get wrong.

Which half a pixel belongs to, and how far into it, is read from the pixel's own
brightness — so each slider reaches the end it is named for and leaves the
middle where it is. Splitting hard at mid grey instead would put a crease across
every smooth gradient, which is exactly what a wall behind a canvas is. Colour
is measured from each pixel's own grey, so a hue stays where it is while it
gets stronger or weaker, and something already grey does not pick up a cast.
*Proven by:* `adjustments.spec.ts` "the whites" (3 tests), "the darks" (4 tests,
including that the deep shadow moves further than the half light) and "the
strength of the colour" (4 tests, including that grey stays grey and the
brightness is kept)

### R95 — A certificate that is stored leaves an empty studio · met
Saving or signing a certificate clears the whole page, not only the form: the
chosen file, the photograph on the stage, the corners, the measurements, the
brushwork and the magnification all go, leaving the studio as it opens. The
corrector hears this through the same handoff the form asks for the photograph
on, counted rather than flagged so a second certificate clears it again.

**The measurements were the one thing it left behind**, and this said they went
— the clearing listed them and the test that proved it checked the corners and
the magnification. So the next painting opened on an empty stage with the last
one's height and width already typed, ready to be squared up to, and that is
the one field here the artist is deliberately never given a starting point for:
a measurement already in the box is a measurement nobody reads before pressing
on, and a wrong size on a certificate looks exactly like a right one.
*Proven by:* `handoff.service.spec.ts` (the count, and the held
photograph dropped) and `photo-prep.component.spec.ts` "starting again" (the
corners, the magnification, the file chooser back on the page, and the two
measurement boxes empty)

### R27 — The file says whose it is · met
The corrected jpeg carries the artist's name and a copyright notice as both exif
and xmp, with the name remembered between sessions. A canvas encodes a jpeg with
no metadata at all, so every corrected painting used to leave the studio
anonymous.

Both are header segments ahead of the compressed image, so writing them moves no
pixel. Accented names survive: exif calls these fields ASCII, which has no room
for the á in the artist's own name, so they are written as utf-8 — as every tool
worth the name reads them — and the xmp block carries the same text in a format
that specifies utf-8 outright.
*Proven by:* `jpeg-rights.spec.ts` (11 tests, including the scan data being
copied through byte for byte)

### R28 — The artist can rewrite an essay from the page it is on · met
Signed in as himself, an edit button sits under the text; it opens the markdown
the html was made from, not the html, and saving replaces the text. A save that
fails leaves what was written on screen rather than losing it.
*Proven by:* `artwork-critic.component.spec.ts` "for the artist" (6 tests)

### R29 — A reader sees an essay and nothing else · met
No edit button, and no word about whether an essay has been edited. The page
does not even ask the authenticated route, and the backend strips the flag from
the public one, so it is absent rather than hidden.
*Proven by:* `artwork-critic.component.spec.ts` "for a reader" (3 tests), and
`critics.controller.spec.ts` in the backend

### R42 — The writing is identifiable as writing about the painting · met
An artwork page carries an `Article` whose `about` is the `VisualArtwork` on the
same page, with the essay's own headline, its language, and when it was
published and last changed. The catalogue entry already said what the painting
is; this says the page also holds several hundred words written about that one
work, which is the only thing on the site that exists nowhere else.

The author is **Juanma Moreno Sánchez**. A model drafts and he corrects and
publishes under his own name on his own site; whose the writing is, is his to
say, and it is the answer a reader and a search engine are entitled to.
*Proven by:* the built pages, which carry four structured-data blocks where they
carried three

### R43 — A changed essay is dated as changed · met
A page carrying an essay states when that essay last changed, and the sitemap
uses it. Before, all 388 entries carried the date of the last build, so every
deploy announced that the whole catalogue had been rewritten — a signal always
reading "just now" is worth nothing and is liable to be ignored. The dates now
spread across the days the writing actually happened.
*Proven by:* the built sitemap, whose lastmod values span eight distinct dates
where they were previously one

### R44 — A painting's subjects are written at mint, on his machine · met
The literal things in a painting — *a deer, a swimming pool* — are listed by the
same kind of local vision model that writes its description, from the same
frontal view, on his own machine rather than by a billed call. The backend owns
the instruction, served at `GET /descriptions/:tokenId/subjects-brief` — the two
prompts, the painting's frontal view and whatever description is already stored —
so the two languages have one home and the writer cannot drift from it, the same
arrangement the essay brief has. The stored description is read there, never
generated, so a pass over the whole catalogue cannot bill a Gemini call per
painting that has none yet. The catalogue page's **Write missing subjects** runs
the model over the frontal view and posts the result back beside the description,
where it is cleaned of the bullets, numbers and duplicates a model leaves around
a list and capped at eight. The browser does it because the model is on his
machine and the store is Cloud Run's, and only the page reaches both — the same
reason the essay is written there. The route that stores them is behind his own
account, because they become the `alt` of a public page.

**One button catches up the catalogue and keeps up with it.** It writes the
subjects of every painting shown that has none, skipping those already done; run
over the whole catalogue once it backfills the paintings minted before this, and
run again after a mint — a number searched first narrows it to that one painting —
it writes only the new one. Free, because the model is local. A painting with no
description yet is left for its page to write one first, and reported, not guessed
at.
*Proven by:* `subjects-backfill.component.spec.ts` (both stored languages written,
a painting whose subjects are already there skipped with no model call, a language
that had subjects kept while only the empty one is filled, a painting with no
description left alone, and a failure recorded while the run carries on) and
`descriptions.controller.spec.ts` in the backend (the subjects kept beside the
description, cleaned of a model's bullets and numbers and capped, an entry without
them left the shape it was, and the per-painting brief handed to the service)
*Checked by:* the backfill run over the catalogue, and #153 reading *a deer, a
swimming pool* in its alt text and keywords afterward

### R40 — A painting's snippet is its facts, and what is in it is searchable · met
The meta / Open Graph / Twitter description of an artwork page is its technical
sheet — *title — medium, size, year. Painting by Juanma Moreno Sánchez* — rather
than the opening of its prose cut off at whatever a search result had room for.
It is the same shape for every work and says what the thing is; the written
description was a snippet that got truncated mid-thought by somebody else's rule,
and it belongs where it is read whole: the page, and the structured data.

**What is in the painting is written where search can read it.** The literal
subjects — *a deer, a swimming pool, a girl* — are the image's `alt` (so a
screen reader names the canvas rather than reciting an exhibition label, and so
the page can be found by what is in it), and the artwork's schema.org
`keywords`. They are written by the vision model on his machine beside the
description (see [R44](#r44)) and are absent only for paintings described before
this existed; where there are none the `alt` falls back to the written
description, as it always was.
*Proven by:* `art-piece.component.spec.ts` (the meta description built from the
traits, the subjects used as the alt and passed to the structured data as
keywords, and the fall back to the description when a painting has none) and
`seo-title.strategy.spec.ts` (the `keywords` written into the artwork's
JSON-LD), with the generation and storage proved in the backend (see [R44](#r44))

### R41 — The paintings are findable as pictures · met
The sitemap carries the image on each page and what it is called, so the
catalogue can be reached through an image search — which for a painter is a
first way in, not a secondary one. Read back out of the prerendered html, so it
can only ever name an image the page really shows.
*Proven by:* the built sitemap, 388 urls each carrying an image, 163 of them
distinct, with the image namespace declared and nothing left unescaped

### R38 — The studio session outlives Google's hour · withdrawn
A Google identity token expired after an hour, and was renewed a few minutes
before that, silently, so the studio did not stop recognising the artist in the
middle of what he was doing. Google's script was never fetched at all on a
browser that had not signed in here, which is every reader of the catalogue.

Withdrawn with the Google door itself. A wallet session lasts a week and cannot
renew silently — a signature needs a person — so there is nothing to keep
alive: the week ends with him pressing the button again. What the renewal was
holding up came down with it, and all of it was weight: Google's script in the
page, three of Google's hosts in the site's content security policy, a second
set of credentials guarding the same room, and a door that never worked inside
a wallet app's own browser, which is where he most often is. `script-src` now
names no outside host at all, which is a stronger thing to be able to say than
anything this requirement ever claimed.
*Proven by:* nothing — the renewal this described has been removed
*Withdrawn because:* the credential it renewed is no longer a way in (R16)

### R39 — The way in and out is his alone · met
Signed in, the last icon in the bar opens the workshop menu, and every address
behind the guard hangs off it, along with the way out. One place to add the
next private page, and one menu a reader can be certain does not appear for
them.

**And the only way out.** The certificates page carried the signed-in address
and a Sign out of its own, from when it was a page arrived at directly. The
menu reaches every private page and already had both, so the copy at the foot
of the one page worked on most was noise. It sits in the same template as the
rest of the menu, so on a narrow screen it travels into the drawer with
everything else.

Signed out, the same icon is the door (R109). It used to appear only on a
browser that had signed in here before — so that signing out could not take
away the way back — and it is now shown to everybody, which leaves no state in
which the way back is hidden. An unmarked door costs nothing: what is behind it
is a wallet signature, and knowing the address gets nobody through it.

Not translated, alone among the menus: these pages exist at one address rather
than two and are written in one language, so a Spanish label would promise a
Spanish page that is not there.

**Every entry is a noun naming one kind of thing, in the order the work is
done**: status, then what is waiting to be decided about, then the workshop
that makes it. "Waiting" was part of two of the names and said the same thing
twice while hiding that three of them are the same shape — something a machine
made overnight, waiting to be published or binned. What is waiting is a count
beside a name, not part of it.

None of it is a security boundary — the guard on each route decides what is
drawn and the backend decides what happens. This decides only what is offered.

**And the proof is now the route table, not a list.** "Every address behind the
guard hangs off it" was false for two of them: the atelier and the pieces page
were added behind the guard and never linked, so the only way to either was to
type it. Both tests passed, because both compared the menu against a list that
was missing them too. A list notices a page it already names and nothing else,
so the check now reads the routes, filters the ones carrying `adminOnly`, and
asserts the menu offers exactly those.
*Proven by:* `top-menu.component.spec.ts` "shows a reader the door and none of
what is behind it", "leaves the door once the session has lapsed", "gathers
the private pages and the way out", "links each of them to its own address",
"offers every page the guard protects, counted off the route table", "signs out
from inside it"; `admin-auth.service.spec.ts` (the marker outliving a
sign-out), and the browser probe across both states

### R37 — The artist can see which essays he has been over · met
The catalogue can be narrowed to the artworks whose essay has been corrected by
hand, or to the ones still waiting, with a count of how many are done. An
artwork with no essay at all counts as waiting, which is what it is.

Only the artist sees the control, and it is not merely hidden from everyone
else: the flag comes from a route behind his own account, so a reader who looks
at the network gets nothing to hide. The whole catalogue is answered in one
request rather than one per artwork.
*Proven by:* `art-pieces-list.component.spec.ts` (5 tests, including that a
reader is shown no control), `critics.service.spec.ts` (`editedByArtwork`) in the backend

### R36 — A painting an essay cites can be seen without leaving · met
The essays link to other paintings in the catalogue by their full public
address. Resting the pointer on one of those links shows that painting beside
the pointer, with its title, staying on screen and clear of the pointer itself,
and going away when the pointer leaves. Links to anywhere else do nothing.

The web-sized copy is loaded, and only once the pointer has reached the link:
the artwork is already in the session, so the ~1000px copy (under a hundred
kilobytes) is all that is fetched — the on-chain thumbnail alone looked like big
pixels at the preview's size, and the multi-megabyte original is what following
the link is for, never a hover.
*Proven by:* `artwork-link.spec.ts` (`isExternalLink`/`externalizeLinks` tests
included), `artwork-critic.component.spec.ts`
("previewing a painting the essay cites", 4 tests, including that the preview
uses the web copy and that a citation leaving the site opens in a new tab)

### R279 — A link in an essay that leaves the site opens in a new tab · met
The essays are handed over as markup and cite outside sources — museums,
Wikipedia, galleries. A link to another host opens in a new tab (`target="_blank"`,
`rel="noopener noreferrer"`), so following a citation does not navigate the
reader off the painting; a link to one of our own pages, however it is spelled,
is left to navigate in place, which is also what keeps the hover preview and
in-app navigation working on the cited paintings.
*Proven by:* `artwork-link.spec.ts` ("opening essay citations that leave the
site in a new tab", and the `isExternalLink` tests), and
`artwork-critic.component.spec.ts` ("opens a citation that leaves the site in a
new tab, but not a link to our own work")

### R35 — Where a painting has been found is grouped by site · met
The list of pages a painting appears on is gathered by site: one row per site,
carrying how many pages it accounts for, opening on click. Sites with a single
page stay a plain link. Ordered busiest first, ties broken by name so the list
does not reshuffle between visits and look as though it changed.

Grouping is the point: one place can be a great many pages — a painting used as
a record sleeve appears once for every listener who saved it — and listed flat
those bury the one genuinely new site among them.
*Proven by:* `link-groups.spec.ts` (11 tests, including the record-sleeve case),
and the browser probe against token 71, whose ten pages are all one site

### R32 — The size is never typed twice · met
The width and height boxes arrive filled: with the last size given, or on a
first visit with the proportions of the photograph itself, which keeps the
button live from the start. Focusing a box selects it, so replacing a value is
one gesture.
*Proven by:* the studio probe (filled on a first visit, and the size given is
offered back on the next photograph)

### R33 — A corner is taken hold of, not moved · met
Pressing a handle does not move the corner under it. The offset between pointer
and corner is kept and added back on every move, so the corner travels exactly
as far as the hand does — which is what lets a wide ring be grabbed by its edge
while the point it marks stays visible.
*Proven by:* the studio probe (the corner does not shift on press, and follows
the pointer afterwards)

### R24 — The photograph is visible while it is being corrected · met
The opened photograph is shown as large as the window allows, with its four
corners drawn over it, and each corner can be dragged. Each handle carries a
cross so the corner is placed on a point rather than somewhere under a circle.
This is what makes a mis-found outline recoverable rather than fatal.
*Proven by:* the studio probe (the preview canvas is painted and fills the
window; each handle has both strokes)

### R63 — Softness is reported, never repaired · met
Parts of the painting that came out soft are named. Blur is told from flat paint
by the ratio of fine detail to coarse: flat paint has neither and is not judged.
Nothing is sharpened — the report says the photograph wants taking again.
*Proven by:* `prepare-photo.spec.ts` "focus" (3 tests)

### R64 — Every correction reports what it did · met
Each of the five passes says whether it acted and why: the lighting, the glare,
the colour temperature, the tones, and the focus. A pass that found nothing
wrong says so rather than staying silent.
*Proven by:* the studio probe, which reads all five lines back

### R65 — The private pages have no Spanish twin, and do not 404 · met
`/es/certificates`, `/es/door` and the rest lead to the English pages rather
than to the 404. They are one person's workshop and are written in one
language, but the language switcher builds its target from the address alone.

**Every name these pages have ever had still answers.** `/studio` became
`/mint` when the atelier arrived and the two names read as the same room, and
`/mint` and `/pendingmint` became `/certificates` when the queue of
certificates waiting and the form that writes one stopped being two pages. All
of them, and their Spanish twins, redirect to where the page is now: they are
in his bookmarks, and a renamed page should not become a 404 for the one person
who uses it.
*Proven by:* `app-routing.module.spec.ts` "sends the Spanish address of every
one-language page back to it", "still answers at every old address, by sending
it to the new one", "no longer draws a page at the old address", and "declares
them before the parent that would swallow them" — which is the fault that made
every Spanish admin address a 404

### R225 — A page drawn in the browser can be opened directly · met
Four routes are not written out as files — `/pieces`, `/atelier` and
`/generative/:id` in both languages — because a canvas needs a browser to
exist at all. A static host has no `generative/ipad-light/index.html` to
answer with, so a link to one, a refresh on one, or a bookmark of one has
nothing behind it. GitHub Pages answers a path it has no file for with
`404.html`, and because that file is the application, the router reads the
address and draws the right page. The status stays 404; the page is correct.

**The fallback is the empty client shell, not the home page.** It used to be a
copy of `index.html` — the prerendered home page, 200 KB of its markup — so a
refresh on one of these routes painted the whole home page for the moment the
bundle took to boot and route, then swapped to the right one: a visible flash of
the wrong page, worst on the guarded pages a refresh lands on most. It is a copy
of `index.csr.html` now, the same application with an empty `<app-root>` and no
prerendered body, so the miss shows only the site's background until the router
draws the real page.

**This worked and nothing in this repository knew it.** `404.html` was written
by `angular-cli-ghpages` at publish time as a default of that tool — not by
the build, not named anywhere, and not checked. The day the default changed,
every one of those routes would have started showing GitHub's own 404 page
with nothing here failing. The build writes the file itself now, so what is
published is what was built and verified.

It is also why none of these pages could be tested. The e2e suite runs against
`dist`, which did not have the file, and `serve-dist.mjs` served files and
nothing else — so the first test to open a generative page failed on a page
that works in production. The server answers `404.html` on a miss now, as
Pages does, and still answers 404: a prerendered page missing from the build
is still a miss here, and `verify-render` has already failed the build by
then.
*Proven by:* `published-sketches.test.mjs`, every test in which opens
`/generative/:id` against the built site and would fail on the bare 404 — and
`write-404.mjs`, which exits 1 rather than writing nothing if the empty client
shell it copies is not in the build.

### R226 — The catalogue can be walked from the paintings themselves · met
A reader who has opened one painting can reach the one before it and the one
after it without going back to the catalogue, and keep going — from the newest
work to the oldest, or the other way — on the thumbnails at the foot of the
page alone. That is what the strip under a painting is for, and everything
about how it is built follows from it.

**So it is a window on the catalogue in year order, centred on the painting
being read**: half of it newer, half older, both directions always on the
page. Only the two ends of the catalogue have one side to offer, and there the
whole window goes to the side that exists.

It was the painting's own year and nothing else. That is right for 2024, which
has thirty, and a dead end for everything thin: a year holding two paintings
offered one tile, the years holding one offered a heading over an empty row —
the one painting of that year being the one on screen — and no year offered a
way out of itself in either direction.

**Twelve thumbnails at least, and two full rows at least.** A count rather
than a number of rows, because two rows is twelve on a desktop and six on a
phone — and a phone is where a reader is walking the catalogue rather than
scanning it, so a phone gets four rows of three. **Two years at least**,
however many the middle of a busy year has to offer: a grid drawn entirely from one year does not show a reader where they
are, and the window widens until a second year is on it however many
thumbnails that takes. **And no half-empty row** — the window grows to the end
of the row rather than leaving a gap, and is short only at the ends, where the
catalogue itself runs out.

**And it steps a whole window at a time, without leaving the painting.**
Clicking a thumbnail carries the reader half a window — the next window being
centred on where they landed — so half of every strip is what they just saw,
and it reads as stuck even while it is moving. Measured: the catalogue is
crossable by clicking alone, but a click advances six of twelve. Two steps
beside the heading move the window a whole page, left for newer and right for
older, each one off at the end of the catalogue. Paged to one end and then to
the other, the strip has shown every painting but the one being read, which is
the requirement in his words: from the miniatures alone, the first to the last.

The page is dropped whenever the painting changes. The window belongs to the
painting, and a page number carried onto the next one would open it somewhere
else in the catalogue for no reason a reader could see.

**The strip is always in year order**, whatever the reader last arranged the
catalogue itself by. It is read as a sequence rather than as a set, and sorted
by size it is not one. Their direction is kept: oldest first in the catalogue
is oldest first here.

**And the two buttons in the toolbar walk the same sequence.** There was only
the forward one, so the catalogue could be walked in one direction and the way
back was the browser's own button. It also stepped to `/artwork/5`, an English
address, from the Spanish page.

**From the keyboard, shift and an arrow.** The buttons are buttons and were
reachable by tab already, but that is eleven tab stops from the top of the
page to reach the one control a reader walking the catalogue presses over and
over. Shift because the bare arrows are taken — inside the viewer they move
between the photographs of this painting — and the shifted pair reads as the
same gesture one level up. Announced on the buttons with `aria-keyshortcuts`
rather than spelled into their names, since a screen reader reads the first as
a shortcut and the second as part of the name; the tooltip carries it for
everybody else. Never while anything is being typed into: he edits the record
on this page, and shift and an arrow in a text box selects a character.
*Proven by:* `art-piece.component.spec.ts` "the paintings offered under the
painting" (8 tests: that the two steps move the window a whole page without
changing the painting and come back to where they started, that each says when
there is nothing left that way, that the window is centred, that it goes to one side at
the end of the catalogue, that it never draws the whole grid from one year,
that it never leaves a row half empty, that it shows what there is when the
catalogue cannot fill the rows, and that a painting with nothing else in the
catalogue gets no heading at all); `art-pieces-list.component.spec.ts` "shows
exactly the artworks a caller names, and no others"; and in the browser,
`e2e/navigation.test.mjs` "walking the catalogue from a painting" (2 tests:
that the grid is whole rows of at least two, counted against the grid's own
column count, and that the two buttons step to the next painting and back
again without leaving Spanish, that shift and an arrow walks the catalogue
while a bare arrow does not, and that paging the strip to one end and then the
other shows every painting in the catalogue but the one being read — counted
against the catalogue page's own tally) — the page, the grid and the links agreeing,
which a unit test with the template stripped out cannot see; and
`art-piece.component.spec.ts` "walks the catalogue on shift and an arrow",
"leaves the bare arrows to the viewer, and a text box to whoever is typing"

### R30 — The result downloads as a JPEG · met
The corrected painting is offered as JPEG at quality 95, which discards far less
than the camera already did in making the file it came from.
*Proven by:* `photo-prep.component.ts` (`toJpegUrl`), and the studio probe,
which reads the saved blob's type back

---

## Reading the site

### R55 — The catalogue narrows to what has sold, or what has not · met
A picker beside the year, offering all three answers and holding one at a time.
Choosing puts a chip in the same row as the year chips, and taking the chip off
shows everything again; "both" is the absence of a filter and shows no chip.

Remembered on the reader's own device, and deliberately not in the address: the
year says which paintings a link is about and belongs in a url that can be
shared, while this says how somebody is looking, and putting it there would
give the catalogue several addresses for the same paintings.

The choice lives in a service because the two halves are nowhere near each
other — the picker is in the breadcrumb at the top of every page, the grid that
answers to it is the catalogue's own component, which is also rendered as the
strip of nearby paintings on each artwork page (R226). That widget is left
showing everything: the section around it decides whether to appear, and how
many years to reach for, by counting paintings without regard to this — so
narrowing its contents afterwards would leave a heading standing over a row
with holes in it, or over no row at all.
The two pickers read as one pair: both name themselves above the box, and the
value underneath sits on the same line as the words in the chips beside them.
The year keeps its label up although it is always empty — it clears itself
after each pick, the year having become a chip — and says "all" underneath
until one has been chosen, after which the chips say which years.

**And on a phone they wrap as a box rather than one at a time.** Loose among
the chips they wrapped wherever they happened to land: the year rode up beside
the breadcrumb and availability dropped alone onto the next line, against a
different left edge, so two controls meant to be read together looked like two
different kinds of thing. Phones only — from the small breakpoint up the whole
bar is one line already, and giving the filters a row of their own there cost a
tablet thirty-six pixels of its first screen to solve a problem it did not
have. Where that box sits is R237, and R240 is the third picker that joined
them.
*Proven by:* `availability-filter.service.spec.ts` (5 tests),
`breadcrumb.component.spec.ts` (12 tests), `art-pieces-list.component.spec.ts`
"narrowing by availability" (6 tests), `e2e/navigation.test.mjs` "the
availability picker" (3 tests, which check the counts add back up to the whole
catalogue), `e2e/small-phone.test.mjs` "puts two of them on one row and the
third underneath, all equal halves"

### R56 — A catalogue narrowed to nothing says so · met
When no painting survives the year and availability the reader has chosen, the
page says as much where the paintings would have been, in the language being
read. It is told apart from a catalogue that has not arrived yet, which shows
the spinner: saying "nothing matched" during a wait blames the reader's filters
for it.

The grid is not rendered at all when it is empty. An empty `mat-grid-list` does
not collapse — it keeps the height it had when it was full, some seventeen
thousand pixels — which put the message far below the fold on a page that
looked simply blank.

The strip of nearby paintings on an artwork page says nothing, having no
controls of its own to blame.
*Proven by:* `art-pieces-list.component.spec.ts` (4 tests),
`e2e/navigation.test.mjs` "a catalogue narrowed to nothing" (4 tests, one of
which checks where on the page the message lands)

### R45 — The catalogue is remembered as the reader left it · met
How it was sorted and in which direction, kept on the reader's own device and
never sent anywhere. A stored value the site has no case for is ignored rather
than obeyed, and the strip of nearby paintings on an artwork page — which
carries no controls of its own — never writes to it.

Filtering by material was tried and taken out again: it put rows of controls
above a page whose subject is the paintings. Availability came back as a picker
beside the year instead — see R55, which is remembered the same way.
*Proven by:* `art-pieces-list.component.spec.ts` "remembering how the reader
likes it" (5 tests), `preferences.constants.spec.ts` (5 tests),
`e2e/navigation.test.mjs` "comes back to the catalogue arranged the way it was
left"

### R46 — The site can be read on a dark ground · met
Following the system until the reader says otherwise, and then following the
reader — in both directions, so light on a dark system is honoured. The choice
is stamped on the document by a few inline lines in `index.html` before the
first paint, so the page never appears light and then turns dark. With no
choice made nothing is stamped and the stylesheet's `prefers-color-scheme`
rules decide, which is also what happens with javascript switched off.
*Proven by:* `theme.service.spec.ts` (7 tests), `e2e/navigation.test.mjs` "is
still dark on the next page after asking for dark"

### R47 — Nothing moves for a reader who asked for less movement · met
The tiles' entrance, the route cross-fade, the viewer's slide and the parallax
under the pointer all stop under `prefers-reduced-motion`. The parallax is
handled in the directive rather than in css: with only the transition removed
it would snap to the pointer instead of gliding with it, which is more movement
rather than less.
*Proven by:* the reduced-motion block in `styles.scss` and the guard in
`parallax-tilt.directive.ts`

### R48 — A keyboard reaches the page in one step · met
A skip link, first in the tab order and visible once focused, moves focus into
`<main>` — past a toolbar and its menus that otherwise had to be tabbed through
on every page. Everything focusable draws a visible ring, including the plain
anchors and buttons Material draws nothing for: the catalogue tiles, the
essay's own controls, the filter chips.
*Proven by:* `app.component.html`, the `:focus-visible` rule in `styles.scss`

### R49 — The viewer says what it answers to · met
Double-click for fullscreen, Escape to leave, and the arrow keys to move
between views of the same painting. All three had always worked and none had
ever been mentioned. Hidden on a touch screen, where no such gesture exists,
but named in the accessibility tree either way.
*Proven by:* `image-viewer.component.html`, and the prerendered pages, which
carry the text

### R71 — A sketch full screen has nothing over it · met
The button that puts a generative piece full screen is not drawn once it has.
The whole point of the state is that there is nothing on the screen but the
drawing, and a button floating over it was the one thing still in the way.

Nothing is lost by taking it away. The Fullscreen API leaves on Escape by
itself, and the browser says so on the way in; `fullscreenchange` is what
brings the button back, which is the same event Escape causes, so the way in
is there again the moment the sketch stops being full screen.
*Proven by:* `generative-piece.component.spec.ts` "takes the button away once
the sketch is full screen" and "brings it back when the sketch stops being full
screen", and a browser driven in and out of the state twice

### R50 — A red dot needs no key · withdrawn
A sold painting carries a red dot and the catalogue says nothing else about it.

There was a key beneath the controls — "A red dot marks a piece that has been
sold" — drawn whenever a sold piece was on screen. It was added because the dot
was drawn and never explained; the artist has taken it away again, on the
grounds that a red dot on a catalogue of paintings is not a thing a reader has
to be taught.

**The word beside the dot stays**, out of sight on the tile's own label. That
is what a screen reader is told and what survives the page being turned into
plain text — a dot is a colour and a border radius, and neither of those is
read aloud. See `R103`, which is the half of this that had to survive.
*Proven by:* nothing of its own any more; `R103` proves the word that remains,
and `art-pieces-list.component.spec.ts` (28 tests) covers the page it was on.

### R51 — A first message is not cut off mid-thought · met
The contact form accepts 2000 characters rather than 256, which was about three
sentences. The backend had always accepted 5000; this was the page's own limit.
Going over it now says so, where before it blocked the form and showed an empty
error.
*Proven by:* `contact.component.ts` (`MESSAGE_MAX_LENGTH`, `getMessageError`)

### R52 — The page is about the painting on it · met
Pressing "next" does not rebuild the artwork page: the route is the same
`/artwork/:id`, so Angular keeps the components and changes the parameter, and
anything held in a plain signal survives the move.

What has been saved names the painting it belongs to, so one painting's essay
can never appear under another's title — not even for a frame. The editor closes
when the reader moves on, because saving what was left in it would write one
painting's words onto another. The description is dropped rather than left
standing, since it is the picture's alt text and the page's description for
search. And an answer that arrives after the reader has gone is filed under the
painting it was asked about, not the one now on screen.
*Proven by:* `artwork-critic.component.spec.ts` "moving to the next painting"
(6 tests), `art-piece.component.spec.ts` (4 tests) — all of which fail against
the code as it was

### R53 — An artwork prints at print resolution · met
Images in a generated pdf are drawn at 300 dpi. They were drawn at 4 pixels per
millimetre, which is 101.6 dpi: a square painting came out 584 pixels wide from
a source 3000 pixels square, and a technical sheet meant for a submission was
visibly pixelated. A photograph with fewer pixels than the box is never
upscaled to a sharpness it does not have.
*Proven by:* `pdf-image.utils.spec.ts` (5 tests), and the generated sheet, whose
embedded image measures 1724px across the 146mm it is drawn at

### R54 — Back never leaves the site · met
The back button on an artwork returns the reader to where they came from only
when that was a page of this site. Most people arrive at a painting from
outside — a link from Instagram, a search result — and the entry behind theirs
belongs to somebody else; `window.history.length > 1` was true for every one of
them, so the button quietly threw them off the site.

It reads the number the router stamps on each entry it creates, which travels
with the entry through back and forward, and falls back to the referrer on the
entry the document was loaded into. It errs towards home: a reader sent home
when they could have gone back has lost a step, one sent off the site has lost
the site. Home means the home page in the language being read.
*Proven by:* `back-button.component.spec.ts` (8 tests)

### R57 — Every page offers a way to the rest of the work · met
A footer on every page carrying Instagram, contact, and the Privacy and Terms
pages, in the language being read. Before it there was no
footer at all and the only Instagram link on the site was a sentence on the
contact page; Privacy and Terms were prerendered in both languages and linked
from nowhere.

Plain links. No Instagram embed or follow widget: the privacy page promises no
third-party anything, and one would make that untrue on every page at once.
*Proven by:* `footer.component.spec.ts` (5 tests), `e2e/navigation.test.mjs`
"the foot of the page" (6 tests, one of which checks that nothing at all is
loaded from another origin)

### R58 — A painting can be passed on as itself · met
The share control names the painting: its title, and the year, medium and size
printed under it. It used to float over every page and share the artist's name
and the words "Contemporary Art" whatever was on screen, so passing on a
particular painting produced a message that did not name it.

It lives in the artwork toolbar with the other things that can be done with
that painting, and where `navigator.share` does not exist — Firefox has never
had it — it copies the address rather than hiding itself.
*Proven by:* `share-button.component.spec.ts` (5 tests),
`e2e/navigation.test.mjs` "passing a painting on" (2 tests)

### R59 — The artist can see what has lately gone to Instagram · met
An order on `/catalogue`, not a page: **Recently posted** puts what has been on
Instagram first, in the order it actually went out rather than the order the
catalogue is in.

It had a page of its own, and before that it was the public landing for the link
in the Instagram profile. The profile link points at the root of the site now,
by the artist's decision, and what was given up with it is real and worth
writing down: a follower who has just scrolled past a painting no longer has a
route to that painting's page. The account still gets one clickable link and a
caption still cannot carry another.

**The ones that have never been posted stay in the list**, after the rest,
because when the question is what to post next they are the interesting ones —
which a page showing only the last twelve could not answer.

A failed request is told apart from an empty account: it says nothing has been
posted only when that is what was answered. Answering a failure the same way
would put a claim that nothing has gone out over a list that had a dozen.
**Every icon reads at one weight.** Two things had made them differ: the one
that is a link was drawn at full strength while the rest were dimmed, and a
filled glyph carries more ink at 16px than a stroked one of the same colour, so
the butterfly and the f looked heavier than the others.

**Every network wears its own icon, and Instagram wears two.** Drawn in the page
rather than fetched — the decision the WhatsApp button already made, for the
same reasons: no third party on a page that has none, no request that can fail,
no licence to keep track of. A reel is a frame with a play triangle rather than
a faithful copy of a small corporate glyph, because what the row has to say is
"this one is the video" and that reads at 16px where detail does not. A painting on the
feed and a painting filmed as a reel are two different things to have done with
it, and while both wore one mark the studio could not tell them apart. Bluesky
and Facebook are marked beside them, in a fixed order so a row does not
reshuffle as answers arrive.

**A post that no longer exists can be forgotten**, which puts the painting back
in that network's queue. It is confirmed first: right for a post that was
deleted, wrong for one that is still up. Nothing is touched on the network — it
removes the api's record that the painting went out.
*Proven by:* `catalogue-admin.component.spec.ts` "what has lately gone to
Instagram" (4 tests, including "keeps the ones that have never been posted,
after the rest" and "says nothing has been posted only when that is what was
answered"), its "where a painting has been" (4 tests, including "tells the feed
and a reel apart" and "keeps the marks in one order") and its "forgetting a
post" (2 tests)

### R104 — A Spanish reader is never sent to an address that does not exist · met
The guard that redirects a language-free address to its Spanish twin builds
`/es` and never `/es/`, which the router reads as the segments `["es", ""]` —
matching no route and drawing the 404 page.

The bare `/` was always handled. `/?utm_source=ig` was not: it became
`/es/?utm_source=ig`, and the reader was shown a 404. This was the whole of the
traffic from Instagram and Facebook, both of which append tracking parameters
to every link they hand out, so the address worked whenever it was typed by
hand and failed for everybody who actually followed it. It was found in Search
Console rather than by anybody using the site.
*Proven by:* `language.guard.spec.ts` (5 tests, including the tracking
parameters and a fragment), each of which fails against the expression it
replaced

### R60 — A painting points back at the post about it · met
Each artwork page carries a link to its own Instagram post, which is the
direction an Instagram caption cannot carry. Absent for most of the catalogue,
which has never been posted, and for anything posted before the address of a
post was kept.

Held to the same rule as everything else on that page: it belongs to the
painting on screen. Moving to the next one drops it, and an answer arriving
after the reader has moved on is ignored rather than pointing them at a post
about a different painting.

**And it is never written into a built page.** A post is somebody else's to
delete, so whether one is there is only true at the moment it is asked — and
the build was baking the answer into the html of 71 artwork pages, where it
stood until the browser got round to checking. A link that says "see the post"
has to be a post that is there now, which a file written weeks ago cannot
promise; the deleted ones showed on the page until the api had answered, and on
a slow connection that is the whole visit. It was also one request per
prerendered page — 384 calls to the api in a build — for an answer no built
page may keep. So the link is the one thing on an artwork page that is drawn in
the browser and nowhere else, which costs a reader without javascript a link
and costs a reader with it one frame. The record and the cv are under the same
no-requests rule and solve it the other way, by having the build write the
answer down (R208): that works for them because what a painting has won is
ours and does not disappear.
*Proven by:* `art-piece.component.spec.ts` (2 tests);
`posted-artworks.service.spec.ts` "asks nobody, and promises nothing, while the
pages are being built", which fails with a request pending if the guard goes

### R67 — The essay has no heading · met
It is read under the painting's name, which the page gives directly above it,
so a heading of its own was a second title saying the same thing.

What is left on that line is the artist's own note about whether he has been
over the text, and it is drawn only when there is a note to make: a reader is
never sent the flag at all, so for a reader the line does not exist rather than
standing empty above the essay.
*Proven by:* `artwork-critic.component.spec.ts` "shows the essay with no way to
change it", "never says whether an essay has been edited", and
`critics.service.spec.ts` in the backend

### R68 — The catalogue answers the pointer, one tile at a time · met
The tile under the pointer leans towards the corner the pointer is in; every
other tile stays where it is, and the one being left is put back before the
next one leans. It used to measure from the centre of the viewport and write
the answer once on the grid, so all two hundred tiles leaned together — which
reads as the page sliding rather than as an answer to the pointer.

Still one listener however long the grid is: the tile is found from the event
rather than by giving each tile a listener of its own.

The lean and the image's oversize are one number. At `scale(1.1)` there is 5%
of overhang on each side against a 4.5% lean, and moving either alone pulls the
edge of the picture into the frame. The scale is kept as low as the lean allows:
every extra bit of it is another bit of the painting cropped away, on two
hundred of them.
*Proven by:* `parallax-tilt.directive.spec.ts` (7 tests, four of which fail
against the whole-grid version)

### R69 — The landing page moves, and how depends on what is pointing at it · met
Where there is a pointer the painting answers it, leaning towards it as the
catalogue tiles do. Where there is not, it drifts by itself. Never both: a
picture already wandering cannot be seen to lean towards anything.

With a pointer it is drawn at its own size until somebody approaches, so the
page shows the whole work uncropped and only grows enough to have somewhere to
lean once it is being looked at. Measured in a browser, that is 17 to 21 pixels
of movement against the five the drift alone managed — which is the difference
between an effect and one nobody notices.

Either way it is a transform on the image the page was already loading: no
video, no second request, no bytes beyond the painting itself, on the one page
every visitor sees first. A canvas would have cost the prerendered `<img>`,
which is what makes this page readable with javascript off and what a link
preview shows.

Both movements are bounded by their own scale, so the frame is always full of
painting, and the drift returns exactly where it began so the loop has no seam.
Under reduced motion nothing moves and the painting sits whole.
*Proven by:* the lean, the drift, the frame staying covered through both, and
the stillness under reduced motion, all measured in a browser against the built
page

### R70 — A build never asks the reverse image search · met
Nothing the prerender does may reach `/vision/search`, in any circumstance. A
build renders 186 artwork pages and used to ask once for each of them; while
that endpoint re-ran the search when its answer had aged, every build was 186
billed Google calls, and a few days of building came to about ninety euros
before anyone read the meter.

Three things hold it, and any one of them would do:

- `getLinks` returns an empty list when it is not running in a browser, so the
  request is never made from a build at all.
- The answer is kept out of the transfer cache, so an empty build-time answer
  cannot be carried into the browser and stop it asking properly.
- `scripts/verify-render.mjs` fails the build if any prerendered page shows
  that it asked. That is the one that matters: the first two are code anyone
  could undo, and this refuses to publish the result.

The backend not searching on read (B-side) is a fourth, and is deliberately not
relied upon here. "The endpoint is cheap today" is a fact about today; a build
that never takes the path cannot be made expensive by anything that changes at
the other end.

Nothing is lost from the page: the list lives behind a button, in a dialog,
which nothing without javascript can open.
*Proven by:* `scripts/verify-render.mjs` check 7, which was confirmed to fail
against a page carrying the request, and 390 prerendered pages carrying none

### R66 — This document still describes the code · met
`scripts/verify-requirements.mjs` runs in the build and fails it when a
requirement number is used twice, when a requirement says nothing about what
proves it, when a proof names a file that is not in the repository, or when a
proof quotes a test that is in none of the files it names.

It also reports, without failing, the requirements whose only proof is prose —
the ones nothing automated would notice the loss of. That list is meant to be
uncomfortable rather than empty.

The reason it exists: four requirements spent fifteen releases marked "met ·
proven by" three Cypress specs deleted in 1.14.0, and five numbers were used
twice for unrelated things. A changelog is a record of the past and cannot
become false. A requirements document is a claim about the present, and goes
false quietly, one feature at a time, unless something checks it.
*Proven by:* `scripts/verify-requirements.mjs` run against
`scripts/fixtures/requirements-with-every-fault.md`, which contains one of each
fault and must exit 1

---

## Versions

### R19 — Both halves report their version · met
The end of the footer row, on every page, reads `v2.112.0 · api v3.29.0`, the
backend's read live rather than from build time, and blank when it cannot be
reached. It moved there from the foot of the home page so it is one reach from
anywhere.
*Proven by:* `GET /version`; `footer.component.spec.ts` "prints which build it is
at the end of the row"

### R79 — The paintings arrive smallest first, and the original always arrives · met
Each artwork now has four sizes: about 112px carried inside the certificate as a
data uri, ~360px from the api, ~1000px on Arweave, and the full-resolution
original in cloud storage. The smaller ones exist so that something is on screen
while a larger one arrives.

**The artwork page no longer shows the original, and fullscreen is what fetches
it.** It did, from the beginning, and that was the viewer being slow: measured on
`/artwork/66`, the original is 2280x3186 and 2.17MB, and it is displayed in a
frame 643px wide on a 1440px desktop and 374px wide on a 390px phone — six times
the width it is shown at, for two megabytes, on first view. The Arweave copy
beside it is 900x1258 and 88KB, which already exceeds what either frame can
display. So the ordinary view loads that one and stops: first view falls from
2262KB to 90KB, and the painting lands in well under a second on a connection
where it took 4.9s before.

Nothing is lost, only deferred. The original is still in both candidate orders,
so an unreachable Arweave gateway still falls through to it rather than leaving a
blurred painting; and double-clicking or pressing fullscreen loads it and
cross-fades it in over the copy already showing, through the same double buffer
that was already there. It is also given thirty seconds rather than five to
arrive: the five-second decode timeout abandoned the 2.17MB download at the
halfway mark on a 4Mbps connection, having already spent the bandwidth, which
was waste on exactly the connections least able to afford it.

The honest cost: on a retina desktop the non-fullscreen view is now a 900px file
in a 643px frame rather than a 2280px one, so at device pixel ratio 2 it is
upscaled about 1.4x. Side by side on fine brushwork that is visible; alone it is
not, and it is one double-click from the photograph. A ~1286px WebP rung would
remove even that at 212KB — 90% below the original, measured with the `sharp`
already in the api — and is the next thing to do if it ever bothers him.

The order they are raced in had to change with them. `thumbnailUrl` used to be
Alchemy's cached copy, a middling size, and was ranked above the api's
thumbnail; it is now the two kilobytes inside the token, the smallest image
there is. Left where it was, the page showed the 360px thumbnail and then
visibly got worse. The same move nearly cost more than looks: the reel renderer
and the vision search both take "the source image", which was the cached copy,
and would have been handed 95KB instead of several megabytes.
*Proven by:* `preview-quality.spec.ts` (3 tests) and `artwork.spec.ts` "goes smallest to largest" for the ordering,
and in the api `nft-image.util` puts the original first for anything that
processes a painting rather than displays it. Which copy the viewer actually
sends for is `image-viewer.component.spec.ts` "which copy of the painting it
fetches" (5 tests: that an ordinary view sends for the web copy and not the
two-megabyte original, that fullscreen sends for the original, that leaving
fullscreen keeps it rather than softening back, that the next painting starts at
the web copy again, and that the original is given longer to arrive), with
`artwork.spec.ts` "getNftWebUrls offers the web copy first and still falls
through to the original" and "differ only in where the original sits" on the two
orders themselves.

### R80 — A new painting is described from a fixed vocabulary · met
The studio offers the medium, the unit, the year and the kind of photograph as
choices taken from the 186 certificates already written, and does not ask for
the artist at all. Only the title, the two measurements and an optional
description are typed.

This is not tidiness. An audit of the collection before it moved found two
certificates spelling the artist "Juan Manuel Moreno Sánchez", one with no unit
at all, a title ending in a space and another reading "spash" — every one of
them a typed field. On the new contract a certificate can be frozen, and after
that nothing can correct it.

A measurement typed with a dot becomes a comma as it is typed, because the
collection writes decimals with a comma and one written both ways can never be
sorted or matched cleanly.
A decimal can be typed, which for a while it could not: the trailing comma was
tidied away on the keystroke that made it, so "140,5" became 1405 and every
measurement in the collection could only be a whole number. Tidying now happens
when a measurement is read rather than while it is written, and the corrector's
boxes take the same notation as the form — they were number inputs stepping in
tenths, which refuse a comma outright.
*Proven by:* `mint-vocabulary.spec.ts` (19 tests, including "lets a decimal be
typed at all" and "keeps the comma where it was put, so the next digit lands
after it", both typed one key at a time as a person would; and "offers the artist
under the one spelling the collection uses", "rewrites a dot as a comma rather
than refusing it" and "takes a half-typed decimal as the whole number it
already is")

<!--
  R22, R23, R31, R61 and R62 described the five passes that measured the
  photograph and decided for themselves whether to act — the lighting, the
  glare, the rims, the tonal range and the cast. They were removed in 1.38.0 in
  favour of the three sliders described below, and their code was deleted in
  1.39.2. A requirements document is a claim about the present, so they are gone
  rather than marked unmet.
-->

### R81 — The photograph is corrected by hand, not by guesswork · met
Three sliders — brightness, temperature, range — each sitting at nought on the
photograph as it arrived, so the starting point is the middle of every one
rather than an end of it. A brush selects where they apply; nothing selected
means everywhere, which is the usual case and needs no brushwork at all.

This replaced five checkboxes that each measured the photograph and decided for
themselves whether to act: the lighting, the glare, the rims, the cast and the
tonal range. They were removed rather than improved. Every one was trying to
answer a question it could not — whether a dark corner is a lamp that fell off
or paint that is dark — and the lighting pass said so in its own comment, and
was deliberately kept too weak because of the doubt. On a real photograph its
dark corner needed lifting by about half again and it gave a tenth.

The brush is mapped through the same homography as the pixels, because it is
used on the photograph while the adjustment lands on the straightened rectangle:
a mask in the photograph's own coordinates would sit crooked on the result, and
worst at the corners, which is where a brush is most often wanted.

It erases as well as selects, as a named tool rather than a held key: pulling an
edge back is most of what selecting an area is, and it was reachable only on
shift, which is to say by nobody. Shift still reverses whichever tool is in hand,
and the ring under the pointer goes dashed while erasing, so which way the next
stroke goes is readable without looking away from the photograph.

The finest brush is one percent of the long side, and no brush can paint nothing.
The mask is 128 cells across however large the photograph is, so a fine enough
dab can fall between four cell centres, reach none of them and report nothing
wrong — which looks exactly like a brush that is broken.
Each change is kept where it was made. The sliders describe one change to
whatever is selected now, and that alone meant a correction followed the brush:
brightening one corner and then selecting another carried the brightening across
and left the first as it was. A change is committed the moment the selection is
about to differ — at the start of a stroke, never during one, so extending a
selection in a single movement goes on refining the same change — and the
sliders start again from nothing. The preview shows them stacked, as the saved
file will.
*Proven by:* `prepare-photo.spec.ts` — "keeps an earlier change where it was
made when a later one is made elsewhere", which lifts opposite corners in turn
and finds both lifted; it fails when the changes are collapsed back into one.
Also `adjustments.spec.ts` (13 tests, including "keeps the colour while
changing the light", "leaves green alone, so a warm shift does not become a
tint", and "fades the adjustment out with the brush, rather than ending it at a
line"); `selection.spec.ts` (9 tests, including "takes a selection back rather
than making it start again" and "paints something however fine the brush is",
which fails without the floor); and `photo-prep.component.spec.ts` — "takes the
same area back again with the erasing brush"

### R82 — A corrected photograph reaches the certificate without a round trip · met
The corrector hands the finished JPEG and the size it was corrected at straight
to the form below it. The only way across used to be downloading the file and
choosing it again from disk — the same bytes out of the browser and back in —
and retyping the height and width that the straightening had already been given,
which is one more chance to type them differently.

Downloading is still offered beside it, since a photograph is often wanted for
something other than a certificate.
*Proven by:* `handoff.service.ts` and its use in both halves; the size
travels in the notation the collection writes, comma and all, so the form
receives what it expects rather than something it has to correct.

### R83 — A certificate is never written unknowingly while gas is expensive · met
The price of gas is read every fifteen seconds and shown beside the button that
would spend it. Above the ceiling — 0.06 gwei, lowered from 0.7 on the artist's
word — the page says **Too expensive!**, and the button turns the colour of the
thing it is about to do, adds **anyway** to its name and asks in words before it
spends. The night's work has no such conversation and simply refuses, and checks
again before each certificate rather than once at the start — gas rose ninefold
in the middle of the original migration, which is exactly the case a single
check at the start cannot catch.

**It refused outright until 2.90.0**, and offered a second button beside the
first to get past itself. Two controls for one decision is the page asking
twice; the refusal is now the question, which is the part that was doing the
work. What remains hard-stopped is the only case where a question would be
unanswerable: the button refuses before the first price has arrived, because
not knowing the price is not the same as the price being low.
*Proven by:* `mint-gate.component.spec.ts` (13 tests, including "says so plainly
and asks before it spends when gas is dear", "warns at anything above the limit,
not merely far above it", "allows exactly the limit, with nothing to confirm"
and "refuses before the first price has arrived"), and
`gas-price.service.spec.ts` ("allows exactly the ceiling",
"refuses a hair above it"). The night's work enforces its own number in the
backend, as B34 there — moving the ceiling here does not move that one. The
ceiling can be moved by hand: R135.

### R84 — A certificate is prepared before it is written · withdrawn
Preparing and writing are separate: **Save for later** stores the prepared
certificate, images and all, and it waits as a record until somebody writes it
to the chain.

**What is withdrawn is the writing, not the preparing.** This used to promise
that the last step of every cron run wrote whatever was waiting while gas was
cheap, and that `/pendingmint` was the same list by hand with a button to write
them now. Neither could happen. The contract has no mint function — a
certificate is minted through OpenSea, by hand — and the backend's own path
wants a `MINTER_KEY` and a `COLLECTION_OWNER` that are set in no environment,
so the button's only possible answer, and the nightly job's, was "no minting
key is configured". The page is gone; the record and **Save for later** remain,
and what writes one is a person at OpenSea.

The nightly job still runs and still answers that it was skipped, which is the
honest remaining half of this and is the backend's B34.
*Proven by:* `mint-form.component.spec.ts` (preparing a certificate and what is
sent with it, including the frontal-view version and the note for the essay)
*Withdrawn because:* measured — `MINTER_KEY` and `COLLECTION_OWNER` are set in
no environment, and the contract has no mint function for them to use

### R85 — A dependency cannot arrive unwatched · met
Two rules, both enforced by pnpm on every install rather than only when
resolving. A version must have been on the registry thirty days before it can be
installed here, which is the window in which a compromised release is normally
noticed and pulled; and a dependency may not run install or postinstall scripts,
which is how a compromised package usually does its damage.

Neither is silent. pnpm names every package it holds back and every script it
refuses, and fails the install rather than continuing — so a refusal is
something read, not something missed. `esbuild` is the one exception, because
Angular's bundler is a binary it downloads; the packages deliberately refused
are listed alongside it with their reasons.

The versions already installed when the rule came in are carried over at their
exact versions rather than by name, so each exemption ends the moment that
package is updated.

**And the same rule now covers the actions, which it did not.** Every package
waited thirty days while `actions/checkout@v4` was taken on faith — a tag,
which is a name its owner can move at any time, naming code that runs in the
job holding a token with `contents: write` here and the Google deploy
credential in the backend. Both workflows name a 40-character commit instead,
with the tag it came from in a comment beside it. Six `uses:` lines across the
two repositories, nothing left on a tag.
*Proven by:* `pnpm-workspace.yaml`, and the deploy workflow, which installs with
`--frozen-lockfile` — the policy is checked there too, so a lockfile that
bypassed it locally fails in CI — and by `.github/workflows/deploy.yml` in
both repositories, where every `uses:` is a commit

### R86 — The artist signs his own certificates, from his own phone · met
The contract's minter is his own wallet, so he is the one who can add a
certificate. The waiting list offers **Mint** on each one: the api assembles
what it will say and encodes the call, his wallet signs it as him, and no
minting key exists anywhere for anyone to steal.

**The phone route works in either browser now.** It did not: signing in needed
Google, and Google refuses to sign anyone in from inside an embedded wallet
browser — its popup renders as a white screen, with nothing said and nothing to
dismiss — so for a while the advice was to sign in with Google in ordinary
Safari or Chrome and let the page reach Coinbase Wallet over its own relay,
which deep-links into the app to sign and comes back. Since signing in *is* a
wallet signature (R255) and Google is gone (R16), the wallet app's own browser
is now the easiest place to do all of it: the injected wallet signs the session
and then signs the transaction. The relay route still works wherever there is
no injected wallet, and an injected one still wins wherever there is one, so a
laptop extension behaves exactly as before.

Nothing is built in the browser. The bytes arrive already encoded, because what
a certificate says is decided in one place, and the page's only jobs are to ask
which wallet is signing and to hand the bytes over.

The chain is checked before a signature is asked for. A wallet pointed at
another network would sign something meaningless and report success, and the
certificate would look written when nothing had happened. The list is shortened
only once the chain has been asked whether the token is really there.

**Every call to the wallet is bounded, and the network question was the last
one that was not.** A wallet that is never going to answer answers by never
answering: the promise it hands back simply does not settle, so there is nothing
to catch and nothing to show, and the button spins for as long as anyone is
willing to watch it. Asking who is signing, asking for a signature and sending
a transaction were each given an end; asking which network the wallet is on, and
asking it to move to mainnet, were not — and they sit in the first step every
mint takes. That is the path a wallet app's own browser goes down, because it
opens on its own network rather than mainnet and the sheet asking it to move can
fail to arrive at all. A refusal and a silence are also told apart, because
"switch it yourself" is only useful advice to somebody whose wallet is
answering.
*Proven by:* `wallet.service.spec.ts` (17 tests, including "goes to Coinbase
Wallet when the page has no wallet of its own", "prefers the wallet already on
the page to opening an app", "refuses to go on when the wallet will not leave
the wrong chain", "sends exactly what it was given, and builds nothing
itself", and under "a wallet that never answers", "gives up on a wallet that
will not say which network it is on" and "tells a silent switch apart from a
refused one"). The transaction itself is the backend's B39.

### R87 — A photograph is written back the way it arrived · met
Straightening moves every pixel, so the picture has to be encoded again and one
generation of loss cannot be avoided. How large that generation is, and how
large the file is, are decided from the chosen file's own header rather than by
a constant: both the quality it was written at and whether it kept every pixel's
colour are read out of it.

The browser makes the choice sharper than it looks. Measured in Chrome,
`canvas.toBlob` writes 4:2:0 — half the colour detail in each direction — at
every quality up to 0.99, and 4:4:4 only from 0.995. There is nothing in
between. So a photograph that arrived in full colour can only keep it at the top
of the scale, and is larger than the original as a result: maximum quality
records the grain and the original's own compression faithfully, and neither is
extra detail. One whose colour was already halved has nothing left to protect
and comes back at the quality it came in at, about the size it was.

The page says what it read, because a file larger than the one chosen is
otherwise unexplained.
*Proven by:* `jpeg-source.spec.ts` (9 tests, read from real encoder output
rather than hand-written bytes, including "recovers a high quality closely,
which is the range that matters", "tells a full-colour file from one that halved
its colour" and "does not inflate one whose colour was already halved").

### R88 — A photograph of part of a painting is not stretched to the whole · met
Straightening squares the four corners up to the painting's own proportions,
which is right for a photograph of a whole canvas and wrong for a detail or a
canvas caught half-finished: there the measurements describe the work and the
photograph shows part of it, so squaring one to the other stretches what is
there.

A switch beside the measurements, on by default, because most photographs are of
a whole canvas and the exception should be asked for rather than assumed. It is
not remembered between photographs — a stretched painting is easy to leave
switched on and hard to notice afterwards. The measurements still go on the
certificate either way; only the geometry changes.

The switch reaches the brush as well as the pixels. Both are measured in the
straightened rectangle, and a mask built to one shape while the picture was
built to another would put every selection in the wrong place.
*Proven by:* `quad.spec.ts` — "keeps the shape the corners describe when not",
"squares up by default, since most photographs are of a whole canvas" and "still
straightens when it is not reshaping"; and through the whole pipeline in
`prepare-photo.spec.ts` — "does not stretch the picture to the measurements when
told not to".

### R89 — The studio asks for each thing once, and acts once · met
Correcting a photograph and describing a certificate are one job, and were laid
out as two pages that each asked for the same things: the painting's height,
width and unit in both, a file input in both, the artist's name in both. The
handoff copied them across, so a field was filled in, scrolled past, and met
again. The certificate now shows what the corrector already knows rather than
asking for it.

There is one action where there were three rows. Rendering the painting at full
size is the expensive part, and it used to be asked for by a button of its own
before anything could be saved; it now happens when saving or signing needs the
result. Downloading the JPEG stays as a quiet link, since that is the one thing
a person might want without minting anything.

On a screen with room, the photograph sits beside the controls and stays put as
they scroll. Stacked, every slider was below the thing it moved.
*Proven by:* `handoff.service.spec.ts` (6 tests, including "answers an
ask that cannot be met, rather than leaving it waiting" and "answers every ask,
not just the first"), which is the contract that lets the form offer its buttons
before anything has been rendered.

### R90 — A title that would collide is mentioned before it is written · met
Titles carry meaning here: certificates sharing one are the same painting
photographed more than once, and the site groups them on that basis — twenty-four
of the first hundred and eighty-six are grouped that way. So a repeated title
joins that painting's group, which is right for another view of it and wrong for
a different painting; and a title one letter out splits a painting from its own
other photographs, silently.

Both are said before the certificate is prepared, with links to what was found,
and neither stops anything: the first is often exactly what was meant. Compared
the way a person reads a title — case, accents and punctuation are ways of
writing one name, not different names.
*Proven by:* `title-check.spec.ts` (8 tests, including "finds the painting a
repeated title would join", "catches the near miss, which is the dangerous one"
and "reads accents, case and punctuation as ways of writing one name").

### R91 — A photograph already certified is mentioned before it is certified again · met
It has happened: a certificate was prepared, an error wrongly said nothing had
been stored, and the same painting was prepared a second time. The collection
can say so, because every certificate carries its own thumbnail inside the token
— all 186 of them arrive with the catalogue, 364 KB the site downloads anyway.
Nothing is uploaded and no service is called.

Each picture is reduced to sixty-four bits: shrunk to nine by eight and each
cell compared with the one to its right, so what is kept is the arrangement of
light and dark and not the values. That survives a change of size, of
compression and of overall brightness — which it must, since a full-size
corrected photograph is compared against a two-kilobyte thumbnail.

Measured on this collection: the same photograph as an on-chain thumbnail and as
its web copy, fifty times the area, differs by 2 to 7 bits; across all 17,156
pairs of different paintings the closest is 14. Ten is the line, and it flagged
nothing it should not have. It catches the same photograph twice rather than
another view of the same painting, which is allowed and is what the title check
is for.
*Proven by:* `fingerprint.spec.ts` (7 tests, including "is unmoved by size,
which is why a thumbnail can stand for the original" and "is unmoved by the
whole picture being lighter or darker") and `image-match.service.spec.ts`
(5 tests, including "says nothing before it has read the collection").

### R111 — The catalogue is one file, for readers that are not people · met
`/catalogue.json`: every painting once — title, year, medium, dimensions,
availability, the short text in both languages, the web-resolution image, both
addresses of its page, and the certificate token. An assistant asked to compare
ten paintings was fetching ten pages and parsing them; this is the same facts in
one request.

**Written by the build out of the pages themselves**, not from the api. The
structured data in each page is what the site really published and has already
been checked, so the file cannot drift from the catalogue, cannot learn a field
the pages refuse to carry, and costs nothing to produce: no call to the service
and none to anything billed. A painting photographed twice is one entry, decided
the same way the sitemap decides it — by which page names itself the original.

**Two things it may never contain, checked rather than intended.** A price:
every price is quoted by hand for the particular work, and a file that answered
the question would end the conversation the catalogue exists to start. And any
address that is served at a cost — the full-resolution originals and the video
sit behind a bill, so an agent in a loop must not be able to reach them from
here. The images named are the permanently stored copies at web resolution.
*Proven by:* `scripts/verify-render.mjs`, which fails the build if the file is
missing, if it lists a different number of paintings than were built, if it
names one that was not built, or if it carries a price or an address that costs
money — each of the four proved by planting it and watching the build fail

### R112 — Who the artist is, published like the catalogue · met
`/artist.json`, beside `/catalogue.json` and written by the same build: where he
was born and works, the gallery that represents him, his statement in his own
words, and the career — solo shows, collective shows, awards and residencies,
conferences, education — each entry with its year, venue and place, in both
languages.

It exists because the catalogue answers what the paintings are and nothing about
whose they are, which is half of what anybody deciding to buy one wants to know.
An assistant asked about a living painter with no source for the career answers
from whatever it remembers of the name, which is nothing, or invents something.
The facts that settle it — the Pollock-Krasner award, the Antonio Gala
residency, the gallery — were on the cv page and reachable only by reading it.

**Built out of the cv page's own data, not a copy of it.** The career comes from
the api since [R207](#r207), and `prebuild` writes that answer into
`cv-fallback.constants.ts` — the constant the prerendered page itself is drawn
from. The generator reads that file and `STATEMENT_OBJECT`, so a show added to
the cv is in the file at the next build, a show that is not on the cv cannot be
in it, and the file cannot disagree with the page even if a show is added
between one request and the next. Each entry now also carries its link, which
it could not while the links were `<a>` tags inside the titles that had to be
stripped to be read as text. Two
facts it will not restate are taken from the sentences that already carry them:
the gallery out of `contact.representedBy`, the year of birth out of
`cv.shortBio` — and the build fails rather than guessing if either sentence is
rewritten past recognition.

The same two rules as [R111](#r111): no price, and no address that is served at
a cost.
*Proven by:* `scripts/verify-render.mjs`, which fails the build if the file is
missing, if either language has lost its career, its statement or its summary,
if the gallery is no longer named, or if a price or a billed address appears in
it — each proved by planting it and watching the build fail

### R113 — A sale is recorded on the painting's own page · met
A switch beside the technical line of an artwork page, drawn only for the signed
in artist, turning the red dot on and off. What it writes is in the api, so the
answer changes for everybody the moment he sets it — no edit, no commit, no
deploy.

**And the dot it turns on is drawn once.** Where the record below names the
sale — the year, and whoever it went to — the dot sits on that line and not
beside the measurements as well: one fact, said once, in the place that says
most about it. A painting marked sold with no line about it keeps the dot
where it was, which is most of them, because the mark is his switch and the
record is a sentence he writes separately.

**Where the switch is, and where it deliberately is not.** It sits next to the
dot it turns on, under the painting it is about, beside the line that gives the
year, the medium and the size. Not in the row of icons above it, which is what any
reader may press and where a state-changing control would be the one button that
does something. Not on the catalogue grid either, where marking a sale would be
quicker and where a mistaken tap on a tile would tell the world a painting is
sold, with nothing on the page to confirm which tile was tapped. Here there is
one painting, named and measured, and its own dot answers immediately.

**Sold-ness is no longer compiled into the site.** It was a list of token ids in
`artwork.constants.ts`, read by the catalogue, the artwork page, the quote
button and the printed sheet. All four now ask one service, which asks the api
once a visit and shares the answer.

**The page starts with an answer rather than with nothing.** The build writes
what was sold at build time into the bundled fallback, so the dot is right in
the prerendered html before any request can have returned, and right again a
moment later if a painting has sold since. A page that paints every work as
available while it waits lies for half a second in the direction that costs an
enquiry. If the api cannot be reached at all, what the build wrote down stands.
*Proven by:* `availability.service.spec.ts` (8 tests, including that the build's
answer is used before the api replies and kept when the api cannot be reached,
that a refused write leaves the page saying what is true, and that the question
is asked once however many components ask it) and
`sold-toggle.component.spec.ts` (5, including that a reader is not shown it at
all), with the guard on the api itself proved in the service's own repository,
at B51

### R114 — Replacing a painting's photograph is asked about, before anything is written · met
A painting can be photographed again, and only one of those photographs can be
the frontal view the catalogue shows. When the studio is about to prepare a
frontal view for a painting that already has one — same title, same size — it
asks, in a dialog, whether this photograph replaces it.

**Asked before preparing, not after.** What a certificate says about itself is
settled before it is written, and a certificate is written once. The answer
decides a `Version` trait: the highest version is the frontal view, and a
certificate carrying none is version zero, which is what every certificate so
far is.

**Answering no prepares nothing at all.** The alternative is a second
unversioned frontal view, which leaves two rivals for one slot and a catalogue
choosing between them by guessing. Cancelling leaves the form as it stands, so
the image type or the title can be changed and the work carried on.

**The dialog says what will happen to the old one**, because the thing people
assume is the thing that is not true: nothing is rewritten. The superseded
certificate keeps saying "Frontal view" on the chain — it did when it was
written — and only the catalogue changes its mind, listing it as work in
progress from then on. No second signature, and no record altered after the
fact.

The api is asked rather than the browser working it out, because the browser
can only see the chain and a replacement prepared an hour ago and not yet signed
is on neither. A question the api cannot answer is not taken as a yes: the
studio carries on without a version, which is the behaviour it always had.

The catalogue's half of this was already built — `getLatestVersion` picks the
highest and `viewLabel` marks the rest as work in progress — and needed nothing.
*Proven by:* `mint-form.component.spec.ts` (7 tests, including that nothing is
asked when the painting has no frontal view, that a dialog dismissed with the
escape key is a no, that saying no prepares nothing, and that a version counts
on from whatever the painting is already at), with the api's half proved in the
service's own repository, at B56

### R92 — A raw file can be corrected without leaving the studio · met
A browser cannot develop a raw: demosaicing a sensor's own readings needs the
camera's colour profile and a great deal of arithmetic, and none of it is built
in. What every raw does carry is the JPEG the camera made at the moment of the
shot — the picture on its back screen — and on the artist's own NEF that is the
whole frame at full resolution, 6016 × 4000, in 3 MB of a 21 MB file.

It is found by scanning for the markers a JPEG opens and closes with, rather
than by walking the file's directories: raw formats are TIFF containers whose
layout differs by maker and by model, and a parser written for one is a parser
that fails on the next camera bought. Inside a JPEG's compressed data an FF is
always written as FF 00, so those markers cannot occur there by accident. The
largest of the embedded JPEGs is the full-size one; the smaller are for the
camera's own menus.

The result is written back at the top of the scale. A raw has no quality of its
own to match — the number would belong to the JPEG embedded in it, not to the
sensor.

**And the photograph on the stage is the one last chosen.** Reading one is where
the seconds go — twenty-one megabytes off disk, the embedded JPEG scanned for,
six thousand pixels decoded, then the corners looked for — and choosing another
during those seconds is an ordinary thing to do. Each open carries a number
now, and only the current one may set anything: before, the second cleared the
stage and wrote its own name, and then the first arrived and set the pixels,
the size and the corners underneath it. One photograph's file name over
another's painting, on the one page where which photograph it is becomes
permanent. The superseded bitmap is closed rather than dropped, because a frame
that size is twenty-odd megabytes the browser holds until it is told it may
stop, and a message about a file that could not be read is not shown over the
one that could.
*Proven by:* `raw-preview.spec.ts` (5 tests, against a file built to the shape
of a NEF), `photo-prep.component.spec.ts` "a second photograph chosen while the
first is loading" (2 tests: the one chosen last is the one on the stage, and
the bitmap it does not use is let go of), and measured end to end in Chrome on
a real 21.4 MB NEF: three embedded JPEGs, the largest decoding to 6016 × 4000,
found in 32 ms.

### R115 — A painting can be asked about on WhatsApp, without publishing a telephone number · met
Beside the cart on every artwork page, a link that opens WhatsApp with the
message already written: which painting, in the language the page was read in,
and the address of the page it was sent from. It asks; it does not quote. The
site's position on money is that people ask, and this is the shortest way to.

**No telephone number is anywhere in this repository, in its history, or in any
of the pages the build writes out.** That is the whole design. A `wa.me` link in
four hundred prerendered files is a telephone number in four hundred places,
found by everything that crawls the web without any of it ever looking at a
painting; and a number committed here could never be taken back, because this
repository is public. The button links to the service instead, which holds the
number in a secret and redirects to it. Only somebody who actually follows the
link reaches a telephone — and if it is ever abused, changing one secret changes
every page without rebuilding anything.

It is a plain anchor rather than a click handler, so it works on a page with no
JavaScript running like the rest of the site, and on a telephone it hands over
to the WhatsApp app and leaves the painting where it was.

**Two switches, and it is off until both are on.** `whatsappEnquiries` here, and
the number on the service. The site is built hours before anybody reads it, so a
button that leads to a service with no number configured is a button that leads
to a 404 — worse than no button.

The mark is drawn in the page as one path taking the same ink as the icons
beside it, not fetched and not a font. The icon font carries no brand marks, and
this is the one glyph that has to be recognised on sight or the button does not
do its job.

**And it is shaped like the icons beside it, which it was not until 5 November
2026.** The component imported `MatAnchor`, which is an alias for `MatButton`
and whose selector is `a[mat-button]`; the template has `a[mat-icon-button]`,
which is `MatIconAnchor`. So the directive never matched and the link rendered
as a bare anchor in a row of four round icon buttons — on every artwork page,
for as long as the button has existed. Its own stylesheet sizes the glyph and
nothing else, so there was nothing to make up the difference. The compiler had
been reporting it all along, as `NG8113: MatButton is not used within the
template`, which is the lesson: the one build warning nobody had looked at was
the one describing a visible fault.
*Proven by:* `whatsapp-button.component.spec.ts` (5 tests, including "carries no
telephone number, only an address on the service", "says which painting, and in
which language the page was read", "is an anchor carrying the mark, not a
button" and "renders nothing at all until the service has a number"), and
`B58` on the service's side, which is where the number is

### R116 — The landing page shows the painting he chose · met
`homeTokenId` names it, and the landing page puts that one up. Empty falls back
to the newest frontal view, which is what the page did before.

It is not a new mechanism so much as a setting that was already there. The name
sat in both environment files and **nothing read it** — the page picked the
newest frontal view by year and took the first of them. That was written as
"zero manual upkeep" and is the right default, but it cannot reach a particular
painting: six works share the year 2026 and nothing breaks that tie, so the
first of them wins however recently the last was painted.

**A name that is not in the catalogue is ignored rather than obeyed.** The
catalogue arrives after the page does, and a token can be retired; neither is a
reason for the landing page to have no painting on it. It falls back to the
newest in both cases, and to nothing at all only before any catalogue has
arrived.

It is a build-time setting rather than something read at runtime because the
page is written out as static html: what it names has to be decided before the
page is rendered, and changing it is a rebuild either way.
*Proven by:* `home.component.spec.ts` (4 tests: "puts up the painting that has
been named", "falls back to the newest when none is named", "falls back rather
than showing nothing when the name is not in the catalogue" and "has nothing to
show before the catalogue arrives, and does not throw"), and the prerendered
output of the build, where both `index.html` and `es/index.html` link
`artwork/202`

### R117 — A painting can be certified with a note for its essay · met
A "For the essay" box on the mint form, beneath the description: optional, free
text, and the one field there that is not written to Ethereum.

The hint on it says so — *optional, private — never on the chain, never on the
site* — because the difference matters and the form gives no other clue. Every
other field becomes a certificate that is public, permanent and cannot be
amended; this one is a private note kept for whatever writes the painting's
essay months later, and the studio is the only place it is ever shown.

**It is written when the certificate is prepared, and not afterwards.** There
used to be a second copy of the box on the correction form, so a note could be
changed for as long as the certificate waited; that form went with the waiting
list (R84), and with it the care about a correction that could not read the
stored note. The note the api holds is still read and still used by whatever
writes the essay — there is no longer a page here that edits it.

**Nothing is sent when nothing is typed**, and a note of only spaces is no note,
so a certificate prepared without one is prepared exactly as it was before.
*Proven by:* `mint-form.component.spec.ts` "the note for the essay" (4 tests:
"sends what was typed", "sends no field at all when nothing was typed", which
also checks the rest of the form is unchanged, "sends nothing for a note of only
spaces" and "trims it") and `mint-api.service.spec.ts` "the note for the essay"
(3 tests)

### R118 — A dossier is built from the artist's own catalogue · met
On `/catalogue`, behind the admin guard. The public catalogue no longer makes
dossiers at all.

It used to be made from `/artworks`, by right-clicking paintings. Three things
were wrong with that and the third settles it: the gesture was undiscoverable
and nothing on the page mentioned it; right-click means "show me the menu"
everywhere else, and the page took it away; and it put a tool for making a sales
document on the page every reader of the site sees. The public catalogue is a
catalogue again — no `contextmenu` handler, no selection overlay, no numbered
badge, no download button among the filters.

**Order is the point**: a dossier is read in sequence, so choosing adds a
painting at the end and choosing again takes it out and closes the gap. It is
**one click**, on a button of its own, because choosing twenty out of a hundred
and sixty-seven is the one thing here done in bulk — and opening a row is a
different gesture, since that one leads to a permanent record being rewritten.
**One painting is enough.** It took two until 2.49.0, on the reasoning that a
dossier of one is a technical sheet. They are not the same document: a sheet is
the painting's own facts on one page, and a dossier of one is that painting with
a cover, the statement, the biography and a way to get in touch — which is what
a single piece offered to a gallery needs. He is the one who knows which he
wants, so both are askable and neither is inferred.

Which of the two the button makes is therefore **said rather than counted**. It
used to read the length of the list — one painting meant a sheet — which is why
a dossier of one could not be asked for at all, and why lowering the minimum on
its own would have answered with a sheet. The catalogue's button names the
dossier; the painting's own page names the sheet.
*Proven by:* `catalogue-admin.component.spec.ts` "building a dossier" (6 tests,
including "keeps the paintings in the order they were chosen", "closes the gap
when one is taken out" and "generates from one painting") and its "opening one"
(3 tests, which prove the two gestures stay apart); and
`pdf-button.component.spec.ts` "which document" (3 tests, including "makes a
dossier from one painting when a dossier is what was asked for" and "still makes
a technical sheet from one painting on its own page")

### R203 — The contact page can carry a name other than his own · met
A field in the dossier options, under the switch that puts the contact page in,
holding the name at the head of that page. **Blank means his own name**, which
is what the field's placeholder shows: the choice is made by typing or not
typing rather than by a switch, because leaving it alone is the answer almost
every time.

It is the one page in the document whose job is to say who to write to, and a
dossier does not always go out under the painter's own name — through the
gallery, through an agent, or into a competition that wants the shorter form of
it. Everything else on the page is unchanged, the gallery's own block included:
this replaces a name, not the contact details.

**Resolved in the dialog, not in the builder.** What the dialog hands on is
always a name, so nothing downstream has to decide what a blank field meant.
`ARTIST` is the single place that name is written, which the contact page had
been quietly duplicating as a literal.
*Proven by:* `dossier-options-modal.component.spec.ts` "the name on the contact
page" (4 tests: "sends his own name when nothing was typed", "sends the name he
typed instead", "treats a field of spaces as nothing typed" and "trims what he
typed") and `pdf-button.component.spec.ts` "the options reach the builder"
(1 test, that the chosen name reaches `createDossier`)

### R119 — A dossier can carry prices, and no price is ever stored · met
A switch in the dossier options, **off by default**, revealing two multipliers
that start at 11. Height plus width in centimetres, times one of them: the first
for paintings, the second for work on paper. Both must be a positive number,
decimals allowed, or the dossier cannot be built.

**Nothing about a price is written down anywhere.** Not on a certificate, not in
the catalogue, not in the api, not in the browser between one dossier and the
next. The multipliers are typed afresh every time and exist for as long as the
document takes to build. That is the requirement, not an implementation detail:
a price is a thing said to one gallery on one afternoon.

**A sold painting never carries a price**, however the dossier was asked for. It
keeps the red dot it has always had — a figure beside a painting that has gone
is an offer that cannot be honoured. The two are exclusive: a page has a dot or
a price, never both and never neither by accident.

Which multiplier a work is priced with is read from the medium the certificate
carries. Oil, acrylic and mixed media are paintings; watercolour and drawing are
work on paper. **A medium the rule does not know is priced as a painting**
rather than left blank: 104 of the 167 are oil, a gap where a figure should be
is worse than a figure he can see and correct, and a new medium is likelier to
be a new way of painting than a new kind of drawing.
Thousands are separated by a no-break space, and **by U+00A0 rather than the
narrow U+202F that typography would ask for.** jsPDF's built-in fonts are
WinAnsi; one character outside it forces the whole string into two-byte
encoding, and the pair `20 2F` is then drawn as a space and a slash. It shipped
that way once, and every price over 999 reached the page reading "1 /000 €".
*Proven by:* `pricing.spec.ts` (27 tests, including every one of the eight
mediums in the collection sorted into its band, "prices something it has never
seen as a painting", "reads a comma decimal, which is what the certificates
carry", "answers nothing for a measurement it cannot read", "does not ask the
machine how to write a number" and "separates with a space the pdf fonts can
actually draw", which pins every character to one WinAnsi byte), and
`dossier-options-modal.component.spec.ts`
(9 tests, including "starts with prices off", "says a dossier has no prices when
the switch was never touched", "refuses a multiplier of zero" and "builds a
dossier with no prices even when the numbers are nonsense")

### R120 — A certificate already on the chain can be corrected from the studio · met
Opening a row on `/catalogue` opens what may be done to that certificate. One
row per **token**, not per painting: a painting photographed three times has
three certificates, and the one with the wrong measurements need not be the one
the catalogue shows — which an artwork page could never express.

**Nothing is signed by the server.** `amend`, `freeze` and `burn` are owner-only
and the key on the server is the minter, which the contract will not obey. The
api encodes a call and the wallet in this browser signs it — the path minting
already takes.

**The chain decides what is offered, and is asked before anything is.** Frozen,
and who holds the token, are not in the catalogue. When the chain cannot be
reached nothing at all is offered, rather than offering everything and finding
out at the moment of signing. **A wallet the contract will not obey is refused
before a transaction is even built**, because signing with the wrong one pays
gas to be told no.

**The photograph is not among the things that can change**, and the form says
so: the flattened picture lives nowhere but the browser that made it.

**Freezing asks for confirmation; destroying asks for the number to be typed
back.** A yes/no is too cheap for a token that can never be reissued. Destroying
is not offered at all for a certificate somebody else holds.
*Proven by:* `certificate-panel.component.spec.ts` (13 tests, including "offers
nothing when the chain cannot be reached", "offers nothing at all for a frozen
certificate", "can still be corrected" and "can never be destroyed, however the
number is typed" for one a collector holds, "refuses to destroy until the number
is typed back", "refuses to sign with a wallet the contract will not obey" and
the two dismissed confirmations), and `mint-api.service.spec.ts` "one that is
already written" (5 tests)

### R121 — The product page opens on how the thing is put together · met
The diagram of the services and the paragraphs that explain it are in the
opening, before the first section heading, rather than waiting in a section of
their own three screens down.

It is the page somebody reads to find out how this is built, so the shape of it
comes before the argument about it — and the drawing says in one look what four
paragraphs take a screen to say. The machine readers still come after it,
because they follow from it.

**A chart of paintings per year was here and has gone.** It measured the work
rather than the machinery, which is not what this page is for.

**Five pictures, each under the text it illustrates and none of them decoration**
— the site under the sentence about what the site is, the certificate beside the
aim about certificates, the catalogue beside the aim about browsing it, the page
the work is done from beside the aim about the week's work being automated, and
an artwork page beside the section on structured data. A screenshot of the texts
page and one of the cv were here and added nothing to the paragraphs they sat
under; they are gone rather than kept for the sake of the rhythm.

The page the work is done from is **shown and never linked**: an anchor to a
page the reader cannot open is a promise this page cannot keep, and its address
is not named here anyway.

Every picture carries its own height rather than one figure for all of them.
The browser reserves space from that number before the file arrives, and the
tallest of them is 1115 where the rest are 820 — one wrong number is a page
that jumps as it loads. Each ends with a margin under it, because a picture
that stops where the next paragraph starts reads as part of it.

**The half of the application nobody sees is described and never addressed.**
The build refuses this page if it names an address behind the guard, and that
list now covers every guarded address rather than the two that existed when it
was written — matched as whole paths, so `/catalogue` does not fire on the
public `/catalogue.json`.
*Proven by:* `project.component.spec.ts` "shows how it is put together before it
argues anything", "puts the machine readers after it" — both comparing positions
in the document rather than counting headings — "shows the page it manages the
catalogue from without linking it", the section order, and that every picture
that is a link opens a page anybody may walk to; and `verify-render.mjs`, which
fails the build on a guarded address

### R122 — A form shows what the certificate says, not the first thing on its list · met
Every `<select>` on the two certificate forms says which of its options is the
chosen one, rather than the select being handed a value.

**This is written down because it shipped broken and would have corrupted a
permanent record.** `[value]` on a `<select>` is applied before `@for` has
rendered any options, so the select fell back to the first one: a watercolour
from 2010 opened its form reading "Oil on canvas" and "2026", and nothing about
the component's state was wrong — only the picture of it. Pressing *Correct on
chain* would have written the first option onto the chain, and the artist would
have been looking at a form that had already told him it said something else.
*Proven by:* `certificate-panel.component.spec.ts` "the form as it is drawn"
(3 tests: "shows the medium the certificate carries, not the first one on the
list", "shows the year the painting was made, not the current one" and "shows
the measurements it was written with"), which render the form rather than ask
the class — the only place this fault was visible

### R125 — An id is not a page until somebody registers it · met
`/generative/<id>` draws a sketch that is in the registry and nothing else.
Every sketch is written by hand and added by hand, which is one line.

**It used to resolve for any id at all.** The viewer fell back to building a
sketch for whatever it was handed, so a page existed at a public address that
nobody had decided to publish.

**Three sketches, and the list is exact.** *Believe*, from the layers of
*Supersticiosos*; *Hide until everybody is dead*; and *Screenlight*, built
from what the atelier kept of *Reflejo de luz de iPad* (R171). Asserting that
the registry merely *contained* them was too weak to notice the opposite
mistake: *Wind direction* sat commented out of the list and still in the
repository, with 220 KB of layers nobody could reach shipping in every build.
A page nobody decided to publish and a page nobody remembers unpublishing are
the same fault from either end, so the test names them all and no more.
*Proven by:* `registry.spec.ts` "does not answer for an id nobody registered",
"holds exactly the three that are published" and "lists exactly what it holds,
for the menu"

### R126 — A painting comes into focus, and does not wash out · met
Wherever a painting is shown while a better file is still arriving — the hero on
the home page, the viewer on an artwork page, the tiles of the catalogue — the
low-res image is blurred and the sharper one *resolves over it*. The blurred one
is never faded out from under it.

**The difference is visible and was wrong on the artwork page.** Removing the
preview at the moment the hi-res appeared crossed two opacities, so halfway
through the swap both sat near half and the painting paled before returning.
Leaving it underneath has nothing to cross.

**The preview is fitted, not filled, and there is no exception.** Filled, it
covered the whole frame — so at any moment the frame is still the shape the
painting was *measured* as rather than the shape the photograph is, the sharp
image letterboxed inside it and the bars either side filled with stretched
blurred paint: a second, wider, wrong copy of the painting beside the real one.
That was taken for a fullscreen problem and guarded only there, and fullscreen
was never the only place it happened. Fitted to the same box as the image, it
cannot be visible beside it anywhere, in fullscreen or out.

**And it waits for the frame to be the photograph's shape.** Fitting it solved
the stretched paint and left the other half: fitted into a frame that is still
the shape of the *canvas*, the preview sits in the middle with the frame's own
grey either side of it and the blur's soft edge against that grey. The shape
arrives with the thumbnail that is measured to find it, so waiting costs one
decode and both appear together.
*Proven by:* `image-viewer.component.spec.ts` "the blurred preview underneath"
(5 tests: "keeps the preview once the sharp image is up", "keeps the preview in
fullscreen too, now it cannot bleed", "waits for the frame to be the shape of
the photograph", "shows the preview while there is nothing sharper" and "shows
nothing when there is no preview to show")

### R127 — The frame holds its width while the painting loads · met
An artwork's frame is measured once and then holds. The picture and the row of
buttons above it are the same width throughout, because both are derived from
that one ratio.

**It was measured three times.** The canvas from its traits, which is all that
is known before anything decodes; then the preview, which is the real
photograph and a different crop; then the sharp file, which is the same
photograph again and so had nothing to add. The third landed at the moment the
sharp image was fading in over the blur, so what the eye followed was a resize
and the fade read as a judder rather than as focus.

Measured in Chrome over three paintings, sampling the frame and the toolbar
every 100ms: tokens 100 and 182 showed two widths each — `[889 892]` and
`[900 901]` — and show one each now.

**The sharp file corrects a shape that is materially wrong, and only that.**
Holding the first measurement whatever it was turned out to preserve errors as
well as prevent judder: `getAspectRatio` prefers the on-chain thumbnail's shape
and falls back to the *traits of the canvas*, and a canvas measured 20 x 25 is
0.8000 where the photograph of it is 0.8081 — a per cent, seven pixels at a
nine-hundred-pixel frame, showing as a fade of blurred paint down each side.
Which arrival path you took decided which of the two the frame kept: the strip
of other paintings has the thumbnail loaded already, a direct visit does not.

So the file, which is the photograph and therefore the authority, corrects a
disagreement above half a per cent and ignores anything under it. Under it is
the same photograph measured at two scalings, which is the pixel or two that
moved the frame under the fade.
*Proven by:* `image-viewer.component.spec.ts` "does not move the frame again
when the sharp file arrives", "still takes the shape from the sharp file when
the preview could not be read", "takes the shape from the sharp file when the
frame is the canvas, not the photograph" — which uses 195's own numbers — and
"leaves the frame alone when the sharp file only rounds differently"

### R131 — The frame reserves a space without painting one · met
The box that holds an artwork's footprint declares no background outside
fullscreen. Space it does not fill shows the page.

**Because a space that holds a colour is a panel.** Any moment the painting does
not fill the frame exactly there is a visible band of that colour around the
picture, and that band was reported twice: blue while the blurred preview was
filled to the frame and stretched into it, grey once the preview was fitted and
the frame's own colour showed through instead.

**Neither cause was ever reproduced.** Cold loads at four window sizes,
navigation between views, the trait fallback and the thumbnail shapes all agreed
every time — frame and painting identical to the pixel. So this does not fix the
mismatch; it removes the only thing that made a mismatch visible, which holds
whatever the cause turns out to be.

Fullscreen keeps its black, where letterbox bars are deliberate and black is the
right colour for them.
*Proven by:* `navigation.test.mjs` "reserves the painting a space without
painting one", which reads the computed background in a real browser — jsdom
applies no component styles, so a unit test could not see this at all

### R132 — A shared link previews as one of his paintings · met
Every page carries a preview picture. An artwork's page carries that painting;
every other page carries the one on the landing page — the one he has named,
or the newest frontal view when he has named none.

**It carried a file baked into `index.html`**, a painting that is not in the
catalogue any more, so sending anybody the site in WhatsApp showed them somebody
else's work. Only artwork pages escaped it, because they set their own.

Which painting is the landing page's is decided in one place and asked by two:
that page, and this. The web-sized copy is offered rather than the original — a
preview is fetched by somebody's phone over somebody's connection, and the
originals run to thirteen megabytes, which messaging apps give up on and show
nothing for.

Two things make it work in a prerendered page. The catalogue is asked for the
first time it is wanted rather than in the constructor: the router builds the
title strategy, the artwork port reaches http, and http reaches the router — so
asking at construction closed that loop and stopped the prerender with NG0200.
And a page that names its own picture keeps it: the catalogue arrives after the
first titling, and the refresh it triggers would otherwise put the landing
page's painting on all two hundred artworks.
*Proven by:* `artwork.spec.ts` "the painting that stands for the site" (4 tests,
including that a named token which is not in the catalogue is ignored rather
than obeyed) and "the picture a shared link previews as" (3 tests, including
that the original is never offered); and the built pages themselves, where
`/artwork/195` and `/artwork/196` each carry their own painting while `/`,
`/es/` and `/about` carry the landing page's

### R133 — One page says whether the machine did its job · met
Everything this site does at night it does by itself, and nothing was watching
it. Four things have broken quietly here: a bucket name that vanished from a
revision and turned the reel renderer off with a silence it was designed to
keep, a nightly run killed by its memory limit with no process left to report
it, a reverse image search billing 186 calls a build, and a version that stopped
moving for six pushes. The common thread is not bad luck.

`/activity` is a guarded page of dates and counts: the last run and the last
fourteen before it, the last backup, the last post, the oldest essay, a reel
waiting to be published, and what the day has cost against its ceiling. Each row
links to wherever it is answered, so noticing and doing are one step apart. It
changes nothing and spends nothing; its whole job is to be looked at.

Two things it must get right. Anything not quiet goes to the top, because a
dashboard that reads the same whether or not something is wrong is the failure
it exists for. And when the api does not answer, it says so in those words
rather than showing nothing — on this page, "all quiet" and "could not ask" are
opposite answers that look identical if the second is left blank.

**A good night and a bad one do not look alike.** Each row carries a mark — a
green check, or an error mark — and the mark carries a word beside its colour
and its shape, because colour alone is not a state anybody can be sure of. A row
with a failure can be opened; a row without one offers nothing to open, so there
is no control that leads to an empty panel. The last fourteen runs read the same
way: `ok`, or the failure and the same disclosure.

**What opens is a kind and a time, never a message.** Nothing in either half of
this project writes a log or a stack down, because an error message from Meta or
Google is the request url and the url carries the access token. What is shown is
what the backend stored — `instagram — AxiosError 429` — and there is no message
anywhere to leak. The check returns by the latest run having nothing to report
rather than by a record being deleted, so there is no cleanup that could be
missed and no state to go stale.

**It is first in the menu, and called Activity.**

**The door opens onto it.** Signing in used to land on `/mint`, which is one
task out of six; this is the one page whose answer he wants before choosing a
task, and every task is a link away from it.
*Proven by:* `activity.component.spec.ts` (13 tests, including "puts what is
wrong at the top, before anything else", "does not look calm when it could not
ask", "names a run that did not come back", "marks a clean run with a tick and
offers nothing to open", "marks a failed run, and opens only when asked",
"goes back to a tick once a run comes back clean" and "offers the kinds of a
failed run, and never a message"); `top-menu.component.spec.ts`, which has
Activity first in the admin menu; `door.component.spec.ts` "opens onto the
latest activity"; and `verify-render.mjs`, which requires `/activity`
to stay out of the prerendered pages and out of the sitemap
*Proven elsewhere by:* the backend's B67

### R134 — The catalogue can be put in the order Instagram puts it in · met
He decides what to paint next partly from what the last ones did. That was a
matter of opening Instagram and remembering.

The catalogue sorts by reach, by watch time and by likes as well as by date,
reading numbers the nightly work has already collected — so changing the order
asks Instagram nothing. Watch time is the one that answers what the others
cannot: whether a reel is being left early, which separates a bad opening from a
bad length.

**Only orderings Instagram can answer.** What goes out nightly is a carousel of
photographs, and a photograph has no watch time: asked for the reel metrics,
Instagram refuses and answers with the basic set. So the ordering by average
watch time read a number stored on none of the fifty posts, and the one by
`total_interactions` read another — both did nothing at all. Watch time is gone,
and interactions is the sum of the four Instagram does send: likes, comments,
shares and saves, which is that quantity by its own definition.

**One button per ordering, and pressing it again turns it round.** Year,
when it last went out, reach and interactions: each says which way
it is pointing — *Reached most* becomes *Reached least* — so the row can be read
without pressing anything. Two buttons for the two ends of one ordering said the
same thing twice.

**What has no answer stays at the end, whichever way round.** "Least reached" is
a statement about paintings that were posted; one that was never posted is not
the least reached of them, it is not in the running at all. So turning the order
round never brings the unmeasured to the front, and a painting with no year goes
to the end rather than to the front as year nought. A painting nobody has
measured sorts to the end rather than ranking last. Those
are two different facts, and ranking an unmeasured painting below a measured one
with no reach at all would be inventing the one from the absence of the other.
*Proven by:* `catalogue-admin.component.spec.ts` "arranging by what Instagram
said" (15 tests, including "arranges by year, and turns round when pressed
again", "says which way it is pointing", "adds up what a post provoked, from the
metrics Instagram actually sends", "keeps the never-posted at the end when the
order is turned round" and "keeps the never-posted at the end either way round
for every metric", "puts the furthest reached first",
"sends the unmeasured to the end rather than ranking them last",
"offers no metric ordering while there are no metrics" and "tells a listing that
failed from a catalogue with no numbers")
*Proven elsewhere by:* the backend's B68

### R135 — The gas ceiling says what it is, and can be moved · met
**Too expensive!** without the figure it is being judged against is a refusal
with no argument: the price is on screen, the number it failed is not, and the
only way to mint anyway was to edit `GasPriceService.LIMIT` and deploy.

So the ceiling is shown beside the price, in the input that changes it — seeing
it and moving it are one gesture. It starts at 0.06 gwei, and a reload comes
back to that, which is the right default to return to.

**Nonsense is ignored rather than refused.** An emptied input reads as `NaN`,
against which no price ever compares true, so every certificate would be refused
with nothing on screen to say why; a long enough run of digits reads as
`Infinity`, which would let anything through. Both leave the ceiling where it
was. Zero is kept, because it is a way of saying stop.

The gate is one component used in three places — the studio, the pending list
and the certificate panel — so the ceiling shown is the ceiling in force
everywhere. **It does not reach the backend**: the night's work enforces its own
number, as B34 there.
*Proven by:* `gas-price.service.spec.ts` (10 tests, including "judges the price
against the ceiling in force, not the one it started at", "takes zero, which is a
way of saying stop", "ignores an emptied input instead of taking NaN as the
ceiling", "ignores a negative ceiling" and "ignores an infinite one") and
`mint-gate.component.spec.ts` ("shows the ceiling the price is judged against",
"hands a typed ceiling to the service", "hands on an emptied input as NaN rather
than as zero" and "stops warning about a dear price once the ceiling is above
it")

### R136 — The product page says whose machine the AI runs on · met
The page that explains how this is built now covers the part that runs AI models
locally: what the studio does, why the weights are run here rather than called
from a service, and the licence distinction that decided which models are in it.

**It sits after the section about the agents**, because it is the same argument
carried one step further — first who writes the code, then whose machine the AI
runs on — and before the links, which close the page.

**It names no address behind the guard.** The studio is admin-only and the
repository is public, so the section describes what the tool does without giving
the route to it, like everything else on this page.

**Open weights is not open source, and the section says so**, because that
distinction is the reason several better-known models were rejected: a model can
be free to download and still forbid the commercial use that selling a painting
beside its output amounts to.
*Proven by:* `project.component.spec.ts` "reads in the order he put the sections
in", which pins every heading and its place. The models themselves, their
licences and the measurements quoted are written up in `docs/atelier-models.md`
and drawn in `docs/atelier-schema.svg`.

### R137 — The atelier is useless without the local engine, and says so · met
`/atelier` cuts a painting into layers by naming the things in it. The models
run on the artist's own machine, in `atelier-engine/`, and **the page is a front
end for that program rather than a feature of the website**.

**So when the engine does not answer, the page says that, and says the site is
not at fault.** It names all three causes, because from the browser they are
indistinguishable — a refused connection and a refused permission arrive as the
same error:

- the engine is not running, and the command to start it is given;
- the page is open on a different machine from the card and the models;
- Chrome refused the local connection, which it has gated since Chromium 142 and
  which from Chrome 156 cannot be turned off.

Every request to the engine is annotated **`targetAddressSpace: 'loopback'`**,
without which the browser refuses it before sending. Not `'local'`: Chrome
counts three address spaces and 127.0.0.1 is the narrowest, so declaring the
LAN one for a loopback address is refused outright rather than treated as near
enough. This is also why the engine is reached with `fetch` and not
`HttpClient`, which has no way to set it.

**It never reports that something was found.** Grounding DINO returned "a
unicorn" at 0.395 on a canvas containing none, against 0.418 for a girl who was
there — so no threshold separates a real label from an invented one. Every layer
carries its score, its edge confidence and its coverage, and the page says in
words that a layer is not evidence the thing is in the painting.

**And it says it only where something was asked for by name.** The warning is
about naming and scoring, which is **Find** and what is fed from it. It was
shown under every result, so a Film it clip — which names nothing, scores
nothing and detects nothing — carried a warning about a thing that had not
happened, and a caveat in the wrong place teaches him to skip the one in the
right place.

**Nothing is saved, and a month of it is kept.** The layers stay in the
engine's own folder and are shown from there. Neither Firestore nor the bucket
is touched: a generative tool that saves what it makes fills a bucket with
rejects. But nothing deleted them either, and "on this machine until you keep
it" reads like the unkept ones eventually go: measured on 17 November 2026,
`out/` was **13 GB in 1,253 files** going back to the first spike, on the disk
he paints on. The engine now drops what it wrote more than thirty days ago as
it starts — files only, because a run in flight keeps a folder in there.

**It is client-rendered, like every other guarded page**, so the build never
writes it out and there is no prerendered copy of a page that cannot work
without a local process.
**The editor knows the name of no node.** The palette, every box, its ports,
its controls and the explanation behind its **?** all come from `GET /nodes`.
A capability added to the engine's `catalogue.py` appears in the editor without
this repository changing or the site being released — which is the whole reason
the list lives there. The page also survives an engine older than itself: a
field it expects and does not get is an empty panel, not a crash.

**Every box carries a ?** beside its name. Hovering opens an explanation of what
the box is for, what it is bad at, what each control does and which ports may be
left unjoined; pressing it pins the panel open, because a long explanation
cannot be read while holding a pointer still. The text is written in the engine
beside the node, so the two cannot drift apart.

**A box short of a wire is shown before the graph is run, not after.** The
engine does refuse, and accurately — *"'isolate-wvpp5' (Isolate) has nothing
joined to: image"* — but that arrives after a round trip and reads like the
model failed to find something, when in fact a connection is missing. Isolate
wants the painting *and* the box, and joining only the box is the easy mistake,
because one output feeding two boxes is not an obvious shape.

So a required port with nothing joined to it is **outlined in red** on the
canvas, Run is disabled, and a line above says which box needs what. An
optional port left empty is not complained about, since a mask on **Edit** is
meant to be optional and warning about it would teach the warning to be
ignored.

**And whenever Run is disabled it says why, in that same red line** — not only
for a missing wire, but also that the engine is unreachable, or the canvas is
empty, as the case is. The reasons are checked in the order a person would fix
them.

**A painting is required only by a graph that uses one.** The painting enters a
graph through the **Painting** box, and only a graph with that box needs one
loaded; a bare **Generate** (text to image) has no inputs and paints from its
prompt alone, so it runs with no painting at all. The canvas used to demand a
painting for every run, which left a bare Generate graph unrunnable with Run
dead and nothing said. Now Run asks for a painting only when a Painting box is
on the canvas, and says *The Painting box has no painting* when it is. (The
engine's `/graph` still wants an image field even when no box reads it, so a
1×1 stands in for the painting-less run — a `shortcut:` until that field is made
optional.)

**A painting can be chosen by typing its token id**, as well as by finding the
file. He knows his own paintings by number, and the file for one is several
clicks away in a folder he did not open.

**It is asked which copy it should take**, rather than always taking the best
one. `getAvailableOptimalUrl` prefers a thumbnail and deliberately keeps the
multi-MB original out of the race, which is right for drawing a catalogue and
is not what either answer here wants: it walks the stored copies — original,
cached, thumbnail — and takes the first that can be read, with the original
left out of the race entirely when the small copy was asked for. Which copy a
run uses, and why the small one is the default, is R154.

**It says which painting and which copy it got**, by name and in pixels, with a
note when the original was reduced on the way in or when it had to settle for
less. A host refusing a cross-origin read is stepped past rather than thrown,
because a smaller painting beats an error — and when every copy is refused it
names what it tried.

**The engine can be switched on and off from the page**, and says which way it
is going while it goes: *Switching on…*, *Switching off…*, then **Engine on** or
**Engine off**. The switch is present in both states, because when the engine is
down everything else on the page is unusable and the switch is the only control
worth reaching.

The two halves are not symmetrical, and the page says so. **Stopping** is a
request to the engine, which is there to receive it. **Starting is not something
a page can do** — a browser cannot launch a program, or every website could — so
the page opens `atelier://start`, Windows hands that to a launcher registered
once from `atelier-engine/tools/atelier-protocol.reg`, and the page polls
`/health` until something answers. Nothing comes back from opening a protocol,
so the waiting *is* the feedback. Without the handler installed the switch says
that is what is missing, rather than failing silently.

**Stopping is refused while a run is in progress.** An edit takes eighteen
minutes; throwing one away because a switch was brushed is worse than making
someone wait, so `/stop` answers 409 and the page repeats the reason.


**A mark is measured against the painting, not the panel.** It was measured
against the stage, which is as wide as the panel: a portrait painting sat in
the left of it and every mark was recorded at a fraction of a painting it had
not been put on. Nothing looked wrong — the same error placed the dots back
under the cursor — and the cut came out of somewhere else, which reads as
nothing having been selected at all. The picture is its own box now and the
clicks are read from that. **And the panel does not scroll**: the picture is
given whatever room is left after the heading and the buttons rather than a
fixed share of the window, so it shrinks to fit instead of pushing a scrollbar
down the side of a modal. The marks say `+` and `−` as well as being green and
red, because a green dot and a red dot on a painting of these colours is not a
distinction to ask anyone to make.

*Proven by:* `brush-overlay.component.spec.ts` (11 tests, including "measures
clicks against the painting, not the panel it sits in", "records a
mark in the pixels of the painting, not of the screen", "places marks by percentage,
so resizing the window does not move them", "ignores a click before the painting
has said how big it is" and "survives a node written by an older version, or by
nothing at all"); `atelier.component.spec.ts` "says which box is short of a wire,
before anything is sent", "says the Painting box needs a painting when none is
loaded", "runs a Generate graph with no painting, because it uses none", "will
not run while a required port is empty", "stops complaining once every required
port is joined" and "ignores an optional port that is left alone";
`catalogue-painting.service.spec.ts` (11 tests, including "takes
the original when the big copy is asked for", "steps down to a worse copy when
the best one is refused", "names what it tried when every copy is refused" and
"takes the title from where the rest of the site takes it"),
`node-canvas.component.spec.ts` (9 tests, including "draws a
palette from whatever the engine sent, including a node it has never heard of",
"opens the explanation when the question mark is hovered", "says what each
control does, not only that it exists" and "survives an engine older than
itself, which sends no explanation at all"),
`atelier.component.spec.ts` (19 tests, including "offers a switch whether the
engine is up or down", "says which way it is going while it goes", "repeats the
reason when stopping is refused mid-run", "says so when Windows was asked and
nothing answered", "says the engine is
not answering, and that the site is not at fault", "names all three reasons it
could be unreachable, including the one Chrome causes", "builds its palette from
what the engine says it can do" and "shows no canvas or run controls while the
engine is unreachable") and `engine.service.spec.ts` (8 tests, including "declares the loopback
address space, which is not the same as local" and "treats not being able to
reach it as a state, not an error"), and the caveat is held to the box that
earns it by "does not warn about naming, because a clip names nothing". The
engine itself is proved by its own tests in `atelier-engine/tests/` —
including `test_pruning.py`, which holds the month: what is older goes, what
is inside stays, a folder is never taken, a missing folder is not an error,
and the cutoff is the month and not a day either side. `npm test` does not run
any of them; `npm run test:engine` does, and until today nothing did.

### R141 — A run's results are saved to the bucket as it finishes · met
Everything the atelier makes lives in the engine's own folder on his machine
and goes when the engine does. The bucket is the only route off that machine,
and a run now takes it on its own: the moment a run finishes, every picture and
clip it produced is sent to the bucket, with no press. The
two exceptions, both still kept by hand, are a sketch — which is code, and
keeping one is not publishing it (that is a line in `sketches/registry.ts`) —
and the "still on this machine" recovery list, which is for reaching a past
run's files one at a time rather than saving a whole night's folder at once.

**A run's results appear on their own, with no Keep box on the graph.** What a
graph ends on — an image nothing downstream uses — is written to the engine's
folder and listed automatically; a box whose only job was to say "and save
this" is gone from the palette and from every ready-made flow. Results are named
by the run and a number. A node that writes its own named output (Depth, Video,
Scenes, the sketch) still does, and a source box is not a result.

**A transparent result is cropped to its content before it is written.** A cut
figure sits on a full-canvas transparent field that is mostly empty, and the
empty pixels are bytes on disk and in the bucket. Each terminal result is
trimmed to the bounding box of its non-transparent pixels — a semi-transparent
pixel is kept, so nothing that carries anything is lost — while an opaque result
and one transparent edge to edge are left as they are. Only terminal results are
trimmed: a layer that feeds a parallax is drawn at an absolute offset on the full
canvas and keeps its size.

**Each result is saved on its own as the run ends, with a Download beside it.**
The save goes to the bucket and Firestore through the backend's admin-guarded
routes, tagged with the painting's token id when the painting came from the
catalogue and filed under its natural kind — a generate under `generate`,
a cut layer under its subject, a clip as a clip. There is no Save button; the
badge reads "Saved" once it is in. Download still writes a copy to this computer
without the bucket. A failed save leaves the picture on the engine and says so,
and the recovery list below is the way back to any the run did not reach.

**What has been kept is shown on the page**, under everything else, so it can
be found again when the engine is not running — which is the point of keeping
it somewhere other than this machine. Each can be forgotten from there, bytes
and record together.

**The bytes come back through the backend, not from a url.** Nothing stores one:
a signed url is a credential with an expiry and an object url outlives any
decision to stop sharing it.

**The pieces kept before the engine cropped are tightened by a button, once.**
The catalogue admin page carries **Crop transparent padding off old pieces**,
which asks the backend's one-shot `atelier-pieces/tighten` to trim every kept
picture that still carries an empty transparent border and answers with a tally.
New pieces arrive already cropped, so the backlog is finite and the button is
run by hand rather than on a schedule.
*Proven by:* `atelier.component.spec.ts` "keeps each layer on its own, with no
Save button and a Download beside it" and "shows what has already been kept, which
outlives the engine"; the cropping on the way in is
`atelier-engine/tests/test_keeping.py`
"test_transparent_borders_are_cropped_off_a_kept_result" and
"test_an_opaque_result_is_left_at_full_size"; the button is
`pieces-tighten.component.spec.ts` "posts to the tighten route with the admin
bearer and shows the tally". The backend half is B69 there.

### R140 — A painting moves without a video model · met
**Depth** reads how far away each part of a painting is and writes the map out
— white near, black far. The page then cuts the painting into six slices by
depth and shifts each by how near it is, through the `Parallax` logic already
written for the generative pieces.

**The motion is faithful by construction.** Every pixel on screen is a pixel he
painted, moved. An image-to-video model resolves ambiguity into photographic
plausibility, which is the opposite of what a painting wants; this cannot,
because it has nothing to invent with.

**Depth-Anything-V2-Small, and only Small.** Base, Large and Giant are
CC BY-NC 4.0 and cannot be used beside paintings that are for sale; the
smallest is the only Apache 2.0 one of the four. Measured on painting 6:
**4.5 seconds and 284 MiB**, against eighteen minutes and twelve gigabytes for
an edit.

**The slices are cumulative, not exclusive** — each contains everything that
near or nearer, so a slice sliding away uncovers more painting rather than a
hole. Exclusive bands were tried and tore white seams through the canvas
wherever two parted, which no amount of overlap fixes: those pixels exist in
one slice and it has moved.

**The page finds the map through the graph**, not by matching a filename: it
knows which boxes are Depth boxes and the run says what each produced.
*Proven by:* `atelier.component.spec.ts` "finds the depth map through the
graph, not by guessing at a filename" and "offers to show the painting moving
only once a Depth box has made a map"; `parallax-preview.component.spec.ts`
"says so rather than showing an empty frame when the map cannot be read".

### R138 — A thing can be pointed at instead of named · met
**A thing can be pointed at instead of named.** Naming works when the thing has
a name the model knows and fails on everything else — a particular fold, one of
two similar figures. On painting 6 "the yellow jumper" found a strip behind her
shoulder, and the edit went there. A mark has no such problem, because it
points.

**Brush** is a node like any other: press *Draw*, click what to keep,
shift-click what to leave out, and join its `points` to **Isolate**. Isolate now
takes a box, or marks, or both — both being best, since the box says roughly
where and the marks settle what is in and what is out.

**Marks are recorded in the painting's own pixels, not the screen's**, so they
stay put when the window is resized and still mean the same thing when the graph
is run against the full-resolution original rather than the preview. They are
stored on the node as json, so a graph remains one object that survives a
reload. A click before the painting has reported its size is ignored rather than
recorded against a guess.
*Proven by:* `brush-overlay.component.spec.ts` (11 tests, including "records a
mark in the pixels of the painting, not of the screen", "places marks by
percentage, so resizing the window does not move them", "ignores a click before
the painting has said how big it is" and "survives a node written by an older
version, or by nothing at all").

### R139 — A run says what it is doing, and can be stopped · met
**A run says what it is doing, and can be stopped.** It used to happen inside
the request, which was right while a graph took twenty seconds and wrong the
moment **Edit** arrived at eighteen minutes: a spinner, no way out, and the work
carrying on unseen if the browser gave up waiting. Now the engine answers at
once with the run's name and the page follows it.

**It says which box, how far through, and how long so far** — and when there is
nothing countable it says what is happening instead. The first edit of a session
spends about four minutes building its pipeline before step one, and "step 0 of
0" is indistinguishable from a hang.

**The note lasts as long as the wait it explains.** It was cleared on the line
after the pipeline was built, which is not where the waiting ends: the
instruction still has to be encoded and the first pass still has to be made.
Timed on a cold card on 16 November 2026 — Change one part on Carne, three
minutes and twenty seconds before step one — that left eighty seconds saying
neither what it was doing nor how far through it was. It now goes at the first
step, which is the moment there is something countable to replace it.

**And a clip's note goes the same way, which it never did at all.** The editor
cleared its note too early; the clip never cleared it. Timed on 16 November
2026 — Film it on Carne, 24m 40s, seven minutes before step one and thirty
steps after — the note sat beside "step 30 of 30" for the last seventeen
minutes, saying the model was being prepared while it was plainly working.
`animate` was never given the note to take down; it has it now and drops it on
the first step, like the editor. The scene-by-scene path is deliberately not
given it: its note is "scene 2 of 4", which must survive each scene's first
step rather than be cleared by it.
**The last step is not the end, and the strip no longer pretends it is.**
Turning the latents into frames took two minutes of that same 24m 40s, after
the count had stopped moving at "step 30 of 30". It says "decoding the frames"
through it, which is the third and last silent stretch in a clip's run.
*Also proven by:* the engine's own `test_saying.py`
("test_the_note_is_taken_down_at_all",
"test_and_not_before_there_is_a_step_to_count" and
"test_the_decode_after_the_last_step_says_so"), which `npm test` does not run
— `npm run test:engine` does, and nothing else ever did.

**Stopping is honest about its granularity.** A run is abandoned between nodes,
and between the denoising steps of an edit — so within about a step at worst and
at once for everything cheaper. A single forward pass of a 20B model cannot be
interrupted. **Stopped is told apart from broken**: one is something he did.

**A run survives the page.** `/health` names the run in progress, so a reload or
a second tab picks it up rather than showing an idle page beside a busy card.
A second run is refused rather than queued, there being one graphics card and a
queue being only a list of things that cannot start.

**And the clock keeps counting between answers.** The engine's own figure
only moves when a node does. Watching a real run on 16 November 2026, Fill
behind spent forty seconds loading its model and the page said "1m 11s" for
all forty of them — a number that stands still at precisely the moment
somebody is watching it, which is how a page that is working comes to look
like a page that has hung. The page keeps its own clock from the first answer
it got and shows whichever is further on, so the engine's still wins where
this page attached to a run already under way.

**Progress is asked for, not pushed.** `EventSource` cannot carry
`targetAddressSpace` any more than a WebSocket can, and at about a hundred
seconds a step there is nothing a stream would show that a poll does not.

**The asking stops when the page does, and rides out a dropped answer.** Two
faults in the same loop, both found on 6 November 2026. It polled once a second
and ended only when the engine said the run had, so leaving the atelier mid-run
left it asking for the life of the tab — a request a second, for ever, about a
job nobody was looking at. And a single unanswered request ended the watching
and reported "the engine did not answer" over a run that was still going
perfectly well, which over eighteen minutes is a thing that happens. Three in a
row is the engine having gone and is still worth saying.
*Proven by:* `atelier.component.spec.ts` "keeps counting while the engine says
the same thing", "takes the engine’s figure where that one is further on",
"says which box it is on and how far
through, while it works", "says what it is doing when there is nothing to
count", "offers a way to stop, and asks the engine when pressed", "tells stopped
apart from broken", "shows how long the run took, which only the run knows",
"rides out a dropped answer rather than calling the run failed", "gives up once
the engine has stopped answering altogether" and "stops asking about a run once
the page has gone";
and `engine.service.spec.ts` "reports a run already in progress, so a reloaded
page can pick it up".
*Also proven by:* the engine's own `test_jobs.py` and `test_saying.py`
("test_the_note_stays_until_there_is_a_step_to_count" and
"test_and_goes_the_moment_there_is_one"), which `npm test` does not run.

### R142 — The atelier writes a generative piece from a sentence · met
**Sketch** takes a sentence and writes a small Canvas 2D artwork as code, which
the page then runs. It is the third thing the atelier was asked for, beside
cutting a painting up and changing part of it, and the only one that needs no
painting at all.

**Qwen2.5-Coder, at 7B and 1.5B, and never 3B.** The sizes are 0.5B, 1.5B and
7B under Apache 2.0, and 3B under a research licence that forbids commercial
use — the convenient middle size is the one that cannot be used beside
paintings that are for sale, exactly as with Depth Anything, where only Small
was usable. The 7B is split across the card, system memory and disk: measured
at **477 seconds** for a piece on painting-sized hardware, against about
**20 seconds** for the 1.5B, which writes code that runs rather than code that
works.

**No new dependency.** The obvious route is `llama-cpp-python` with a GGUF, and
it publishes no Windows wheel at all — it would compile from source against
MSVC and CMake, a C++ toolchain added to the tree for one model. `transformers`
was already here.

**The target is small on purpose**, which is the only reason a model this size
can hit it: one interface, a canvas, no framework and no library, with the
motion helpers in `@domain/generative` to draw on. A model this size would not
write an application; it can write one `draw` method.

**It is shown a worked answer rather than told a rule.** Asked in words for
"plain JavaScript, not TypeScript" it returned `class Piece implements Sketch`
with `private width: number` and `resize?(ctx, ...)` — three parse errors in one
answer — because the interface it was handed was itself a TypeScript
`interface`. With the contract rewritten as comments and one worked example in
the prompt, both models answer in plain JavaScript. TypeScript coming back
anyway is detected exactly and asked for again once, and that is the only
failure retried automatically: an ugly piece is a matter of taste and his to
judge.

**The class is renamed rather than refused.** Shown a class called `Piece` the
model writes good JavaScript and calls it `DustMote`, after the subject. The
name is the one part of this that is an interface detail, so it is corrected —
but only when there is exactly one class, because with helpers around there is
no telling which is the piece.
*Proven by:* the engine's `test_coder.py` "test_renames_the_one_class_it_wrote",
"test_refuses_to_guess_between_several_classes",
"test_asks_again_when_it_answers_in_typescript",
"test_gives_up_after_the_second_try_rather_than_looping" and
"test_spots_the_answer_it_really_gave", which `npm test` does not run.
*Also proven by:* `atelier.component.spec.ts` via R143's preview, which is the
only route by which a written piece reaches a screen.

### R143 — Code the model wrote runs where it can do no harm · met
A piece arrives as code nobody has read, so it is never run by this
application. **It runs in an iframe with `sandbox="allow-scripts"` and
deliberately not `allow-same-origin`** — an opaque origin, which is nobody's, so
the code cannot reach this page, its storage, its cookies or the admin token in
them.

**The frame has no network.** Its own policy is `default-src 'none'` with **no
`connect-src` and no `img-src`**, so `fetch`, `XMLHttpRequest`, `WebSocket`,
`EventSource`, `sendBeacon` and a tracking pixel all inherit the `none`. A piece
cannot phone anywhere, including home.

**`'unsafe-inline'` and not `'unsafe-eval'`**, which are different permissions
and only the first is given. That is why the code is injected as a `<script>`
element and never passed to `eval` or `new Function`.

**The code arrives by `postMessage`, never written into the frame's markup.**
A piece containing the characters that close a script tag would otherwise end
the harness early and leave the rest of itself as markup, and a model writing
about scripts is not far-fetched.

**A throw is reported once, with what and where**, and the loop stops — a throw
in `draw` would otherwise repeat sixty times a second. It says the page is fine
and what to do next, because a stack trace with no instruction reads like the
tool broke, and at this model size being wrong is expected.

**A refused request is reported rather than left silent.** It is the one failure
here that looks like nothing happening: `fetch` rejects a promise nobody
awaited and an image simply never loads, so the piece runs on drawing nothing
with no error to report. Measured in Chrome, an image beacon in `draw` made
**74 attempts in half a second, every one refused, and said not a word**. The
frame now names what the policy stopped — `connect-src` for a fetch, `img-src`
for a beacon — once, because at sixty frames a second the alternative is a
thousand messages a minute.

**The static scan is not the boundary and does not gate anything.** Notes about
`fetch`, `eval`, storage and timers are shown for fast feedback; `self['fe'+'tch']`
defeats the scan in nine characters. What stops the code is the origin and the
policy, and the refusal above is what reports the cases the scan misses.

**The boundary is tested by trying to get out of it, in a real browser.** Every
claim above is about behaviour no unit test can reach — jsdom executes nothing
inside an iframe — so pieces that misbehave in each of the five ways that
matter are run in the installed Chrome, with the harness lifted out of the
component rather than copied, because a copy would keep passing after the real
one changed.

**A sandbox cannot be computed.** Angular refuses to bind `sandbox` at all
(NG0910), so it is a literal in the template. The same mistake has been made
once in this feature already — a test asserted `targetAddressSpace: 'local'`
happily when Chrome wanted `'loopback'` — so each of the three values is pinned
by name.
*Proven by:* `sketch-sandbox.test.mjs` "refuses a piece that asks the network
for something", "refuses a piece that smuggles its request out as an image",
"refuses a piece that builds code at runtime", "refuses a piece that reaches
into the page that hosts it", "runs a piece the model really wrote" and
"reports a throw in draw once, rather than sixty times a second" — which is the
only proof here about behaviour rather than about strings, and which gates the
deploy.
*Also proven by:* `sketch-preview.component.spec.ts` "allows scripts and nothing
else", "never grants same-origin, forms, popups or top navigation", "gives the
frame no way to reach the network", "allows inline script but not eval", "never
writes the code into the frame markup", "ignores a message from anything but its
own frame", "says when the policy actually refused something" and "shows the
piece anyway, because the note is not the boundary".

### R144 — The common graphs arrive already wired up · met
A node graph is honest about what it is doing and tedious to build. Three boxes
are wired most times the page is opened before anything interesting starts, and
one wrong join produces `'isolate-x' (Isolate) has nothing joined to: image` —
which reads like a model failing to find something and sent him looking at the
wrong thing once. So the common ones arrive ready: **Make it move**, **Change
one part**, **Repaint the whole thing**, **Take a figure out**, **Film it** and
**Write a piece**.

**The row is the first thing on the page**, above the painting and the Run
button. It used to sit below them, which is the order the page was built in
rather than the order it is used in: a ready-made graph is where you start, and
underneath the controls it reads as something to notice after wiring one by
hand.

**Repaint the whole thing** was the plainest flow and the one missing: an image
and a sentence, with no mask and nothing found by name. It says in its own
description that the brushwork drifts and that *Change one part* is the better
flow when only one thing should move, because an unmasked edit repaints every
passage in the model's hand rather than his.

**They are published by the engine, not written into the page**, for the same
reason the catalogue is: a flow is made of node names and this page is not
allowed to know one. A flow added to `flows.py` is a button on the deployed site
with nothing rebuilt and nothing released.

**An engine too old to have flows now says so**, with the command to restart it,
where it used to show nothing at all. Showing no buttons was meant to keep the
page quiet about an old engine; what it did was hide the feature. The engine on
his machine had been running since before the flows were written, so the row
never appeared, and the page he was looking at gave him no reason to think it
should. A missing row is indistinguishable from a row that was never built.

**The row is its own component**, like every other distinct piece of that page.
Written inline first, its rules pushed `atelier.component.scss` 255 bytes past
the 6 kB a component stylesheet is allowed and failed the deploy — which is
what the budget is for, and where those rules belonged anyway.

**Position is a column and a row, not pixels.** Where a box sits depends on how
wide this page draws one, which is the page's business; the engine says only
what follows what.

**A flow replaces the canvas rather than adding to it.** Merging two graphs
leaves boxes on top of each other and wires going nowhere, and arriving correct
is the only thing a flow is for. Its readable ids — `painting`, `grow`, `keep` —
are made unique on the way in, so two flows in a row cannot collide.

**Each flow is checked against the catalogue it is made of**, by the same
ordering and joining rules the Run button reaches: every node exists, every
setting is one that node takes and of the right type, every wire joins ports
that exist, every required input is joined, no two boxes land on the same square
and no wire runs leftwards. Every mistake available when wiring by hand is
available when writing a flow down.

**Each says what it is for**, including the thing it is easy to get wrong — that
the background in *Take a figure out* is derived rather than asked for, and that
when a phrase keeps finding the wrong thing the answer is a Brush and not a
better adjective.
*Proven by:* `atelier.component.spec.ts` "offers the flows the engine
published, not a list of its own", "says why the row is missing, rather than
leaving the page silent", "joins the wires to the boxes it actually
drew", "gives two flows in a row ids that cannot collide", "replaces the canvas
rather than piling a second graph onto it" and "survives an engine too old to
send an explanation".
*Also proven by:* the engine's `test_flows.py`
"test_every_required_input_is_joined",
"test_every_setting_is_one_that_node_takes",
"test_every_flow_runs_from_end_to_end" and
"test_a_wire_always_goes_rightwards", which `npm test` does not run.

### R145 — A painting and a sentence become a few seconds of video · met
**Video** takes the painting and a sentence and writes an mp4. It is the
slowest thing the atelier does by a distance, and the only one that invents
motion rather than moving what was painted.

**It does not replace the parallax, and was never meant to.** R140 can only
shift pixels he painted, which is exactly why it stays faithful and exactly why
it can never do anything he did not paint; this invents every frame after the
first and will resolve a brushstroke into something photographic if the
sentence invites it. Both are offered, as *Make it move* and *Film it*, because
they are different jobs.

**Wan 2.2 TI2V-5B, Apache 2.0 throughout.** "5B" undersells the cost: the
official repository is **34.2 GB**, because the transformer ships in fp32 at
20 GB and Wan's umT5-XXL text encoder is another 11.4 — against 8 GB of card,
the same shape as the MiniMax rejection. The way through is the one the image
editor already took: a **Q8_0 GGUF transformer at 5.4 GB**, the highest
fidelity quant published, because slow is preferred to soft.

**Nothing is ever all resident**, which is the only reason any of it runs:

- The **text encoder stays on the processor** and never touches the card.
  Streamed onto it a block at a time it still ran out of memory inside umT5's
  attention, building a 512-by-512 position-bias mask per head while 2.8 GB of
  VAE was already pinned there. It runs once per clip, 11.4 GB fits in 31 GB of
  system memory with room, and half a minute on the processor beats an
  out-of-memory error every time.
- The **transformer is streamed off the disk** a block at a time.
- The **VAE stays on the card and decodes tiled**. Resident because a stack of
  3D convolutions has no blocks for block-level offloading to find; tiled
  because decoding every frame at once is what actually exhausts the card —
  far more than any denoising step.

**No new dependency, for either half.** `ffmpeg` is installed on the machine
rather than vendored as a Python package, and the frames go to it over a pipe
so a stopped run leaves no temporary files behind. And diffusers' Wan pipeline
cannot encode a prompt without `ftfy`, which it wants only to repair mojibake —
text decoded with the wrong codec somewhere upstream. These prompts are typed
into a form and arrive as UTF-8, so the embedding is done here instead and
passed in as `prompt_embeds`, which is a supported argument.

**That hand-rolled embedding is the one place in this engine that copies a
library's internals rather than calling them**, so it is pinned to them: the
test stubs out only the cleaner that cannot run and asserts the embeddings
match `_get_t5_prompt_embeds` tensor for tensor. The risk there was never a
crash — it was masking done slightly differently, which would have degraded
every clip and said nothing.

**The frame count and the size are the model's, not the asker's.** Wan's VAE
compresses time four to one, so a clip is 4n+1 frames at 24 a second and
"2 seconds" becomes 49 frames rather than 48; every side is a multiple of
sixteen, because the patch embedding divides by it and a size that does not is
a shape error from deep inside the transformer. A painting is thousands of
pixels across and is brought down to about 832 on its longest side.

**The clip is found through the graph and played, not shown.** It is
deliberately absent from the run's `saved` list — that list is pictures,
rendered in an `img` and offered to the bucket, and an mp4 in it drew a broken
image beside a Save that could not have worked. It plays with controls and does
not autoplay: an hour of work is looked at deliberately. **The engine serves it
as `video/mp4`**, which it could not do while the layer endpoint hardcoded
`image/png` — a clip served as a picture is downloaded, never played, and the
browser says nothing about why.
*Proven by:* `test_video.py` "test_matches_what_the_pipeline_would_have_produced",
"test_pads_every_prompt_to_the_same_length",
"test_every_answer_is_one_the_latent_can_divide",
"test_every_side_is_a_multiple_of_the_stride" and
"test_writes_a_clip_that_a_player_will_open", which `npm test` does not run.
*Also proven by:* `atelier.component.spec.ts` "plays it, rather than trying to
show it as a picture", "gives it controls and leaves it stopped" and "plays
nothing when the run produced no clip, whatever else it produced". The last of
those was about finding a clip through the graph; R202 made a clip something
found by its own file, so what it guards now is that a png is not turned into
one.

### R146 — A clip can be kept, and kept assets live under their painting · met
A clip is kept the same way a layer is: a press, and nothing without one. It
goes to the bucket through the backend's guarded routes, tagged with the
painting's token id when the painting came from the catalogue.

**The size comes from the box that made it.** A video cannot be measured by
loading it into an `Image`, and decoding one to ask would cost megabytes for
two numbers — so the Video node reports what it produced and the page passes
that on. The first attempt guessed from the node's longest-side setting and
returned a square for a clip that is not one.

**What has been kept appears under its painting on `/catalogue`**, beside the
certificate panel, with a clip given a player and a picture an `img`. Under the
artwork rather than on a page of its own: that page exists precisely because
three lists turned out to be "the same list wearing different clothes", and
`tokenId` already says which painting an asset belongs to. Anything kept from
no painting in particular stays on the atelier's own shelf, which lists
everything.

**The list is fetched once per visit**, however many rows are opened — the
atelier refreshes because it has just changed the list, while this page only
reads it.

**Forgetting is asked about twice**, because it cannot be undone and what it
destroys took the better part of an hour of a graphics card.

**The page fetches the bytes; the tag never does.** The route is behind the
admin guard, the guard reads the `Authorization` header and nothing else, and
neither an `img` nor a `video` can send one — so a `src` pointing straight at
it is answered 403. The shelf on the atelier page did exactly that from the
day it was written and showed broken images; nobody noticed, because nothing
had been kept yet. The bytes are fetched with the credential and handed over
as a blob instead. A token in the url was the other way, and that is a
credential in the one place that gets logged and shared.

**None of it is public, and the bucket is what makes that true.** The route is
admin-only and `noindex`, the backend routes are behind the guard, and the
atelier bucket grants nothing to `allUsers` — it did, until this was checked.
The public artwork page knows nothing about any of this and is not touched.
*Proven by:* `assets-panel.component.spec.ts` "shows only what belongs to this
painting", "gives a clip a player and a picture an img", "asks the list for
itself, once", "asks twice before forgetting, because it cannot be undone",
"fetches the bytes itself rather than letting the tag do it" and "never points
at a bucket"; and `atelier.component.spec.ts` "keeps the clip on its own,
without a press" and "keeps the size the box reported, rather than
guessing at it".
*Also proven by:* B70 and B71 in the backend.

### R147 — A reel is made from a clip, and watched before it goes out · met
A kept clip has **Make a reel** beside it, under its painting on
`/catalogue`. It writes a note that puts the clip on `/publish` with the
caption as it reads today. Nothing is published and nothing becomes public.

**The backend renders no video any more.** It used to make a reel out of a
still photograph — a plan of Ken Burns shots and ffmpeg, against the 2 GiB a
Cloud Run instance has — every other night, from a queue. That is gone, with
its cron job; a reel is a clip filmed in the atelier on a machine with a
graphics card, and it exists because he decided to make one.

**A waiting reel is private.** Its clip is in the closed atelier bucket and
`/publish` fetches the bytes through the guarded backend, the same way the
assets panel does, because a `video` tag cannot send the header the route
wants. Every waiting reel used to sit at a public url, watchable by anyone
with the link. A public copy is made at the moment of publishing, which is the
only moment Instagram needs one.

**One reel per painting may wait**, because the note is keyed by the painting
and a second would replace the first silently. The refusal says so rather than
appearing to work.
*Proven by:* `assets-panel.component.spec.ts` "offers it for a clip and not
for a picture", "sends the painting and the clip, and nothing else", "says so
when the backend refuses, rather than claiming success" and "makes nothing
without a press"; and `publish.component.spec.ts` "plays the clip it is asking
about, from bytes it fetched itself" and "never points at a public url".
*Also proven by:* B72 and B73 in the backend.

### R148 — A clip is measured against Instagram's spec, not hoped at · met
Whether a reel will be accepted cannot be found out by trying, because trying
*is* publishing: it goes out under his name and there is no draft an API can
write to. So a clip from the real encoder is measured against Meta's published
specification for a REELS container, clause by clause, with `ffprobe` — the
same tool a player uses to decide whether it can open a file.

Measured rather than asserted from the command line: `-pix_fmt yuv420p` proves
nothing if a later filter changes it back. Container, codec, chroma, scan,
frame rate, duration at both ends, file size, aspect ratio, and the index at
the front of the file — which is read out of the first four kilobytes rather
than taken on the word of `+faststart`.

**It is also why a clip now carries a silent audio track.** The spec lists
audio requirements — AAC, 48 kHz, one or two channels — and never says audio
is optional. A video-only file might be refused, and the only way to find out
was to publish one. Silence costs a few kilobytes and ends the question.

**Instagram is left to letterbox.** The permitted range is 0.01:1 to 10:1 and
9:16 is only recommended, so a clip stays the painting's own shape rather than
being padded — which would mean the engine composing for a frame the painting
was not made for. That choice rests entirely on the range, so the range is
what the test checks, including for the tallest canvas in the catalogue.

**And a clip carries nothing that names the tool, the machine, or the hour.** By
default ffmpeg stamps its own and libx264's version into the container and the
bitstream, and a reel lands in a public bucket — so the encoder writes it
anonymous: bitexact to drop the version tags and zero the encode time, a
bitstream filter to strip libx264's version SEI, and the per-stream encoder tag
cleared. What is left is the generic mp4 structure every clip shares. The join
path carries the same flags, so a joined reel is as anonymous as a single one.
The produced images leak nothing to begin with — a generated PNG is written with
no text, time, or EXIF chunk at all.
*Proven by:* the engine's `test_clip_meets_instagram.py` (15 tests, including
"test_there_is_an_audio_stream_at_all", "test_the_index_is_at_the_front_of_the_file",
"test_it_carries_no_identifying_metadata" and
"test_every_setting_the_node_offers_makes_a_publishable_clip") and
`test_joining.py` "test_the_join_strips_identifying_metadata_too", which
`npm test` does not run.
*Also proven by:* B74 in the backend, for the journey the file makes.

### R149 — The product page says what the studio actually does · met
The page is the artist's own text and is written in his voice. Two claims on
it had gone stale and were corrected rather than rewritten.

**The studio films now**, and the paragraph listing what it does — cutting a
painting into layers, filling in behind them, measuring depth, writing the
code for the generative pieces — did not say so.

**The video is no longer automated, and the page said it was.** "Publish the
images and the video generated for it to social networks. All of it is
automated" was true when a server rendered a reel from a photograph every
other night. It is filmed by hand now and goes out only after he has watched
it, which is a change in what the product *is* and not only in how it is
built. The sentence now says so, and says the exception is deliberate.

Both languages, because every key exists twice and a page half-corrected is
worse than one not corrected at all.
*Checked by:* nothing automatic — it is prose, and no test can tell whether a
sentence is still true. It is listed here so the next change to what the
studio does has somewhere to look.

### R150 — A written piece can be looked at again, away from the machine · met
`/pieces` lists the generative pieces that have been kept and runs one in the
same sandboxed frame the atelier uses. Before it, a piece could only be seen
inside the atelier, in the frame that ran it once, on the computer that wrote
it — closing the tab lost it, which is no basis for deciding about anything.

**Kept is not published, and the page refuses to blur the line.** It lists
what is actually a page, read from `sketches/registry.ts` because the registry
is what decides, and it lists what is merely kept. There is no button here
that publishes: registering is a line added by hand, which is what replaced an
earlier `/generative/<id>` that resolved any id by existing and so put pages
on the public site nobody had chosen.

**The two lists are not matched against each other**, because there is nothing
to match on — a piece is published by copying its code into a `.sketch.ts`
file and naming it, and no id survives that. The first version compared a
prompt against a registry label, which would have silently reported every
piece as unpublished for ever.

**A piece is kept as `text/javascript`** through the same route a layer takes,
and is never served as a script: the page fetches the text with the credential
and hands it to the frame, which is the only thing that runs it.

The page is admin-only and `noindex`, like the atelier it belongs to. It is
also where a mint queue would hang if generative pieces are ever put on chain;
nothing here does that yet.
*Proven by:* `pieces.component.spec.ts` "publishes nothing, and offers no way
to", "lists what is actually published, from the registry", "shows only
pieces, not layers or clips" and "says there is nothing rather than showing an
empty list"; and `atelier.component.spec.ts` for the Keep beside a written
piece.
*Also proven by:* B70 in the backend, for the type being keepable at all.

### R151 — The project keeps a readable account of its own direction · met
`DIRECTION.md` says where the project has gone and why, including what was
built and then taken away. It exists because the other two documents cannot
answer that question: the changelog is 203 entries and a direction is only
visible across twenty of them, and the requirements describe the present and
say nothing about how it was arrived at.

**Append-only, like the changelog.** An entry records a decision when it was
taken, and one later reversed is not a mistake to correct — it is the most
useful thing in the file. One entry per change of direction, not per release;
most releases need nothing.

**Derived from the history rather than from recollection.** The first version
was built by reading all 203 changelog entries and the commit log, which is
why it can name versions: the five automatic photograph corrections removed in
1.38.0, saving stopping publishing in 1.99.0, the atelier removed whole in
2.0.0 and rebuilt locally after it.
*Checked by:* nothing automatic, and deliberately so — a claim about direction
is a judgement and no script can check one. What keeps it honest is that every
assertion in it names a version that can be looked up.

### R152 — The writer is a bigger model than the card holds · met
Essays and descriptions are written on this machine by
Qwen3-VL-30B-A3B-Instruct, Apache 2.0, through llama.cpp. Thirty-one billion
parameters of which three are active per token: attention and the shared
expert sit on the card and `--n-cpu-moe` leaves the routed experts in system
memory for the processor.

**It replaced an 8B that could not hold the brief.** Qwen3-VL-8B is the best
vision-language model of its size and the drafts showed it: 1,279 words against
a brief that asks for as long as the painting is worth, 43 em dashes against a
rule banning them outright, 11 antitheses against a rule allowing one, and an
invented account of a generative method for a figurative canvas. The brief had
already been corrected four times, so the next correction was not going to be
to the brief.

**Measured on the same painting, the same brief, the same card.** 752 words
against 1,279. Two antitheses against eleven. Fourteen em dashes against
forty-three. No rhetorical question where the 8B opened on one. Ninety seconds
against two hundred and seventy-three — four times the model and three times
the speed, because the 8B was being streamed across the bus a layer at a time
and this one is not.

**What it still gets wrong is what it cannot check.** It opened on a
description, used "we" eight times, and invented a Velázquez called *The
Phantom Banquet* with a Prado url to match. Every one of those is countable
or checkable, and the backend already counts and checks them for the Gemini
path: `findViolations` with a rewrite behind it, and `pruneDeadLinks` against
every link. The local path runs neither yet, which is the next piece of work
and not a reason to keep the smaller model.

**Pinned, and a month old.** llama.cpp publishes a dozen builds a day; this is
b10933, built against CUDA 12.4 because the driver here reports 13.1 and a
binary built against a newer toolkit than the driver will not load.
*Proven by:* `engine/writer.py` holds the ports and the offload in one place
with the reasoning beside them; the model and the binary are fetched by
`fetch_llama.py`, and `available()` checks the binary and both halves of the
model, the vision encoder included, because a model without it answers about a
painting it cannot see.
*Checked by:* writing one essay by hand and counting it, which is what every
claim above is.

### R153 — The atelier can repaint in his own hand · met
A box called **My style** repaints whatever reaches it in his own manner, oil
or watercolour, and a flow called **In my style** arrives wired. It is the same
editor as **Edit** at the same price in minutes; what differs is what the model
is shown.

**No training and no second model.** Qwen-Image-Edit-2509 takes three images
and works in the manner of the ones it is given, so the canvas goes in with two
of his own paintings and an instruction that says the other two are the manner
and not the subject. The alternative was a LoRA trained on his work, which
wants 24 GB against the 8 on this card; Z-Image is 6B, Apache 2.0 and trains in
8, and is the route if a reference turns out not to hold the hand tightly
enough.

**The references are his own catalogue, by medium.** `fetch_references.py`
asks the site's own MCP server for oils and watercolours and downloads eight of
each — there are 104 and 62 to draw on. Two go in per run, because three images
is the ceiling and one of them is the painting. Which two changes the answer
more than any setting, so `pick` steps through the pairs and wraps rather than
hiding the choice, and the files are sorted so that the same pick is the same
pair tomorrow.

**A missing folder fails before the model loads**, not eighteen minutes later
with the card already warm, and it says which script to run.

**The styles are a list and not a text field.** A typed style name would take a
typo and fail at the end of a run; `choice` is a new kind of parameter, and the
engine publishes the values exactly as it publishes the nodes and the ports, so
a third style is an option on the deployed page with nothing released.
*Proven by:* `test_style.py` (16 tests: the instruction names the medium and
forbids taking the subject across, the pair is stable and wraps, a style with
too few paintings says which script to run, and the node fails before the model
loads) and `node-canvas.component.spec.ts` "offers exactly what the engine
listed, in that order", "shows the one the node is set to, not the first in the
list"

### R154 — A run is tried small and kept big · met
Pressing Run on a painting fetched from the catalogue asks which copy to use
before it spends the afternoon: **web quality**, the copy already loaded, or
**high quality**, which downloads the original and reduces it to the medium
download first — the same 2500 px and 5 MB a buyer gets.

**Typing a token id now fetches the small copy**, where it used to take the
original. A graph takes minutes and what goes in decides what comes out at the
same size, so the small copy answers the only question a first attempt is
asking — is this the right instruction — in a fraction of the time. The ladder
is otherwise unchanged, and asked for the big copy it still steps down to a
worse one rather than failing, because the best copy lives on a host that may
refuse a cross-origin read.

**The same seed at a different size is a different picture**, which the page
says where it asks: the last run is a run, not a resize of an earlier one.

**A file he chose himself runs without being asked.** There is no larger copy
of it to fetch, and offering one would be offering something that cannot be
done.

**It never claims a reduction that did not happen.** A browser that cannot
resize hands back the original untouched and the note beside the painting says
so, because the note is printed on the page and a wrong statement about what
is on the canvas is worse than none.

**The reduction is the download button's, moved rather than copied.** Two
callers now share `MediumImageService`: a buyer's download and an atelier run
mean the same thing by "big enough", and a second implementation would drift.
*Proven by:* `catalogue-painting.service.spec.ts` ("takes the original when the
big copy is asked for", "does not even ask for the original by default", "says
plainly when the browser could not reduce the original") and
`atelier.component.spec.ts` "choosing a quality" (7 tests: the fetch takes the
web copy, Run asks instead of running, the big copy is fetched once and only
when chosen, and a file of his own — or a graph with no Painting box, such as a
Generate — runs straight away)

### R155 — A kept picture says which copy it was made from · met
Everything kept from the atelier carries a `web` or `high` badge on its
thumbnail, in the atelier's own shelf and in the panel under each painting in
the catalogue. Hovering gives the pixels and the weight.

It exists because the two are indistinguishable in a thumbnail and only one of
them is the size worth keeping: a run on the web copy and a run on the medium
download are the same picture at two sizes, and the grid is where he decides
what to do with them.

**Read off the picture, not recorded when it was kept.** A model gives back the
size it was given, so the pixels are the fact; a stored label would be a claim
about an intention, and would be wrong for everything kept before the label
existed. The threshold is the 2500 px the medium download is already defined
by, so the word means one thing across the site.
*Proven by:* `image-sizes.spec.ts` "atelierQuality" (3 tests, including that it
judges by the shorter side), `assets-panel.component.spec.ts` "the size it was
made at", and `atelier.component.spec.ts` "says which copy of the painting each
kept thing was made from"

### R156 — A setting arrives filled in, and says when it is unwise · met
Every setting on every box carries the value the engine says it should have,
and a number outside the band that is sensible for it gets a line of red
underneath saying what leaving the band does.

**Three things were wrong and all three were invisible.** A free-text setting
was a single line, so an instruction — which is a sentence — was typed with its
beginning scrolled out of sight. A box dropped by a flow carried only the two
or three settings that flow was about, and the rest drew empty: they ran
correctly, because the engine fills a missing setting with its default, so the
number about to be used was the one thing not written anywhere he could see
it. And nothing anywhere said that twelve steps comes back as mush while fifty
costs an hour and looks like thirty-five.

**The band is not the limit.** `minimum` and `maximum` are what a field will
accept; the advice is what is worth setting, which is a different question and
narrower. Nothing is refused: the warning is a sentence, not a validator, and
the value is run as given.

**Every number in the table was measured or read off a run that went wrong**,
and the sentence beside it says which — a hundred seconds a pass on this card,
motion that judders below twenty steps, a unicorn found at 0.395 on a canvas
with none. The table lives beside the prose that explains each setting, in
`help.py`, so a number and its reason cannot drift apart. Nothing is advised
about a seed: every value is as good as another, and red beside one would be
the page inventing a preference.

**A row is as tall as what is in it.** Every row was twenty pixels while every
control was one line; a box three lines deep and a line of red under it are
not, and the rows below have to know where to start.

**An engine older than the field says nothing**, as with the help text and the
flows: the page knows that twelve steps is too few only because the engine
told it.
*Proven by:* `test_advice.py` (8 tests: every band inside what the node
accepts, the right way round, the default inside its own band, every edge with
a sentence attached, nothing on a seed, and both slow models covered);
`node-canvas.component.spec.ts` "the controls a setting gets" (7 tests,
including the box for free text, quiet inside the band, the engine's words
outside it, quiet on an older engine, and the row growing so rows do not
overlap); `atelier.component.spec.ts` "fills in every setting the flow did not
mention"

### R157 — A save that reaches the bucket does not then fail on the shelf · met
Keeping a layer answered **"f is not iterable"**, from a minified bundle,
after the bytes had already been written to the bucket. Two faults, one in the
click and one older.

**The shelf stored whatever the list route answered**, list or not. An empty
body, an error page that answered 200, a shape changed at the other end: each
became the list itself, and the shelf then rendered nothing at all — silently,
because `.length` on an object is undefined and the template hid itself. The
next save spread that object, which is where the TypeError came from. The
answer is now checked on the way in, a bad one leaves the shelf empty and
prints what arrived in the console, and the spread is guarded too, because
that is the line that threw.

**`KeptService` had no test**, alone among the services in that click, and it
was the one holding a network answer. It has one now.

**The bytes were fetched without the loopback annotation.** Every request to
the engine carries `targetAddressSpace: 'loopback'` except this one, which
used a bare `fetch` on a url — enough for an `img`, which the browser
annotates itself, and refused for a `fetch`. Chrome has gated a public page
reaching 127.0.0.1 since 142 and cannot be made not to from 156.

**And the preview image needs the policy too.** The result tiles show a run's
layer with a bare `<img>` pointing at the engine on loopback — governed by
`img-src`, which `connect-src` (Save and Download's fetch) does not cover. The
engine origin was in `connect-src` alone, so Save worked while the preview came
up broken on the live site and only there, dev having no policy. `img-src` now
names it too.

**And the real error goes to the console** as well as a sentence to the page. A
minified message was the whole of what a failure here left behind, and it
named neither the stage nor the value.
*Proven by:* `kept.service.spec.ts` (9 tests, including "an answer that is not
a list" — not held, and does not break the next save — across six shapes that
are not lists) and `atelier.component.spec.ts` "keeps the clip on its own,
without a press". The preview's loopback origin is pinned by
`csp.test.mjs` ("lets the admin pages reach the local programs on loopback",
which checks `img-src` as well as `connect-src`).

### R158 — A duration is said the way a person says it · met
A run shows `47s`, `20m 47s`, `2h 04m`. Seconds were the only unit, which was
fine while the atelier cut layers in four: an edit is a hundred seconds a pass
and a clip is twenty minutes, so a run read `1247s` and the reader divided.
Under an hour the seconds stay, because they are the difference between nearly
done and another third to go; over an hour they go, because nobody waiting on
a two-hour clip cares about the odd seven.
*Proven by:* `elapsed.spec.ts` (6 tests, the boundaries at 59/60 and 3599/3600,
and a number that is not one)

### R159 — Nothing changes the shape of a painting unless he asks · met
A clip comes out the shape the painting is. The model needs both sides to be
multiples of sixteen, which a painting's shape almost never is — a 3652×4533
canvas generates at 672×832, a different rectangle — so the frames are
generated at the size the model takes and written at the shape they were
painted, scaled once by ffmpeg on the way into the file.

**The multiple is 32, not 16.** The VAE compresses by eight and the
transformer patchifies in pairs on top of that, and the pipeline quietly
adjusts anything else: asked for 832x464 it said "Adjusting (464, 832) ->
(448, 832)" in a log and carried on, so a clip came out a different shape from
the one computed for it. The frames are measured as they come back rather than
as they were asked for, so the written file is right either way, but the size
asked for is now one the model will take.

**Width out and Height out are for asking for something else.** Zero means the
painting's own. One of the two typed, the other follows from the painting, so
the shape is kept; both typed, both are obeyed, because that is what typing
both means. Rounded down to even numbers, which `yuv420p` requires and will
refuse without.

**The two dots marked width and height are not settings**, which was the
reasonable thing to assume about them. They are what the clip came out at, for
whatever comes after: the shelf shows them beside a kept clip, and a video
cannot be measured by loading it into a picture. The node's own help says so
now.
*Proven by:* `test_video.py` `ShownTest` (8 tests: the painting's shape kept to
three places, near the generated size, one side typed bringing the other, both
typed obeyed, every side even) and
"test_it_is_not_the_size_the_clip_comes_out_at", which pins the difference the
shape fix exists for

### R160 — One box for an edit, with his hand as a switch · met
**Edit** has a setting called *In my style*: off, oil, or watercolour. Off, the
model paints in whatever manner it likes. Set to a medium, two of his own
paintings go in beside the canvas and the instruction says they are the manner
and not the subject.

**My style was a second box for a week and it was this one with a switch.**
Same model, same mask, same minutes, same settings; the difference was two
reference images and a sentence in front. Two boxes for one operation is a
choice to be made before you know which you want, and the switch is the same
choice at the moment it matters. The flow called **In my style** stays: it
drops an Edit with the switch already set.

The references, the pairs and what to watch for are unchanged and documented
on Edit now. A figure walking in from a reference is still the failure to
watch for, and *how literally* is still what holds it off.
*Proven by:* `test_style.py` (18 tests, including the switch offered as a list
with `none` as its default, his instruction passed through untouched with the
switch off, and a missing reference folder refused before the model loads —
with the switch on, which is the only thing standing between that test and a
twenty-billion-parameter load)

### R161 — Make it move paints in behind the nearest thing · met
The **Make it move** flow now cuts the nearest thing, grows the mask and fills
behind it, and the parallax draws that filled painting underneath every slice
and never moves it.

A near slice shifts and leaves a gap. With nothing behind it the gap is a
smear of the edge it dragged along, which was the one thing about the parallax
that looked cheap. With the fill there is real paint back there, inpainted
from the canvas itself.

**The mask is grown before the fill**, as in *Take a figure out* and for the
same reason: the ring of pixels just outside a figure carries the colour the
brush left going past, and the inpainter reads it as context and paints a
faint outline of the thing that was removed.

**The background is optional everywhere.** A graph with no Fill still moves,
and so does one whose fill could not be fetched — it is loaded after the two
layers that matter and allowed to fail on its own.
*Proven by:* `atelier.component.spec.ts` "finds the filled background the same
way, for the parallax to show" and "has no background to show when the graph
has no Fill in it"; `parallax-preview.component.spec.ts` "still works when
there is no background at all"; `test_flows.py` (every flow checked end to end
against the catalogue, which is what caught the wires on this one)

### R162 — A setting cannot be given a value that can only fail · met
Every setting is checked against what its box accepts, in the engine, before
any box runs. A number outside its range, a number that is not a number, and a
choice that is not one of the choices are each refused with a sentence naming
the box, the setting and the range. The page brings a typed number back into
range as it is typed, so the number he is looking at is the number that will
be used.

**Both halves were broken in the same way.** The page draws `min` and `max` on
a number field and a browser enforces neither — typing a larger number is
allowed — and the engine took whatever arrived, filling in defaults for what
was missing and trusting the rest. So two runs failed that could not have
worked: twelve seconds reached a video node whose maximum is five and asked
the card for nineteen gigabytes, and a guidance of fifty reached an editor
built for ten and came back a black rectangle, which is what a diffusion model
does when its guidance pushes the latents past what the numbers hold.

Neither is a mistake a person should be able to make by typing. The thing that
knows the range is the thing that has to check it.

**Refused rather than clamped, in the engine.** Quietly running five seconds
when the field says twelve produces a clip that does not match the screen, and
the next question is why the number moved. The page clamps instead, where the
number moving is visible.

**A setting the catalogue has never heard of is dropped, not refused**: a
saved graph outlives the engine that drew it.
*Proven by:* `test_settle.py` (12 tests, including the two numbers that caused
the failures, a graph stopped before any box runs, and a whole number staying
whole) and `node-canvas.component.spec.ts` "a number typed outside what the
box takes" (4 tests)

### R163 — A clip too big for the card is refused, not attempted · met
A clip is measured against the card before the model is loaded: frames times
area, against the largest combination measured to fit — three seconds at 832,
which is 73 frames at 672×832 and the combination every default points at —
and refused above twice that. Five seconds at 832 is allowed; three seconds at
1280 is not.

**And the card running out anyway is caught.** The line is drawn from one
measured point, so it will be wrong somewhere; a `CUDA out of memory` is
turned into the same sentence, naming the frames, the size, the combination
that does fit, and which number to lower first — the seconds, because the
model holds the whole clip at once and they cost more than the size does.

What the card says on its own is four lines of allocator arithmetic and a link
to the PyTorch documentation, which says nothing about which setting to move.
*Proven by:* `test_video.py` `AffordTest` (5 tests, including that the
measured combination is allowed, the biggest size is refused even at three
seconds, and that the check touches no model — which is why it can run without
a card at all)

### R164 — The essay for a painting is written on his own machine · met
A panel under each painting in the catalogue writes its essay start to finish,
with the model on his card and no paid call anywhere: the brief and the
painting come from the backend, the model writes, the backend counts the
countable rules and fetches every link, the model fixes what was named, the
cleaner draft is kept, and the model translates it. Both languages are stored
as a draft.

**The browser is the only place both halves are reachable.** Cloud Run cannot
see 127.0.0.1 and a program on his desk cannot read Firestore, so the page
carries the text between them. That is also why this is a panel on the
catalogue page rather than a cron job: nothing on a server can do it.

**It stops at a draft.** The public route serves an essay only once he has
read it, and arriving from a model on his own machine rather than one in a
data centre changes nothing about that.

**A rewrite that fixes nothing is discarded**, by the same rule the Gemini
path uses — this model has handed back its own text unchanged — and whatever
rules the draft still breaks are listed under the button rather than hidden,
because they are worth knowing before reading it.

**An unreachable engine offers no button**, with the atelier named as the place
that explains how to start it.
*Proven by:* `essay-panel.component.spec.ts` (9 tests: the whole loop in
order, the English first and the Spanish second as raw text, the rewrite
asked for and the better draft kept, nothing stored when the model fails, and
no button at all without an engine)

### R165 — A clip can run longer than one pass, in scenes · met
A box called **Scenes** and a flow called **Film it in scenes** take one
sentence per scene, one to a line, and make a single clip of them: each scene
starts from the last frame of the one before, and the frames are joined at the
end.

**It exists because a single pass stops at five seconds and that is the card
talking.** The model holds every frame of a clip in memory at once, so twelve
seconds is four times the memory of three and the card has none to spare. Each
scene here is its own pass at the cost of one clip, so the length is bounded
by patience rather than by memory — six scenes at three seconds is eighteen
seconds of film.

**What it costs is faithfulness, and the limit is drawn there.** The first
scene starts from his painting, the second from a frame the model drew of it,
the third from a frame drawn of that: the brushwork softens with every hop and
by the fourth it is a copy of a copy. Six is the most it will chain, and the
refusal says why rather than citing a number.

**The join does not repeat a frame.** The first frame of a scene is the last
frame of the one before, which is what it was told to start from; kept twice,
the film stutters on every join.

**The seed walks with the scenes** rather than being shared: one seed for all
of them makes every scene the same motion, and walking means changing a later
sentence does not reroll the ones before it.

**It says which scene it is on**, because minutes per scene over six scenes is
an afternoon, and a progress note that says nothing is indistinguishable from
a hang.
*Proven by:* `test_scenes.py` (10 tests: one pass per scene, the first from the
painting and every other from the last frame before it, the join not repeating
a frame, the seed walking, blank lines not counting as scenes, and both
refusals landing before any run)

### R166 — The painting can be an object in a clip, not only the clip · met
**Video** and **Scenes** carry a switch, *The painting in a scene*. Off, the
painting is the whole frame and the sentence is what happens on the canvas.
On, the painting is an object standing in a wider frame and the sentence is
what is around it.

**Why it was needed.** The model is image-to-video: the image it is given *is*
the first frame. Asked for a 150 x 140 canvas on an easel in the middle of a
mountain, with people arriving with torches, it returned the canvas filling
the screen and the mountain inside it — which is the only reading available to
it, because what it was handed was a frame entirely full of painting.

**So the switch builds a first frame that says otherwise**: the painting at
about forty-five per cent of the frame, its own shape kept, with space around
it. The frame itself becomes sixteen by nine rather than the painting's shape,
because a square canvas in a square frame leaves nowhere to put a mountain,
and the clip is written at that shape unless he types a size.

**The surround is a place, not a picture.** The first version put a blurred,
darkened copy of the painting behind it, and the model did what a diffusion
model does with an image it is given: it kept it and transformed it. The blur
hung in front of the mountain for most of a second and then slid away like a
blanket being pulled off. So the surround is now the simplest possible scene —
light above a horizon, dark below it, in colours taken from the painting's own
top and bottom. There is nothing in it to peel, and the model has only to
sharpen what is already the right shape.

**And the easel is drawn, not left to be invented.** Three attempts, and the
lesson from all of them is that scaffolding a model can *sharpen* beats
scaffolding it has to *replace*. Centred on a blur, it invented an easel and a
landscape that did not agree about the floor. Sat on the horizon line, it read
that line as a far ridge, hung the canvas up at it over a valley, and drew no
easel at all. So the frame now carries three lines — a far horizon at two
fifths, the ground at the bottom, the foot of the canvas between them — and
four strokes of dark paint where the legs go. Turning two lines into wood is a
far smaller thing to ask than inventing a piece of furniture and deciding
where the floor is.

**The settling is generated and then dropped.** The first moments of a staged
clip are the model resolving a frame that was assembled rather than
photographed — the horizon sharpening, an easel appearing, the ground finding
its texture — which is scaffolding coming down and not motion anybody asked
for. A second and a quarter is generated on top and handed back without,
never trimming below the three seconds Instagram wants. Three quarters was
not enough: the last of the staged ground showed as a pale band across the
bottom of the frame for the first third of a second.

**What the canvas inside the clip is, and is not.** It is the model's
repainting of the painting, not the painting: an image-to-video model redraws
every pixel of every frame, so the canvas in the clip is as sharp as the
number of pixels it was given and as faithful as the model is. The painting
is placed at its own shape and the largest size the frame allows, and the
frame is worth raising for this — at 832 across, a canvas at 45 per cent of a
16:9 frame is about 260 pixels tall, which is not enough to read as paint.

**Applied to the first scene only** when several are chained: after it the
frame already holds the scene, and staging it again would put a picture of the
mountain on an easel in another mountain.

**How much of the frame is his to set**, with the band stated: under about a
quarter the painting is too small for the model to hold its detail, and past
about sixty per cent there is no scene left to put it in.
*Proven by:* `test_in_a_scene.py` (13 tests: the scene-shaped frame, the clip
written at that shape, a typed size still winning, the painting keeping its
own shape inside the frame, more room meaning more painting, the surround
being two bands with the darker underneath, the painting standing well below
the horizon, and an easel drawn under it) and `test_settling.py` (4 tests, including that an unstaged clip
is untouched and that trimming never goes under three seconds)

### R167 — A box is dragged to the width its labels need · met
Every box on the atelier canvas can be taken by its bottom corner and dragged
wider or narrower, between 180 and 560 pixels, and the width is kept with the
graph.

The default went from 210 to 260 because the longest labels — *How much of the
frame*, *Which references* — were cut off mid-word, and a label that cannot be
read is a setting nobody can be sure of. The rest is his: the boxes differ by
a factor of three in how much they carry.

**Width only.** A box is as tall as what is in it — ports, settings, a text
box, a line of red under a number that is unwise — and a height held by hand
would fight the content every time a warning appeared.

**A graph saved before this has no width in it**, and gets the default, which
is why the field is optional rather than migrated.

**And the wheel belongs to whatever is under it.** Over an open explanation it
scrolls the explanation; the canvas only zooms when the pointer is on the
canvas. A panel of prose taller than its space, zooming the page underneath,
was the one thing a reader scrolling it could not want.
*Proven by:* `node-canvas.component.spec.ts` "taking hold of a corner" (6
tests: the default width, dragging either way, the two limits, a width given
in the graph, and a graph saved without one)

### R168 — A cancel is not drawn like the thing it cancels · met
The three presses in the *Which copy?* panel are one row of equals — same
size, same baseline — and the one that backs out is amber rather than the
same outline as the two that start work. Amber and not red: red is for
destroying something, and this only declines to start.

The third was drawn at the minor size and sat lower than the other two, which
is the kind of thing that reads as a mistake before it reads as a hierarchy.
The panel is now the heading and the three presses alone — the explanatory
paragraph was more words than the self-describing buttons needed.
*Proven by:* nothing automatic — it is a stylesheet, and what it is about is
how it looks. Checked by eye on the page.

### R169 — The shelf says what each kept piece is, and hands it over · met
Everything kept from the atelier is shown on the shelf as a picture (or a
player, for a clip), labelled, with a **Download** beside **Forget**.

**A failed fetch is said out loud.** The bytes come through the guard with a
credential, because the route is behind it and no `img` can send a header —
and a fetch that failed was swallowed, so a shelf of pieces appeared with no
pictures and no labels at all. That is indistinguishable from a shelf of
things that never saved, and the usual cause is neither: it is an hour-old
sign-in. The shelf now says which of the three it was — the sign-in has
lapsed, it is no longer in the bucket, or the status the backend gave.

**Asked once, however many times the shelf redraws.** The page has an effect
that asks for every piece whenever the list changes, and a failure used to
leave nothing recorded, so each redraw asked again.

**And a refused list is not remembered as an empty one.** `ensure` keeps its
promise so that ten panels opening are one request, and it kept a refusal
just as happily: the catalogue asked once, before the sign-in had been
restored, got a 403, and every painting on the page said it had no assets for
the rest of the visit. A failure now clears the memo, so the next panel asks
again, and the panel says why it has nothing rather than looking like a
painting nothing was ever kept for.

**A piece kept before a field existed still reads.** The name falls back to
the kind and then to the id: an entry is never a blank card.

**Download rather than right-click.** The picture is a blob url, so saving it
by hand gives a file with no name and the wrong extension. The button names
it for the painting it came from and gives it the right one.
*Proven by:* `kept.service.spec.ts` "fetching the bytes of a kept piece" (5
tests: the three messages, asked once, and the trouble cleared when the bytes
arrive) and "a list that could not be fetched" (3 tests: it says why, the next
panel asks again, and a list that answered is not asked twice);
`assets-panel.component.spec.ts` "when the list itself could not be read" (3
tests); `atelier.component.spec.ts` "offers to hand a kept piece over as a
file"

### R170 — A painting is found by the first digits of its number · met
The search on the catalogue page matches the start of a token id, as well as
the title and the year. It matched the id exactly, so typing the first digits
of a painting he was looking for — which is how he looks for one — found
nothing while three paintings beginning with them sat in the list.
*Proven by:* `catalogue-admin.component.spec.ts` "finds one by the first
digits of its number"

### R172 — The envelope is opened, everywhere the shelf is read
Every route on the backend answers `{ success, message, data }`: an
interceptor wraps whatever the controller returned and the controllers never
see it. The atelier's shelf read the body as the list, so the shelf held the
envelope — an object, not a list — from the day it was written.

Nothing said so. A shelf that is an object renders nothing, because `.length`
on it is undefined and the template hides itself; and the next save spread it
and threw `f is not iterable` out of a minified bundle, with the bytes already
in the bucket. Guarding the shape caught it and reported `something that is
not a list`, which is true and says nothing. The message now names what came
instead — `an object with success, message, data` would have ended it in a
minute — and the envelope is opened by one shared function, which passes a
bare payload through unchanged in case the envelope is ever dropped and throws
what a refusal said rather than letting `data` be `undefined`.

**The essay panel had the same bug**, written the same week and never run
against the deployed backend. Same function, three call sites.
*Proven by:* `kept.service.spec.ts` "reads the list out of it", "reads a newly
kept piece out of it", "says what a refusal inside a success said", "still
reads a bare list, for when the envelope goes away" and "says what did
arrive, which is what anybody debugging it needs"

### R185 — The flows arrive with the engine · met
The box that offers the ready-made flows went on showing the line for
starting the engine by hand *to an engine that had just been started*. The
switch fetched the palette when the engine came up and not the flows, so the
only way to see them was to reload the page.

Both now, on the way up, and both cleared on the way down.
*Proven by:* `atelier.component.spec.ts` "arrive with the engine, rather than
at the next reload"

### R184 — A save refused does not lose the piece · met
Saving a finished piece sometimes answered 403, and the instinct on seeing an
error after half an hour of rendering is to reload — which is the one thing
that actually loses it, because the run's results are on the page and the
page is what a reload throws away.

**The message says where the piece is.** The engine wrote it to its own folder
when the run finished and it is still there: a failed save loses the press, not
the picture. Press Save again.

**It no longer retries.** The usual cause was an hour-old Google token, so the
credential was renewed silently and the same bytes sent again, once. There is
nothing left to renew: Google is no longer a way in (R16) and a wallet session
needs a person to sign, so a second attempt would send five megabytes with the
identical credential that was just refused. The refusal is handled once, in the
one place that can do anything about it — the interceptor that drops the dead
session and shows him the door (R255) — and the piece is still on disk either
way.
*Proven by:* `kept.service.spec.ts` "sends it once and fails, rather than
retrying with nothing to retry with" and "sends it once for a failure that is
not about the credential either"

### R181 — A colour asked for is a colour defined · met
`var(--surface, #fff)` was written in six stylesheets and `--surface` was
defined in none, so all six quietly took the fallback. White is right in one
of the two themes: the atelier's boxes were white with pale text on them all
through dark mode, and nothing anywhere was wrong enough to fail.

It is defined in both palettes now, and so are `--catalog-paper`,
`--catalog-rule` and `--catalog-sold` — **three more of exactly the same
fault**, found by the test rather than by him, on the catalogue and publish
pages. A fallback is meant to be the value before the theme loads, not the
value.

**The test is the general case**, not those four: every custom property any
stylesheet asks for must be defined by a stylesheet, or set at runtime from
code or a template binding — which is how a parallax offset and a zoom level
arrive and is not the same thing as missing. Material's own tokens are left
out, since its build generates them.
*Proven by:* `styles-tokens.spec.ts` "defines every one of them", "defines the
panel colour in both themes, not just the light one" and "reads more than a
couple of stylesheets, or it is proving nothing"

### R182 — A frame that throws does not take the loop with it · met
Turning a phone killed a generative page. A window changing shape can leave
the canvas with no height for a tick; a canvas with no height makes
`drawImage` throw `InvalidStateError` rather than draw nothing; the throw
escaped the frame, nothing asked for another one, and the page stayed on the
black it had just been cleared to — for ever, because the size coming back is
not an event anything was still listening for.

Two things now. A frame that throws is caught and reported **once** rather
than sixty times a second, and the loop goes on. And a size that is not a
size is not passed on at all: a sketch asked to lay itself out in a box of no
height builds things of no height, and some of those cannot be drawn.

Measured in Chrome, with the container forced to no height for half a second:
the page used to come back at nought and stay there, and comes back drawing.
*Proven by:* Chrome, driven by the e2e harness — a zero-height tick followed
by a return to full size, then a turn from landscape to portrait, with the
canvas still being drawn to and no page errors

### R180 — A generative page says it is loading · met
A sketch's `setup` fetches its pictures and cuts its sprites before a single
frame is drawn. *Screenlight* loads five and cuts eleven, and on a cold cache
that is a second or two of a black rectangle — which is also exactly what a
page that has failed looks like.

It is covered now, in the same near-black the sketches sit on, with a spinner
in the middle of whatever room there is, and it says what it is doing to
anything reading the page rather than looking at it. **It fades rather than
cutting.** Taking the cover away the moment the sketch is ready is a cut, and
a cut to a painting that has just appeared reads as a glitch — which one of
these pages has enough of on purpose. The first frame is drawn before the
fade begins, so what it fades into is the painting and not the black behind
it.

It belongs to the page every sketch is shown on rather than to any sketch, so
a sketch added later gets it without knowing. Nothing covers a piece that was
not found: that page has something of its own to say, and a spinner over it
would be a page still trying.

**And the canvas goes to the latest address asked for.** Two of those loads
can be in flight at once, and which finishes first is a matter of how big its
pictures are. Whether the canvas was still free was the test, which is the
same test the other way round: going from one piece to a second and on to a
third on a cold cache, the second arrived into a free canvas and took it while
the third arrived into a taken one and was dropped — so the page drew the
second under the third's address, and the third's pictures were fetched and
its sprites cut and then abandoned without being let go of. A load now carries
a number and only the current one may take the canvas; the superseded sketch
is disposed, which is the same thing `teardown` does on the way out.
*Proven by:* `generative-piece.component.spec.ts` "covers the page and says
what it is doing", "fades rather than cutting, so it is still there while it
goes", "is gone once it has settled", "does not cover a piece that does not
exist", "draws the one the address asks for, not the one that loaded first"
and "lets go of the one it does not use"

### R202 — A clip is found by the file, and a finished run can be recovered · met
**Four and a half hours of card time, and the page showed nothing.** A Scenes
run finished, wrote `28e867e2-scenes.mp4`, reported success — and there was no
player and no **Keep this clip**. Nothing was wrong with the clip. Three things
were wrong with the page.

**It looked for the wrong kind of box.** The search for a clip asked for nodes
of type `video`, and two kinds of node film: `Scenes` is the other, and it is
the one you reach for when you want length, which is why the run that exposed
this took four and a half hours. A clip is now found by its **file** — an
`.mp4` is a clip whatever drew it — which is a fact about the file rather than a
list of node names to keep in step with the engine.

**It stopped at the first one.** A graph holding a Video and a Scenes lost one
of them the same silent way. Every clip a run filmed is shown.

**And it said the opposite of the truth.** `saved` is the list of pictures and a
clip is deliberately not in it, so a run that filmed for four and a half hours
ended on *Nothing was kept. Join a Keep node* — which reads as a run that
produced nothing. That line now appears only when there is genuinely nothing.

**The file was on the disk the whole time**, and there was no route to it from
the page that had asked for it — nor is there for any run whose page was
reloaded, which is the same loss with an ordinary cause. `out/` is scratch and
is never swept, so everything is still there: the engine lists it at `GET /out`
and the page offers **Keep** on any of it. Pictures and clips only, because a
sketch is javascript and is kept as the code it is. Asked for rather than
fetched on load, because the engine is usually not running. The listing lists
and nothing more — keeping is a press in the browser, through the browser's own
credential, and nothing in the engine can reach the bucket. A recovered clip's
shape is measured from the file, since the box that would have reported it
belongs to a run that is over.
*Proven by:* `atelier.component.spec.ts` "a clip" ("plays a clip filmed by
Scenes, not only one filmed by Video", "plays every clip a run filmed, not the
first one", "does not say nothing was kept when there is a clip to keep",
"plays nothing when the run produced no clip, whatever else it produced") and
"what the engine still has" (6 tests: not asking until asked, refusing while
the engine is unreachable, playing what it finds at `preload=metadata`, keeping
one with its shape measured from the file, an empty folder said rather than
shown, and the engine's own words when it will not answer); the engine's
`test_still_here.py` (8 tests, including a sketch not offered back, newest
first, the listing capped, a cleared folder answering empty, and that asking
keeps nothing); `last-frame.spec.ts` "clipSize" (3 tests); and
`engine.service.spec.ts` "asks what the engine still has"

### R201 — A kept clip can be carried on, and clips can be joined · met
The shelf could be worked from, as long as what was on it was a picture.
**Work from this** on a clip sent the engine the mp4 as the painting and was
answered *that file is not an image* — with the whole file uploaded first.

**A clip now comes back as its last frame.** That is what a continuation has to
start from, and it is exactly what `scenes` hands to the scene after it inside
a single run; picking a clip up hours later is the same operation on a file off
the shelf. The name says *last frame*, because the preview is then a still and
nothing else on the page would say which of the two it is. A clip that does not
declare its duration is refused with a reason rather than waited on: its
`currentTime` would be NaN and the seek never completes.

**And the pieces can be put together.** Clips are picked on the shelf — a list
and not a set, because the order *is* the film — and joined into one longer
clip, which is kept like anything else and so can be picked again. A long clip
is not a thing the card can make in one go: the model holds every frame in
memory at once, so twelve seconds is four times the memory three seconds needs.
Long films are made in pieces and joined, which is what `scenes` does inside
one run and what this does to runs hours apart.

Joined on the engine, where ffmpeg already is and where it already writes every
clip — putting it in Cloud Run would mean a bigger image for an operation only
ever asked for from his machine. Nothing leaves it: the bytes go up from the
browser, which already holds them for the shelf, and come straight back, and
nothing is written down on either side. **Every clip after the first loses its
first frame**, because a continued clip begins on the frame the one before it
ended on and keeping both is a one-frame stutter at every join. Everything is
scaled to the first clip's shape, sent rather than measured because the shelf
knows every size and ffprobe is a second binary to find.
*Proven by:* the engine's `test_joining.py` (15 tests: every clip an input, the
first keeping its first frame and the rest losing theirs, the scale to one
shape, the concat taking the chains in order, the silence counted as the input
after the clips, the rate pinned, one clip and seven refused, and two real
joins through ffmpeg — thirteen frames and thirteen coming back as twenty-five,
and a 48x64 clip joined into a 64x48 one), `last-frame.spec.ts` (8 tests,
including the seek landing inside the last frame rather than past it, drawing
the end and not the beginning, and a clip with no duration refused),
`atelier.component.spec.ts` "carrying a clip on" (9 tests, including the order
the clips were picked in, the first clip's shape, joining offered on clips and
not on pictures, and one clip refused), `kept.service.spec.ts` "a clip read
back as a still" (2 tests), `engine.service.spec.ts` "sends every clip under
one field, in order, with the shape to join at", and the engine's
`test_joining.py` "JoinEndpointTest" (4 tests, including that nothing is left
behind in `out/`)

### R200 — The corrector is an image editor, not only a step towards a certificate · met
Perspective off a photograph, the light evened out, the edges found, the
brushwork left alone — the studio's corrector does all of it, and it was
reachable only by somebody on their way to minting. Two separate things made
that so, and both are fixed.

**It would not render without the painting's real measurements.** `correctedSize`
reads them only when *Square the picture up to these* is on; with it off the
shape comes from the four corners and the numbers are never touched. They were
demanded either way, so straightening a photograph was conditional on answering
a question only a certificate asks. They are required now when, and only when,
the picture is being squared up to them, and the message says as much.

**The only buttons that asked it to render both stored a certificate.**
**Edit and download** sits beside them and files nothing: no upload, no version
to decide, no studio cleared afterwards — he may want to mint the same picture
after taking a copy of it. It asks for no title, because a title is what a
certificate is filed under. It is the same render the other two ask for, so a
file taken here and a file minted later are the same file.

**And it is the only one.** The corrector's own *Just download the JPEG* and
the *Download JPEG* beside the finished preview were the same action in two
more places, which is three ways to ask for one file; both are gone, along
with the rule that styled them. The measurements now say what they are for
where they are typed, because the connection between an empty size box and a
studio that would not render was the part nobody could see.

**And the handover wanted them too, which undid the whole of this at the last
step.** The render stopped asking and `useBelow` did not: with the squaring
off and nothing typed it returned without a word, and the form below is
waiting on a promise only the handover resolves — so pressing **Edit and
download** warped the photograph, encoded the JPEG, and then sat on its
spinner for ever with nothing saved and nothing said. The measurements are
carried when there are some and left empty when there are none, and the form
takes them only when it is given them: with the squaring off, the boxes in the
form are the only ones there are, and overwriting them with nothing emptied
the form the moment the photograph reached it.

**And so did the brush, the tint and the fingerprint.** Each of the three
worked out the rectangle the photograph straightens into, and each demanded the
measurements before working it out — which `correctedSize` does not read with
the squaring off. So on this requirement's own path, a detail with the boxes
empty, a dab of the brush painted nothing at all, the tinted area it should
have shown showed nothing, and no fingerprint was published to compare against
the collection. None of the three said anything; the brush simply did not work.
All three now ask one method for that rectangle, and a missing measurement is
passed as one apiece, exactly as the render has always passed it.
*Proven by:* `mint-form.component.spec.ts` "MintFormComponent, downloading
without minting" (9 tests: offered without a title which the other two
require, handing over the corrector's own file, named after the title when
there is one, a name a file system will accept, filing nothing and not
clearing the studio, letting go of the url it made, downloading nothing when
the corrector cannot render, taking the corrector's measurements, and keeping
its own when the corrector was given none), `photo-prep.component.spec.ts`
"straightening a detail, with nothing measured" (2 tests: handed over with no
measurements, and still carrying them when there are some) and the same file's
"brushing a detail, with nothing measured"
(2 tests: a dab painted with no size to square up to, and shown back on the
photograph)

### R199 — A model is not built while something else has the card · met
A clip was started while a game was running. The card was at **7,865 of 8,188
MiB and a hundred per cent**, the machine at 98% of its commit limit, and the
engine had forty gigabytes committed with **seven hundred megabytes of it
resident** — paged almost entirely out. One step took **forty-four minutes**.
The clip would have finished the following day.

Nothing about the clip was wrong. By token count it was 0.98 of the measured
point: the same work as one that runs at twenty seconds a step. [R193]'s
`afford` had no view on it, because `afford` is arithmetic about the clip and
this is a fact about the machine — and a run in that state does not fail, it
pages, which is the one failure that looks exactly like working.

So each of the three boxes asks, **before building its model**, whether it has
the card to itself, and refuses with the two numbers and what to do about it.
Only before building: once a model is up the engine holds the card itself and
free memory is legitimately small — about a gigabyte and a half on a second
edit — which must not read as somebody else's.
*Proven by:* the engine's `test_make_room.py` `AloneOnTheCardTest` (6 tests:
an empty card allowed, a shared one refused with both numbers and what is
being built, the refusal saying what to do, a machine with no CUDA device
passing, no registry not being an error, and the bar set clear of what the
engine itself leaves free)

### R198 — A clip may start in the motion rather than on the painting · met
A clip opens on the painting and holds it while the model works out what to do
with it, then begins to move. There is nothing wrong with that second — it is
his painting — which is why it is not cut by default and why the attempt to cut
it as a fault was reverted ([R195]).

But a painting is already a picture he has, and a reel of it coming to life
spends its opening being a still. **Start on the painting**, turned off,
generates the second and a quarter and cuts it, so the clip begins where the
moving has already started. The length he asked for is what comes back either
way: the opening comes off the front, not out of the middle.

It uses the staged clip's machinery — generate the time on top, cut it as
latents before anything decodes it — and the same second and a quarter, for the
same reason: that is how long the model takes to get going. A staged clip still
loses its opening whatever this says, because what is at the front of one is
the staging coming down and that is nobody's painting. In **Scenes** only the
first scene is cut; every later one starts on the last frame of the one before,
which is already in the motion.

**Paid for in frames**, about twenty-eight of them, which `afford` counts — on
a painting kept at its own proportions that is enough to push a three-second
clip past what the card holds, and choosing a shape makes it fit.
*Proven by:* the engine's `test_settling.py` `StartingPointTest` (4 tests: on
the painting being what it does unasked, turning it off generating the opening
and cutting it, the length being the same either way, and a staged clip losing
its opening regardless)

### R197 — The atelier asks a painter's questions, not a model's · met
The Edit and Video boxes once showed the model's own settings — guidance,
denoise strength, step count, frame width, how much of the frame, which
reference pair — and **not one of them is a question a painter has**. They were
first folded into painter's dials (*boring to fun*, a *shape*, a *draft*); the
dials in turn were cut, because even they were more than the work wanted.

**Generation is three controls.** A Generate node makes a picture from a prompt
and a hand — *Oil*, *Watercolour*, or *Default (no LoRA)*, Oil to begin with —
a *weird* toggle on by default, and a *seed*. The hand is a trained LoRA on the
engine's own base; weird pushes it past coherence, which is what the LoRAs are
for. It is always one fast 640² pass: resolution is a separate box,
**Enlarge** ([R283](#r283)), a super-resolver run on the picture it makes rather
than drawn fresh at a larger size.

**The seed earns its box back.** It is 0 by default, which rolls a fresh seed
each press so a Generate explores rather than repeats; any other number repeats
exactly. It is how a fast frame is found and then kept: the seed written into its
name is typed back to redraw that exact picture, which the Enlarge node then
takes up in resolution — the same picture, not the different one a full-size
redraw on the same seed would make, since a seed fills a differently shaped latent
at a different size. The seed is a box, not a slider ("a seed is a name rather than a quantity"),
on Generate alone.

**The hands are ridden above trained strength.** Both LoRAs are scaled up by a
per-hand weight (`STYLE_WEIGHT`) so the painted look reads strongly; the weights
are independent and tuned per hand by eye. Oil rides harder than watercolour
(2.0 to 1.6) and carries its own extra negative (`OIL_NEVER`: smooth, glossy,
airbrushed) because the base model has a strong "oil painting" prior that, left
at watercolour's weight, came out smooth and glossy — generic AI oil — rather
than in his paint; watercolour has no such prior to fight. It applies in the
house calls only, never in the raw `generate` primitive, so a CLI eval still
shows each LoRA as trained.

**The recipe names the file.** A generate's result is written as
`<run>-<hand>-fast-<weird|notweird>-seed<n>-<k>.png` — `nostyle` when no LoRA — so
how a picture was made, the seed included, reads off its name at a glance; an
Enlarge's result is named `enlarged-x…` instead, so the fast frame and its
enlarged version read apart on the shelf. A good random seed is read back off the
file name and typed in to repeat it. The words are generic descriptors, never the
LoRA's private trigger token.

**The other boxes keep only what a painter would say.** Edit takes an
instruction and a style and nothing else; the clip nodes take a prompt, what
this one painting must not become ([R204](#r204)), the seconds, and whether to
stand the painting in a scene. The fine-tuning the boxes used to carry — raw
guidance and steps and denoise, the shape and draft dials, and the field for
painters' names — is gone, applied now at one fixed setting the engine chooses
rather than offered as a question. The seed to type is gone from every box but
Generate, where it earns its place for reproducibility rather than fiddling.
*Proven by:* the engine's `test_flows.py` (the `GENERATE` flow validated node
by node against the catalogue — the generate node exists and its settings are
ones it takes; it is a single box now, its result kept automatically with no
Keep wired after it), `test_make.py`
"AtelierTest" (every generate is a fast 640² pass at the right strength and
guidance — there is no `quality` control and no `piece` path here; each hand
rides its LoRA above trained strength — plus a bad hand refused and a fresh seed
each press) and "OilSheenTest" (oil rides harder than watercolour and alone adds
to the house negative), `test_generate.py` (a set seed is passed
through and named; seed 0 rolls a fresh one that is still named),
`test_style.py` "test_no_note_is_left_behind_for_a_setting_that_is_gone",
`test_keeping.py` "test_a_recipe_names_the_file_by_how_it_was_made", and
`atelier.component.spec.ts`

### R196 — A shape the model cannot draw is refused before it is generated · met
`fit` takes the painting's own proportions, and `afford` checks the frame
*count* against the card. Nothing checked the frame's **shape**, so a panoramic
painting was faithfully turned into something the model cannot draw and the
clip came back as vertical colour tearing — after a quarter of an hour.

Measured on three clips rather than read off the model card, which is how the
limit was first set, at 1.85, where it refused shapes that work:

| shape | what came back |
|---|---|
| 2.00 to one | clean from the first frame to the seventy-third |
| 3.00 to one | clean for five frames, then tearing that worsens |
| 4.33 to one | tearing from the fifth frame, and never a picture again |

The last is his own 1999×447 landscape, which `fit` turned into 832×192 — a
latent twelve rows tall. **The stock diffusers pipeline does the same thing on
it**, so it is the shape and nothing this engine does to it.

So the limit is 2.2, just above the measured-good one, and the refusal names
the way out: **The painting in a scene** generates at a fixed 16:9 whatever the
painting is and stands the painting inside it, so panoramas still animate.
Erring towards refusing is deliberate — a refusal costs a click, and letting a
bad shape through costs fifteen minutes and a clip he cannot use.
*Proven by:* the engine's `test_shape.py` (9 tests: his panorama refused with
the shape it would have asked for, the scene path never refused at any
proportion, the shapes he actually paints all drawn, and the limit covering
the sizes the model ships with)

### R195 — Settling frames are cut before they are decoded, and only where there are any · met
A staged clip is generated with settling time on top and handed back without
it. It was cut **after** decoding, which means the card decoded frames that
were about to be thrown away — and decoding is the step that runs this card out
of memory, far more than any denoising step.

Cut as latents now, which is what ComfyUI's `TrimVideoLatent` does and the
reason it is a node at all: one line, `samples[:, :, trim_amount:]`, before
anything is decoded. The trim is decided first and the clip grown by exactly
that much, so what comes back is the length that was asked for rather than that
length minus whatever rounding time's four-to-one compression left behind.

**Plain clips are not trimmed, and the attempt to trim them is the part worth
keeping.** A plain opening was measured on one of his landscapes and looked far
worse than the staged case — brightness swinging between 40 and 131, whole
frames near-black, no steadiness until frame 31. That painting is 1999×447:
the clip was not settling, it was being torn apart by its aspect ratio
([R196]), and the measurement was of the tearing. Measured again on a
near-square painting at thirty steps, the opening is flat from the first frame.
*Proven by:* the engine's `test_settling.py` (13 tests: a staged clip generated
longer and handed back short, a plain one not trimmed, only the staged one
paying for settling, the length asked for being the length returned at every
size tried, and the three-second floor still cleared)

### R194 — The text encoder is kept in half the space · met
Qwen2.5-VL at bf16 is **16.58 GiB**, the largest single thing on this machine,
and it is written to disk at every startup and streamed back twice per
generation.

Quantising it properly is shut: `transformers` 5.16 reads GGUF for `qwen2`,
`qwen2_moe`, `qwen3` and `qwen3_moe` and **not for `qwen2_5_vl`**, so
`gguf_file=` cannot load this one; bitsandbytes and torchao would each be a
new dependency to ask about rather than take.

Layerwise casting is already in `diffusers` and needs nothing: the weights are
**stored** at `float8_e4m3fn` and cast back to bfloat16 as each module is about
to run, so the arithmetic is unchanged and only the keeping is cheaper. Norms
and embeddings are left alone — an fp8 norm scale is four bits of mantissa
multiplying everything downstream of it, and a lookup table has no arithmetic
to hide the loss in. It is applied before the offloading, so what is spilled is
already small and the fetch moves half as many bytes.

**The spill went from 16.58 GiB to 8.8, and the first step from 147 seconds to
106.** It is lossy, and the cost was measured rather than assumed: against a
bf16 render of the same four steps at the same seed, **a mean difference of
1.07 in 255 and a largest of 7, with no pixel differing by more than 8**.
*Proven by:* the before-and-after render recorded in `PERFORMANCE.md`, and by
the spill on disk being half what it was

### R193 — What is still streamed is held in memory, not on disk · met
A block that is not resident is fetched twice a step, forever, and how fast it
arrives depends entirely on where it is kept. Measured: straight off the disk
onto the card, **0.46 GiB/s**; held in host memory and copied asynchronously on
its own stream, **4.73 GiB/s**. Dropping `offload_to_disk_path` and adding
`use_stream=True` is the whole of it, and it takes the transformer's spill off
the disk entirely — nothing is written for it at startup any more.

**`low_cpu_mem_usage=True` is what makes that affordable.** Without it,
`_init_cpu_param_dict` pins the entire model in one call during setup, and
12.16 GiB of locked pages — under ComfyUI's own 12.65 GiB ceiling, but with the
text encoder still in memory — is more than the system will give:
`cuMemHostAlloc ... CUDA_ERROR_OUT_OF_MEMORY`, 167 seconds in, before a step.
With it, nothing is pinned up front and each group is pinned as it is fetched.

**Pinning it by hand first was tried, shipped, and taken out again.** ComfyUI
pins per weight against `ram * 0.40`, so the same was built here: 6.8 GiB of
the remaining 7.8 held pinned for good. It measured **no faster than letting
`diffusers` pin each group as it goes** — 24.0 s a step against 22.8 — and it
broke the end of the run, which stepped perfectly and then died copying the
picture back with `CUDA_ERROR_OUT_OF_MEMORY from cuMemcpyDtoHAsync`. Pinned
pages are gone from the pool CUDA itself draws on, and the last thing a run
does is the one thing that needs it. Raising the reserve to two gigabytes did
not save it; removing the code did.

**A block that is staying has to leave the prefetch chain too.** With a stream,
`enable_group_offload` puts an execution tracker on every block and afterwards
reads each executed block's offload hook; one that has had its hook removed by
[R192] gives `'NoneType' object has no attribute 'group'`, two and a half
minutes in.
*Proven by:* measured in `PERFORMANCE.md` — 23.3 seconds a step against 27.8
with the transformer on disk — and by rendering the same four steps at the
same seed and comparing files, identical to the byte

### R192 — Whatever fits on the card stays on it · met
`apply_group_offloading` treats every group alike: onloaded when its turn
comes, dropped the moment it is done, fetched again next step. Sixty blocks,
twelve gigabytes, twice a step — while five gigabytes of the card sat empty,
because keeping anything was never part of the design.

The arithmetic is ComfyUI's, read out of their source rather than guessed:
`free_vram - minimum_required`, where theirs is 0.8 GiB plus the 600 MiB they
reserve on Windows *specifically* — their comment says "because of the shared
vram issue", which is [R190]'s oversubscription cliff. A further 1.1 GiB is
left here for the text encoder they do not have to carry.

On this machine that keeps **22 of the 60 blocks**, so 37% of the model stops
crossing the bus, and a step measures **27.8 seconds against 33.4**. Done by
taking the offload hook off a block and moving it across for good, which has to
happen before anything runs: the first offload replaces a block's weights with
a placeholder, so afterwards there is nothing left to move.

**A block has to be fetched before it can be kept.**
`GroupOffloadingHook.initialize_hook` offloads its group the moment the hook is
registered — not on the first forward — and offloading to disk writes the
weights out and replaces them with `torch.empty_like`. Moving *that* to the
card and removing the hook gives a model whose first twenty-two blocks are
nothing at all, and it is both wrong and exactly as fast, so it reported its
17% and was released before anybody looked at a picture. Each block is
onloaded through the group's own code path first now, and only then is the
hook taken off.

**Together with [R190], a step went from 133 seconds to 27.8.**
*Proven by:* the engine's `test_resident.py` (9 tests: the reserve never eaten
into, what there is room for kept, a big enough card keeping all of it,
stopping rather than skipping what does not fit, blocks measured and not
assumed equal, and the reserve being ComfyUI's plus the text encoder); and for
the part no unit test can reach, by rendering the same four steps with the
same seed twice, once keeping 22 blocks and once keeping none, and comparing
the files — **identical to the byte**, 27.8 seconds a step against 33.0

### R191 — A step that changed almost nothing can be taken from the one before · met
`FirstBlockCache`: run the first of the sixty blocks, compare what it changed
with what it changed last step, and if the difference is under a threshold skip
the other fifty-nine and reuse last step's answer. **The saving is not the
arithmetic** — it is that a skipped block's offload hook never fires, so the
block never crosses the bus. A skipped step measured **0.8 seconds against
33.4**.

That holds by luck rather than design and is worth writing down: `HookRegistry`
wraps the current forward each time a hook is registered, so the last one
registered is the outermost. Group offloading is applied when the pipeline is
built and this when a run starts, so this sits outside it and returns the
cached answer without the fetch underneath ever being reached. The other way
round, the block would be fetched and then not used.

**Off by default, and ranged on measurement rather than on the documentation.**
At the 0.05 `diffusers` suggests, and at 0.10, nothing was skipped at all; at
0.20 one step in seven was. So the dial runs to 0.5. It is the only setting in
the box that changes the picture without being asked to, which the note says.
*Proven by:* the engine's `test_reusing.py` (5 tests: zero leaving it exact,
a threshold turning it on at that threshold, asking twice not stacking two
caches on a pipeline that is kept between runs, going back to zero taking it
off, and nothing being taken off when nothing was on)

### R190 — A model too big for the card is streamed in pieces, and the pieces are found · met
`apply_group_offloading` decides what a block is by walking `named_children()`
**one level deep**. The transformer keeps its blocks there and was grouped
correctly, sixty-one of them. The text encoder does not: its children are
`model` and `lm_head`, and the layers are two levels further in. Nothing
matched, everything fell into the group that holds what did not match, and the
**whole 16.58 GiB encoder was offloaded as one file** — then put on an 8 GiB
card in a single call.

On Windows that does not fail. The driver oversubscribes into system memory,
the card is left with **no free VRAM at all**, and the transformer's blocks
spend the rest of the run in paged memory. Measured on four-step runs: a step
after an encode was 105 s; a step in a run whose prompt was already known was
34 s. One group found by accident was adding about seventy seconds to **every
step of every run**.

The encoder is offloaded by leaf now, where every `Linear` and `Embedding`
carries its own hook and fetches itself when it is called. Naming the models in
between finds the lists but fails differently: the outer model reaches
`embed_tokens` without entering `language_model.forward`, so the ids are on the
card and the embedding is not.

**A cold four-step edit went from 845 seconds to 257, and a twenty-step one
from about forty-nine minutes to about thirteen.**
*Proven by:* measured end to end in `PERFORMANCE.md`, both columns cold, three
consecutive steps within 1.2 s of each other in each

### R188 — A prompt is encoded once per picture · met
The text encoder is Qwen2.5-VL at bf16, sixteen and a half gigabytes, streamed
from disk like everything else, and it runs twice per generation — once for the
instruction and once for the negative prompt. Measured: **254 seconds** between
the pipeline being ready and the first step reporting.

It ran again, in full, on every run, and almost every run after the first asks
it a question it has already answered. Running the same instruction again — for
the fresh seed every run now gets, or at *Quality* after a *Fast* look — is the
same prompt on the same picture.

The answer is kept now, keyed on the prompt **and on the bytes of the
pictures** — this encoder sees the image, so the picture is part of the
question, and the page sends a fresh decode of the same file every run so being
the same object proves nothing. Four are kept, because an instruction and a
negative prompt are both asked on every run and keeping one must not lose the
other.
*Proven by:* the engine's `test_remembering.py` (8 tests: the same question
asked once, a picture known by its bytes, another instruction and another
painting each a new question, the instruction and the negative prompt not
evicting each other, what comes back being a copy, and a bound on how much is
kept), and measured end to end in `PERFORMANCE.md`

### R187 — The card is handed back when it is asked for · met
`/evict` exists because the machine that runs the engine is the machine he
works on. It reported the card handed back while **6,525 MiB of it stayed
held**, with `/health` saying nothing was resident — and the next edit spent
**218 seconds preparing and then died** of `CUDA error: out of memory`.

The registry can drop what it built. The editor and the clip pipeline are not
among those: each is held by a cache of its own, outside the registry, and
nothing ever told them. Both have a `forget()` now, `/evict` calls both, and
then asks the driver for the memory back — which has to happen after the drop,
not before, or there is nothing yet to hand over.

**And the bar says what is holding it.** `/evict` was told about the two
caches; `/health` was not. So after an edit the page read **"0 MiB free of
8187" with no "holding" line at all** — the card entirely held, and nothing
named, at the one moment naming it mattered. Measured: restarting the engine
after that run handed back 7,096 MiB. `resident` is now everything on the
card, the registry's own and the two pipelines that keep themselves, so the
free figure and the name beside it cannot disagree.
*Proven by:* the engine's `test_service.py`
"test_evicting_forgets_the_heavy_pipelines_too",
"test_health_names_the_pipelines_the_registry_did_not_build" and
"test_health_names_all_of_what_is_held_at_once", and `catalogue.py`
`_make_room`, which every box that wants the card calls with the one pipeline
it is about to use

### R186 — How far from the painting · met
A number is either right or it is being guessed at, and the two numbers that
decide what an edit looks like — how hard the instruction is pushed, and how
much of the result to keep — were both typed into fields. A field invites a
number; aiming wants a range you can feel the ends of.

Both are sliders now, drawn with their band and with the value said beside
them, reporting while they are dragged rather than when they are let go.
**A slider is still checked by the engine**: the range check looked for the
word *number*, so a setting arrived unchecked the day it stopped being drawn
as a field. **And by the page**, which had the same fault for longer: the
engine's `NUMERIC` was corrected to `("number", "slider")` and the page's two
protections — the clamp that makes a value moving visible, and the line of red
from R158 — both still looked for `number` alone. Nothing was wrong on a run,
because the only advised settings are boxes and the engine coerces the string
a range reads back; a slider sent `"7.5"` where the box beside it sent 7.5,
and the first advised slider would have shown nothing at all.

**How far** is the dial other tools call denoise strength, done at the other
end. This editor has no such setting — it is instruction-led and regenerates
the whole canvas, which is why a mask is what keeps the rest — so the result
is mixed back over the painting it came from, before the mask, so a masked
edit is pulled back inside its own mask. The cost is the same either way: the
model has finished by the time it applies, which the note under the dial says.
*Proven by:* the engine's `test_how_far.py` (6 tests: all the way is the edit
itself, half way is half way, a tenth is a suggestion of it, and neither end
can be asked for more than it has), `test_settle.py`
"test_a_slider_is_checked_like_a_number", `test_advice.py`
"test_only_numbers_are_advised", and `node-canvas.component.spec.ts` "is drawn
as a range, with its band", "says the value as well as showing it", "reports
while it is dragged rather than when it is let go", "sends the number, not the
string the range read back" and "warns about a value outside its band, as a
box does"

### R179 — The painting is chosen in the Painting box · met
It was chosen in a strip above the canvas: a file field, a token id, and —
once there was one — the thumbnail and its name, all sitting over a diagram
whose first box is labelled **Painting**. That is the diagram saying the
painting goes here while the painting goes somewhere else.

Both fields are inside that box now, and so are the thumbnail and what it is.
The box grows to make room rather than drawing over its own ports, and it is
the only box that offers any of it — every other box on the canvas is drawn
from the catalogue the engine publishes, and this is the one node whose value
comes from a file on his disk or a number in his catalogue instead of from a
parameter.

**The canvas draws; the page still owns the painting.** The chooser hands
back what happened and nothing else: a canvas that fetched would be a second
thing that knows what a token id is.
*Proven by:* `node-canvas.component.spec.ts` "is where the painting is
chosen", "is the only box that offers it", "shows the painting and what it
is, in the same box", "grows to make room for it rather than drawing over the
ports" and "hands the choosing back rather than doing it"

### R177 — A component's stylesheet stays inside its budget · met
The build errors at six kilobytes of compiled CSS for one component, and the
atelier's reached 6.73. **That is the whole point of the budget** — it is the
page's own stylesheet growing past what anyone reads in one sitting — so it
was cut rather than raised.

**Every button on the page is one rule.** It was four separate includes of
the same mixin, which compiles to four copies of the same eight declarations.
What differs between them is a size and a colour, and only that is said
separately now. Six hundred bytes.

**And the engine's on/off switch has its own file**, because it is its own
thing: nothing else on the page is a switch and nothing in that file is about
anything else.

One thing tried and reverted: grouping six quiet-aside selectors onto a
shared `opacity` made the file *bigger*. Six selector names cost more than
six copies of one declaration — grouping only pays when the shared block is
large, which is why it paid for the buttons and not for this.

**Cut again, and the same lesson held.** The atelier's page had reached 5.95 kB
— fifty bytes of headroom — so a second pass went through every stylesheet near
the limit. Measured, not guessed: each file was compiled and minified the way
the budget counts it, and the duplication was found by comparing declaration
blocks across all of them rather than by eye. **Nothing on the site changed
appearance.** Each moved rule was checked declaration by declaration against
what it said before.

- **Dead rules.** Seven in the atelier's own sheet — `.atelier-field`,
  `.atelier-check`, `.atelier-preview`, `.atelier-byid`, `.atelier-chosen`,
  `.atelier-chosen-name`, `.atelier-fetching` — styling markup that had moved
  into the Painting box, which is a child component a parent's styles cannot
  reach anyway. A kilobyte, from one file. Eight more across six other sheets:
  `.activity-spend`, `.art-piece-desc`, `.sort-desc`, `.project-open`,
  `.dg-signs` and its two labels, `.mint-error`, and the three `.prepared-*`
  rules. `.mat-drawer-backdrop` was left alone — Material applies it at
  runtime, so no template names it and it is not dead.
- **A shared file that charged everyone for nothing.** `_controls.scss` had a
  `@media (prefers-color-scheme: dark)` block at its top level rather than
  inside a mixin, so `@use`ing the file *emitted* it: six component sheets each
  carried a rule for `.warning-button-dark`, a class no template has ever used.
  The `warning-button` mixin beside it was included nowhere.
- **Repeated styles, moved to the global sheet.** Global and not a mixin,
  because a mixin compiles into every file that includes it and so saves
  nothing: the per-component budget is the one that errors. `.visually-hidden`
  was in three sheets, twice as the canonical ten declarations and once as a
  weaker six, and is now the ten everywhere. `.link-button` replaces the
  identical eight declarations the studio's sign-out and the corrector's three
  asides each wrote out. `.overlay-scrim`, `.overlay-panel` and
  `.overlay-head h2` replace the three overlays' own copies — the scrims were
  identical and the panels agreed on seven of nine declarations, so each
  component now says only how wide it wants to be and whether it scrolls.

The atelier's sheet is **4.91 kB** and the largest on the site is the
corrector's at 5.31; everything has at least 0.69 kB of room. Two files,
`art-pieces-list` and `mint-form`, dropped under the 2 kB warning as well.
*Proven by:* `npm run build`, which fails the build and therefore CI

### R176 — Typing an id fetches it · met
The field for a token id had a Fetch button beside it, which is a second
thing to aim at for an action the field has already described. Typing the id
*is* the request; pressing a button afterwards says it twice.

It fetches when the typing stops now, seven tenths of a second after the last
key. That wait is the whole of what the button was protecting against: 1 and
19 are both paintings, and neither is the one being asked for on the way to
195. Enter does not wait, because pressing it is the decision itself.

**Nothing is fetched twice and nothing is fetched for nothing.** An empty
field is not a request, and an id already loaded is already loaded — deleting
a digit and putting it back is not a new one. An id that *failed* is not
remembered, so retyping it does try again, which is the only way back from a
typo.
*Proven by:* `atelier.component.spec.ts` "fetches on its own once the typing
stops", "does not fetch what was typed on the way", "does not fetch an empty
field" and "does not fetch the one it already has"

### R175 — The shelf is one layout, not two · met
The list of what a run made and the list of what was kept both hold pictures
and clips, and they used to lay out as two different things side by side: a
picture stretched to the width of its column and took the whole row's height
with it, and a clip had no rule at all and arrived at whatever size it had
been encoded at. One of each next to the other came apart.

Every tile now has the same box, whatever is in it — same width, same height,
the content fitted inside — and the buttons are pushed to the foot of the
tile, so a piece with a long name and a piece with none have their buttons on
the same line. **Sorted by neither kind nor name**: separating the pictures
from the clips would have fixed the raggedness by taking away the order they
were made in, which is the order he looks for them in.

**And the command to start the engine carries the folder to run it from.** It
said "start it from `atelier-engine/`" above a line that cannot work until you
have, which is a note to the reader where a line of the command would do. The
two places that show it now share one string, because they were two and only
one of them ever got corrected.
*Proven by:* `atelier.component.spec.ts` "names all three reasons it could be
unreachable, including the one Chrome causes"

### R173 — Every picture is told not to be an illustration · met
One thing is added to every image and every clip the atelier makes, whoever
asked for it: the negative *Cartoonish, Illustration, Comic*, which lives in
the repository because it is a fact about the models rather than about him —
left alone they drift towards the flat, outlined, evenly lit look of an
illustration, and his painting is none of those things. Each model keeps
whatever else it needs after those three: Wan's own long list of don'ts, and
the editor, which used to be given a single space because a pipeline with no
negative prompt quietly stops guiding at all.

The painters'-names machinery that once stood beside this — a hand kept in
`local/`, editable over `GET`/`PUT /hand`, switched on from the page — went
when the atelier's controls were cut back to three; see [R197](#r197).
*Proven by:* `test_house.py` "NeverTest" (4 tests: the negative says those
three things, carries a model's own as well without a dangling comma, and is
left as it was when nothing extra is asked)

### R206 — What the nights cut has a page, and it says what is left · met
Every picture the nightly run keeps is listed under the painting it came out
of, at `/parts`, behind the guard like everything else of his.

**Called Assets, addressed `/parts`.** It was at `/assets` for a day and could
not be reached: the build writes the images, the fonts and the translations
into `assets/`, so a static host resolved the address as that directory —
301 to `/assets/`, then 404 — and the router never saw it. The page is Assets
everywhere a person reads it; only the address gave way.

**They used to land on the atelier's shelf**, which is what this session made —
so hundreds of layers buried the room they were made in, and *which parts does
this painting have* had no answer. A painting with nothing cut from it is
listed too, with a dash rather than a nought, because that is the other half of
the page: the ledger that knows what the nights have done lives in a file on
one laptop that the site cannot read and a reinstall would take with it. This
says the same thing from the other side, derived from what actually reached the
bucket, so it is true even when the ledger is not.

**A clip is not a part of a painting.** A reel is filmed from a canvas and
carries its token, so it would otherwise be counted here as one of the things
cut out of it.

**It is drawn from the small copies** (B-series: `GET
/atelier-pieces/:id/thumbnail`), fetched when a tile is scrolled to. A cut
layer is a 2500-pixel png of about ten megabytes, and a page of them drawn
full-size is gigabytes to decide which one to open. The same is true of the
atelier's own shelf, which asked for every kept piece as the page opened and
now waits until one is scrolled to.

**What can be done to one is what only a person can do**: forget it, correct
what it is called, star it as a favorite, or hand it to the atelier to work from
— which fetches the full copy, since working from a 480-pixel thumbnail would
throw away what the night spent the card on. **And the page can be narrowed to
the favorites**, so the few parts worth returning to are findable among the
hundreds the nights keep; the star is saved on the piece's record (B-series:
`PATCH /atelier-pieces/:id` with a `favorite` flag), not in the browser, so it
is the same from any screen. Nothing here publishes anything.
*Proven by:* `assets.component.spec.ts` (7 tests on the grouping, which is the
whole page: each part under its own painting, a painting with nothing kept as
the work left, the catalogue's own order, a clip left out, a piece belonging to
no painting left out; and, on the page itself, "narrows to the paintings with a
starred part when Favorites is pressed"); `atelier.component.spec.ts` "asks for
a kept piece only once it is scrolled to"
*Checked by:* the four cuts of "Cuando éramos felices" listed under it with
their sizes

### R205 — The catalogue cuts itself up overnight · met
Each night from one o'clock, on this laptop and unattended, every painting in
the catalogue is cut into the separate things in it and each of those is kept
as its own asset — so that a painting is a library of parts rather than one
flat picture. A painting whose things have all been decided is skipped, and the
catalogue finishes.

**What to cut comes from the model that can see the painting**, not from a word
list. Grounding DINO does not answer whether a thing is in a canvas, only where
it would be if it were: asked for a unicorn on a painting with none it returns
the arms at 0.395 against 0.418 for a girl who is really there. A vocabulary
run over the whole catalogue would therefore cut something for every word in
it. So the local vision model names what it sees, three to six things, and the
segmenter confirms a description instead of hunting a guess.

**Nothing looks at the cuts.** That is a decision, taken knowing what it costs:
the bars are coverage above 85% (the mask is the painting, not a thing in it),
below half a percent (a speck), and SAM's own confidence under 0.7 (the box
held two things). What survives is a region of plausible size that the
segmenter was sure of, which is as far as arithmetic goes.

**Arithmetic does catch one thing an eye would.** Asked for "a woman in green",
"a man in red" and "a kiss" on a canvas holding an embrace, the detector
returned the same box three times and the segmenter the same mask — coverage
0.482, 0.484, 0.485 — each plausible, each passing every bar, and all three the
same picture. So the engine reports where each mask actually is, and a cut that
sits in nearly the same place at nearly the same size as one already kept is
refused as a copy of it. A kiss is not a thing with edges.

**The ledger remembers refusals, not only keeps.** A record of successes looks
sufficient and is not: a painting with one subject that cuts badly is first in
the queue again every night for ever, and the catalogue never empties.

**The night carries its own credential, and no browser opens.** Keeping is his
alone and the credential lived in the atelier page's storage, so the night was
built to drive Chrome and press the page's save button — which cannot be made
to work, for a reason outside this repository: Google refuses its sign-in
screens to a browser something is driving, so the one step that needed a real
browser was the only step a driven one could not do. So the guard accepts a
token issued to the Google Cloud SDK, which stays signed in on his own machine,
and the night asks `gcloud` for an identity and posts to the same endpoint the
page posts to. Whose address it is decides access, and that check is untouched;
what that audience admits is a token minted on a machine already holding the
keys to the bucket this guard stands in front of. It is now the *only* token
audience accepted — the site's own was dropped with the Google door (R16) — and
it cannot be issued to a browser. The token is held in memory, never printed, never written down, and
never put in an error message.

**And a kept layer carries what it is.** The subject was in the engine's file
name and thrown away at the moment of saving, so a painting cut into five
things arrived as five assets all called "layer" — and *which of this
painting's things are already cut* had no answer when every answer was the same
word. The subject is now the kind, and its size is read off the png's own
header rather than measured by loading it into a browser.
*Proven by:* `night.test.mjs` (39 tests across "what the night keeps", "one cut
with two names", "everything one painting decided", "what the night does next",
"the ledger on disk", "what the shelf is told about a cut" and "what the painting said is in it" — including that a refused subject is never offered
again, that a painting whose every subject was refused counts as done, that a
half-written ledger reads as a machine that has never run, and that the three
names for one embrace are caught by their boxes, and that every subject asked
about comes back either kept or refused); `kind-of.spec.ts` (7 tests:
the phrase survives into the kind, the run it came from does not, a background
stays a background); `atelier.component.spec.ts` "files it under what the
painting is called, not the line under the preview"; and `test_reduced.py`
"ReducedTest" (5 tests: the shorter side comes down to 2500, the shape is kept,
a small copy is never enlarged, and zero means cut what was sent)
*Checked by:* one painting through the whole pipeline against the real engine —
"Cuando éramos felices" described as a woman in green, a man in red, a blue
cup, a white railing, a tree shadow and a kiss; the railing refused at iou
0.48, the shadow at 85.6% of the canvas, the man and the kiss as copies of the
woman; three layers cut at 2500×2500.

### R204 — A clip is told not to be a painting, and what this one must not become · met
Every clip carries a negative forbidding photographic paint — *style, artwork,
painting, picture* — because left alone the model imitates brushwork it cannot
do, and invented impasto is worse than a clip that simply moves what it was
given.

It was once dropped whenever a painter's manner was asked for, on a switch
beside a field of names: a clip asked for "Goya, Neo Rauch" came back
photographic because those four words, longer and more specific than the manner
sentence, cancelled the names in the positive prompt. That field and that
switch went when the atelier's controls were cut back ([R197](#r197)), so the
four words are now in every clip's negative without exception.

**A clip can still say what this one painting must not become.** The standing
negative is about what a clip should never be — grey, static, six-fingered —
and that is the same for every canvas. What one painting must not turn into is
not: asked to film *Stolen pic II*, a nude, the model dressed her, and there
was nowhere to say otherwise without editing a constant every other clip reads.
**Not this** sits under the sentence on both clip nodes, goes last in the
negative, and is empty unless he types in it. Every scene of a chained clip
gets it, since what a painting must not become does not stop being true at the
second sentence.
*Proven by:* the engine's `test_unwanted.py` "UnwantedTest" (8 tests: the four
words are there, the quality and motion terms kept, an illustration still
refused, the whole string asserted so it is the clip this always made, no
doubled comma, one painting's *not this* appended and ending the negative,
saying nothing leaving it unchanged, and a stray trailing comma not doubling up)

### R174 — What the atelier makes is the next thing it works from · met
A kept piece has a **Work from this** button, which makes it the painting
everything else on the page works from. The bytes are already there as the
thumbnail's own url, so it costs nothing but reading them back — a `fetch` of
that `blob:` object url, which `connect-src` must allow or the live site refuses
it with "Failed to fetch" (dev has no policy, so it only showed in production).
It drops the catalogue token, because a piece off the shelf is not the painting
that token names and Run must stop offering to fetch a bigger copy of it.

And a **Full size** button, which is the browser's own fullscreen on the
picture or the clip: one call, Escape leaves it, a clip keeps its controls.
A thumbnail is not enough to judge a render by, and the alternative was
downloading every try to look at it.
*Proven by:* `atelier.component.spec.ts` "works from a kept piece, and forgets
the catalogue it did not come from" and "shows a kept piece at the size of the
screen"; `csp.test.mjs` ("lets the admin pages reach the local programs on
loopback" asserts `blob:` is in connect-src)

### R171 — Screenlight · met
*Reflejo de luz de iPad* (2025) as a moving page at `/generative/ipad-light`,
registered by hand like the other two. **Called *Screenlight*** — it was
*Ipad light* while it was being built. The address is still the one it was
published under: a name is a name, and an address is a promise.

**Everything that moves comes out of the painting** rather than being laid over
it: his own cuts, his own depth map, his own paint, and other states of the same
canvas. [R209](#r209) to [R218](#r218) are each one application of that.

**Why each number is the number it is lives in the code**, beside the number, in
`domain/generative/*.ts` — which is where somebody about to simplify one is
looking. These entries hold the behaviour, the measurement and the proof; they
do not restate the reasoning. They did, for a while, and the two copies said the
same thing in nearly the same words.

It was one entry of two hundred and fifty lines. That entry cited five spec
files, silently left out two more holding sixteen tests, and miscounted a third
— which is what one `Proven by:` over a dozen behaviours does.
**And it does not hold the page while it loads.** It builds fourteen sprites
out of seven cuts at load, and that work used to run as hand-written pixel
loops: twenty-eight reads back out of the gpu and eighteen million iterations,
measured in Chrome as **a single 2,350 ms task** with the page frozen for all
of it — on a desktop, so several times that on a phone. The cuts are now
applied as a composite ([R209](#r209)) and the worst task is **386 ms**, with
43 MB less canvas allocated.

**Nothing ran the published pieces until now.** They are the only part of the
site rendered on the client, so `verify-render` never opens one; jsdom has no
canvas, so no unit test executes a line of one; and a `setup` that throws is
caught, written to the console and left as a blank canvas — a piece could stop
existing without failing anything or telling the reader.
*Proven by:* `registry.spec.ts` "holds exactly the three that are published"
and `published-sketches.test.mjs` (3 tests, one per published piece: each
draws a picture rather than a blank canvas, and sets up without complaint)
*Checked by:* Chrome, driven by the e2e harness, at 1280×720 and 520×900 — no
console errors, the scene measurably answers the pointer in both, and the draw
loop holds 120 frames a second with every effect below running.

### R209 — Screenlight's depth is his own cuts, with his paint behind them · met
Four layers he cut in the atelier — the girl, the blue shirt, the limbs, the
ground behind them — each drawn at its own parallax. **Not depth bands:** a
slice by depth map puts its seam wherever the arithmetic falls, and every seam
shows the moment it moves.

The three in front are masks over the painting, because a cut is one channel and
the colour is already there. The ground is a picture of its own with his paint
pushed in under every hole the figures left, **a ring at a time and not a
blur**: every unknown pixel with a known neighbour takes the average of those
neighbours, **120 times over**, so colour walks inwards from the rim and keeps
the variation it had there. Every value in the filled region is a weighted
average of paint he put down.

Holes inside the cuts are closed on the way out, and whatever none of the three
figures claims is given to the ground, so the four together leave no gap.

**A cut is put on the paint by the gpu, not by hand.** The cut files are 8-bit
greyscale and opaque everywhere, so one pass per cut moves the grey into the
alpha and then every state wearing that cut is two draws and a
`destination-in`. It used to read both pictures back and copy the mask's red
channel into the painting's alpha, once per state rather than once per cut,
which cost the page over two seconds of its load ([R171](#r171)). The sprite
is the same one: measured against the old loop on all eight real pairs, the
alpha is identical — one part in 255 on the two where the cut and the paint
are different sizes — and the paint differs by **one part in 255 where the
sprite is opaque**, because a composite works premultiplied and the loop did
not.
*Proven by:* the cuts, the fill and the depth map are assets made once in the
atelier, and nothing automated can check a cut is in the right place. That the
cuts are applied at all, rather than leaving a blank page, is
`published-sketches.test.mjs` "ipad-light draws a picture" — which fails on a
single wrong key in that wiring.

### R210 — Screenlight drifts on its own, never stops, and cannot be thrown · met
A painting that moves only when touched is a still painting most of the time,
and on a phone there is no pointer at all.

**Three turns added together**, of different widths and periods, all going the
same way round, the first faster than the other two put together. The slowest
moment is **a quarter of the fastest** — a pair of sines measured a thousandth —
the widths **sum to one** so it cannot leave the range a pointer gives, and in
**ten minutes** it never returns to where it started.

**One speed, 0.6 of the range a second**, whether it is following the drift or a
flick. An easing steps a fraction of the gap each frame and so is fastest
exactly when the gap is biggest: a pointer thrown across the window threw the
scene with it. All a flick buys now is a longer journey.
*Proven by:* `idle-drift.spec.ts` (6 tests, including "never stops to turn
around", "wanders rather than going round the same circle" and "does not come
back to where it started inside a viewing") and `steady-gaze.spec.ts` (5,
including "cannot be thrown by a pointer crossing the window")

### R211 — Screenlight's screen changes, and not on a beat · met
A level held while something is read, a step when something else is opened, a
drift in between.

Steps **about two seconds apart and never twice the same**, each boundary pushed
either side of the beat by a draw on its own number, **under half a beat** so one
cannot overtake the next. Each change arrives over **a fixed third of a second**
rather than a share of the gap, so a short interval does not snap where a long
one eased. The same second always answers the same way.
*Proven by:* `screen-glow.spec.ts` (9 tests, including "does not change on a
metronome", "changes level rather than snapping to it", "answers the same for
the same second, every time" and "goes somewhere new rather than repeating a
short loop")

### R212 — Screenlight's light dims as well as brightens, at a measured tolerance · met
The paint the tablet lights is found once at load by how near it is to
**#DBDBDB** — the grey he picked — inside a soft pool at the bottom centre. It
is taken away before it is added: added light alone is a faint bloom on paint
that is already pale.

**The tolerance is measured, not guessed.** At 110 the key catches only the two
brightest planes of the face; at 145 the face and the collar; at 170 her
shoulder, the lit side of the coat, the near hand and the goose's head — and
still nothing of the blue shirt behind her.

**Screened, not added.** Measured in Chrome, screening runs the forehead
**130 to 208** and the cheek **80 to 194**; adding took both to 250 and held
them there.

**The light rides the girl's own cut**, not an average depth over the whole
mask, which reaches her face, her coat, the hand and the goose at four
different distances: Chrome measured her face travelling **43 px** across a
pointer sweep while the light travelled **20**.
*Proven by:* `screen-glow.spec.ts` "stays between the two levels it was given",
and the four measurements above, taken in Chrome against the built page

### R213 — A cast in Screenlight is a hue, never a dimming · met
Half the intervals are the plain white of a screen; the rest take one of five —
red, blue, yellow, green, violet — and the colour changes when the level does,
because it is the same event.

**Brightness and colour are two passes.** The cast is laid on with the blend
that takes the hue and saturation of what is drawn and the brightness of what is
under it, so **a cast cannot be a dimming by construction rather than by
arithmetic**, and the hues can be fully saturated. **Seven tenths** at its
strongest, so it is her face in a red light and not a red face: measured over
three minutes a cast swings her face **40 of red against blue**, where pale
casts levelled against the white managed nothing a screenshot could tell apart.
*Proven by:* `screen-glow.spec.ts` "is mostly not cast at all", "casts in
colours that can be told apart" and "arrives at a colour rather than snapping to
it", and the swing above measured in Chrome

### R214 — The tablet throws shafts, and the snow in them picks the light up · met
A fan of soft rays out of the screen into the falling snow, strongest when the
screen is, turning a few degrees over a minute. **Six lobes from a hand-written
table**, unevenly spaced and unevenly wide, with a floor subtracted so the gaps
stay open — evenly spaced rays of equal width are a sunburst. Built once at load
and thereafter only turned and faded.

**And it snows**, which is the one thing not in the painting: **180 flakes**,
half again as big and twice as solid as the first setting, which was weather you
had to be told about. A flake near the tablet is brighter, takes the colour of
the screen and carries a halo; everything further off falls as it did.
*Proven by:* `snowfall.spec.ts` (7 tests, including "counts arrivals in whole
flakes, so a fast frame is not a blizzard" and "gives the near flakes the size,
the weight and the speed together")

### R215 — Screenlight breaks into another state of its own canvas, and back · met
The canvas exists more than once — at dusk with the city and the geese, in
daylight without them — and the page holds both and changes over every few
seconds. **It does not dissolve:** horizontal strips, some still showing the old
picture, some shoved sideways, each with a ghost of itself a few pixels off,
**redrawn twelve times a second** rather than per frame.

**Seven states, not two:** the canvas at dusk, in daylight, a third made under
the new hand, the big figure corrupted, and three more of her — all of them his,
made in the atelier. The figures go between four and she between five.

**Two clocks**, at different periods and from different draws, so the landscape
and the girl are often in different states at once. **A layer with fewer states
than its clock wraps round its own**, which is how the sky stays at dusk through
an interval the figures spend being something else.

**The state walks rather than being drawn**, so inside a block it cannot repeat;
it may repeat across a block boundary, because never repeating anywhere means
remembering everywhere, and that memory has to give the same answer on every
machine.

**It is published broken, on purpose:** two and a half seconds behind and three
and a half for her, with a tear lasting nearly as long as the hold between them.
The quieter pair — nine seconds and thirteen, half a second of tearing — is
written beside it in the sketch, because it is the one to go back to.

**One extra picture buys the second state:** a single JPEG, its three figure
cuts taken by the masks the page already has, because her silhouette in one state
fits the cut from the other to **99.3%** of its area. The three that came later
carry their own silhouettes, fitting no better than nine parts in ten, each a
JPEG and a grey PNG — about a fifth of the bytes of a sprite with an alpha
channel.
*Proven by:* `glitch.spec.ts` (11 tests, including "almost never lands where it
already was", "holds a state for seconds, not frames", "tears around the change
and nowhere else", "redraws the strips on its own clock, not every frame" and
"can be given a number of its own so two do not change together") — a spec the
old single entry never cited

### R216 — The distance in Screenlight is soft, and his paint never is · met
**The focus never leaves her.** What travels is the depth of field: resting
shallow for **eleven seconds**, opening over **three and a half**, resting open
for **six**. A focus pull put the subject of the painting out of focus for seven
seconds at a time.

**It follows the depth map, not the cuts** — four cuts and four amounts of
softness is a cardboard theatre rather than a lens. The map is his, read off the
painting in the atelier: the sky goes, the field goes a little, the hand in front
of her does not go at all. **The farness is squared**, because linear put a haze
on her coat.

Each state's distance is blurred once at load, at half size, with everything
near cut out of it by that mask, so a frame costs one draw and only how much of
it shows changes. It does not move with the parallax: what is in it is what is
furthest away, and what moves most has been cut out of it.
*Proven by:* `focus-pull.spec.ts` (5 tests, including "spends most of its time
resting, not travelling", "rests shallow longer than it rests open" and "answers
the same second the same way, and goes back as well as forward") — a spec the
old single entry never cited

### R217 — The screen in Screenlight is in two eyes · met
A hard little centre in a soft halo, on the goose beside her and on the bird
behind it, brightening and taking the cast with the rest of the light. Each is
given the cut its eye is painted on — the goose moves with the girl, the bird
with the ground — or the highlight swims about inside the eye as the scene moves.
*Proven by:* nothing automated; two coordinates on two cuts, caught by the
Chrome check in [R171](#r171)

### R218 — Screenlight keeps the shape of its canvas, in 1.5 MB · met
A window of another shape loses some of the painting rather than stretching it,
and what it loses is the top: the sky and the skyline are what repeats, and the
face and the screen are what this is about. Drawn **five per cent over a cover
fit, with all five spent below the window** — a plain cover fit laid the painted
edge of the canvas along the bottom of the screen, where an edge seen end-on
reads as a crop.

**That holds only up to the canvas's own shape.** Past it the rule was being
applied where it does harm: a portrait canvas made to cover a landscape window
is enlarged until almost all of it is outside, so at 1600×900 the page was a
detail of her shoulder with no sky, no horizon and nothing of the composition.
A window **wider than the canvas** now shows the whole painting and leaves the
room over as black at the sides, measured at 408 px either side at 1600×900,
with the drawn shape within 0.2% of the canvas's own. A window taller than the
canvas is untouched: a phone is still filled edge to edge.

Short of the full height by **the ground's own travel**, which is under one per
cent. The landscape is drawn whole there and the window edge is no longer past
it, so the 4 px the ground moves would otherwise open and close a band of page
along the top; the inset is exactly that distance, so the band never closes and
never grows. **And the drawing is clipped to the canvas**, which costs nothing
on a tall window where the frame is already bigger than the screen: on a wide
one it keeps snow from falling down the black beside the painting and a torn
strip from being shoved out onto it.

**1.5 MB of assets** for a 3000×3180 original: the painting, the filled ground
and the other state at 1500 px as progressive JPEGs, and the three figures as
grey cuts of the same size, because a cut has an edge and half resolution would
show it. The ground's own cut is not shipped — it is an input to the fill.
*Proven by:* `published-sketches.test.mjs` "shows the whole painting, with
black at the sides" and "still fills a phone edge to edge" — the first fails
against the old fit with no black at either side. The weight is not checked by
anything: it is what is in `assets/images/canvases/`.

### R220 — A browser that refuses storage still shows the catalogue · met
Every write to the reader's own storage is wrapped so that a refusal costs the
convenience and not the page. On iOS Safari with "Block All Cookies", and in any
browser that has filled its quota, `setItem` throws.

This was true of the seven writes the site makes itself — the language choice,
the preferences, the brush, the admin token, the atelier graph, the photograph
sliders, the rights fields — and not of the eighth, which is the one that
matters most: Akita's `persistState` calls `setItem` bare inside a store
subscription, and it is what writes the whole catalogue, around 430 kB, on every
update. Such a reader got an unhandled error reported on every catalogue change
and nothing ever cached. The page worked throughout, because the catalogue draws
from memory, which is why it went unnoticed.

`persistState` is given a storage of the site's own that swallows the throw. A
reader who cannot be written to simply fetches the catalogue again next visit,
which is what a cache that cannot be written should do.

**And for a year that storage wrote nothing but the words `[object Object]`.**
Inside `persistState` the write is
`storage.setItem(key, isLocalStorage(storage) ? serialize(state) : state)`: a
custom storage is handed the state object itself and is expected to serialise
it. This one passed it straight to `window.localStorage`, which stringifies
whatever it is given. So the cache every visitor held was fifteen characters
long, and the next visit read it back, decided it was not an object and parsed
it — `Uncaught SyntaxError: "[object Object]" is not valid JSON`, on every page
of the site, with the catalogue re-fetched every visit. The wrapper was written
so that a browser refusing storage would not fill the console with errors, and
it filled everyone's console with a different one.

The wrapper serialises now, and a stored value that cannot be a state — one
that does not begin with `{` — is treated as no state at all, which is what
recovers the browsers that already hold the broken value without waiting for
anybody to clear their site data. Checked by its first character rather than by
parsing it twice: that string is the size of the catalogue.

**And what was filling the quota is no longer written there at all.** The
session held one base64 thumbnail per painting looked at — measured at 14 KB
each — appended and never pruned or matched, so browsing the catalogue put 2.3
MB or more into a store with about five. The size was the lesser problem: the
whole state is serialised and written on *every* update, so each new thumbnail
rewrote every thumbnail before it, synchronously, on the main thread. They are
kept in memory for the session and left out of storage, and the api now serves
`GET /nft-thumbnails/:tokenId` with a day's cache-control (its B2) so a second
visit is answered by the browser's own cache. The catalogue, which is the thing
worth keeping on disk, gets the space back.

The site's own seven writes each have a test that a refused write is not an
error; this eighth one does not, because it is three try/catch blocks in
`main.ts` and a test would be asserting that `try` works. Naming those other
specs here would hide this entry from the report of requirements nothing would
notice the loss of, which is the report it belongs in.
*Checked by:* nothing automatic — read `main.ts` and see that all three of
`getItem`, `setItem` and `clear` are wrapped.

### R228 — A prerendered page settles where it was drawn · met
The site writes 402 pages out as html so they are readable before any script
runs. A page that is then rearranged by the script gives away most of what that
buys, and it was being rearranged on every visit on every phone.

**The menu was decided in typescript.** Which of the two menus to draw — the
row of ten links or the hamburger — came from `BreakpointObserver`, and a build
has no window to observe: every one of the 402 files was written with the
desktop row, which wraps onto three rows at 393px. Hydration then swapped in
the hamburger and **the whole page jumped 80px upwards about 140ms after it
appeared**: toolbar 144px to 64px, `main` from y=168 to y=88. Both menus are in
the markup now and a media query at Material's own 600px picks one, so nothing
is decided after the page is on screen. With javascript off a phone is given
the link row instead of a hamburger it cannot open, through a `<noscript>`
block in `index.html`.

**The catalogue's columns were decided the same way**, by the same observer
through the same service: `mat-grid-list` lays itself out in javascript from a
column count, so the prerendered grid had three columns and a phone re-laid it
to two. It is a css grid of two columns, three above 600px, with the tiles
square as the grid list drew them. The strip under a painting is three across
and six above 600px, and the count of thumbnails is reckoned against six, which
comes out even at both widths. `ResponsiveService` had no other reader and is
gone.

Measured in Chrome at 393px, before and after: the landing page and the prose
pages went from 0.088 to **0**, the catalogue from 0.295 to 0, an artwork page
from 0.347 to 0.298. Google calls 0.1 good and 0.25 poor.

**What is left, and it is named rather than hidden:** an artwork page still
discards its own body and builds it again about 30ms in, because a signal that
depends on the catalogue reads empty for one frame and the `@if` blocks holding
the record, the essay and the strip all close and reopen. 0.298 of shift, all
of it below the fold. The two ways to close it are for the data to travel in
the page as it already does on `/artworks`, or for those blocks to keep their
prerendered html through `@defer (hydrate …)`; both are their own change.
*Proven by:* `e2e/page-cost.test.mjs`, which drives a real Chrome at 393px and
holds `/` and `/about` to 0.1 — and the catalogue and an artwork page to 0.23
and 0.33 as a ratchet, with the reason written beside the numbers

### R229 — Nothing is allowed to get quietly heavier · met
Three ceilings, all of them things no other check could see.

**What a page sends.** Measured per route at phone width in the same suite, so
an image that starts arriving at full size, or a font that stops being subset,
fails the deploy instead of being noticed by a reader on a train. The artwork
page's four megabytes are deliberate — it shows the original photograph,
unchanged, which is what the artist decided an artwork page is — and the
ceiling is there so a second full-size image cannot creep in beside it.

**What the bundle weighs.** The budget said 1mb warning and 3mb error against a
real 1.62mb, so it warned on every build and failed nothing, which is the same
as having no budget except noisier. It is 1.65mb and 1.7mb now: a ratchet, to
be raised deliberately when something is worth the weight.

**What a reader is made to download of pages they cannot open.** The router was
on `PreloadAllModules`, which after every page settles fetches the code for
every other route — including the atelier, the certificate tools, the
photograph editor and the pdf writer, eight guarded pages belonging to one
person. `/about`, a page of prose with no picture on it, pulled 2053kB of
javascript. `PublicPreloading` skips any route whose data says `noindex`, which
those eight already said, so there is no second list to keep.
*Proven by:* `e2e/page-cost.test.mjs` (the per-route ceilings), the `initial`
budget in `angular.json`, and
`src/app/shared/services/public-preloading.strategy.spec.ts`

### R230 — Every page has its breadcrumb at all · met
`buildBreadCrumb` read `route.snapshot.queryParamMap` on the deepest route in
the tree, where the snapshot can be undefined — the same possibility the branch
above it already guarded against. It threw in the component's constructor, so
the component never built: **no page had a breadcrumb, in any of the 402
prerendered files or in the browser.** With it went the year picker and the
sold/available filter, which live in the trail.

It had been failing in plain sight. Every build printed the same error 402
times, once per page, and exited 0 — which is the whole argument for reading
what a build says rather than only what it returns.

The trail is also no longer drawn for a frame on pages that hide it. The root
component read the router's snapshot to decide, and in the browser it is built
before the first navigation resolves, so the snapshot was empty and every page
answered "no" — a breadcrumb over prerendered html that has none, taken away
again 30ms later. The build writes its own answer into the page's transfer
state when its navigation ends, and the browser starts from that.
*Proven by:* `scripts/verify-render.mjs` runs over output built with no errors,
and the build log is checked for `ERROR`; the frame it no longer draws is held
by `/` and `/about` at 0.1 in `e2e/page-cost.test.mjs`

### R231 — The site can be walked without javascript · met
402 pages are written out as html so they can be read with no script running,
and until now **none of them could be left**. The top bar's six items were
`<button mat-button [routerLink]>`, which renders a `<button>` carrying no
href: nothing to follow, nothing to middle-click, nothing to copy, and nothing
at all for a reader with scripting off — the same fault the catalogue's tiles
were fixed for, in the bar above them. The four that go straight to a page are
anchors now, in both the toolbar and the drawer.

R228 put both menus in the markup and let css choose, which made this worse
before it made it better: the rule giving a scriptless reader the row of links
instead of a hamburger it cannot open was written as a `<noscript><style>`
block, and **the prerenderer escapes it into plain text** — `&lt;style&gt;` in
all 402 files — so a phone with javascript off got a dead hamburger and no
navigation whatsoever. Shipped, measured the same afternoon, fixed.

The choice is split between two stylesheets on purpose, and each half has to be
where it is. A component's styles are inlined into every prerendered page, so
they decide the javascript case at the first paint. The global stylesheet is
served through a `<noscript><link>` and loaded from script otherwise, so with
javascript on it arrives *after* the first paint — a rule there brings the 80px
jump straight back, which is what the measurement showed — and with javascript
off it is a plain blocking link, which is exactly the case it owns.

**And the catalogue is reachable too**, which it was not: in the bar it hangs
off a submenu, and a submenu is an overlay that needs a script to open, so a
reader without one could read any of the 402 pages and never arrive at the page
they all lead to. It is linked from the foot of every page, built through
`LanguageUrlService` so a Spanish reader is not dropped back into English —
with no script running there is nothing afterwards to put them back. What is
still behind a submenu is the three generative pieces.
*Proven by:* `e2e/without-javascript.test.mjs` ("the way out, with javascript
off"), which drives a real Chrome with scripting off at 320px and at 1440px and
reads the hrefs the bar actually offers, both widths over the same five pages
(the catalogue, About, CV, Texts and Contact)

### R232 — The essays are held to the same measure as the rest of the writing · met
R227 gave the site one measure and reached every page of prose on it except the
longest: the essay under a painting, on 192 artwork pages in two languages. It
had none at all. The block is given the painting’s own width so the text sits
exactly under the picture, and that width is `100vh` times the painting’s ratio
— a horizontal measure derived from the window’s **height**, so a taller window
made for a longer line.

Measured in Chrome before: **107 characters at 1440×900 and 116 at 1440×1300**,
with `max-width: none`. After: 70 at both. Justified text with automatic
hyphens, which is what this is, suffers most from a long line — it is where the
rivers open, and the stylesheet’s own comment already said “at this measure”
about a measure that nothing set.

Capped with `min()` rather than flatly, so the painting still governs whenever
the painting is narrower: on a phone the frame is the full width and nothing
changed, measured at 48 characters. Centred, so the column keeps the picture’s
middle.
*Proven by:* `max-width: min(var(--measure), 100%)` in
`artwork-critic.component.scss`, and the browser measurement above — 70
characters at two window heights where it was 107 and 116

### R233 — A message carries the language it was written in · met
The contact form and the enquiry about a painting both exist twice, prerendered,
in both languages — and the reply came back in English from either, because
nothing in the request said which half of the site it came from.

`MailService` adds it, not the forms: both go through that one method, so a
third form cannot be written that forgets. It reads `LanguageUrlService`, which
takes the language off the address, which is where the language lives on this
site.

It also sends an empty greeting for the enquiry about a painting. That form asks
for an email and a message and never a name, and composes `name` out of the
question so the artist's subject line is useful — and the reply had been reading
the first three words of it as the sender's name, thanking strangers by the
words "Price request Las".
*Proven by:* `mail.service.spec.ts` (5 tests: the language from an English and
a Spanish address, what the visitor typed arriving unchanged, and the enquiry
sending an empty greeting from both halves of the catalogue)

### R234 — A clip that will not load says so · met
The reels page fetches each waiting clip's bytes itself, because the route is
behind the guard and a `video` tag cannot send an `Authorization` header. A
refused request and one still in flight both leave the page without a url for
that clip, and it drew the same line for both: **"Fetching the clip…", for
ever**, which reads as a render that never finished rather than as a request
that was refused. The usual cause is a sign-in an hour old, which is a thing he
can act on the moment he is told.

`KeptService` had been recording the reason for every failure all along — the
atelier's shelf shows it, and this page never asked.
*Proven by:* `publish.component.spec.ts` "says why a clip did not load, rather
than fetching for ever" and "still says it is fetching while it is really
fetching"

### R235 — The site is set in a typeface, not in whatever the machine had · met
Archivo, served from `assets/fonts` as one variable file per subset, carrying
both of its axes: weight 100–900 and width 62–125%.

It was `Helvetica Neue, Helvetica, Arial, sans-serif`, which is not a typeface
but a list of guesses about the reader's machine — Helvetica on a Mac, Arial on
Windows, something else again on a phone. Three different sites depending on
who was looking, and none of them chosen.

**Self-hosted, and not a package.** A `fonts.googleapis.com` stylesheet sends
every visitor's address to a third party in order to draw a letter, which is
the same reason the icon font is served from here rather than linked. The two
files are 90 kB and 86 kB, and the second is downloaded only by a page that
sets a character outside the first — which Spanish never does.

**It survived the redesign that introduced it.** The wall-and-label world built
on top of it was reverted at the artist's word; the typeface, the four medium
translations that were missing from both dictionaries, the ground that is no
longer paper white, and the contrast of the site's second level of writing were
the four things he kept.
*Checked by:* `page-cost.test.mjs`, which weighs every route on a phone against
a ceiling and passed unchanged with the font added.

### R236 — The bar is the site's, not the component library's · met
Every word in the top bar and the phone's drawer is the site's ink, at label
size, uppercase and tracked — the same treatment `.catalog-heading` gives every
heading on the site. The sheets the bar's menus open are the same: ink on
`--surface`, with no tint of their own.

It was Material's: the labels in the theme's azure primary, the wash under a
hovered or focused one in the same colour, and the panel on the theme's tinted
surface. With the toolbar's lavender ground gone in 2.72.0, ten blue words were
the loudest thing left saying which library drew the page — and in the drawer
they were blue words on a sheet that therefore read as white however it was
painted, which is what the artist reported.

**Through Material's own tokens, not over the top of them.** A button's label
is a span inside it with its colour taken from
`--mat-button-text-label-text-color`, so `color` on the button changes nothing:
set that way the words stayed blue, measured, after the first attempt. The
state layer and the ripple are named for the same reason — the lavender pill on
the item the drawer opens focused is `--mat-button-text-state-layer-color`.
*Proven by:* `top-menu.component.scss`, which names each token and why; and the
drawer as rendered on a 393px phone, where every word is `#1f1f1f`

### R237 — The catalogue's filters have the row to themselves · met
On a phone the year and availability selects share whatever the chips leave of
the first line, about 110px each, rather than taking a line of their own.

They were given `flex: 1 1 100%`, which is a line of their own by definition: a
flex row wraps on an item's basis before it ever shrinks it, so two 187px boxes
asked for a row and got one, costing thirty-six pixels of the first screen. At
basis zero they never wrap and `flex-grow` hands them what is left.

**Two things were wrong underneath it.** The first filter carried
`margin-left: 0` to start the line, which inside `mat-chip-set`'s own −8px
meant it sat eight pixels to the left of every chip above it — the artist saw
it as the year select being out of line, and it was. And MDC caps the gap a
floating label sits in at `100% − 60px`, which on a 110px box leaves 51px for a
label needing 70: "Disponibilidad" was cut to "Disponib" with no ellipsis to
say so.
*Proven by:* the catalogue as rendered at 393px — the chips, both selects and
both labels on one line, the label measured as unclipped (`scrollWidth` equal
to `clientWidth`)

### R238 — A painting's page prints as a condition sheet · met
`@media print` leaves the painting whole, its label, the address the page lives
at, its record and the artist's text about it, and takes away everything that
goes somewhere or does something: the bar, the trail, the viewer's eight
buttons, the strip of other paintings, the footer. The ground goes white and
the ink black, the painting is capped at 13cm so the label keeps the sheet it
belongs on, and the label and the record are each asked not to break across a
page.

A gallery, a jury or a framer pressing Ctrl+P got a page and a half of
furniture around the one thing they wanted. There is a proper dossier behind
the PDF button for whoever finds it; this is for everybody else.

**The address is in the component's own stylesheet, not the global one.** With
javascript on, `styles.scss` arrives after the first paint, so a line hidden
there would be drawn, read and then removed — a url flashing under the caption
of every painting.
*Proven by:* the artwork page rendered in print media at A4, which carries the
painting, the title, the facts line and the address and no navigation

### R239 — Pieces from several paintings can be put on one ground · met
A **Compose** box in the atelier, beside every other box. It takes nothing in
and gives out a picture: press Arrange and the shelf opens beside a canvas —
press a cut to put it down, drag it to place it, the arrow keys to nudge
whichever is chosen, a slider for its size. `Done` hands the picture to the
box; `Keep on the shelf` also saves it as another kept piece.

The nights cut all 192 paintings into the separate things in them and the
shelf holds hundreds of transparent layers. Until this box the only thing that
could be done with one was look at it, or hand it to the atelier as the start
of a single piece of work.

**A box rather than a page, which is what it was.** `/compose` was its own
address for one release. As a box its output is an input: a composition can be
edited, filled behind or set moving, which was the whole of what a page could
not do. What it cannot be is a node that *composites* — the engine cannot see
the shelf and has no business signing in to the bucket, and placing a figure
by typing its coordinates is not placing it.

**So the arranging happens on the page and the picture travels with the
graph,** by the same route and in the same way as the painting itself: a
second file on the `POST /graph` form, optional, absent from every graph with
no such box in it. The arrangement rides back on the node as json, like the
brush's marks, so a graph is still one thing that can be saved and reloaded —
the png is not on the node, because a node is storage and this is three
megabytes.

**It belongs to no painting.** A composition came out of three of them, so
filing it under any one would be a lie about the other two — and a kept piece
is still not a page until a line is added to the sketch registry, which is the
rule that exists because this used to resolve for any unknown id.

**The arrangement is in the domain layer and the pixels are not.** Where a
piece lands, which one the pointer is on, and what order they are drawn in are
answerable without a canvas, and jsdom has none — so they are tested where they
can be.
*Proven by:* `composition.spec.ts` "picks the piece on top where two overlap",
"never draws a piece larger than its own pixels" and "lets a piece hang over
the edge but not leave"; `compose-overlay.component.spec.ts` "offers the cut
pieces and not the clips" and "opens on the ground it was closed on";
`node-canvas.component.spec.ts` "asks the page to open it, because the page
owns the shelf"; `atelier.component.spec.ts` "puts the arrangement on the node
and sends the picture with the run"; and the engine's
`test_composing.py` "test_the_arranged_picture_reaches_the_box" and
"test_a_compose_box_with_nothing_sent_fails_in_words"

### R240 — The catalogue can be narrowed to what has been shown or awarded · met
A third picker beside the year and availability: all, exhibited, awarded. It
narrows the grid to the paintings whose record carries a line of that kind, and
shows the choice as a chip in the row like the availability filter does, on the
reader's own device rather than in the address.

Two of the record's four kinds, not four. A sale is the picker beside it
already, and a painting in somebody's collection is the same fact told from the
other end.

**It needs no request and no new endpoint.** Every record is already written
into the build by `scripts/generate-record-fallback.mjs`, so a prerendered page
can be narrowed with javascript off; `ArtworkRecordService.refresh()` brings in
a line recorded since the last deploy, once per visit however many grids ask.

**Three boxes do not fit on a phone's first line.** Three abreast in what the
chips leave of a 393px screen is 74px each, and a 74px box has 50px for its
label once MDC's outline is paid for — which is how "Disponibilidad" was cut to
"Disponib" the first time (R237). So they wrap two to a line with the third
underneath at the same width, and the line the artist asked for is unchanged.
*Proven by:* `art-pieces-list.component.spec.ts` "shows only what has been
exhibited", "shows only what has been awarded" and "leaves the strip on an
artwork page alone"; `breadcrumb.component.spec.ts` "adds a chip when one is
picked, and takes it off again"

### R241 — A spec puts back every global it stubs · met
`ng test` runs with `isolate: false`, so all hundred and twenty spec files
share one jsdom. A global left stubbed is inherited by whichever file runs
next, and which file that is depends on how many workers the machine has — so
a stub left behind is a test that passes on one machine and fails on another.

**What failed the deploy, twice,** was the other half of the same rule:
`photo-prep.component.spec.ts` *assigned* `HTMLCanvasElement.prototype
.getContext` a fake context with four methods on it. `vi.restoreAllMocks()`
restores a spy and cannot restore an assignment, so every later file in that
worker drew on it — and a fake context is worse than none, because the code
that guards against `null` sails straight into it and dies on the first method
nobody thought to fake. `/compose` died on `clearRect`. Reproduced here only
once the worker count was held down to the runner's.

`compose.component.spec.ts` also stubbed `IntersectionObserver` in a
`beforeEach` and never restored it, the only spec that did not, and
`home.component.ts` branches on that very global being absent.

**Checked by reading the files rather than by discipline**, because discipline
is what failed: `spec-hygiene.spec.ts` walks `src` and fails on a spec that
stubs a global without restoring it, or that assigns to a prototype at all
instead of reaching for it with `vi.spyOn`. And `maxWorkers: 3` holds every
machine to the runner's worker count, so which files share a jsdom is the same
here as there.
*Proven by:* `spec-hygiene.spec.ts` "leaves no global stubbed for the file that
runs next" and "reaches for a prototype with vi.spyOn, which can be put back"

### R242 — The messages the form has taken can be read and thrown away · met
`/enquiries`, behind the same door as the rest of his pages: every message the
form has taken, newest first, with the sender, the address, a way to answer
and a delete. The delete asks first and there is no undo — Firestore deletes,
and the copy in his inbox is the only other one there has ever been.

**Nothing new is kept.** `saveContact` has written every message to Firestore
since the form existed, before either mail goes out — so a message the mailer
dropped is there even though it never reached an inbox. What was missing was
any way to look, and any way to remove one: the inbox is not a record, and six
months on "did I ever answer the gallery in Bilbao" is not a question
scrolling can answer.

**An empty list and a refused request are different answers.** A page whose
job is to show what arrived must not show the second as the first.

**Everything on it was typed by a stranger**, so all of it is text in a text
node. Urls were already stripped on the way in by the redaction every write to
Firestore goes through, which is why a link in a message is not there to
click.
*Proven by:* `enquiries.component.spec.ts` "tells an api that did not answer
apart from an empty list", "asks before it goes, because there is no undo",
"deletes it on the second press and takes it off the page" and "calls somebody
by their name and not by their subject line"; the guard itself is the backend's
B96

### R243 — The form says how long it was open · met
Both forms — the contact page and the quote dialog — record when they were
drawn and send the elapsed milliseconds with the message, so the api can drop
anything sent faster than a person can write. Measured in the browser rather
than worked out from a client timestamp against a server clock: a visitor
whose own clock is a day out would otherwise be refused for it.

The deciding is the api's, in B94. This half is one field and one subtraction,
and it is here rather than in the service because the service is a singleton
and "when the form appeared" is a different moment for each of them.
*Proven by:* the backend's B94, and `mail.service` carrying `took` through
`sendQuoteRequest` to `sendContactMessage` with the honeypot

### R244 — The cv wraps instead of cutting, on any screen · met
Every line of the career is a row of a css grid: the year in its own column,
the entry in the other, and both as tall as their contents need.

**It was built out of `mat-grid-list`**, which gives every row a fixed height
and hides whatever does not fit. On a phone that cut the end off any line long
enough to wrap — *El valle inquietante, Galería Zunino, Sevilla,* with the
country simply gone — the short biography lost "Madrid." off its first line,
and a two-line entry was drawn over the one beneath it. The two columns were
the only thing the grid list was wanted for, and a css grid gives those
without buying the fixed height.

The year is drawn once per year and its cell kept on the rows that repeat it,
so the second column starts in the same place on every line. Nothing is
clipped at 320px, 393px or 1280px, and the page scrolls sideways at none of
them.
*Proven by:* the cv rendered at 393px and 320px with no element whose
`scrollWidth` exceeds its `clientWidth`, and `document.scrollWidth` equal to
the viewport at both; `cv.component.spec.ts` "shows the career to anybody"

### R245 — The certificates waiting to be signed are on the page · met
The queue is at the top of `/certificates`: each one with the picture the
token will carry, its number, how long it has been waiting, the full sheet of
what it will say, and a way to throw it away. What is half-done comes before
the form for starting something new.

**Each row carries the whole technical sheet**, because signing is the last
moment anything can be corrected. It had the name, the number and the
photograph — enough to tell two certificates apart and not enough to check
either. Every trait the token will carry is listed, in the order the
collection already uses, so a sheet here reads like the certificates already
on the chain; the description is under it, in his own words; and a trait
nobody filled in says **not set** in the error colour rather than leaving a
gap, because an empty measurement that quietly vanished would read as a
certificate that never had one.

**There was a count and no list.** The form said "3 waiting to be written" and
linked to `/pendingmint` — which redirects to `/certificates`, the page it was
already on, so the only control that mentioned the queue did nothing when
pressed. The list had been a page of its own; when the two became one, it was
dropped and the link to it was not. `discard` survived on the form as a method
no template could reach.

**Each one can be signed from here, by his own wallet.** This paragraph used
to say the opposite — that nothing on the list offered to mint, because the
contract had no mint function — and it stayed that way after the certificates
contract arrived and the row grew a Mint button. The api encodes the call,
the wallet signs it, and the chain is asked whether it landed before anything
comes off the list; no key is held here or in the service.

There is no link to the painting's page on a row. This entry claimed one for
several releases; nothing rendered it. The row identifies a certificate by
its photograph and its number, and the sheet below says the rest.

An empty queue draws nothing at all, rather than a heading saying zero on the
page he works on most; an api that did not answer says so, because that is a
different thing from nothing waiting.
*Proven by:* `pending-certificates.component.spec.ts` (16 tests, including
that an empty queue draws nothing, that an api that did not answer says so,
that a discard asks first, that every trait is listed in the collection's own
order, and that a fact nobody filled in says so)

### R246 — The record's show picker reads in words · met
The headings in the exhibition selector go through the translate pipe. The cv
keeps a key per section — `cv.shows.title`, `cv.awards.title` — and the picker
bound it straight into `mat-optgroup`'s label, so the separators in the list
read as translation keys on both halves of the site.
*Proven by:* the record form rendered with its picker open, whose group labels
read "Solo shows" and "Artistic awards and residencies" rather than
`cv.shows.title`

### R247 — The trail is gone; the row is the catalogue's controls · met
The bar above the catalogue holds the three filters and the chips they make,
and nothing else. The house and "Paintings" are off it: the trail said what
the menu and the page's own heading already say, and on a phone it took the
first line — which pushed the third filter onto a row of its own and left the
block three rows tall, where it is now one.

**It is drawn on the catalogue and nowhere else.** Every other content page
sets `hideBreadcrumb`, because a filter for paintings on the contact page is a
control with nothing to narrow — which it had been on five pages since the
filters were put in the trail.

Three abreast at 393px is 116px a box and 88px of label once MDC's outline is
paid for, which fits "Disponibilidad" at 80 — the word this has now been
measured against three times. Below 360px a third of the row is 88px and
leaves 64, so there they go two to a line with the third under them.
*Proven by:* the catalogue rendered at 393px with all three filters on one
row and the longest label unclipped, and at 320px with two and one;
`e2e/small-phone.test.mjs` "puts two of them on one row and the third
underneath, all equal halves"

### R248 — A record line is written in a window · met
The form for adding a line — the kind, the show, who, the year, a note — opens
over the page instead of inside it. It was six fields appearing under the
record on the artwork page, so pressing Add pushed the painting, its essay and
the strip of nearby paintings down the screen, and on a phone put the form
below what was being looked at. A record is written while looking at the
painting.

It writes the whole record rather than appending, which is what the api takes,
and builds it from what the api last answered rather than from the drawn
lines: the resolved shape is a projection, and sending that back would rewrite
the entries already there.
*Proven by:* `record-line-dialog.component.spec.ts` (12 tests, including that
it sends a new line on top of the ones already there, that it asks only what
the kind needs, and that it has nowhere to type what a painting sold for); and
`artwork-record.component.spec.ts` "opens the form in a window, on this
painting"

### R249 — A painting can say what paid for it · met
A fifth kind of record line: **created with the support of** an institution —
a grant, a residency, a foundation. It names whoever gave the support and
nothing else, because nobody gives a grant anonymously and "created with
support" on its own says nothing. The name is chosen from the cv (R252).

**It is dated by the painting, so the form does not ask.** Support is true of
a painting before it is finished rather than something that happened to it
afterwards, so the year is the work's own: the page hands the painting's year
to the form, which states it instead of offering a box. A painting whose year
cannot be read puts the box back rather than storing a guess.

**The painting's year, which is not the institution's.** A residency in 2012
can pay for a painting finished in 2019, and the line reads 2019: the cv
entry gives the name and nothing else. The two years are free to differ and
nothing checks them against each other.

**And it comes from a prize or a scholarship, never from a show.** The cv
keeps the awards, residencies and scholarships in one section, which is the
only one this kind is offered. An exhibition is where a finished painting
went, so citing one as what funded it would be a line that is untrue — and a
gallery chosen while the kind was a sale is not written either, because the
check is on the entry and not on the picker.

**The education section is not offered, and that is his decision rather than
an oversight.** Beca LLP Erasmus is a scholarship and sits under Education, so
it was the one entry the rule left outside; asked in November 2026, he said it
does not count as having paid for a painting. Nothing to change — it is
recorded here so nobody reopens it as a bug.

**And it reads first, whatever year the rest of the record runs from.** Sorted
by year alone it would land among whatever else happened that year, which is
usually where the painting was first shown. Both halves sort it the same way,
because the api answers in order and the page sorts again before writing back
— a line is removed by its position, so a list drawn in one order and stored
in another takes away the wrong line.
*Proven by:* `record.spec.ts` "comes first, above everything that happened
afterwards", "comes first even above an earlier year" and "reads as a sentence
naming who gave it"; `record-line-dialog.component.spec.ts` "does not ask for
a year, because the painting is what dates it", "asks for the name and nothing
else", "will not save without the name of whoever gave it", "offers the prizes
and the scholarships, and no show", "will not write a show as what paid for
the painting", "sends the year of the painting with it" and "asks for the year
when the painting has none to give"; and
`artwork-record.service.spec.ts` in the backend, which asserts the same order
on the api's side

### R250 — A waiting certificate is written from the list, by his wallet · met
Each certificate on the queue has a Mint button. It connects his wallet, asks
the api for the call, hands it over to be signed, and then asks the chain
whether it landed — three steps, the same three every other call this site
makes to the contract.

**No key comes near either side.** The api decides what the certificate says
and encodes it; the wallet signs it; the server holds a minter key that the
contract will not obey for any of this. That path — `pending/:tokenId/
transaction` and `pending/:tokenId/written` — has been in the api the whole
time and lost its only caller when the page that held the queue was deleted.
What was rightly removed with that page was "Write them now", which asked the
*server* to mint with a key set nowhere.

**The chain takes it off the list, not the wallet.** A wallet answers with a
hash the moment it signs, which says the transaction was sent and nothing
about whether it was mined; one dropped on the strength of a hash that later
failed is a certificate nothing would ever write again. Sent-but-not-mined
stays on the list and says so.

**The price, the warning and the ceiling are beside the button**, because
this is where the decision is made: the same certificate is a few cents on a
quiet morning and several pounds on a busy afternoon. They had been on the
studio's Prepare button, which spends nothing. And the ceiling can be
overruled by the same button: over it, the one press wears the error colour,
is named for the action it insists on, asks the question in words and then
does it. One control for one decision — it had been a refusal, then a banner
repeating the price the page was already showing, then a second button to
find, which is the gate arguing with somebody who has read its argument.
What it owes him is the chance to stop, which the confirmation is. A press
rather than a raised ceiling, which would stay raised for every quiet
morning after, and nothing on this path touches the ceiling.
*Proven by:* `pending-certificates.component.spec.ts` "asks the api for the
call with the wallet that will hold it", "asks the chain whether it landed,
and then takes it off the list", "keeps one that was sent but not yet mined"
and "says what went wrong when the wallet refused, and keeps it";
`mint-gate.component.spec.ts` "insisting" (7 tests, including "is the same
button, wearing the warning", "mints on the one press, once the confirmation
is accepted", "does nothing at all when the confirmation is dismissed", "is
itself stopped when the gate is stopped for another reason" and "leaves the
limit where it was")

### R251 — The pages behind the door are the same site as the ones in front · met
The guarded pages wear the reader's vocabulary: the site's uppercase tracked
heading, ink on the page's own ground, hairline rules, and the plain button —
no cards, no tinted panels, no second idea of what a heading is.

What was found and changed, page by page:

- **The catalogue**, the page he opens most, had a 1.4rem sentence-case `h1`
  and a sticky white card with a rounded border holding its search and sort.
  Nothing on the reader's side of this site is a card, and the white one sat
  on the paper looking like a dialog that had lost its window. It is the
  page's own ground with a rule under it now, and the heading is
  `catalog-heading`.
- **Activity** said what was wrong in a pink panel and ticked every healthy
  row in green. The panel is a rule down the side and nothing behind it; the
  tick is ink. A page that exists to surface what is wrong should not spend
  its one loud colour on its least interesting fact — the red stays, because
  that is the thing to notice.
- **The certificates page** stated the price of gas four times: once in the
  queue's header, once on each waiting row, and once beside Prepare. It is
  the price of gas and not of a certificate, so it is the same figure
  everywhere: stated once above the rows, which keep the button and the way
  past it.
- **Prepare is not gated on the price**, because preparing spends nothing. It
  had been, from when that button carried on into signing.

- **The four remaining pages read as one room.** They were four columns —
  62rem, 60rem, 48rem and the site's own container — so every move between
  them shifted the text under the cursor. All four are the catalogue's.
- **Pieces and the atelier** headed themselves in sentence case at 1.1 and
  1.6rem, the two pages behind the door that did not wear the site's heading.
  Their section headings are `catalog-subheading` now, and their opening
  lines are the 0.85rem the others open at rather than 0.8 and 0.78.
- **The atelier's "engine is not answering" was a bordered rounded card**
  half a page tall — the last card behind the door, and the same markup is
  used for "which copy?", which is a question and not an alarm. A rule down
  the left for all three, red only on the one that is wrong.
- **Publish said what it was only when there was nothing to publish.** The
  page that posts to Instagram opened with no sentence at all; it has the
  one line the others have. Its clip was stretched by the row to whatever
  height the caption needed, so a 9:16 reel previewed in no shape a reel is,
  and its caption was edited at ninety-five characters a line and read at
  fifty-five. The one button on the site that is seen by anybody else is
  filled ink now, beside four outlined ones it used to be identical to.
- **One chip, in one place.** The catalogue's order buttons and the assets
  page's filter are `.catalog-chip` in the global stylesheet — filled when
  chosen, because an outline that only changes colour is a state nobody sees.
- **And then with a run going through it**, which is the rest of it again.
  *Make it move* was run on Carne (73) on 16 November 2026, two minutes on
  the card. The result section had no rule of its own, so "Ran in 1m 59s"
  arrived on the line below "…the brushwork drifts"; the heading uppercases,
  so the duration read "1M 59S", and a duration is not a word; the strip
  that says what the run is doing was the last bordered box on a page whose
  every other block is a rule down the side; Run was drawn exactly like
  Clear the canvas beside it, which is the button that throws the graph
  away; the same layer was listed twice, with two names and two Save
  buttons, because a flow can keep one output from two places; and the
  painting moving sat against the left edge of a panel as wide as the
  sentence above it.
- **The atelier was then looked at with the engine running**, which is the
  half of that page the first pass could not see. Two things were the
  browser's rather than this site's: the painting was chosen with a native
  file control, which Chrome draws in its own language — "Seleccionar
  archivo · Ningún archivo seleccionado" was the only Spanish on an English
  page — and is now a drawn button over the same input, which stays in the
  page for the keyboard. And every tile on both shelves stretched its one
  button across the full width of the picture above it, which with a single
  word in the middle of it reads as a field.

**And "Save for later" and "Prepare and sign" became one button.** They did
the same thing once the second stopped navigating to `/pendingmint` — a page
that redirects to the one it was on. Preparing is how a certificate gets onto
the queue, and the queue is at the top of the same page.
*Proven by:* the guarded pages rendered at 1280px and 393px — a dummy token
gets the shells past the guard, which decodes rather than verifies, the
guarded api is answered from the harness and the public reads are answered by
the real backend — showing one price per page, no tinted panel, no card, one
column and the site's own heading on each; and `mint-gate.component.spec.ts`
"can keep the button and leave the price to be said once elsewhere"

### R253 — The assets page opens on what has been cut · met
Two paintings of a hundred and ninety-two have parts, and the page listed all
hundred and ninety-two: eight thousand pixels of rows that cannot be opened
and say "—", with the two that can somewhere inside it. It opens on the ones
that have parts, and a chip beside it shows the whole catalogue.

**Both questions are still answered.** How much is left is the count in the
line above the list — "2 of 192 paintings have parts" — which is the whole of
that answer: there is nothing to do to a painting the night has not reached.
The catalogue in its own order is one press away for when the question is
which painting to cut next.
*Proven by:* `assets.component.spec.ts` "opens on the paintings that have
parts" and "shows the whole catalogue, which is the work left, when asked"

### R252 — An institution on a record is chosen from the cv, not typed · met
Wherever a record line names an institution — sold to, in the collection of,
created with the support of — it is picked from the cv rather than written
into a box. Its venue where the entry has one, because a show is *at* a
gallery; its title where it has not, which is how every foundation and
residency on this cv is written.

**A typed name arrived in one language.** The box stored English alone, so a
Spanish reader got the English spelling of a Spanish gallery — and nothing
stopped the same gallery being entered twice, differently. A cv entry carries
both languages, spelled once, and is already the list of every institution
this painter deals with.

**An institution that is not on the cv yet is one to add to the cv**, which
is a window away on the cv page. That is the one thing this cannot express
and the reason it is right: the cv is where the institutions live.

The private collector is untouched: it is a phrase rather than a proper noun,
which is why it is a choice and not something to pick or type.

**Which part of the cv is offered depends on the kind.** A sale or a
collection can name anybody on it — the gallery that sold the painting is on
the shows. What paid for the painting sees only the prizes and scholarships
(R249).
*Proven by:* `record-line-dialog.component.spec.ts` "names an institution
from the cv, in both languages at once", "names a foundation by its own
title, where the cv has no venue" and "does not carry a name onto a line that
cannot have one"

### R254 — A ready-made flow arrives with all of it on the canvas · met
Pressing one of the engine's flows lays its boxes out in columns, and the
widest of them is six columns across: about seventeen hundred pixels, against
a canvas that is eight hundred on a wide screen and two hundred on a phone.
So the one thing a flow is for — arriving correct — arrived with two thirds
of itself past the right edge, and nothing on the page said the background
could be dragged.

The canvas now zooms and pans to hold every box the moment a flow is dropped,
centred in whichever direction has room to spare. **It never magnifies**: one
small box blown up to fill the frame is not what fitting means. And the hint
under the canvas says the background drags and the wheel comes closer, which
is what anybody wants first once a flow has arrived zoomed out.
*Proven by:* `node-canvas.component.spec.ts` "zooms out until the last box is
inside the frame", "does not magnify a single box to fill the canvas" and
"leaves an empty canvas where it is"

### R255 — The door opens for his wallet, and for nothing else · met
Signing in needed Google, and Google refuses to sign anyone in from inside a
wallet app's own browser. Its popup opens there as a white screen that says
nothing and cannot be dismissed — so the studio was unreachable from the one
browser that can also sign a transaction, which is the browser the certificates
work wants. The door now also opens for a signature by his own wallet, which is
already the single address the certificates contract obeys.

He presses one button, the wallet asks him to sign one sentence, and he is in.
The sentence names this site, his address and the moment, and says of itself
that it authorises nothing on the chain and spends nothing — which is true: it
is `personal_sign`, not a transaction. The signed sentence is the bearer, sent
on every request exactly as a Google token was, and the api recovers the address
from it and compares it to the contract's own `owner()`. **Anyone else's wallet
signing the identical words recovers to their own address and is refused**,
including when the text names his. That is the backend's B15, and it is the
boundary; this layer only decides what the interface shows.

It lasts a week, because a wallet cannot renew silently the way Google's token
did — a signature needs a person, so the window is the session.

**Google is no longer a door, and the wallet is the only one.** It stood beside
the wallet for a year on the grounds that losing a wallet must not lose the
studio. What that cost, against a risk that never came: a second set of
credentials guarding one room, Google's script in the page, three of Google's
hosts in the site's content security policy, his email address committed in
`environment.ts`, a silent-renewal path with its own trap — `keepAlive` asked
Google for a token whenever it found no Google identity, and a wallet session
has none, so signing in with the wallet nearly summoned Google's prompt at
every start — and a door that could not open at all inside a wallet app's own
browser, which is where the certificates work happens. Removing it took 400
lines, a service, a config pair and four CSP entries with it, and `script-src`
now names no outside host at all.

**The night keeps its own credential, which was never a login.** The nightly
run holds no browser and no wallet and asks `gcloud` for an identity token. The
api still accepts that, and now *only* that: the site's own Google client id was
dropped from the accepted audiences, so a Google token minted in any browser by
any account is worth nothing here. That audience cannot be issued to a browser,
which is what makes the removal a boundary rather than a tidy-up.

**The door asks the api who signed, before it claims anything.** It used to
check only the sentence it had just written itself, declare him signed in, and
store the session over whatever was there — so a signature the api would refuse
looked exactly like success, and cost him a Google session that worked. He was
signed in to nothing and signed out of something. The half that reports success
was not the half that checks. It now sends the signature to `/auth/recovered`
and compares the address that comes back; if it is not his, or if the api
cannot be reached to say, nothing is stored, nothing is navigated to, and the
message says which address actually signed and that his session is untouched.

**The sentence is handed over as hex, which is the only form the wallet app
accepts.** `personal_sign` specifies hex. It went as plain text for two
versions, on a diagnosis of mine that the wallet app's in-app browser had been
signing the hex as literal text — and that was wrong in the way that matters:
handed the sentence as text, that browser refuses the request outright with
"Invalid message" and signs nothing at all. Some wallets take either form and
some take only the hex, so only the hex is sent.

What makes that safe is that **no guess about any particular wallet is
load-bearing**: the api recovers an address from the sentence and from the
hex-as-text and accepts whichever one is his (its B15), so a wallet that decodes
the hex and a wallet that signs it literally both get in. That tolerance is why
the plain-text detour cost nothing but time. `sign` had no test at all when it
first shipped, which is how the shape of the payload went unexamined twice; it
has one now, and it pins the hex as a written-out literal rather than by
encoding the sentence the same way the code does.
**A wallet session the api refuses is thrown away, and he is shown the door.**
The browser checks a wallet session by its address and its age and cannot check
its signature — only the api recovers an address — so a bearer with a wrong
signature looks perfectly alive in here. One did, for two days: he was told he
was signed in, the door forwarded him past itself on every visit because it
believed that, and every guarded request came back refused. The studio showed
him empty pages and offered him nothing to press, and the only way out was to
find Sign out in a menu. So the api's refusal is treated as the signature check
arriving late: a 403 from this api drops the wallet session and takes him to the
door to sign again. Only this api's refusals count, and only a wallet session is
dropped. That last clause used to matter because a Google token renewed itself
silently and discarding one would have thrown away a session about to repair
itself; there is now only one kind of session to drop.

*Proven by:* `refused-wallet.interceptor.spec.ts` (4 tests: "drops a refused
wallet session and shows him the door", "leaves anyone without a wallet session
where they are", "ignores a refusal from somewhere else", "ignores a failure
that is not a refusal"), `admin-auth.service.spec.ts` ("is thrown away when the
api refuses it", "has nothing to throw away when nobody is signed in"),
`door.component.spec.ts` (under "when the signature is not what it
looks like", "does not sign him in on a signature the api reads as somebody
else", "changes nothing when the api cannot be reached to check" and "accepts
the reading that is his"), `wallet.service.spec.ts` (under "signing in", "hands the wallet hex,
which is the only form it accepts" and "is the sentence, written as hex"), `wallet-session.spec.ts` (7 tests, including "writes the message the
api expects", which pins the text the api rebuilds), `door.component.spec.ts`
("offers the wallet and nothing else", "names the wallet it will not open for",
"sends the api the sentence it will rebuild") and `admin-auth.service.spec.ts`
("lets his wallet in, and that session is what gets sent", "refuses any other
wallet"). That no Google host survives in the policy is pinned by
`csp.test.mjs` ("allows no Google host anywhere in the policy", "names no host
but this one as a source of script"). The signature check itself is the
backend's B15.

### R256 — A control that cannot act says so, in the page · met
The studio is used from inside a wallet app's own browser, because that is
where the wallet door is. A WebView has only the JS dialogs its host app chose
to implement, and where they are missing `window.confirm` returns false
immediately. The studio asked with it in five places — minting over the gas
ceiling, forgetting a cut piece, forgetting that a painting went to a network,
freezing a certificate and destroying one — so **every one of those questions
was answered no before he could read it**. The press did nothing, said nothing,
and left no trace. It cost a day of looking for a broken Mint button that was
not broken.

Questions are now asked in the page, by the same `MatDialog` every other
question on the site already used, and `no-restricted-globals` refuses
`confirm`, `alert` and `prompt` in `src/` so none can come back. A dismissed
dialog, a closed one and an Escape all mean no, which is the right way round
for a question about spending money.

**The same silence had three other shapes on that page, and they are gone
too.** A Mint button in a queue row shows no price — it is the same figure on
every row and is stated once above them — and with no price yet the button is
hard disabled, so that row was a button that could not be pressed with nothing
anywhere explaining why; it now says it is waiting for the price, or that the
price could not be read. The form's **Prepare** button read `ready()` in one
place only, to grey itself out, with its reasons up the page inside the
corrector; it now names what it still needs. An empty queue drew nothing at
all, which is indistinguishable from a queue that failed to load and is how
somebody looking for Mint presses the only other button on the page; it now
says nothing is waiting. `prepare()` also sets `busy` before its first request
rather than after, so an honest press stops looking like a dead one.

What all four had in common is that the tests could not see them: every mint
test calls the handler directly, and every confirmation test stubbed
`window.confirm` — a stub of a thing that does not exist on the device is a
test that cannot fail.
*Proven by:* `mint-gate.component.spec.ts` (under "a button with no price
beside it": "says it is still waiting for the price", "says so when the price
could not be read at all", "says nothing extra once the price is known"; and
under "insisting", "mints on the one press, once the confirmation is accepted"
and "does nothing at all when the confirmation is dismissed", both now against
the in-page dialog), `pending-certificates.component.spec.ts` ("says the queue
is empty rather than drawing nothing"), `mint-form.component.spec.ts` ("says
what it is still waiting for"), `certificate-panel.component.spec.ts` ("does
nothing when the freeze confirmation is dismissed", "does nothing when the
destroy confirmation is dismissed"), `catalogue-admin.component.spec.ts`
("forgets the network it was asked about", "does nothing when the confirmation
is dismissed"), and `eslint.config.js`, which fails the build on a native
dialog anywhere in the app.

### R257 — A minted certificate becomes the frontal view, and leaves the queue · met
Two things were wrong the first time a certificate was written from the studio
by wallet, both of them about a mint that had entirely succeeded.

**The newly minted photograph became the frontal view, not the old one.** The
frontal view of a painting is the newest of its frontal-view pieces, decided by
a version trait — and a version is written only when a photograph knowingly
replaces another, so **one certificate of a hundred and ninety-three carries
one**. With no version on either rival, `parseInt(undefined) || 0` made the
comparison `0 > 0`, which is false, so `reduce` kept whichever piece the api
happened to list first: the lower token number, which is the older photograph.
The catalogue showed the old picture and labelled the new one a work in
progress — the exact reverse of what a replacement means. A tie is now broken by
the token number, because a certificate written later has a higher one. It needs
nothing written to the chain, gives the same answer whatever order the api sends,
and a real version still outranks it, because that is the artist saying which
photograph replaced which.

**Nothing should have had two rival frontal views in the first place.** Before
preparing a frontal view the studio asks the api whether the painting already
has one, and a yes becomes a question and a version. A question that *could not
be asked* was treated as a no, so the mint went ahead and wrote a second
unversioned rival — on chain, for good — which is the one thing every other
rule here exists to prevent, reached by the one path that skipped the question.
Two paintings are in that state: "Jardín triturado" (84 and 204) and "Secuestro
en la rave" (147 and 152). It now prepares nothing and says why. Stopping costs
him a minute; the alternative costs a certificate that cannot be unwritten.

**A certificate that reached the chain comes off the list.** The chain was asked
exactly once, in the instant after the wallet handed back a hash — before any
block containing it could exist — so a mint that worked perfectly answered "not
yet", the certificate stayed on the queue, and the only way to learn it had
landed was to come back later and reload. It is now asked for a little over a
minute, which is several blocks, and a refused ask is not read as the chain
saying no. Giving up still leaves it on the list, which is the honest place for
something sent and not seen. The sentence saying it landed also moved out of the
list's own branch: minting the last certificate emptied the list, which hid the
one message that press most deserved.
*Proven by:* `artwork.spec.ts` (under "two frontal views and no version on
either": "takes the one written later, which is the higher token number",
"gives the same answer whichever order they arrive in", "still lets a version
win over a higher token number"), `mint-form.component.spec.ts` ("prepares
nothing at all when the api cannot answer", which asserted the opposite until
this release), and `pending-certificates.component.spec.ts` ("keeps asking the
chain for a minute before giving up", "survives an api that refuses one of the
asks", "keeps one that was sent but not yet mined").

### R258 — The end-to-end suite does not touch the live api · met
It did, on every run, and got nothing back. The api allows one origin —
`https://juanmamoreno.com` — so a page served from `127.0.0.1` had each of its
answers discarded by the browser for want of a CORS header. The requests
travelled: they reached Cloud Run, were answered, were billed, and were thrown
away unread, dozens per page, on every push. One run put 68 requests a second
through a paid api for nothing.

**It is also what failed a deploy.** `page.goto` waits for `load`, and `load`
waits for requests that were always going to be discarded, so a cold container
on a slow afternoon became a thirty-second timeout on a page that renders
perfectly — and the same test passed three seconds later on the next run. A
gate that fails for reasons the change did not cause is a gate everyone learns
to ignore.

The answers are now served from `e2e/fixtures/api`, recorded by
`node e2e/record-api.mjs` **from outside a browser**, where that origin rule
does not apply at all — recording through a browser was the first attempt and
found nothing, for the same reason the suites found nothing. Both hosts the app
will try are intercepted, the name and the Cloud Run url behind it, so a failure
cannot quietly fall through to production. Interception is installed by wrapping
the browser rather than inside `openPage`, because four of the suites make their
own pages and would have stayed live.

**Only free reads are recorded.** The list is written out by hand rather than
discovered by crawling, because `/vision/search/:id` re-runs a reverse image
search when read: a crawl would have found it and billed it, and so would anyone
later keeping the suite green by recording whatever it asked for. Anything
unrecorded is answered with an empty envelope, which is what the page already
had.

**Three things came out of it that were not the point.** The suites render the
real catalogue for the first time — cutting the api off without the recording
left the app on the smaller dataset bundled into the bundle, and one navigation
test could no longer reach every painting, which is how the missing half was
found. The page-weight ceilings were measuring a page with its catalogue
missing, because a discarded answer raises no `response` event and so never
entered the sums: `/artwork/66` weighs 6850kB and was gated at 5000, meaning a
reader on the real site downloaded more than this ever counted. And the figures
are now identical to the byte between runs, where before a cold container
changed them.

The shift ceilings are unchanged. On its own with the answers warm `/artworks`
measures zero, which looked like its known fault having been an artifact all
along; in the whole suite it measures 0.221, the footer dropping 365px as the
catalogue lands. The fault is real and intermittent, two runs of one file is not
a measurement, and it stays a ratchet.
*Proven by:* `api-from-disk.test.mjs` (3 tests: "answers the calls the catalogue
makes, rather than sending them", "answers them on a page the harness did not
open" — which counts interceptions, since an answer served from disk is a real
response and counting responses would prove nothing about where it came from —
and "serves the whole recorded catalogue, not the bundled subset"), and
`page-cost.test.mjs`, whose figures are deterministic only because of this.

### R259 — Every page carries a content security policy · met
A policy is the list a page hands the browser of where code and content may
come from; everything else is refused rather than warned about. The site had
none, so a browser would have run any script that ended up in the page.

The honest statement of what this is worth: the site's only api-fed
`[innerHTML]` is `artwork-critic.component.html`, and Angular's sanitiser
already strips scripts from it. This is a second lock on a door that has one.
What is behind the door is the admin bearer in `localStorage` — read it and you
have a wallet-verified session — which is worth two locks.

**It is a meta tag, because GitHub Pages serves files and sets no headers.**
There is no server in front of `gh-pages` to add one. The one real cost is
`frame-ancestors`, which browsers ignore in a meta tag, so the site cannot
refuse to be framed from here; the api can and does. `Content-Security-Policy-
Report-Only` is also header-only, which is why this went straight to enforcing
and the measurement happens in the gate below instead.

**The hashes are counted out of the build, not written down.** Angular emits
five inline scripts per page and one of them names the events that page
replays, so it differs between pages: ten distinct scripts across four hundred
and four pages. The first estimate was that four hundred pages meant four
hundred hashes, which is why this is counted and not reasoned about. Hashes and
not `'unsafe-inline'` — a `script-src` with `'unsafe-inline'` passes a scanner
and stops nothing, which is worse than having no policy.

**The atelier's harness had to stop being `srcdoc`.** A `srcdoc` document has
no url of its own, so it inherits the policy of the page holding it, and the
two intersect: the site allows named inline scripts, the frame allows any, and
together they allow none. The piece would have drawn nothing and said nothing,
because the refusal belongs to the frame. It is `assets/piece-harness.html`
now, fetched over https, carrying its own policy alone — still sandboxed to an
opaque origin, still fed its code by `postMessage`.

**Writing the policy over that harness was the first thing this did wrong.**
The writer walked every `.html` in the build, so it replaced the harness's
`default-src 'none'` with the site's, which allows the api: a generated piece
could have called the backend. It also hashed the harness's own script into the
site's policy. The hash count going from ten to eleven is the only thing that
said so, and the writer now takes `index.html` and `404.html` and nothing else.

**`script-src` now names no outside host at all.** Google's sign-in client was
the one exception — and a script from another host runs with every privilege
the page has, which makes this the strongest single sentence in the policy.
Removing the Google door (R16) removed it, along with Google's `/gsi/` entries
in `style-src`, `connect-src` and `frame-src` and `*.googleusercontent.com` in
`img-src`: five hosts gone from the allowlist, four directives narrowed.

*Proven by:* `scripts/write-csp.mjs`, run by `postbuild` before `write-404.mjs`
so the file answering the four client-rendered routes inherits the policy; and
`csp.test.mjs` (17 tests), which drives the real Chrome over eleven pages —
including `/door`, `/pieces`, which arrives as the generated 404 page, and
`/atelier` — and fails on any refusal, naming the directive and
the missing hash. "names no host but this one as a source of script" and
"allows no Google host anywhere in the policy" pin the narrowing above, a
removal that a policy would otherwise record nowhere. Its "leaves the sandbox harness its own, stricter policy" and
"still runs a piece in the sandbox, loaded as a file under the policy" are the
two that would have caught the mistake above. The suite was mutation-tested by
removing one hash from the built policy, which failed it.

**Not covered: the wallet.** Connecting one opens a popup at Coinbase and needs
a wallet to answer it, so `keys.coinbase.com`, `cca-lite.coinbase.com` and the
walletlink relay are in the policy on the strength of Coinbase's documentation
and are proved by him signing in once.

### R260 — Everything the site is made of has a copy on his own disk · met
The paintings' permanence never depended on Google. The certificates are on
Ethereum carrying their own metadata, and the web-sized copies are on Arweave:
both outlive any bill and any company. Everything else did depend on it. The
essays, the career, what is sold, what has been posted, the record of each
painting and the eight gigabytes the nights have cut existed in exactly one
Google project behind exactly one account.

`scripts/backup/backup.mjs` copies all three halves to a folder beside the
repositories — seventeen Firestore collections as one readable json file each,
every certificate's own metadata as the contract serves it, and every bucket
mirrored down. It signs in as nobody: the credential is his own gcloud
sign-in, read at the moment it is needed, so there is no key here to leak and
this runs on his laptop and nowhere else.

**The format is not invented.** `juanmamoreno-archive/firestore-2026-09-10/`
already held one dump per collection, documents as an array with timestamps as
`{ _seconds, _nanoseconds }`, and matching it is worth more than improving on
it: both dumps are then read by the same eye and the same program, and the
older one does not quietly become a different kind of thing.

**Three things are left out, each recorded with its reason.** `instagram-token`
is a live credential, and a backup of it is a credential on a disk with no
password on it — it is also the one thing here that a copy could not restore,
since a token expires. The two build buckets are leftovers the next push
replaces. A gap with no reason beside it reads as an oversight, and the next
person to look is him, in two years.

**Nothing in it ever deletes.** The bucket copy is an additive rsync with no
`--delete-unmatched-destination-objects`, which is what would make it a mirror.
A mirror is the wrong thing: if a bucket were ever emptied — a mistake, a
billing lapse, somebody who should not have the keys — the next run would
faithfully empty the copy too, and the backup would destroy itself at the exact
moment it was needed. A restore is additive for the same reason, in the other
direction.
**The restore was wrong, and only the real archive said so.** The first draft
stripped `id` inside `typedFields`, which runs recursively — so every nested map
with an `id` key lost it. 198 of the 2201 documents have one, because each
`posts` record holds the id Instagram answered with at `response.id`, and a
restore would have put the collection back with the network's own reference to
every post missing. Every synthetic test passed. What found it was running the
conversion over all 2201 archived documents and comparing each whole, which is
now how the restore is believed at all: `id` is dropped by `typedDocument`, at
the top level and nowhere deeper.
*Proven by:* `backup.test.mjs` (12 tests) over `scripts/backup/shape.mjs`,
which holds everything with a decision in it — neither program can be run in a
test, since both need a network and a signed-in gcloud. "an empty array arrives
with no values at all and must stay an array" is the one that would otherwise
have emptied every empty list in the archive silently; "a timestamp matches the
dump already on disk, to the nanosecond" pins the format above; "a document
survives the round trip back to the api" and "a nested id is a field and is
kept, unlike the document's own" are what make the restore believable, the
second being the bug above; and "a refresh of one part leaves the others at the
date they were taken" is the manifest's whole honesty.

### R261 — A guarded page says whether that copy is still a copy of anything · met
A backup nobody checks is a belief, not a backup. `/backups` reads the
archive's manifest, lists every collection, the chain and every bucket with
when it was taken and how much of it there is, and re-hashes every file against
what was written down. Three thresholds rather than one, because these do not
change at one speed: eight days for the collections — the same figure the
backend's activity page uses, so the two never disagree about late — thirty for
the chain, ninety for the buckets, whose paintings do not change once they are
in. Nagging weekly about nine gigabytes is how a board teaches somebody to stop
reading it.

**It reads the folder; it is never given it.** The archive is ten gigabytes on
a laptop, so he points the browser at it through the file system access api and
nothing is uploaded, nothing cached, and no handle kept. Like the atelier, this
makes it a front end for something on his machine: it works there and is simply
empty anywhere else, and says which it is rather than looking broken.

**Nothing on it restores anything, and that is the design.** A restore is a
command, and the page's job is to hand it over with the folder already in it —
printed without `--yes`, so pasted as it stands it says what it would write and
stops. Two reasons, neither squeamishness: putting nine gigabytes back is
`gcloud storage rsync` and never a browser, and a button that overwrote a
Firestore collection would be the most dangerous thing on the site, reachable
with the same seven-day signature the kill switch (B15) exists to revoke. The
thing used twice in a lifetime should be the thing that is typed.
*Proven by:* `backups.component.spec.ts` (8 tests). "does not let a fresh part
backdate one it never touched" is the lie the page could most easily tell, and
the one `--only firestore` would produce every time it was run; "tells a file it
could not check from a file that failed" keeps the hash column worth having;
"restores nothing: the commands are text, and the chain has none at all"
asserts there is no restore button and that no printed command arrives carrying
`--yes`; and "says so, rather than offering a button, in a browser that cannot
look" is the Safari and Firefox answer.

### R262 — A painting minted or corrected shows in the lists at once · met
The browser keeps the catalogue for a week before it would fetch it again, so a
painting written or corrected a minute ago was invisible in every list until
then — the one moment the artist is looking for it. The backend already rereads
the chain when a mint lands (`confirmWritten`) and when a correction settles
(`settleAfterChange`); this brings the browser's copy level the instant those
return, by refetching the snapshot into the store the lists read. It is
best-effort and browser-only: a refetch that fails leaves the list as it was,
which is the behaviour it replaces, and the night's work would right it anyway.
*Proven by:* `catalogue-refresh.spec.ts` (2 tests: it writes the fresh snapshot
into the store and marks it fresh; an empty refetch leaves the stored catalogue
alone). `certificate-panel.component.spec.ts` asserts a correction asks for the
refresh, and `pending-certificates.component.spec.ts` asserts a landed mint does.

### R264 — A chat with the local models, private to this machine · met
At `/code`, behind the admin guard and noindex like his other private pages, a
chat with the models Ollama runs on his own machine. The browser talks straight
to `127.0.0.1`, so nothing typed into it reaches the backend or any log and
nothing leaves the machine; the reply streams in token by token. Like the
atelier it is a front end for a program on this computer and is simply empty —
saying so — anywhere Ollama is not running. The request carries
`targetAddressSpace: 'loopback'`, which Chrome requires before a public page may
reach this machine at all, and the site's content security policy lists the
loopback origin, without which the browser refuses the fetch on the live site
though not in dev, which has no policy.
*Proven by:* `csp.test.mjs` ("lets the admin pages reach the local programs on
loopback"). `ollama.service.spec.ts` (4 tests: it lists the models it has,
sorted, and is reachable; it is unreachable when Ollama does not answer; it
streams the reply token by token, joining a token split across chunks; it throws
with the status when Ollama refuses the chat). `chat.component.spec.ts` asserts
it starts on the coder model, sends the message and streams the reply into one
answer turn, and shows the not-running panel when Ollama is unreachable. The
route is proven guarded and kept out of the prerender by
`app-routing.module.spec.ts` ("disallows every guarded address, in both
languages"; "keeps every redirect out of the prerender").

### R265 — /code can put repository files in front of the model · met
With the local code engine running, the Repo panel on `/code` lists the files of
the repository the engine is pointed at (via `git ls-files`, so ignored files
never appear), and the ones he ticks have their current contents read fresh and
prepended to the message the model is asked — so the coder answers about his
actual code. The engine is read-only and loopback-only; a path that would escape
the repository is refused, and nothing read leaves the machine. Attaching code is
optional: without the engine the chat still works, and the panel just says how to
start it.
*Proven by:* `code-engine.service.spec.ts` ("reads the repository name and its
files when the engine answers"; "reads one file as text"; "is unreachable when
the engine does not answer"). `chat.component.spec.ts` ("attaches a ticked
file’s contents to the message the model is asked"; "shows how to start the code
engine when it is not running"). The engine's own containment is proved by
`code-engine/engine.test.mjs` ("within keeps a requested path inside the repo";
"the server serves health, reads a file, and refuses one that escapes").

### R266 — The landing page paints its painting on a cold load, not after the catalogue · met
The home hero used to appear only once the browser had fetched the whole
catalogue: the build left the `<img>` out — its image loader is a no-op with no
browser to decode in — so a cold mobile load discovered the painting late and
the Largest Contentful Paint waited on the ~521kB snapshot. Now the build
carries the one featured painting into the page through the transfer state (a
kilobyte, not the whole catalogue) and renders the hero `<img>` into the
prerendered html with `fetchpriority="high"`, so the browser knows the painting
and starts the image on parse, and keeps that prerendered image through
hydration rather than tearing it down for an empty catalogue. The snapshot is
also fetched once per load, not twice — the page and the title strategy now
share one in-flight request — and the head preconnects to the backend and
Arweave, the two origins the first paint waits on.
*Proven by:* `home.component.spec.ts` ("shows the painting carried from the build
while the catalogue is empty"; "writes the featured painting into the page during
the build"). `catalogue-refresh.spec.ts` ("shares one snapshot request between
concurrent subscribers"). The preconnect hints are in `src/index.html`.

### R267 — /code tells the model it is working on this project · met
The chat at `/code` no longer answers as a general assistant giving generic
framework tutorials. Every request is sent with a system prompt that frames the
model as a coding assistant working on this codebase — the site, its backend and
its local tools — and, when the code engine is running, the whole of `CLAUDE.md`
and the repository's entire file list after it, so it knows the project's
conventions and where every file lives (shown as "knows this project" in the repo
bar). The context window asked of Ollama is raised from its 2048-token default to
16384, so the guide (~3k tokens), the file tree (~9k) and the conversation fit at
once — near the 8 GB card's ceiling, and the first thing to trim if generation slows.
*Proven by:* `chat.component.spec.ts` ("tells the model it is working on this
project, and hands it the guide and the file list"; "still frames the model with
the engine down, on the role alone").

### R268 — /code applies a model's change, but only on his click · met
The `/code` page does not just describe a change — it applies it. When the model
returns a file as a fenced block tagged with its path, the page parses each such
block, diffs it against the file as it is now, and shows the diff under a
"Proposed changes" panel. Nothing is written until he clicks Apply on a file,
which `POST`s it to the code engine's `/write` endpoint (loopback-only,
root-confined, a new folder made as needed, the same 512 KB ceiling as a read).
A plain ` ```ts ` fence is left as prose, not mistaken for a write; a file too
long to diff still writes whole.
*Proven by:* `code-engine/engine.test.mjs` ("the server writes an approved file,
into a new folder, and refuses one that escapes"); `review.spec.ts` (parsing and
the line diff); `chat.component.spec.ts` ("turns a path-tagged reply into a
proposal, and writes it only on apply").

### R280 — The code engine can run an agent over the repo, safely · met
Beyond reading and writing one file at a time, the code engine's `POST /agent`
runs a loop against the local coder model: it lists files, reads them, runs an
allowed command, and proposes changes, until it is done, then answers with the
steps it took, its summary, and its proposals as `{ path, content }`. Two limits
make it safe to reach from a browser over loopback: it **never writes** — a
change is a proposal that `/write` applies only on his approval — and it **never
runs free-form shell**, only a fixed menu by name (`test`, `lint`, `build`, `git
status`, `git diff`), so "run the tests" can never become "run anything". The
loop stops at a step limit rather than looping for ever, asks Ollama for the
same 16384-token context window as the chat page (its 2048 default is too small
to hold a file read back each step, so the model would lose the task), and the
model call is
injected so it is tested without a running model. `POST /agent` streams the loop
as newline-delimited JSON — one step per tool call as it happens, then a closing
summary and proposals — so a run that takes minutes shows progress rather than a
bare wait. The `/code` page drives it through an **Agent** toggle: with it on, a
typed message becomes the loop's task, each step is appended to the answer as it
arrives (`· read …`, `· ran test`), and the files it proposes land in the same
review panel, written only on his click.
*Proven by:* `code-engine/engine.test.mjs` ("runAllowed runs a command from the
menu and refuses anything else"; "the agent loops over tools, proposes a write
without applying it, and stops"; "the agent stops at the step limit rather than
looping for ever"; "ollamaChat asks for a context window big enough to hold the
loop"); `code-engine.service.spec.ts` ("streams each agent step and returns the
closing summary and proposals"); `chat.component.spec.ts` ("in agent mode runs
the engine loop and shows its proposals, not a chat").

### R269 — A text can set the artist's own paintings into its body as illustrations · met
In a text's body, a paragraph that is nothing but `[[n]]` is an illustration of
painting n: the page resolves the catalogue number to the painting and renders it
inline, as a captioned figure linking to the painting's page. The marker is
language-independent — the image and caption come from the catalogue — so it is
identical in both languages and kept exactly through translation (see backend
B99). A number that names no painting is left out rather than shown broken, and a
`[[n]]` can never be mistaken for the footnote marker `[n]`.
*Proven by:* `footnotes.spec.ts` ("reads a paragraph of just [[n]] as an
illustration of that painting"; "keeps an illustration between its paragraphs,
and never as a footnote"); `text.component.spec.ts` ("sets a painting into the
body as a captioned figure linking to it"; "leaves out an illustration whose
number names no painting").

### R270 — A footnote can carry a link the reader opens in a new tab · met
Each footnote in a text may have a link as well as its text. The authoring form
takes a url per note, tidies it on save — a bare host like `example.com` is given
`https://` so it opens as a site, not a path under `/texts` — and drops an empty
one. The rendered footnote, when it has a link, is an anchor that opens in a new
tab (`target="_blank"`, `rel="noopener noreferrer"`); without one it is plain
text. The link is the same in both languages (see backend B99). A footnote stored
before links existed — a bare string — still reads as a note with no link.
*Proven by:* `text-form.component.spec.ts` ("creates a new text with the trimmed
draft, dropped empties and a tidied link"); `text.component.spec.ts` ("makes a
footnote with a link open in a new tab").

### R271 — A footnote number links to its note on the page, not the site root · met
Clicking a footnote marker scrolls down to the note. The link carries the page's
own path and the fragment, built through `LanguageUrlService` — `/es/texts/slug#fn-1`,
not a bare `#fn-1`, which `<base href="/">` resolves against the site root and so
sent the reader to the home page instead. It works with no script: it is a plain
anchor to the same page.
*Proven by:* `text.component.spec.ts` ("links a [n] marker down to its footnote by
the page’s own path, not a bare #").

### R272 — A text body can carry section headings · met
A paragraph that opens with `## ` is a section heading, set in the same style as
the headings on the CV and statement pages (`.catalog-heading`). The `##` marker
is kept exactly through translation while the heading text is translated (see
backend B99); a `##` that is not alone on its line stays prose. The authoring
form's hint says how to write one.
*Proven by:* `footnotes.spec.ts` ("reads a line that opens with ## as a section
heading"); `text.component.spec.ts` ("renders a ## line as a section heading").

### R273 — A text page offers the next, the previous and the way back · met
At the foot of each text are the controls a painting's page has: the previous
text on the left, the list in the middle, the next on the right — in the list's
own order, so moving through the texts matches reading down the list. A text at
an end of the list shows no arrow past it. They are plain links, so they work
with no script.
*Proven by:* `text.component.spec.ts` ("offers the next text and the way back at
the foot").

### R274 — The texts list shows the opening of each text · met
Each entry in `/texts` shows its title and, beneath, the opening of the text as a
preview — the body with every heading, illustration and footnote marker stripped.
It stops at the first natural break rather than running one block into the next: a
line break within the window ends it there (so a heading does not run inline into
the paragraph below), else the last whole sentence that fits, else a hard cut with
an ellipsis. The whole entry links to the text.
*Proven by:* `text.entity.spec.ts` (`previewExcerpt` — "stops at the first line
break so a heading does not run into the body"; "cuts at the last full stop that
fits when there is no early break"; "hard-cuts with an ellipsis when there is no
break and no full stop"); `texts.component.spec.ts` ("lists one entry per text,
with a title and a preview, each linking to its page").

### R275 — The reading column and page width are the same across the frontend · met
Text, CV and statement pages share the standard container and the one reading
measure, so prose holds the same proportion everywhere rather than each page
choosing its own. The text page's old `40rem` cap is gone — it sits in the 970px
container like the others — and the measure was widened at the artist's request
from a narrow 55ch to 68ch, wider on a laptop while short of the full container.
*Proven by:* the `--measure` token and the shared `.container` in `styles.scss`,
and the text page carrying no width of its own.

### R276 — The dossier draws only characters its font can hold · met
The dossier is built with jsPDF's standard Helvetica, which is WinAnsi (Latin-1
plus cp1252) — all of Spanish, but not every character the artist might type. A
character outside it does not merely draw wrong; it breaks the whole line's
metrics, so the line stretches letter by letter and overflows the column. Every
string is folded to what the font can hold before it is measured and drawn:
Latin-1 and the cp1252 punctuation kept exactly, anything else reduced to its
base letter (`ő` → `o`) or dropped. A long cover title no longer runs off the
right edge either: it wraps to the page width and shrinks a step at a time before
it would need a third line, and the dark veil behind it grows to match. The
dossier's own free-text field opens tall and the generate dialog is wider, since
both hold a page's worth of writing.
*Proven by:* `pdf-writer.spec.ts` ("leaves Spanish and cp1252 punctuation
untouched"; "folds a character the built-in font cannot draw to its base letter";
"drops a character with no Latin-1 base"), and `PdfWriter.wrapText` driving the
cover title in `pdf.service.ts`'s `addCover`.

### R277 — A painting's certificates are grouped on the admin catalogue · met
The admin catalogue lists one row per certificate, so a painting photographed or
repainted more than once has several. Whatever order the list is in, those rows
are pulled together into one run — anchored at the top-ranked member, the chosen
order kept within the run — and wrapped in a soft frame (a faint ground and side
rules) so the set reads as one work. A painting with a single certificate is left
unframed.
*Proven by:* `catalogue-admin.component.spec.ts` ("pulls its certificates side by
side, anchored at the top-ranked one"; "marks the first, last and lone rows so
the frame can be drawn").

### R278 — Internal links render the address Pages serves without a redirect · met
Each page is prerendered as `<route>/index.html`, which GitHub Pages serves only
at the trailing-slash url and answers the bare path for with a 301. The canonical,
the sitemap and the hreflang pair are written in that slash form, but `routerLink`
rendered the bare path — so a crawler following any internal link met a redirect
on the way to a page whose own canonical named the slash form, and Search Console
filed those bare paths under "Page with redirect". A custom `UrlSerializer` now
serializes every url with the trailing slash (the href a crawler reads and the
address a reader lands on both match the canonical) while still accepting the bare
path on the way in.
*Proven by:* `trailing-slash-url-serializer.spec.ts` ("gives a page its trailing
slash — the address Pages serves without a 301"; "puts the slash before a query or
a fragment, not after it"; "accepts a bare path on the way in, so an old link
still resolves"); provided as `UrlSerializer` in `appConfig.ts`.

### R281 — The Kept shelf acts on several pieces at once · met
The nightly run fills the shelf with hundreds of cut pieces, and acting on them a
tile at a time — starring the good ones, forgetting the rejects, enlarging a
handful — is the same gesture over and over. A checkbox on each shelf tile ticks
it for a bulk action; a selection is a set across the whole flat shelf, not a
painting at a time. Once anything is ticked a bar appears and sticks to the top of
the screen while the shelf scrolls under it, showing the count and five actions:

- **Favorite** / **Unfavorite** star or unstar every selected piece, through the
  same `PATCH /atelier-pieces/:id` with a `favorite` flag that a single star uses
  (B-series), so a bulk star is the same record change many times.
- **Delete** forgets them all, after one confirmation for the whole batch, one at
  a time so a failure leaves the rest and stops where it is.
- **Enlarge** sends each selected picture to the engine in turn — the ready-made
  Enlarge (ESRGAN) flow the engine declares, fed the piece's own bytes, at a fixed
  2× — and keeps each result straight away under that piece's name and painting.
  Sequential, because the card runs one picture at a time; a stop or a failure ends
  the batch, keeping whatever was enlarged before it. A picture whose result would
  clear the 2560px save cap is left out rather than made and then refused (see
  [R283](#r283), [R284](#r284)).
- **Film** sends each selected picture through the engine's Film-it flow in turn,
  one clip each at three seconds, keeping each as a video. The motion is the prompt
  that painted the picture ([R285](#r285)) when it carries one, and an ambient
  default — *the light shifts slowly, dust drifts* — otherwise, so a layer the night
  cut from a real painting still films. Minutes a clip and sequential, so a
  selection of several is a long run that a stop ends between clips; no save cap,
  a few-second clip being small.

This is where bulk work lives: the old Generate sweep (a **Bulk** toggle by Run)
was removed as redundant, every generation already being one fast pass that the
shelf then enlarges.
*Proven by:* `atelier.component.spec.ts` (under "bulk actions on the shelf": "shows
the bar with a count once something is ticked, and clears it"; "stars every selected
piece"; "leaves out a piece already at the cap, rather than making one it cannot
save"; "films each selected picture, with the prompt that made it or an ambient
default").

### R282 — A full-size kept piece steps through the shelf with the arrow keys · met
Full size is the browser's own fullscreen on the picture itself. The left and
right arrows now move it to the previous or next kept piece without leaving
fullscreen, fetching and waiting for a piece the lazy shelf has not drawn yet so
one never scrolled to can still be reached.
*Proven by:* `atelier.component.spec.ts` ("steps through the shelf with the arrow
keys while a piece is full size").

### R283 — Resolution is a separate enlarge of the fast frame, not a second draw · met
Generation is one fast 640² pass — the Generate node has no Fast/Quality switch
and `atelier()` takes no `quality`. Resolution is a separate box, **Enlarge**, a
4x ESRGAN super-resolver that takes a picture up in resolution by *following* it:
it sharpens the real marks and invents nothing, so the composition and character
are kept exactly — more faithfully than the diffusion redraw it replaced, which
regressed the marks toward a generic painting. Because it starts from the actual
pixels, the enlarged version is the same picture as the fast one it was made from,
which a full-size redraw on the same seed never was, since a seed fills a
differently shaped latent at a different size and so draws a different picture. It
works on any image, including an uploaded painting whose seed was never known, and
runs in overlapping tiles so any shelf picture fits the eight-gigabyte card. A
fast generate's file is named `…-fast-…`; an enlarge's is named `enlarged-x…`, so
the two read apart on the shelf. The quick task **Enlarge, keeping the marks**
wires a Painting into an Enlarge.
*Proven by:* the engine's `test_enlarge.py` (the tiles cover the axis with no gap
or overlap, the model is refused before it loads when it is absent, and Enlarge is
registered as both a node and a flow) and `test_make.py` (every generate is a fast
640² pass, no `quality` control and no `piece` path).

### R284 — The page caps an Enlarge at the size the save allows · met
An atelier save is POSTed through Cloud Run, which refuses a request body over
32 MiB, and a picture much past 2560² as PNG crosses it — so a bigger enlarge
generates and downloads but cannot be saved. The page blocks it before the run:
when a Painting feeds an Enlarge whose scale would make the larger side exceed
2560 pixels, Run is disabled and says the result would be too large to save and to
lower *Bigger by*. The cap is the page's alone — the engine can still make bigger,
so that a future save that does not go through Cloud Run (a signed-URL upload
straight to the bucket) can lift it by raising one constant.
*Proven by:* `atelier.component.spec.ts` (an Enlarge on a 2560 painting reports the
over-cap output size, one that fits reports none, and no Enlarge never fires it).

### R285 — A generated piece remembers the prompt that made it · met
When the atelier saves a result from a graph that was painting with a sentence — a
generate, a repaint, a film — that sentence is stored on the kept piece's record
(`prompt`, capped, sent on the same `POST /atelier-pieces` that saves the bytes and
written only when there is one, since a layer the night cut from a real painting was
generated from no prompt). It exists so a picture can later be filmed with the
prompt that painted it rather than a generic one ([R281](#r281)'s bulk Film), and so
a kept clip carries its own motion. The bytes are untouched; this is a field beside
the kind and the favorite flag.
*Proven by:* `atelier.component.spec.ts` ("saves a generated piece with the prompt
that painted it"), which captures it from the canvas (`promptInPlay`) and sends it
through `kept.service.ts`; the backend stores it on the piece's record, checked in the
backend repo's own suite.
