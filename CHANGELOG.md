# Changelog

One line per push, newest first. **feat** for a new behaviour, **fix** for a
broken one, **chore** for anything that changes no behaviour.

Versions follow the same reading: minor for a feat, patch for a fix or a chore.

## 2.138.0

feat(atelier): a fifth bulk action on the Kept shelf — **Film**, one clip each from the selected pictures (the engine's Film-it flow, 3s, sequential, minutes apiece), the motion being the prompt that painted each picture or an ambient default (*the light shifts slowly, dust drifts*) for a cut layer that has none. To feed it, a generated piece now stores the sentence that made it on its record (`prompt`, sent on the save), so a picture films with the prompt that painted it and a kept clip carries its own motion. Also swaps the Enlarge model from 4xNomos8kSC to 4xNomosWebPhoto (RealPLKSR): the old one read a watercolour's paper grain and an oil's brushwork as noise and cleaned them off; the new one follows the painted surface (it runs fp32 — RealPLKSR has no half-precision path). Engine-local; the model downloads on demand.

## 2.137.0

feat(atelier): bulk actions on the Kept shelf — tick several pieces (a checkbox per tile) and a sticky bar offers Favorite, Unfavorite, Delete and Enlarge (ESRGAN, 2×, one piece at a time, skipping any whose result would clear the 2560px save cap). Removes the old Generate "Bulk" sweep toggle, which was redundant now that every generation is one fast pass the shelf then enlarges.

## 2.136.0

feat(assets): a kept part can be starred as a favorite, and the Assets page filtered to just the favorites. The star is saved on the piece's record (`PATCH /atelier-pieces/:id` with a `favorite` flag), so it is the same from any screen — among the hundreds the nights keep, the few worth returning to are now findable.

## 2.135.1

chore(deps): dependency majors — vitest 4→5.1.2 and jsdom 29→31.0.1 (both within the Angular unit-test builder's supported range). TypeScript stays 6.0.3 (Angular 22 pins `typescript >=6.0 <6.1`, so 7 is not allowed) and @types/node stays ^22 (it must match the Node 22 runtime).

## 2.135.0

feat(atelier): add the Enlarge node — a 4x ESRGAN super-resolver that takes a picture up in resolution by following it, sharpening the real marks without repainting, so the composition and character are kept exactly (where the old diffusion Upscale redrew and drifted toward a generic painting). ~10s and 1.3 GB VRAM for a 2x, tiled so any shelf picture fits the card.
chore(atelier): drop the diffusion Upscale node and its dead code — Enlarge replaces it.
fix(atelier): cap Enlarge in the page at a 2560px result, the most the Cloud Run save accepts, so a run that could not be saved is refused before it starts with a clear reason (the engine stays uncapped for a future bucket-direct save).
chore(deps): safe-tier dependency bumps (Angular 22.3.0, ngx-translate 18.1.0, tslib 2.9.1, eslint/typescript-eslint/angular-eslint, playwright-core, prettier) + spandrel 0.4.2 and einops 0.8.2 for the engine.

## 2.134.0

feat(atelier): drop the Bulk options grid — every sweep result auto-saves, so it shows only on the Kept shelf, which is refreshed after each save so the images appear as the sweep makes them.
fix(atelier): fetch a just-saved piece's bytes so its Kept-shelf thumbnail appears at once, instead of reading "Fetching…" with no picture until the shelf is scrolled past.

## 2.133.0

feat(atelier): results are saved to the bucket on their own as a run finishes — no Save button anywhere. A single run keeps its pictures and clips; a bulk sweep keeps each option as it lands, filed under the kind `generate`. The sketch piece and the "still on this machine" recovery list are still kept by hand (code is kept-not-published; the recovery list is for one past file at a time, not a whole night's folder).

## 2.132.1

fix(atelier): **Work from this** (and joining clips) failed on the live site with "Failed to fetch" — reading a kept piece's bytes back is a `fetch` of its `blob:` object url, and `blob:` was missing from the CSP `connect-src` (it was already allowed for img/media/worker). Dev has no policy, so it only showed in production.

## 2.132.0

feat(atelier): a bulk sweep's options get a **Save all** button that sends every option not yet kept to the bucket in one press (one after another, skipping any already saved), and the per-option Save/Download are now icons like the kept shelf. The oil hand is pushed back toward his paint and away from the smooth, glossy "generic AI oil" look: its LoRA rides harder than watercolour's (2.0 to 1.6, to beat the base model's strong oil prior) and it carries its own extra negative (smooth, glossy, airbrushed, 3d render). Watercolour is unchanged.

## 2.131.0

feat(code): the /code page has an **Agent** toggle (shown when the code engine is running). With it on, a message runs the engine's `POST /agent` loop — qwen reads files, runs the tests/lint/build and proposes changes over several steps — and the proposed writes land in the same review panel, applied only on click. Also fixes the agent loop asking Ollama for its 2048-token default context instead of the 16384 the chat page uses, which would silently starve it of the task.

## 2.130.0

feat(atelier): generation is now always a fast 640² pass — the Generate node's Fast/Quality switch and the bulk Fast+Quality toggle are gone. Quality is the new **Upscale** node (and **Upscale and add detail** quick task): an img2img refine that enlarges any picture and adds detail while holding its composition, so the quality version is the same picture as the fast one rather than a fresh full-size draw on the same seed. Fast files are named `…-fast-…`, upscaled ones `…-quality-…`.

## 2.129.1

chore(atelier): the Bulk toggle reads **Bulk: off** in warning amber when off, so its off state announces itself rather than looking like a plain button.

## 2.129.0

feat(atelier): with Bulk on, a green **Fast + Quality** toggle adds the hour-long Quality refine to each swept option (off by default — twelve renders rather than six), and a **Batches** field repeats the whole sweep that many times, each batch on a seed of its own.

## 2.128.0

feat(atelier): a **Bulk** toggle by Run sweeps the Generate box over all six options — oil, watercolour and no-LoRA, each weird and not — on one shared seed, so only the option changes between the pictures; results gather into their own grid, each kept on the machine until Saved. Quality renders are left out of the sweep for now. Also: a full-size kept piece now steps through the shelf with the left/right arrow keys.

## 2.127.1

fix(spa): a hard refresh on a browser-rendered route (the atelier and the other guarded pages) flashed the whole home page before routing, because the GitHub Pages 404 fallback was a copy of the prerendered `index.html`. It is the empty client shell (`index.csr.html`) now, so a reload shows only the site background until the router draws the right page.

## 2.127.0

feat(atelier): when the engine is off, the node canvas and the run controls are hidden entirely — only the engine switch remains — instead of rendering an empty, inert workspace with nothing to do in it.

## 2.126.0

feat(atelier): a generated image is named by its recipe — `<run>-<hand>-<fast|quality>-<weird|notweird>-<n>.png` (`nostyle` when no LoRA) — so how each picture was made reads off its filename at a glance. Generic descriptors only, never the LoRA's private trigger token.

## 2.125.1

fix(atelier): reel mp4s carried ffmpeg/libx264 version tags and an encode time; the encoder now writes them anonymous (bitexact + an SEI-stripping bitstream filter + cleared encoder tags), on both the single-clip and join paths. Generated PNGs already carry no metadata. Images/video produced by the atelier no longer embed tool-, machine- or time-identifying data.

## 2.125.0

feat(code-engine): `POST /agent` runs an agent loop over the repo — the coder model lists/reads files, runs an allowlisted command (test/lint/build/git status/diff), and proposes changes, answering with its steps, summary and proposals. It never writes (proposals apply through `/write` on approval) and never runs free-form shell. Not yet wired to the `/code` page.

## 2.124.0

feat(catalogue-admin): a "Crop transparent padding off old pieces" button triggers the backend's one-shot pass that trims every kept picture saved before the engine cropped on the way in, and shows the tally.

## 2.123.0

feat(atelier): a kept result is cropped to the bounding box of its non-transparent pixels before it is written, so a cut figure no longer carries a canvas of empty transparent space into the bucket. Opaque results and layers that feed a parallax are untouched.

## 2.122.2

fix(atelier): Run offered "web or high" before a Generate, which makes a picture from nothing and uses no painting. The chooser now appears only when the graph has a Painting box.

## 2.122.1

fix(atelier): the engine on loopback was in `connect-src` but not `img-src`, so a run's layer preview came up broken on the live site (only there — dev has no policy) while Save and Download, which fetch, still worked. `img-src` now names it.

## 2.122.0

feat(atelier): no more Keep node — a graph's terminal pictures are kept to the engine automatically, and each result tile now offers both Save (to the bucket) and Download (to this computer). The Keep node is gone from the palette and the flows that used it.

## 2.121.0

feat(atelier): one control bar — the engine status, its switch and Hand the card back now share the row with Clear and Run instead of sitting on their own line above the flows. Hand the card back says "Handing it back…" while it works, and the "Which copy?" explanation paragraph is gone.

## 2.120.1

fix(atelier): the "Start from something" collapse caret was barely visible — made it larger.

## 2.120.0

feat(atelier): the ready-made flows ("Start from something") collapse by default, opened by a caret on the heading; removed the lead paragraph, the canvas hint, and the bucket note from the page.

## 2.119.1

fix(atelier): a Generate (text-to-image) graph runs with no painting loaded — a painting is now required only when the graph has a Painting box, not for every run.

## 2.119.0

feat(atelier): when Run is disabled it says why in red — not only for a missing wire, but also when no painting is loaded (a graph runs on one), when the engine is unreachable, or when the canvas is empty.

## 2.118.0

feat: paintings are findable by what is in them — the meta/OG/Twitter snippet is now the technical sheet, and the literal subjects (a deer, a swimming pool) go in the image alt and the schema.org keywords; the catalogue page's "Write missing subjects" lists them with the local model and backfills the catalogue.

## 2.117.0

feat: the atelier's generation is cut back to a painter's three questions. A new Generate node makes a picture from a prompt and a hand (Oil, Watercolour, or Default — no LoRA; Oil to begin with), a *weird* toggle on by default, and a Fast/Quality switch — weird and quality together being his favourite recipe, a loose generate refined back over itself on the engine's trained LoRAs. The Edit and clip nodes lose the fine-tuning they used to carry (raw guidance, steps and denoise, a seed to type, the shape and draft dials) and the field for painters' names; those are applied now at one fixed setting the engine chooses rather than offered as a question. The name-judging, the `/hand` endpoints, and the style switch go with them. Dead code, tests, docs and requirements cleaned to match (REQUIREMENTS R173, R197, R204 rewritten; R178, R183, R189 removed).

## 2.116.0

feat: a link in an essay that leaves the site now opens in a new tab (`target="_blank"`, `rel="noopener noreferrer"`), so following a citation to a museum or gallery no longer navigates the reader off the painting; links to our own pages still navigate in place.

fix: the hover preview of a painting an essay cites now loads the ~1000px web copy instead of the tiny on-chain thumbnail, which looked like big pixels blown up to the preview's size — still never the multi-megabyte original.

## 2.115.2

fix: internal links now render GitHub Pages' trailing-slash address (a custom `UrlSerializer`), the one it serves without a 301 and the one the canonical already names — so a crawler no longer follows every internal link into a redirect, which is why Search Console filed pages like `/es/artwork/74` under "Page with redirect".

## 2.115.1

fix: a text's list preview now stops at the first line break — so a heading no longer runs inline into the paragraph below it — falling back to the last whole sentence that fits, then to the old hard cut.

## 2.115.0

feat: on the admin catalogue, a painting's certificates are pulled together into one soft-framed group so the set reads as one work, whatever order the list is in. A painting with a single certificate is unframed.

## 2.114.1

fix: a long dossier title now wraps and shrinks to fit the cover instead of running off the right edge, and the dark veil behind it grows to match. The generate-dossier dialog and its title and free-text fields are wider.

## 2.114.0

fix: the dossier no longer overflows on a character its font cannot draw — `ő` and the like are folded to the nearest letter (`Erdős` → `Erdos`) before the line is measured, so it stops stretching letter by letter off the column. The dossier's free-text field opens much taller, and the footer version reserves its width so its late api half does not shift the catalogue's layout.

## 2.113.0

feat: the text pages, read better and wider — the list previews the opening of each text; a text page carries next/previous/back controls like a painting's; a body can hold `## ` section headings set like the CV and statement; and a footnote number now scrolls to its note instead of (malformed under `<base href>`) jumping to the home page.
feat: harmonise the reading width — text, CV and statement share the standard container, and the reading measure widened from 55ch to 68ch across the frontend.
chore: a lighter, near-white page ground in place of the warm `#edece8`; the build version moved from the home page to the end of the footer row; and the Texts list's unused intro and empty copy removed.

## 2.112.0

feat: a footnote in a text can carry an optional link — the authoring form takes a url per note, and the rendered note opens it in a new tab.

## 2.111.0

feat: link the Texts tab in the main menu again, now there is content to publish — reachable without javascript too.

## 2.110.0

feat: a text can set the artist's own paintings into its body as illustrations — `[[n]]` on its own line renders painting n, captioned and linked, in both languages.

## 2.109.0

feat: /code can apply a model's change, not just describe it — a reviewable diff per file, written to disk via the code engine only on his click.

## 2.108.0

- feat: /code hands the model the whole repository file list, so it knows where
  everything lives and can name the real file to change without being given it
  first. It goes into the system prompt after CLAUDE.md when the code engine is
  running (~9k tokens for 678 files), and the Ollama context window is raised to
  16384 to fit it — near the 8 GB card's ceiling, so if generation slows this is
  the first thing to trim.

## 2.107.0

- feat: the /code model is told what it is working on. Every message now carries
  a system prompt framing the model as a coding assistant for this codebase, and
  — with the code engine running — the whole of CLAUDE.md after it as the
  project's guide (shown as "knows this project" in the repo bar). The Ollama
  context window is raised from 2048 to 8192 so the guide, the attached files and
  the conversation fit. Answers are about this site now, not generic tutorials.
- chore: hide the Texts tab from the menu until there is content to read. The
  /texts page and route are unchanged — only the menu anchor is commented out.

## 2.106.0

- feat: the landing page shows its painting on a cold load without fetching the
  catalogue first. The build now carries the one featured painting into the page
  (a kilobyte, through the transfer state) so the browser knows it on hydration,
  and the hero `<img>` renders the painting's Arweave url — preconnected and
  `fetchpriority="high"` — rather than a server-inlined thumbnail that was torn
  down and rebuilt client-side after the catalogue arrived (which trims ~27kB off
  the page). And the catalogue snapshot is fetched once per load, not twice: the
  page and the title strategy shared one request. Cuts mobile LCP (was 6.5s).

## 2.105.2

- fix: warm the backend and Arweave connections with `preconnect` hints in the
  page head. On a cold mobile load the first screen waited on a fresh TLS
  handshake to the backend (the catalogue) and to Arweave (the home hero
  painting) mid-load; Lighthouse measured ~300ms off LCP for the backend alone.
  First of the mobile-LCP fixes — the larger ones (the home page fetching the
  whole 521 KiB catalogue twice to show one painting, and the hero image not
  being in the prerendered HTML) are separate.

## 2.105.1

- fix: the content security policy refused `/code` and `/atelier` their loopback
  fetches on the live site. The policy's `connect-src` named every remote host
  but no `127.0.0.1`, so a public page could not reach Ollama (11434), the code
  engine (4319) or the atelier engine (7860) — the pages looked broken though
  they worked in dev, which has no policy. The admin guard redirects both before
  they mount, so the CSP e2e sweep never caught it; a string check on the built
  policy now guards the three origins.

## 2.105.0

- feat: `/code` can put real code in front of the model. A new zero-dependency
  local **code engine** (`code-engine/`, started by hand, loopback-only) serves
  the files of the repository it is pointed at, read-only. `/code` gains a Repo
  panel: tick files and their current contents go to the model as context, read
  fresh each send. Nothing read leaves the machine — the browser talks straight
  to `127.0.0.1`, as with Ollama and the atelier. First step of the Route-B
  coding surface; writing edits, running git/tests and the nightly goldfish come
  next on the same engine.

## 2.104.0

- feat: `/code` and the atelier now share the whole "local engine is down"
  panel — the heading, the address it looked for, the start command, and the
  three causes (not running / wrong machine / Chrome refused) — as one
  `app-local-engine-down` component. Each page projects its own control into it:
  the atelier its on/off switch, `/code` its "look again" button (nothing can
  start Ollama from a page, so there is no switch there). `/code` gains the fuller
  explanation it did not have before.

## 2.103.0

- feat: when Ollama is not answering, `/code` now prints the exact command to
  start it (`ollama serve`), the way the atelier prints the line that starts its
  engine. The code block is a shared `app-command-hint` the atelier now uses
  too, so both pages say it the same way and in one place.

## 2.102.2

- chore: the `/code` page is labelled Code, in the menu and its heading — the
  first step of a local surface for coding his product, not only a chat.

## 2.102.1

- chore: the local-models chat moved from `/chat` to `/code`. Same page, new
  address; the former one had not been shared.

## 2.102.0

- feat: a chat with the models running on his own machine, at `/chat` — a
  guarded, noindex, admin-only page that talks straight to Ollama on
  `127.0.0.1` and streams the reply token by token. Nothing typed into it
  leaves the machine: the browser reaches localhost directly, the backend is
  never involved, and there is no log. Like the atelier it is a front end for a
  program on his computer and says so plainly anywhere Ollama is not running.
  Reached from the admin menu; starts on `qwen2.5-coder:7b` where it is pulled.

## 2.101.0

- feat: the texts he writes are published in full at `/texts` and
  `/texts/:slug` — an index of his essays, each on its own prerendered page in
  both languages, signed with a fixed byline, with footnotes rendered from the
  `[n]` markers in the body and an admin authoring form behind his wallet. The
  former `/texts` list of writing _about_ the work (press, interviews, reviews)
  moved to `/press`.

## 2.100.0

- feat: a painting minted or corrected shows in the lists at once — the browser
  refetches the catalogue into the store the moment the backend has reread the
  chain, instead of waiting out the week-long freshness window.

## 2.99.1

- chore: bump CI actions off the deprecated Node 20 runtime — checkout v5.1.0
  and setup-node v5.0.0, each pinned by SHA.

## 2.99.0

- **feat** Everything the site is made of now has a copy on his own disk, and a
  guarded page that says whether it is still a copy of anything.
  `scripts/backup/backup.mjs` writes three halves to a folder beside the
  repositories: seventeen Firestore collections as one readable json file each
  (11.9MB), every certificate's own metadata as the contract serves it — 193 of
  193, read free off a public Ethereum endpoint, the on-chain image inside each
  one — and every bucket mirrored down. It signs in as nobody: the credential is
  his gcloud sign-in, read when it is needed, so there is no key to leak.
  `instagram-token` is never written, because a backup of a credential is a
  credential on a disk, and the two build buckets are leftovers the next push
  replaces; each omission is recorded in the manifest with its reason. Nothing
  ever deletes, in either direction — a mirror would faithfully empty the copy
  the day a bucket was emptied by mistake. `/backups` re-hashes every file
  against what was written down, calls a collection late past eight days, the
  chain past thirty and a bucket past ninety, and hands over the restore command
  with the folder already in it rather than offering a button: putting nine
  gigabytes back is `gcloud storage rsync`, and a browser button that overwrote
  a Firestore collection would be the most dangerous thing on the site. The
  format matches the dump already in `juanmamoreno-archive` from September, so
  both are read by the same eye and the same program. One bug found and fixed
  before it could be used: the restore stripped `id` recursively, so every
  nested map with an `id` key lost it — 198 documents, each `posts` record's
  `response.id` from Instagram. Every synthetic test passed; running the
  conversion over all 2201 archived documents and comparing each whole is what
  found it, and is now what makes the restore believable.

## 2.98.0

- **feat** The artwork viewer sends for the web copy, and fullscreen sends for
  the photograph. The original of `/artwork/66` is 2280x3186 and 2.17MB, and it
  was the first thing every reader was sent — into a frame 643px wide on a
  desktop and 374px wide on a phone, six times the width it is displayed at. The
  Arweave copy beside it is 900x1258 and 88KB, already more than either frame can
  show. First view falls from 2262KB to 90KB; the painting arrived in 4.9s on a
  9Mbps phone and 10.6s on a 4Mbps one, and now arrives in well under a second.
  The original is still the fallback when the web copy cannot be reached, and
  double-click or the fullscreen button loads it and fades it in over what is
  already on screen, through the double buffer that was already there. It is
  given thirty seconds rather than five to do it: the old timeout abandoned the
  download at the halfway mark on a slow connection, having already spent the
  bandwidth. Cost, stated plainly: on a retina desktop the windowed view is now
  upscaled about 1.4x, which is visible side by side on brushwork and not
  otherwise.
- **chore** `getNftWebUrls` joins `getNftWebUrl` in the domain, the plural of a
  preference that already existed — the viewer needs somewhere to fall through
  to, which a single url cannot give it.

## 2.97.0

- **feat** Signing in with Google is gone, and the wallet is the only door. It
  was a second set of credentials guarding one room, it never worked inside a
  wallet app's own browser — Google refuses its sign-in there and its popup
  opens as a white screen — and it cost Google's script in every page, three of
  Google's hosts in the content security policy, and his email address committed
  in `environment.ts`. Verified first against the deployed api, not argued: a
  throwaway key signing this site's exact words, under both conventions wallets
  use, and a stranger naming his address in the text, are all refused 403.
- **feat** `script-src` now names no host but this one. Google's sign-in client
  was the single outside script the policy allowed, and a script from elsewhere
  runs with every privilege the page has; `*.googleusercontent.com`, and
  Google's `/gsi/` entries in `style-src`, `connect-src` and `frame-src`, went
  with it. Two new tests in `csp.test.mjs` refuse the build if any comes back.
- **feat** The api accepts one token audience now, the Google Cloud SDK's, which
  is the night's credential and not one a browser can be issued. The site's own
  client id was dropped, so a Google token minted in any browser by any account
  is worth nothing there — which is what makes the removal a boundary rather
  than a change of front end.
- **chore** The atelier no longer retries a refused save. It renewed the Google
  token silently and sent the five megabytes again; there is nothing left to
  renew, so a second attempt would send the same credential that was just
  refused. The interceptor that drops the dead session still handles it, and the
  piece is still on disk either way.

## 2.96.0

- **feat** Every page now carries a content security policy, written into the
  html by `scripts/write-csp.mjs` because GitHub Pages serves files and sets no
  headers. The ten inline-script hashes Angular emits across four hundred and
  four pages are counted out of the build rather than listed, and `script-src`
  names them instead of allowing `'unsafe-inline'`, which would have passed a
  scanner and stopped nothing. `frame-ancestors` is the one loss: browsers
  ignore it in a meta tag.
- **feat** The atelier's sandbox harness is `src/assets/piece-harness.html`
  rather than a string inside the component. A `srcdoc` document inherits the
  policy of the page holding it, and the site's intersected with the frame's
  allows no inline script at all — the piece would have drawn nothing and said
  nothing, because the refusal belongs to the frame. Fetched over https it
  carries its own `default-src 'none'` alone, and is still sandboxed to an
  opaque origin and still fed its code by `postMessage`. Two tests that lifted
  the harness out of the source by regex now read the file.
- **feat** `e2e/csp.test.mjs` drives the real Chrome over eleven pages and
  fails on any refusal, naming the directive and the hash that is missing.
  Nothing below a browser has a policy engine, so this is the only thing
  between a tightened directive and a blank page.

## 2.95.1

- **chore** `vitest` 4.1.9 → 4.1.12, which clears the path-traversal advisory
  against `@vitest/mocker`. Dev-only, and the only direct dependency the audit
  flagged here — every other advisory on this side is transitive build
  tooling with no production reach.

## 2.95.0

- **feat** The end-to-end suite answers the api from recordings instead of
  calling it. It was calling the live backend on every run and getting nothing
  back — the api allows one origin, so every answer was discarded by the
  browser after being fetched and billed — and `load` waiting on those doomed
  requests is what failed a deploy at random. Only free reads are recorded, by
  an explicit list, so nothing crawls into the endpoints that cost money.
- **chore** The page-weight ceilings now measure what a reader actually
  downloads. A discarded answer raises no `response` event, so the catalogue's
  bytes were never counted: `/artwork/66` weighs 6850kB and was gated at 5000.
  Raised to the measurement plus the headroom they already had, and identical
  to the byte between runs for the first time.

## 2.94.1

- **fix** A newly minted photograph becomes the painting's frontal view. One
  certificate of 193 carries a version trait, so with two rivals the
  comparison was `0 > 0` and the winner was whichever the api listed first —
  the lower token number, the older photograph. The catalogue showed the old
  picture and called the new one a work in progress. A tie now goes to the
  higher token number, and a real version still outranks it.
- **fix** The studio prepares nothing when it cannot ask whether a painting
  already has a frontal view. Treating an unaskable question as "no" is how two
  paintings came to hold two rival frontal views on chain with no version on
  either.
- **fix** A certificate that reached the chain comes off the queue. It was
  asked once, in the instant after signing, before a block holding it could
  exist — so a mint that worked said "not yet" and stayed on the list. It is
  asked for a little over a minute now, and the sentence saying it landed no
  longer disappears when the list empties.

## 2.94.0

- **feat** Questions are asked in the page, not with `window.confirm`. A wallet
  app's own browser — which is where the studio is used, because that is where
  the wallet door is — has no such dialog, so it returned false at once and all
  five admin confirmations were answered no before they could be read. The
  press did nothing and said nothing. That is the Mint button that looked
  broken and was not. A lint rule now refuses native dialogs anywhere in the
  app.
- **fix** A Mint button in a queue row says why it cannot be pressed: with no
  gas price yet it is disabled, and the row shows no price, so it said nothing
  at all.
- **fix** The form's Prepare button names what it is still waiting for, and
  shows `Preparing…` from the first request rather than after it.
- **fix** An empty queue says the queue is empty instead of drawing nothing,
  which was indistinguishable from one that failed to load.

## 2.93.4

- **fix** Asking the wallet which network it is on, and asking it to move to
  mainnet, now give up rather than waiting for ever. They were the last two
  unbounded calls in the file, and they sit in the first step every mint takes
  — so a wallet that never answered the network question was a Mint button that
  spun with nothing said. A silent switch and a refused one now say different
  things.

## 2.93.3

- **fix** The sentence goes to the wallet as hex again. Plain text was sent on
  a wrong diagnosis of mine: the wallet app's in-app browser does not sign the
  hex as text, it refuses plain text outright with "Invalid message" and signs
  nothing. The api recovers the address under both readings of the hex, so
  neither wallet's behaviour has to be guessed at.

## 2.93.2

- **fix** A wallet session the api refuses is thrown away, and the door asks
  again. The browser cannot check a signature, so a bearer the api refuses
  looked alive in here for two days: he was told he was in, the door forwarded
  him past itself every visit, and every guarded request came back 403, with
  nothing on the page to press. A 403 from this api now drops the wallet
  session and takes him to the door. A Google token is left alone — it renews
  itself.

## 2.93.1

- **fix** The door tells apart a wallet that signed as somebody else, a wallet
  that returned something unreadable as a signature at all, and an api that
  could not be reached — it called the middle one a network problem, which is
  the wrong place to look.

## 2.93.0

- **feat** The door checks the signature with the api before it says he is in.
  It used to check only the sentence it had written itself, declare success,
  and store the session over a Google one that worked — so a signature the api
  would refuse looked exactly like signing in. Now a signature that recovers to
  anyone else, or an api that cannot be reached to say, leaves the session
  exactly as it was and says which address actually signed.

## 2.92.1

- **fix** Signing in with the wallet inside the Coinbase app now works. It sent
  the sentence hex-encoded, as the method specifies, but that browser signs the
  hex as text rather than decoding it — so the signature recovered to the wrong
  address and every request came back 403 while the door said he was in. The
  sentence is sent as itself, which no wallet can read two ways.

## 2.92.0

- **feat** The door opens for his own wallet. One button, one sentence signed
  in the wallet, and he is in for a week — the signed sentence is the bearer
  and the api checks it against the address the certificates contract obeys, so
  no other wallet opens it. Google stays a door, since the nightly run has no
  wallet and losing one must not lose the studio; but inside a wallet app's
  browser, where Google renders a white screen, only the wallet is offered.

## 2.91.0

- **feat** A phone with no wallet in the browser can mint. Signing in needs
  Google and Google refuses an embedded wallet browser with a white screen, so
  the page no longer asks him to go there: in ordinary Safari or Chrome it
  reaches Coinbase Wallet over its own relay, which deep-links into the app to
  sign. An injected wallet is still preferred wherever one exists, and the
  relay is imported only when it is needed, so no catalogue page downloads it.

## 2.90.1

- **fix** The requirements name the test that exists. R135 still quoted a
  test renamed in 2.90.0, which failed the build's own check and so failed
  the deploy — 2.90.0 never reached the site.
- **chore** `WalletService.available()` is gone. Nothing called it but its
  own test, and its comment had the truth backwards: a laptop with the
  extension is where there is usually a wallet, and a phone browser is where
  there is not.

## 2.90.0

- **feat** One Mint button, which carries the warning itself. Over the gas
  ceiling it turns the error colour, calls itself **Mint anyway** and asks
  before it spends; under it, it is the plain button it always was. The
  second button beside it is gone — two controls for one decision was the
  page asking twice.
- **fix** The page says how to sign on a phone. "No wallet on this page" now
  names the way there — a wallet app's own browser — instead of leaving it to
  be guessed at.

## 2.89.0

- **feat** Minting over the gas ceiling is one press and a question. The way
  past it is a button in the error colour, named for the action it insists on,
  which asks in words — the price, the ceiling, and that the ceiling stays
  where it is — and then mints. It used to answer the press with a banner
  repeating the price the page was already showing, and leave a second button
  to find.

## 2.88.0

- **feat** Each certificate waiting to be signed shows the full technical
  sheet: every trait the token will carry, in the order the collection uses,
  with the description under it. A fact nobody filled in says so in the error
  colour instead of leaving a gap — signing is the last chance to catch it.

## 2.87.0

- **feat** The Netherlands is a country a CV entry can carry, offered by the
  form and named in both languages.
- **chore** A test holds the country list and the two dictionaries together.
  Nothing did: a country with no words prints its own key, and the build only
  catches that once an entry uses the country.

## 2.86.0

- **chore** Angular 22.1.4 to 22.2.3, all fourteen packages together, with
  eslint 10.13, angular-eslint 22.6, typescript-eslint 8.71 and
  angular-cli-ghpages 3.1.2. The eighteen exemptions that held the old Angular
  out of the thirty-day rule are gone with it; nothing needed re-exempting.
- **fix** `@jridgewell/sourcemap-codec` moves to 1.6. Angular's compiler calls
  `encodeRangeMappings`, which 1.6.0 added, while declaring a range that still
  admits 1.5 — so the copy already in the lockfile satisfied the range and
  failed every build with it.

## 2.85.1

- **chore** The deploy workflow names each action by commit rather than by
  `@v4`. A tag can be moved by whoever owns it, and these run in the job that
  can write to this repository — the thirty-day rule covered every package and
  nothing covered these.

## 2.85.0

- **feat** The engine keeps a month of what it wrote and drops the rest as it
  starts. Nothing had ever deleted one: `out/` had reached 13 GB in 1,253
  files, going back to the first spike, on the machine he paints on.
- **fix** The two minutes a clip spends turning latents into frames say
  "decoding the frames", rather than leaving the count frozen at the last step.
- **fix** The warning that a result is not evidence the thing was in the
  painting is shown where something was asked for by name, not under a clip,
  which names nothing and scores nothing.
- **fix** A ready-made flow's boxes are stepped apart by the width the canvas
  actually draws them at. The spacing was a copy of a width the canvas had
  grown out of, leaving a 20px gutter where a generous one was intended.
- **chore** `npm run test:engine` runs the engine's 394 tests, which nothing
  but a typed command ever ran.
- **chore** `/health` takes each model's name from the module that owns it.

## 2.84.3

- **fix** The note explaining the wait before a clip starts is taken down when
  the wait ends. Nothing took it down at all: a 24m 40s clip read "preparing
  the model" beside "step 30 of 30" for its last seventeen minutes.
- **fix** The engine bar names everything holding the card, not only what the
  registry built. After an edit it read "0 MiB free of 8187" with no "holding"
  line: the editor and the film maker each keep themselves in a cache outside
  the registry, which `/evict` knew about and `/health` did not.

## 2.84.2

- **fix** The note that explains the long wait before an edit starts lasts as
  long as the wait does. It was cleared when the pipeline had been built, with
  the instruction still to encode and the first pass still to make — eighty
  seconds, timed on a cold card, in which the page said neither what it was
  doing nor how far through it was.

## 2.84.1

- **fix** The clock on a run keeps counting. The engine's own only moves when
  a node does, so the forty seconds Fill behind spends loading its model all
  read the same number — which is how a page that is working looks like a
  page that has hung.
- **fix** A layer kept from two places in one flow is listed once, not twice
  under the same name with two Save buttons.
- **chore** The atelier judged with a run going through it: room above the
  result, a duration that is not uppercased with its heading, the progress
  strip as a rule rather than the page's last bordered box, Run drawn as the
  thing the page is for rather than as Clear the canvas, and the painting
  centred in the panel where it moves.

## 2.84.0

- **feat** A ready-made flow arrives with all of it on the canvas. The widest
  is six boxes across and the canvas is never that wide, so two thirds of it
  used to be past the right edge; it now zooms and pans to hold every box, and
  the hint says the background drags and the wheel comes closer.
- **chore** The atelier, looked at with the engine running. The painting is
  chosen with a drawn button instead of Chrome's own, which was the only
  Spanish on an English page, and a tile's one button no longer stretches the
  width of the picture above it, where it read as a field.

## 2.83.0

- **feat** The assets page opens on the paintings that have parts — two of a
  hundred and ninety-two — with a chip for the whole catalogue. How much is
  left is the count above the list.
- **chore** The design pass reaches the other four pages behind the door.
  One column instead of four; the site's heading on pieces and the atelier;
  the atelier's "engine is not answering" card becomes a rule; publish says
  what it is, previews a reel in a reel's shape, holds its caption to the
  measure, and fills in the one button that is seen by anybody else. The
  catalogue's chip is now the site's, shared with the assets filter.

## 2.82.1

- **fix** "Created with the support of" is offered only the prizes,
  residencies and scholarships on the cv, never a show: an exhibition is
  where a finished painting went, so citing one as what funded it would be
  untrue. A gallery chosen while the kind was still a sale is not written
  either. The line keeps the painting's own year, which need not be the cv
  entry's — and a painting whose year cannot be read asks for one instead of
  refusing to save.

## 2.82.0

- **feat** An institution on a record line is chosen from the cv instead of
  typed: sold to, in the collection of, created with the support of. A typed
  name was stored in English alone, so a Spanish reader got the English
  spelling of a Spanish gallery — and nothing stopped one gallery being
  entered twice, differently. A cv entry carries both languages, spelled
  once. One that is not on the cv yet is one to add to the cv.

## 2.81.0

- **feat** The pages behind the door are the same site as the ones in front.
  The catalogue — the page he opens most — had a sentence-case heading and a
  white rounded card holding its search and sort; it has the site's heading
  and a hairline rule now. Activity said what was wrong in a pink panel and
  ticked every healthy row in green: the panel is a rule down the side, the
  tick is ink, and the red is kept for the thing to notice.
- **fix** The certificates page stated the price of gas four times — in the
  queue's header, on each waiting row, and beside Prepare. It is the price of
  gas and not of a certificate, so it is the same figure everywhere: said
  once above the rows, which keep the button and the way past it. Prepare is
  not gated on it at all, because preparing spends nothing.
- **fix** "Save for later" and "Prepare and sign" are one button. They did
  the same thing once the second stopped navigating to `/pendingmint`, which
  redirects to the page it was already on.

## 2.80.0

- **feat** A painting can say what paid for it: **created with the support
  of** an institution, which names the giver, takes the painting's own year
  rather than asking for one, and reads first in the record — support is true
  of a painting before it is finished, not something that happened to it
  afterwards.
- **feat** Each certificate on the queue can be written to the chain from
  there: connect the wallet, confirm it yourself, and the chain is asked
  whether it landed before it comes off the list. The api has had that path
  all along — it lost its only caller when the page holding the queue was
  deleted. The gas price, the warning and the ceiling moved there with it,
  from the studio's Prepare button, which spends nothing.
- **feat** The ceiling can be overruled: when the price is what is stopping a
  press, "Mint anyway" lets it through and says the limit is being paid over.
  A second press rather than a raised ceiling, which would stay raised.
- **fix** The queue's "Its page" link is gone: an unminted token has no page,
  so it opened an empty artwork page.

## 2.78.0

- **feat** The trail is off the bar above the catalogue: no house, no
  "Paintings". It said what the menu and the heading already say, and on a
  phone it took the first line — which pushed the third filter onto a row of
  its own and left the block three rows tall. The three filters share one row
  now, and the bar is drawn on the catalogue and nowhere else, since a filter
  for paintings on the contact page narrows nothing.
- **feat** A record line is written in a window too. Six fields opening under
  the record pushed the painting, its essay and the strip of nearby paintings
  down the screen every time Add was pressed.

## 2.77.0

- **fix** The cv no longer cuts its own lines off. It was built out of
  `mat-grid-list`, which gives every row a fixed height and hides what does
  not fit: on a phone any line long enough to wrap lost its end — "…Galería
  Zunino, Sevilla," with the country gone — the biography lost "Madrid." off
  its first line, and a two-line entry was drawn over the one beneath it. The
  two columns were the only thing the grid list was for, and a css grid gives
  those without buying the height.
- **feat** The cv's form opens in a window instead of under the section. It
  was down there because a grid tile clipped anything taller than a row,
  which put eight fields between the line being corrected and the next
  section and, on a phone, opened a form mostly below the fold.
- **feat** The certificates waiting to be signed are listed at the top of
  `/certificates`, with the picture each token will carry and a way to throw
  one away. There was a count that linked to `/pendingmint`, which redirects
  to the page it was already on — so the only mention of the queue did
  nothing when pressed.
- **fix** The exhibition picker's separators read as words rather than as
  `cv.shows.title`: the cv keeps a key per section and the picker bound it
  into the label without the pipe.

## 2.76.0

- **feat** `/enquiries`: every message the form has taken, where they can be
  read and thrown away. They were always stored — saved before either mail
  goes out, so one the mailer dropped is there even though it never reached
  the inbox — and the only copy anybody could read was the one in his inbox.
  The delete asks first, because there is no undo and no bin. Guarded,
  noindex and disallowed in robots like the rest of his pages.
- **feat** Both forms now report how long they were open, so the api can drop
  a message sent faster than anybody can write it. One field and one
  subtraction here; the deciding is the api's.

## 2.75.0

- **feat** The composer is a box in the atelier rather than a page of its own.
  `/compose` is gone; **Compose** sits in the node palette beside every other
  box, takes nothing in and gives out a picture — so a composition can now be
  edited, filled behind or set moving, which is the whole of what a page could
  not do. Press Arrange and the shelf opens beside the canvas exactly as
  before: press a cut to put it down, drag to place, arrow keys to nudge, a
  slider for size.
- **feat** The engine learned the box: a `compose` node, and `POST /graph`
  takes an optional second file beside the painting. The arranging happens on
  the page and the picture travels with the graph, because the engine cannot
  see the shelf and placing a figure by typing its coordinates is not placing
  it. The arrangement itself rides back on the node as json, like the brush's
  marks, so a graph is still one saveable thing.

## 2.74.2

- **fix** R55's proof quoted the e2e test that the third filter renamed, so
  `verify-requirements` failed the build — which is the job it exists for. It
  failed here too; I missed it by piping `npm run build` into `grep`, which
  returns grep's exit code and not the build's. Checked by exit code now, every
  step. R55's "on a phone they wrap as a pair" also said what was true two
  filters ago, and now points at R237 and R240 for where that box sits.

## 2.74.1

- **fix** The deploy failed at the unit tests twice, and this is the fault
  rather than the one 2.74.0 guessed at. `photo-prep.component.spec.ts`
  assigned `HTMLCanvasElement.prototype.getContext` a fake context;
  `vi.restoreAllMocks()` restores a spy and cannot restore an assignment, so
  every later spec file in that worker drew on it, and a fake context is worse
  than none — the code that guards against `null` sails into it and dies on the
  first method nobody faked. `/compose` died on `clearRect`. The four such
  assignments are now `vi.spyOn`, which is put back, and `spec-hygiene.spec.ts`
  fails on any new one.
- **fix** `maxWorkers: 3` — the runner's worker count, on every machine. With
  `isolate: false` the files that share a worker share one jsdom, so on
  twenty-four cores that is three files each and on the runner's four it is
  forty: a green run here was not evidence about there. It is also faster, 47s
  against 92s.

## 2.74.0

- **fix** A spec of mine stubbed `IntersectionObserver` and never put it back,
  the only one in the repository that did not. `ng test` runs with
  `isolate: false`, so all hundred and twenty spec files share one jsdom and the
  stub was inherited by whichever file ran next — which depends on how many
  workers the machine has. It passed here and failed the deploy at the unit
  tests. `spec-hygiene.spec.ts` now reads the suite and fails on any spec that
  leaves a global stubbed, because discipline is what failed.
- **feat** A third filter beside the year and availability: all, exhibited,
  awarded. It narrows the catalogue to the paintings whose record carries a line
  of that kind — no request and no new endpoint, because every record is already
  written into the build, so it narrows a prerendered page with javascript off.
  On a phone the three wrap two to a line, since three abreast leaves 50px for a
  label needing 70 and that is how "Disponibilidad" was cut to "Disponib" the
  first time.

## 2.73.0

- **feat** Every word in the top bar and the phone's drawer is the site's ink,
  at label size, uppercase and tracked, and the sheets its menus open are ink
  on paper. They were Material's azure primary on Material's tinted surface —
  with the bar's lavender ground gone, ten blue words were the loudest thing
  left saying which library drew the page, and in the drawer they were blue
  words on a sheet that read as white however it was painted.
- **feat** On a phone the catalogue's year and availability filters share the
  breadcrumb's own line instead of taking a line of their own, at about half
  the width. Two faults underneath it: the first one sat eight pixels left of
  every chip above it, which is the misalignment the artist spotted, and
  "Disponibilidad" was cut to "Disponib" by MDC's cap on the gap a floating
  label sits in.
- **feat** A painting's page prints as a condition sheet: the painting whole,
  its label, the address it lives at, its record and its essay, with the bar,
  the trail, the viewer's buttons, the strip of other paintings and the footer
  taken away. Ctrl+P used to give a page and a half of furniture around the one
  thing anybody printing it wanted.
- **feat** `/compose`: pieces cut from different paintings arranged on one
  ground, and kept back onto the same shelf. The nights cut all 192 paintings
  into the separate things in them and the only thing that could be done with
  one was look at it. It publishes nothing, it belongs to no painting, and
  what it saves is not a page until it is registered.

## 2.72.0

- **feat** The bar is the same colour as the page under it. `color="primary"`
  painted the toolbar in the Material theme’s own lavender-white, which
  belonged to that palette and to nothing else here, so the first forty
  pixels of every page announced which component library built it. The phone
  drawer follows.
- **feat** The ground is `#edece8`. It was paper white, then briefly halfway;
  this is the whole step. The placeholder behind a tile whose picture has not
  arrived moved with it — at `#ebebe9` it was two values off the new ground
  and a loading tile would simply not have been there.
- **feat** The text styles from 2.70.0 are back, without the layout that came
  with them: section headings in ink at weight 600 rather than a grey fainter
  than the paragraph beneath them, a measure of 55ch — 66 characters to the
  line, counted, where 70ch was giving 90 — and the browser surfaces
  (selection, caret, scrollbar, underline offset) themed from the palette
  instead of left at the browser’s defaults.
- **feat** The picker that attaches a show to a painting’s history is grouped
  by the cv’s own sections. It flattened them away, so every show, prize,
  residency and fair arrived as one unbroken column of sixty-odd lines.
- **chore** The red dot’s key is gone from the catalogue. The word beside the
  dot stays, out of sight on the tile’s own label, because that is what a
  screen reader is told and what survives the page as plain text.

## 2.71.0

- **chore** The wall-and-label layout of 2.70.0 is reverted. The artist
  looked at it on the deployed site and did not want it, which is the only
  test that counts for a redesign. Everything it moved is back where it was:
  the centred landing page, the square catalogue grid, the Material bar, the
  chip row and the two outlined filters.
- **feat** Four things from it were kept, at his word. The site is set in
  **Archivo**, self-hosted as one variable file carrying both weight and
  width — it was `Helvetica Neue, Helvetica, Arial`, which is a list of
  guesses about the reader’s machine rather than a typeface.
- **feat** Four mediums that are in the catalogue and were in neither
  dictionary — oil on aluminium, on board, on cardboard, and on canvas on
  cardboard — are translated, so a Spanish page stops saying
  `OIL ON CANVAS ON CARDBOARD`.
- **feat** The ground is `#f6f6f4`, halfway between the paper white it was
  and the plaster the redesign tried. A painting photographed to its own
  canvas edge needs a ground a shade darker than itself to hang on rather
  than float in.
- **fix** The site’s second level of writing — every caption, label, hint
  and placeholder — is `#63635e`, 5.6:1 on that ground. It was `#6e6e6e`,
  which is 4.5:1 on white and 4.7:1 here: over the floor, and only just.

## 2.70.0

- **feat** The reader’s half of the site is a wall and a label.
  A painter’s catalogue that looked like Angular Material, because it was:
  the lavender-white toolbar, the letter-spaced Roboto caps, the outlined
  selects, the row of unlabelled icon buttons. The public pages are now one
  committed world — a gallery wall, a work hung on it, and a card beside the
  work that says the same four things in the same order on every page.
- **feat** The site is set in Archivo, self-hosted, one variable file carrying
  both weight and width. It was `Helvetica Neue, Helvetica, Arial` — a list of
  guesses about the reader’s machine rather than a typeface.
- **feat** No painting is cropped anywhere. The catalogue covered every work
  into a square and then scaled it to 1.1 so it had room to lean under the
  pointer; the landing page scaled its own painting to 1.05 so it could drift.
  Every work is shown whole, at its own proportions, on a common centre line.
- **feat** The landing painting is as tall as the room allows. Its width was
  computed in the component and capped at 544 pixels on any screen.
- **feat** The bar’s menus are `<details>` and the catalogue’s filters are real
  `<select>`s, so the years and the narrowing work with javascript off. Both
  were dead controls without a script, on a site whose point is being readable
  without one.
- **fix** The site’s second level of writing stayed above the contrast floor
  when the ground changed. `#6e6e6e` is 4.5:1 on white and 4.4:1 on the wall,
  so every caption, label and hint on the site would have gone under it.
- **chore** One gutter, one clock, one label block, and the browser surfaces
  — selection, caret, scrollbar, underline offset — themed from the palette
  instead of left at the browser’s defaults.

## 2.69.1

- **fix** The catalogue is actually cached, and every page stops throwing.
  Akita's `persistState` serialises only for the real `localStorage`; a custom
  storage is handed the state object itself and has to serialise it. Ours
  passed it straight on, so every visitor’s cache was the fifteen characters
  `[object Object]` — and the next visit read it back and parsed it:
  `Uncaught SyntaxError: "[object Object]" is not valid JSON`, on every page of
  the site, with the whole catalogue re-fetched every time. A value that cannot
  be a state is now treated as no state, which recovers the browsers already
  holding the broken one.
- **fix** The reels page says why a clip did not load. A refused request and
  one still in flight both left it drawing “Fetching the clip…”, for ever,
  which reads as a render that never finished rather than as a request that was
  refused — and the reason is almost always a sign-in an hour old. The reason
  was being recorded all along and nothing showed it.

## 2.69.0

- **feat** Every message to the api says which language it was written in, so
  the courtesy reply comes back in that language. Sent from the one service
  both forms go through rather than from each form, so a third cannot forget
  it.
- **fix** The enquiry about a painting says it has no name to be greeted by.
  It composes a subject line out of the question — "Price request: Las Meninas
  (#5)" — and the reply had been taking the first three words of that for the
  sender’s name.

## 2.68.0

- **fix** The essays have a reading measure. The block is given the painting’s
  own width so the text sits under it, and that width comes from the window’s
  _height_ — so a taller window made for a longer line: measured at 107
  characters at 1440×900 and 116 at 1440×1300, against the 70 the rest of the
  site’s prose is held to. It is capped at the measure and centred, and the
  painting still governs whenever the painting is narrower.

## 2.67.2

- **fix** The catalogue can be reached without javascript. In the bar it hangs
  off a submenu, and a submenu is an overlay that needs a script to open, so a
  reader without one could read any of the 402 prerendered pages and never
  arrive at the page they all lead to. It is linked from the foot of every page
  now, in the language that page is written in.

## 2.67.1

- **fix** The top bar can be used without javascript, which it never could.
  Its six items were buttons carrying no href, so a reader with scripting off
  could read all 402 prerendered pages and leave none of them. The four that go
  straight to a page are anchors now.
- **fix** And after 2.67.0 a phone with scripting off had no menu at all: the
  rule that hands a scriptless reader the row of links rather than a hamburger
  it cannot open was written in a `<noscript><style>` block, which the
  prerenderer escapes into plain text. It is a class on `<html>` set before the
  first paint, with the no-javascript half of the rule in the global stylesheet
  and the rest inlined with the component, because only the component's styles
  reach the first paint when javascript is on.

## 2.67.0

- **fix** A prerendered page settles where it was drawn. Which menu to draw and
  how many columns the catalogue has were decided in typescript from a window
  the prerender does not have, so every one of the 402 pages was written for a
  desktop and re-laid out on arrival: on a phone the whole page jumped 80px
  upwards 140ms after it appeared. Both are media queries now, and with
  javascript off a phone still gets a menu that works. Measured at 393px: the
  landing and prose pages went from 0.088 of layout shift to 0, the catalogue
  from 0.295 to 0, an artwork page from 0.347 to 0.298.
- **fix** Every page has its breadcrumb at all. It threw in its own
  constructor, on every page, so no page had one — and nor did the year picker
  or the sold filter that live in it. The build had been printing the same error
  402 times per run and exiting 0.
- **feat** What a page costs a reader is now a gate: layout shift and transfer
  weight per route, measured in a real Chrome at phone width, failing the deploy
  rather than reaching juanmamoreno.com (`e2e/page-cost.test.mjs`).
- **fix** A reader no longer downloads the pages they cannot open. The router
  was fetching every route's code after every page, the atelier and the
  certificate tools included: 2053kB of javascript on a page of prose.
- **chore** The bundle budget is a ratchet rather than a warning that fired on
  every build and failed nothing.
- **fix** Twelve more places where text was dimmed with opacity instead of
  saying which of the site's two ink levels it is.

## 2.66.0

- **feat** A line of reading text has a length: one `--measure` of 70ch,
  applied to the statement, the texts, the terms, the privacy note, the
  contact page and the two pieces of prose on an artwork page, which were
  running to between 110 and 162 characters a line.
- **fix** The public pages are held to the same 0.8rem floor as the studio's:
  twelve places under it, including an architecture diagram drawn at 1:1 whose
  labels were 9 and 10 real pixels.
- **fix** The side gutter is a spacing step rather than `5vh`, so it no longer
  changes when a phone is rotated.

## 2.65.1

- **fix** The studio's own pages are held to the site's text levels: ten
  places that dimmed text with `opacity` now use `--catalog-soft`, nothing is
  under 0.8rem, placeholders are drawn rather than left to the browser, and
  the last hard-coded reds are tokens.
- **chore** `PRODUCT.md` records who the site is for and what must not be
  invented, so design work has something to answer to.

## 2.65.0

- **feat** The thumbnails under a painting step a whole window at a time, so
  the whole catalogue is reachable from one page of them rather than half a
  window per click.
- **feat** The record form asks what the kind needs and nothing else: a show
  and a prize cite the cv and ask nothing more, a sale and a collection ask
  who, when and a note. It opens on the show, and "Acquired by" is gone.
- **fix** The record reads oldest first whatever order the api answers in, and
  within a year the sale comes last.
- **fix** The sold dot is drawn once — on the record's own line where there
  is one, rather than there and beside the measurements both.

## 2.64.1

- **fix** The three settings in the menu drawer line up with the words above
  them; two of them had never been given the indent the theme toggle has.
- **fix** The viewer toolbar is one evenly spaced row on a phone rather than
  three groups, the middle of which had drifted off centre when the walk
  gained its second button.

## 2.64.0

- **feat** Shift and an arrow walks the catalogue from the keyboard, announced
  on the two buttons with `aria-keyshortcuts`. The bare arrows still belong to
  the viewer, and nothing fires while a text box has the keys.

## 2.63.1

- **fix** The strip under a painting offers twelve thumbnails at least, and
  whole rows, on a phone as well: two rows there was six, which is not enough
  of the catalogue to walk by.

## 2.63.0

- **feat** The catalogue can be walked from the paintings themselves. The strip
  at the foot of an artwork page is a window on the catalogue either side of
  it — whole rows, never one year, both directions — and the toolbar has a
  button each way rather than only forward.
- **feat** The record under a painting is centred and a size smaller, as is the
  line over the thumbnails.
- **fix** The record stays on screen while a detail or a work in progress is
  being looked at. It is the painting's, and was being asked for by the
  photograph's token, which has none.
- **fix** "Next artwork" kept the reader's language: from a Spanish page it
  stepped to the English one.
- **fix** "See the post" is no longer written into the built pages. Whether a
  post is still there is only true when it is asked, and the build was baking
  the answer into 71 of them — at the cost of 384 requests per build.

## 2.62.12

- **fix** The build writes `404.html` itself. The four routes drawn in the
  browser — `/pieces`, `/atelier` and `/generative/:id` in both languages —
  are reachable by a direct link only because GitHub Pages answers an unknown
  path with that file and the router takes it from there. It was written by
  the deploy tool as a default of that tool: not by the build, not named
  anywhere, and not checked, so the day the default changed every one of
  those pages would have broken with nothing here failing.
- **fix** `serve-dist.mjs` answers `404.html` on a miss, as Pages does, and
  still answers 404. Serving files and nothing else meant the e2e suite could
  not open a page the site serves — which is what the first test to try one
  found.
- **chore** `subjectsOf` in the night's ledger is deleted; nothing called it.

## 2.62.11

- **feat** Screenlight shows the whole painting on a window wider than its
  canvas, with black at the sides. Filling a landscape window with a portrait
  canvas enlarges it until almost all of it is outside: at 1600×900 the page
  was a detail of her shoulder, with no sky and no composition. A window
  taller than the canvas is untouched — a phone is still filled edge to edge.
  The drawing is now clipped to the canvas too, so snow does not fall down
  the black beside the painting.

## 2.62.10

- **fix** Screenlight no longer freezes the page while it loads. It builds
  fourteen sprites out of seven cuts, and each one was done as a hand-written
  pixel loop over two gpu readbacks — one 2,350 ms frozen task on a desktop,
  several times that on a phone. Each cut is now turned into alpha once and
  applied as a composite: the worst task is 386 ms and 43 MB less canvas is
  allocated. The sprite that comes out is the same one, measured on all eight
  real pairs.
- **fix** Where the screen's light turns from dimming to brightening was
  written down twice — once beside the light and once again in the snow that
  the same light falls on — so retuning it would have half taken.
- **chore** The three published generative pieces are run in Chrome by the
  e2e suite. Nothing exercised them: they are rendered on the client, so the
  build's own check never opens one, and a piece whose setup throws is logged
  to the console and left as a blank page.

## 2.62.9

- **fix** The architecture diagram's type was raised now that it no longer
  shrinks: box names to 12px, rows and addresses to 11, notes and zone labels
  to 10. The zone labels were drawn at 3.7:1 against white and are now 6.1:1.
  Every label was measured against the box it sits in afterwards; the line
  under a box's name stays at 9, because one of them already fills its box.

## 2.62.8

- **fix** The product page's architecture diagram keeps its own width and
  scrolls on a phone instead of scaling down to fit. At 390px it rendered at
  0.53 and its labels came out between 4.8 and 5.9 pixels — the whole diagram
  in view and not one word of it readable.
- **fix** Nine places set text in `--catalog-faint`, which is the colour of a
  1px rule: 2.5:1 on the light ground, 3.4:1 on the dark one, against the
  4.5:1 text needs. They use `--catalog-soft`, and the token now says what it
  is for where it is declared.
- **fix** The catalogue page scrolled sideways on a phone — 114px at 320 —
  because the filters row introduced in 2.62.2 would not shrink below its two
  boxes. The check that should have caught it asked one page; it asks the
  eight a reader meets.

## 2.62.7

- **fix** The landing page shows its painting with javascript off. It is
  stacked — a blurred thumbnail with the full picture over it at opacity 0,
  raised by a class added once the image reports it has decoded — and nothing
  reports anything with no javascript listening, so the full image sat in the
  same html, already downloaded, behind the blur of the placeholder it was
  there to replace.
- **fix** The painting written into a prerendered artwork page is the web copy
  rather than the photograph at full resolution. It is the only image a reader
  without javascript is given, and it was megabytes.

## 2.62.6

- **fix** The artwork page's technical line was an `<h3>` directly under the
  `<h1>`, so the heading outline a screen reader navigates by skipped a level —
  and it is not a heading at all, it is the caption to the picture above it. It
  is a paragraph now, pinned to the two values the `h3` gave it so that saying
  so changed nothing on the page.
- **fix** Three labels in the artist's own tools took their colour from the
  hairline token, which reads at 3.4:1 on the dark ground and 2.5:1 on the
  light one — below AA as text either way. They use the secondary text colour,
  which passes at 6.7 and 5.1.

## 2.62.5

- **fix** An artwork page shows the painting with javascript off. Both of the
  viewer's layers are written by the loader and the preview under them is a
  runtime binding, so the markup carried no picture at all — 186 paintings in
  two languages, each a letterbox and a caption, while `og:image` advertised a
  picture to crawlers. The painting is in the html now and is dropped the
  moment a real layer exists; with javascript it is the same url the loader
  already fetches, so it costs nothing and arrives sooner. The build looks for
  it, and a new suite runs the site with javascript disabled.

## 2.62.4

- **chore** The studio's own pages follow the reader's: 39 of the 51
  stylesheets now take their spacing from the scale, against 5 before, and the
  one literal left is a negative offset tuned against the element above it. A
  further 169 values moved to the nearest step, all but two of them by two
  pixels or less; two near-identical section margins on the product page became
  the same step, which is the whole point. The scale also gained a step at 6rem
  rather than cutting the one place that wanted it down by thirty-two pixels.

## 2.62.3

- **chore** The spacing scale gained the three sizes the stylesheets actually
  needed — three quarters of a rem, a rem and a quarter, and the steps above
  two — and the eight stylesheets a reader sees now take their margins and
  padding from it rather than from fourteen hand-typed values. Eleven values
  moved to the nearest step; ten of them by two pixels or less, and the
  eleventh is eight pixels under the essay.

## 2.62.2

- **fix** The catalogue's two filters wrap as a pair on a phone, in a row of
  their own split in half. Loose among the breadcrumb chips the year rode up
  beside them and availability dropped alone onto the next line, against a
  different left edge — a staircase rather than a bar, on the page whose job is
  to show paintings. Unchanged from the small breakpoint up, where the whole
  bar already fits on one line.

## 2.62.1

- **fix** Every page declared `lang="en"`, the Spanish half included: the
  attribute was typed once in `index.html` and nothing ever changed it. A
  screen reader took its pronunciation from that and read his Spanish with
  English phonemes. The guards that already settle the language now say it to
  the page as well, and the build refuses a page that declares the wrong one.
- **fix** On a 320px phone the button that opens the next painting sat past the
  right edge of the screen, with nothing to scroll sideways to reach it: eight
  forty-pixel controls are 320 pixels exactly. The row wraps now, at full size.
- **fix** A Spanish section heading too long for a 320px screen was cut off
  mid-word — DESCONTEXTUALIZADAS is one unbreakable word — as was this
  repository's own name in the product page's title. Both break now rather
  than disappear.

## 2.62.0

- **feat** Who the painting went to is asked of every kind whose verb governs a
  name, not of the sale alone: acquired by and in the collection of end in a
  preposition just as sold to does, and asked only of a sale they could read
  nothing but short — "Acquired", "In a private collection". The same one
  question, the same two answers.

## 2.61.0

- **feat** The record form asks who the painting went to only when it was sold,
  and asks it once. It was two boxes, one per language, on the form whatever
  had happened — so a show that already said where asked who as well, and a
  prize asked who had awarded it when the cv entry it cites is the answer. A
  sale now has two answers: the private collector, which is a phrase and so a
  choice, because typed it would arrive in one language and print English on
  the Spanish page; or an institution, which is a proper noun and so one box,
  stored as English alone and reading the same on both pages.
- **fix** The brush works on a detail. The studio lets a photograph be
  straightened with no measurements typed — turn the squaring off and the
  picture keeps the shape its four corners describe — and three things went on
  demanding them anyway: a dab of the brush painted nothing at all, the tinted
  area it should have shown showed nothing, and no fingerprint was published to
  compare the painting against the collection. All three worked out the
  rectangle the photograph straightens into, which does not read the
  measurements with the squaring off. Nothing said so; the brush simply did
  not work.
- **fix** The measurements empty with the stage. They were the one thing
  clearing the studio left behind, so the next painting opened on an empty
  stage with the last one's height and width already typed and ready to be
  squared up to — and that is the one box the artist is deliberately never
  given a starting point in, because a measurement already there is one nobody
  reads before pressing on and a wrong size on a certificate looks exactly like
  a right one.
- **fix** The rotate button pressed twice in quick succession turned the
  brushed area twice and the picture once, leaving a mask ninety degrees out
  from the painting it was drawn on — a corner brightened that nobody asked
  for, and nothing to report it. Half of a turn happens after the bitmap is
  decoded, so both presses read the same photograph; the second is ignored now.
- **fix** The finished picture is let go of with its url. Revoking the one
  without dropping the other kept tens of megabytes of encoded painting alive
  until the studio was used again.
- **chore** Two doc comments in the corrector were attached to nothing: a blank
  line below each one, and under that the next declaration along, which neither
  described. One explained how the jpeg is encoded and sat above the stage
  labels; the other explained why the measurement boxes start empty and sat
  above the file chooser. Both moved onto what they are about.

## 2.60.7

- **fix** A second photograph chosen while the first is still being read. On
  the artist's own raw that is twenty-one megabytes off disk, the embedded JPEG
  scanned for, six thousand pixels decoded and then the corners looked for —
  seconds, during which choosing another is an ordinary thing to do. The second
  cleared the stage and wrote its own name, and then the first arrived and set
  the pixels, the size and the corners underneath it: one photograph's file
  name over another's painting, on the one page where which photograph it is
  becomes permanent. Each open carries a number now and only the current one
  may set anything; the bitmap it does not use is closed rather than dropped,
  and a message about a file that could not be read is no longer shown over the
  one that could.

## 2.60.6

- **fix** Straightening a detail and saving it. The corrector's own page says
  the measurements may be left out — turn the squaring off and the picture keeps
  the shape its corners describe — but the handover to the form below wanted
  them anyway and stopped without a word when they were missing. The form waits
  on a promise only the handover resolves, so **Edit and download** warped the
  photograph, encoded the JPEG, and then sat on its spinner for ever with
  nothing saved and nothing said. The measurements are carried when there are
  some, and the form takes them only when it is given them.
- **fix** A slider in the atelier counts as a number, the way the engine's own
  `NUMERIC` has counted it since the engine was corrected. The page clamps a
  typed number into range so the value moving is visible, and draws the
  engine's advice under one outside its sensible band; both still looked for
  the word `number`, so a slider got neither. Nothing ran wrong — the only
  advised settings are boxes, and the engine coerces the string a range reads
  back — but a slider sent `"7.5"` where the box beside it sent 7.5, and the
  first advised slider would have shown nothing.
- **fix** Two generative pieces asked for in quick succession: the canvas goes
  to the one the address asks for. A sketch's setup fetches its pictures, so two
  can be loading at once, and the test was whether the canvas was still free —
  the same test the other way round. Going from one piece to a second and on to
  a third on a cold cache, the second took the free canvas and the third was
  dropped, so the page drew the second under the third's address and the third's
  pictures were fetched and then abandoned without being let go of.
- **chore** Twenty-nine doc comments put back on what they describe. Each was
  left behind when the thing under it was replaced, or when something new was
  inserted above it, so it sat over an unrelated declaration and was read as
  that declaration's own: `correctedSize`'s explanation over `cornerShape`, the
  atelier component's whole architecture note over a 700 ms constant, the help
  for a certificate's photograph zoom over a storage key. Five described code
  that no longer exists and were dropped. One of them was `MAX_ZOOM`'s, left
  behind this morning when the constant moved into `photo-viewport.ts` — so the
  same mistake, made while fixing something else, is what found the rest.
- **chore** One formula for where a node's port sits, not three.

## 2.60.5

- **fix** Leaving the atelier while a run is going stops the asking. The page
  polled once a second and ended only when the engine said the run had, so
  walking away left it going for the life of the tab — a request a second, for
  ever, about a job nobody was looking at.
- **fix** A single dropped answer no longer calls a run failed. One unanswered
  request ended the watching and reported "the engine did not answer" over a run
  that was going perfectly well, which over an eighteen-minute edit is a thing
  that happens. Three in a row is the engine having gone, and still says so.
- **fix** The thumbnails the page keeps are no longer written to localStorage.
  One base64 jpeg per painting looked at — measured at 14 KB each — appended and
  never pruned, so browsing the catalogue put 2.3 MB or more into a store with
  about five. Worse than the size: the whole state is serialised on every
  update, so each new thumbnail rewrote every thumbnail before it, synchronously
  on the main thread. They stay in memory for the session, and the api now
  serves them with a day's cache-control so a second visit is answered by the
  browser's own cache.
- **fix** One entry per painting in that cache. It appended unconditionally, so
  a thumbnail fetched again — a miss on an entry that is there but carries no
  image — was added a second time and found first thereafter.

## 2.60.4

- **chore** Deleted what nothing uses, found by scanning rather than by
  guessing: `lerp` from the sketches' maths, `scaleQuad` from the quad helpers,
  and two test mocks — `responsive.service.mock.ts` and
  `translate.service.mock.ts` — that no spec has referenced. Twenty-four lines
  and two files.

Nothing else came up, and the negative results are worth the line: all 340
translation keys are named somewhere in the source, both dictionaries hold the
same 340, no runtime dependency is unused, and no exported function is declared
in two places. `cv-prose-button.component.ts` is unreferenced and stays — it is
parked on purpose, and the comment in `cv.component.html` says how to bring it
back.

## 2.60.3

- **fix** A browser that refuses storage no longer reports an error on every
  catalogue update. All seven writes the site makes itself were wrapped against
  a refusal; the eighth was not, and it is the one that writes the whole
  catalogue — Akita's `persistState` calls `setItem` bare inside a store
  subscription. On iOS Safari with "Block All Cookies", or in any browser that
  has filled its quota, that throws. The page always worked, because the
  catalogue draws from memory, which is why nobody noticed. Such a reader now
  simply fetches it again next visit.
- **chore** The magnification and the hand that moves the view are their own
  class, `photo-viewport.ts`, the way the brush and the rights fields already
  were. It was the part of a 1577-line component that a wrong edit could make
  unusable without failing a test, because nothing could ask it anything without
  a photograph, a canvas and a real pointer. Moving it turned up one rule that
  had only ever been implicit: a pointer-up lets go of the view without putting
  the hand away, since the space bar is still held and the next drag pans again.

## 2.60.2

- **fix** The WhatsApp button on every artwork page is shaped like the icons
  beside it. It imported `MatAnchor`, an alias for `MatButton` whose selector is
  `a[mat-button]`, while its template has `a[mat-icon-button]` — so the directive
  never matched and the link drew as a bare anchor in a row of four round icon
  buttons. Its own stylesheet sizes the glyph and nothing else. The compiler had
  been saying so as `NG8113` since the button was written, which is why the other
  item below is worth having: a build with a warning nobody acts on is a build
  whose warnings nobody reads, and one of these two was a visible fault.
- **chore** `CvProseButtonComponent` is no longer imported by the cv page. Its
  tag has been commented out since September, so the import was a warning on
  every build, and a build with a warning nobody acts on is a build whose
  warnings nobody reads. The comment beside the parked tag now names both lines
  to put back.
- **chore** R110 said a button offered the biography "beside the download on the
  cv page". It has not been on that page since 18 September. The capability is
  intact — the api writes one and the dossier carries it — so the entry now
  describes that instead of a button that is not there.
- **chore** Removed `month` from `CvEntry`, declared in this repo and the api and
  never set or read by either.

## 2.60.1

- **fix** The record's heading is centred, like the technical sheet above it and
  the essay's line below. It wears a style shared with the certificates pages,
  where that heading names a panel and is left-aligned — which left it the one
  heading on a painting's page that was not centred.

## 2.60.0

- **feat** The cv is written from the cv page. An add beside every heading and
  a pencil on every line, for the one person signed in: a form that adds an
  entry, corrects one, or takes one off the cv, in both languages, with Spanish
  optional and a year, an English title and a country the only things required.
  A write asks the api again rather than guessing where the new entry falls,
  since the order is the api's. Deleting an entry a painting still cites is
  refused in the api's own words, which name the paintings. A reader is shown a
  cv and nothing else, which is also what the prerendered pages contain.

## 2.59.2

- **chore** Screenlight is eleven requirements instead of one of two hundred
  and sixty-six lines. That entry had one `Proven by:` over a dozen
  behaviours, which meant it cited five spec files while silently leaving out
  `glitch.spec.ts` and `focus-pull.spec.ts` - sixteen tests nothing in the
  document pointed at, so deleting either would have been noticed by nothing -
  and it miscounted a third. Three parts of the piece turn out to have no
  automated proof at all, and the report names them now. It is also 65 lines
  shorter, because the reasoning was a second copy of the comments in
  `domain/generative/*.ts`, which is where somebody about to simplify a number
  is actually looking; the behaviour, the measurements and the proofs stay
  here.

## 2.59.1

- **fix** The record reads as one line an entry:
  `Expuesta en · Transeúntes, Harz Mensa, Halle Saale (2008)`, the year last in
  brackets the way the cv page puts the country last. It was a year in its own
  column with the sentence beside it, which read as two sparse columns rather
  than as one record, and it ran straight into the essay underneath; there is
  room under the list now.
- **fix** Naming who bought a painting is optional, and the verb drops its
  preposition when nobody is named - "Vendida a" with nothing after it is not a
  sentence, so a line with no name reads `Vendida (2026)`.
- **fix** No month on the form. More precision than anybody has, so two things
  in the same year keep the order they were entered in.

## 2.59.0

- **feat** A painting's page says what has happened to it. Between the
  technical sheet and the essay: where it was shown, what it won, when it was
  sold, oldest first, because a record reads as a life rather than as a log. An
  exhibition links to that show's own place on the cv. It is absent for a
  reader when there is nothing to say, which is most of the catalogue, and
  present for him even when empty, because an empty record is the one he needs
  to add the first line to. The build writes every record into the bundle, so a
  painting carries its own provenance in the html with no javascript, the same
  rule as the essay above it.
- **feat** He can write one from the painting's own page: a kind of event, the
  show picked off the cv, who, a year and an optional month, and a note. The
  picker offers the cv and nothing else, because the point of a link is that it
  is a link. An exhibition takes the year of the show it cites rather than
  carrying one that could disagree. The form opens already saying "a private
  collector", which is most of what he will ever add. There is no field for a
  price anywhere, and a test looks for one.
- **fix** Neither the records nor the cv are fetched while the pages are being
  built. A build renders 402 pages, each one its own application, so a request
  in a component is 402 requests - measured at 384 calls for an answer the
  build had already written into the bundle. Worse, the answer replaced that
  bundled copy, so a deploy still rolling out answered with nothing and left
  the provenance off every page, which is how this was found.

## 2.58.0

- **feat** Each cv entry has an address: `/cv#2024-el-valle-inquietante`, built
  from the year and the English title as the page is drawn, and carried as the
  id of the entry's own paragraph. It is what a painting's record will link to
  when it says which show the painting was in. From the English title in both
  languages, so one anchor addresses the entry wherever it is linked from.
- **fix** The entry ids themselves now say nothing - sixteen opaque hex
  characters from the api instead of `2024-el-valle-inquietante`. An id built
  out of the year and the title goes stale the moment either is corrected, and
  one that looks derivable gets derived instead of looked up, which would have
  detached a painting from its history the first time a typo was fixed. The two
  halves are now separate on purpose and have opposite rules: the anchor
  follows the title, the id never moves.

## 2.57.0

- **feat** The cv comes from the api, in both languages. It was an array of
  translation keys in this repository, so adding a show meant an edit, a commit
  and a deploy of four hundred pages - and the labels those keys pointed at
  lived in `en.json` and `es.json`, which only a deploy could change either, so
  the one document on the site that changes several times a year was the one he
  could not change. Each entry now carries its own English and Spanish, with
  Spanish absent meaning the same as English, which is most of them. The five
  headings and the six countries are still keys, because a closed set the page
  names is the page's own words. `prebuild` writes the api's answer into the
  bundled copy the prerendered page is drawn from, so `/cv` is still a whole
  page with no javascript, and a build that cannot reach the api keeps the cv
  it already has. Links became fields instead of `<a>` tags inside the titles:
  one of those anchors had never been closed, nine opened a single reused
  window, and the printed cv and `artist.json` both had to strip them to read
  the text - `artist.json` now carries the link instead. The biography's list
  is fixed as a side effect: two titles used to reach the model as raw keys.
  Nothing a reader sees has changed, bar one duplicate link on Interpaisajes.

## 2.56.0

- **feat** A clip can say what this painting must not become. **Not this**, on
  both clip nodes, goes last in the negative prompt and is empty unless he
  types in it. The standing negative is about what a clip should never be and
  is the same for every canvas; a nude that comes back in a dress is about one
  canvas, and there was nowhere to say so without editing a constant every
  other clip reads. Every scene of a chained clip gets it.

## 2.55.1

- **fix** The style switch can reach the engine. `PUT` was missing from the
  engine's allowed CORS methods, so the browser's preflight was refused before
  the request was made: the page said "Failed to fetch" and the engine's log
  was empty, because nothing arrived. `/hand` is the only PUT there is, which
  is how it went unnoticed — and it is why the switch appeared not to work.

## 2.55.0

- **feat** The style is a switch, and the names are dead while it is off. It
  was a button reading "Style: off" — a control that describes a state rather
  than one that shows it — beside a field that still took typing, so nothing
  said the names were being ignored. It is the same switch the engine has at
  the top of the page; switched off the names stay visible, faded and not
  editable, and the engine was already ignoring them.
- **fix** The switch can no longer erase the names. `PUT /hand` defaulted the
  names to empty and wrote them whether or not they were sent, so a request
  carrying only the switch wiped them in silence. The page always sent both, so
  it never showed there. Needs the engine restarting to take effect.

## 2.54.2

- **fix** The page of cut assets can be reached. It was at `/assets`, which can
  never work: the build writes the images, the fonts and the translations into
  `assets/`, so a static host resolves that address as the directory it is —
  301 to `/assets/`, then 404 — and the router never saw it. It is at `/parts`
  now, and is still called Assets everywhere a person reads it.
- **fix** robots.txt disallows every guarded address. `/atelier` and `/pieces`
  went behind the guard and were never added; `/certificates` and `/parts`
  arrived later still. That is the second time this list has failed the same
  way — quietly, by not growing — so a test now reads the route table and
  asserts every `adminOnly` route is disallowed in both languages.

## 2.54.1

- **fix** The 2018 interview on `/texts` carries its byline. María Regina Pérez
  Castillo wrote it, and it was the one entry on the page with no author.

## 2.54.0

- **feat** The queue of certificates waiting to be written is gone. It could
  not write anything: the contract has no mint function — a certificate is
  minted through OpenSea, by hand — and the backend's own path wants a
  `MINTER_KEY` and a `COLLECTION_OWNER` that are set in no environment, so the
  button's only possible answer was "no minting key is configured". A control
  that cannot do what it offers reads as a step in the work and is not one.
  Preparing a certificate and **Save for later** are untouched; R84, R99 and
  R100 are withdrawn and R117 says what is still true.

## 2.53.2

- **fix** Sign out is in the menu and nowhere else. The certificates page
  carried the signed-in address and a Sign out of its own, from when it was a
  page arrived at directly; the menu reaches every private page and already had
  both, so the copy at the foot of the page worked on most was noise.

## 2.53.1

- **fix** The sections of the certificates page are told apart. Each arrived
  from a page of its own carrying its own idea of a heading — 1.1rem uppercase,
  1.25rem sentence case, and the shared catalogue heading at whatever size a
  browser gives an h2 — which read as three pages stacked on top of each other.
  One heading style now, a size below the page title, and a rule above each
  section: only the form had one, which is why the queue ran into the
  photograph. The assets page takes the page title every other one uses.

## 2.53.0

- **feat** The guarded side is organised around what is being done. The menu
  reads status, then what is waiting to be decided about, then the workshop
  that makes it, and every entry is a noun naming one kind of thing: "waiting"
  was part of two names and said the same thing twice while hiding that three
  of those pages are the same shape.
- **feat** `/certificates` is the queue and the form in one page. Choosing
  between `/mint` and `/pendingmint` meant knowing which of the two you wanted
  before you had found the painting; they are the queue and the act of one job.
  Both old addresses still answer, and `features/studio` is finally named after
  the page it draws.
- **feat** `/assets` lists what the nights cut, under the painting each came
  out of — drawn from the small copies (api 3.10.0), fetched when a tile is
  scrolled to. A painting with nothing cut from it is listed too, because the
  ledger that knows what is done lives in a file on one laptop and this says
  the same thing from the bucket. A part can be forgotten, renamed, or handed
  to the atelier to work from.
- **fix** A cut that answered to several subjects is named for all of them. One
  mask came back for a woman in green, a man in red and a kiss on a canvas
  holding an embrace, and the picture kept was all three — filed under whichever
  the model listed first, it was named for half of what is in it.

## 2.52.3

- **fix** The atelier shelf fetches a piece when you scroll to it. It asked
  for every kept piece the moment the page opened, which was nothing while the
  shelf held a morning's work — and gigabytes once the nightly run began
  filling it, since a layer is ten megabytes and there will be hundreds.

## 2.52.2

- **fix** The scheduled night actually reaches the runner. The batch file calls
  the engine's launcher, which cds into the engine's own folder to find its
  python — and a called script shares the caller's directory, so every path
  after it resolved one folder too deep: the runner was not found and the log
  had nowhere to be written. The task failed in seconds having done nothing,
  and left no output to say so. It also no longer waits with `timeout`, which
  wants a console the scheduler does not give it and so refused to wait at all.

## 2.52.1

- **fix** The night keeps without a browser. It was built to drive Chrome and
  press the atelier's own save button, because that is where the credential
  lived — and it could never have worked: Google refuses its sign-in screens to
  a browser something is driving, so the one step that needed a real browser was
  the only step a driven one could not do. The night now asks `gcloud` for an
  identity and posts to the same endpoint the page posts to. Nothing opens at
  three in the morning, there is no hourly renewal left to lapse, the engine's
  twenty-four-file listing no longer paces the run, and a cut's size is read off
  the png's own header rather than measured by loading it into a browser. Needs
  `CLI_CLIENT_ID` on the backend (api 3.9.0).

## 2.52.0

- **feat** The catalogue cuts itself up overnight. From one in the morning,
  unattended, the vision model names the separate things in each painting, the
  segmenter cuts each of them out, and the atelier page keeps what survives, so
  that a painting becomes a library of parts. A ledger beside the hand records
  refusals as well as keeps, which is what lets the catalogue finish rather
  than offering the same bad subject every night for ever.

  Nothing looks at the cuts: the bars are coverage, size and the segmenter's
  own confidence. Arithmetic does catch the failure that mattered, though —
  asked for a woman, a man and a kiss on a canvas holding an embrace, the same
  mask came back three times, all three plausible and all three the same
  picture, so the engine now reports where each mask actually is and a cut in
  the same place at the same size is refused as a copy of one already kept.

  A kept layer carries its subject in its kind, where it used to be thrown away
  at the moment of saving — five things cut out of one painting all arrived
  called _layer_ — and an asset is filed under the painting's name rather than
  the line under the preview, which carried its pixel dimensions with it.

## 2.51.0

- **feat** The style can be switched on and off beside the painters' names, and
  a clip asked for a manner stops being told not to be a painting. The names
  alone never worked: the clip's negative said _style, artwork, painting,
  picture_ in every clip, so the two cancelled and the output was photographic.
  Off is the default and makes byte-for-byte the clip it made before.

## 2.50.0

- **feat** The contact page of a dossier can carry a name other than his own.
  A field under the contact switch, where blank means the name the paintings are
  signed with — which is what the placeholder shows.

## 2.49.0

- **feat** A dossier can be made from one painting. It took two, because a
  dossier of one was taken to be a technical sheet; they are different
  documents, and which of them the button makes is now said rather than counted
  from the length of the list.

## 2.48.1

- **chore** — the stylesheets near the six-kilobyte budget, cut. Fifteen dead
  rules removed (seven in the atelier alone, styling markup that had moved into
  a child component), a dark-mode block that `_controls.scss` was emitting into
  six sheets for a class nothing uses, and the repeated ones — `.visually-hidden`,
  the link-drawn button, the three overlays' scrim and panel — moved to the
  global sheet, where they are written once instead of per component. The
  atelier's page goes from 50 bytes of headroom to 1.09 kB. Nothing changed
  appearance: every moved rule was checked declaration by declaration.

## 2.48.0

- **fix** — a four-and-a-half-hour clip that the page would not show. It looked
  for boxes of type `video` and two kinds of box film: **Scenes** is the other,
  and it is the one you use for length. A clip is found by its file now, every
  clip a run filmed is shown rather than the first, and _Nothing was kept_ no
  longer appears above a clip waiting to be kept.
- **feat** — **Still on this machine**: everything the engine has made and not
  thrown away, with **Keep** on any of it. The file was always on the disk and
  there was no way back to it from the page that asked for it — nor from any
  run whose page had been reloaded.

## 2.47.0

- **feat** — a kept clip can be carried on, and clips can be joined. **Work
  from this** on a clip hands back its last frame, which is what a
  continuation has to start from — it used to send the engine the mp4 and be
  answered _that file is not an image_. Clips are then picked on the shelf, in
  the order they are to play, and joined into one longer clip through ffmpeg on
  the engine; the result is kept like anything else, so a long film is built in
  several joins.

## 2.46.1

- **chore** — one download, not three. The corrector's _Just download the JPEG_
  and the _Download JPEG_ beside the finished preview did what **Edit and
  download** does; both are gone, with the rule that styled them.
- **feat** — the measurements say what they are for where they are typed: with
  the squaring on they are the shape the picture is squared up to and nothing
  renders until both are filled in, and with it off they are not read at all.

## 2.46.0

- **feat** — **Edit and download**, beside Save for later and Prepare and sign.
  The corrector is a perfectly good image editor and was reachable only by
  somebody on their way to a certificate. It files nothing and asks for no
  title, and it is the same render the other two ask for.
- **fix** — straightening a photograph no longer requires the painting's real
  measurements. They are what the picture is squared up _to_, and with
  **Square the picture up to these** off they were never read — but they were
  demanded anyway, which made editing an image conditional on answering a
  question only a certificate asks.

## 2.45.0

- **feat** — a box refuses to build its model when something else is using the
  card, with the two numbers and what to do. A clip started while a game was
  running spent **forty-four minutes on one step** — the card was at 7,865 of
  8,188 MiB, and the engine had forty gigabytes committed with seven hundred
  megabytes resident. Nothing about the clip was wrong; by token count it was
  0.98 of the measured point. A run in that state does not fail, it pages.

## 2.44.0

- **feat** — **Start on the painting**, on the clip boxes. On, a clip opens on
  the painting and then begins to move; off, it opens where the moving has
  already started. The length asked for is what comes back either way.
- **fix** — the refusal when a clip will not fit now says to choose a shape
  before shortening it. What costs is frames times pixels, and a painting kept
  at its own proportions is often the widest and tallest it can be: four
  seconds near-square is 1.58 of the budget and 0.95 as a reel. **The four
  seconds that was refused fits at the shape it was going to be posted in.**

## 2.43.0

- **feat** — the Edit, Video and Scenes boxes ask questions a painter has.
  **Boring to fun** over guidance and denoise strength, **Shape** over the
  Instagram proportions, **Draft first** as it was. **Thirty settings across
  the three boxes become nineteen.**
- The direction of Fun was found by generating five results and asking him,
  not by reasoning: he ranked the untouched painting last and the gentlest
  result second last. So boring is no edit rather than a soft one, and the
  forced end — hard edges, flat speckled colour — is the lossy look he wanted.
  It stops at a guidance of seven because seven is the highest anybody has
  looked at.
- **chore** — ten settings removed: guidance and far (they are Fun), steps and
  longest (held at what works), reuse (measured to change nothing visible),
  pick (0–20 of which only 0–3 did anything — it follows the seed now), width
  and height (they were Shape, badly), room (its own note said both ends were
  wrong). Twenty-seven stale notes went with them, and a test now refuses to
  let a note outlive its setting.
- **fix** — the card is handed back before every box that wants it, not only
  when a pipeline was dropped. An edit keeps the editor, so nothing was
  dropped, so the allocator's cache was never emptied and what each run left
  behind accumulated until the card had no free memory: **the first of five
  edits took 361 seconds and the second 4,179.**

## 2.42.0

- **fix** — a painting too far from square is refused before it is generated
  rather than after. A panorama of his, 1999×447, came back as vertical colour
  tearing a quarter of an hour later; the limit is 2.2 to one, bracketed by
  three clips (2:1 clean throughout, 3:1 tearing after five frames, 4.33:1
  never a picture), and the message names **The painting in a scene**, which
  draws any shape.
- **feat** — a staged clip's settling frames are cut while they are still
  latents, the way ComfyUI's `TrimVideoLatent` does it, so the card no longer
  decodes frames that are about to be thrown away. The trim is decided first,
  so a clip comes back at the length that was asked for.
- Plain clips are **not** trimmed. They were, briefly, on a measurement taken
  from the panorama above — which was being torn apart by its shape rather
  than settling. On a near-square painting at thirty steps the opening is flat
  from the first frame.

## 2.41.0

- **feat** — the text encoder is kept in half the space. Proper quantisation is
  shut (`transformers` reads GGUF for `qwen2` and `qwen3`, not for
  `qwen2_5_vl`, and bitsandbytes would be a dependency to ask about), but
  layerwise fp8 casting is already in `diffusers` and needs nothing: **the
  spill goes from 16.58 GiB to 8.8 and a cold first step from 147 seconds to 106.** It is lossy, and measured rather than assumed — a mean difference of
  1.07 in 255 against the bf16 render, largest 7, nothing over 8.
- **fix** — the hand-rolled pinning from 2.40.0 is removed. It measured no
  faster than letting `diffusers` pin each group as it fetches it, and it broke
  the end of a run: every step completed and then the decode died with
  `CUDA_ERROR_OUT_OF_MEMORY from cuMemcpyDtoHAsync`, because pinned pages are
  gone from the pool CUDA itself needs to copy the picture back.
- **A cold four-step run is 186 seconds against 845 this morning**, and a step
  23.3 against 133.

## 2.40.0

- **feat** — the blocks that are still streamed are held in pinned host memory
  rather than on disk. Pinning the whole model in one call is what `diffusers`
  does and what failed here; pinning weight by weight against a budget is what
  ComfyUI does and what works. 21 blocks on the card, 6.4 of the remaining 7.8
  GiB pinned, **23.7 seconds a step against 27.8 — and 133 this morning.**
  Nothing is written to disk for the transformer at startup any more.
- The picture is unchanged, checked the only way worth checking: the same four
  steps at the same seed render the same file, byte for byte, in every
  configuration measured today.

## 2.39.1

- **fix** — the blocks kept on the card in 2.39.0 were empty. The offload hook
  spills its group the moment it is registered, not on the first forward, so
  by the time they were moved across they held `torch.empty_like` and nothing
  else — and because they still ran, the step time was identical and the
  measurement looked fine. They are fetched before they are kept now, and the
  check is that the same seed renders the same file to the byte with 22 blocks
  resident and with none.

## 2.39.0

- **feat** — whatever fits on the card now stays on it. Every block was being
  fetched, used once and dropped while five gigabytes of the card sat empty;
  22 of the 60 are resident now, on ComfyUI's own arithmetic read out of their
  source. **A step is 27.8 seconds against 33.4, and against 133 this
  morning.**
- **feat** — a dial for reusing a step that changed almost nothing. A skipped
  step measures 0.8 seconds against 33.4, because the blocks it skips are
  never fetched. Off by default, and ranged on measurement: at the threshold
  the documentation suggests, nothing is skipped at all.
- **chore** — `PERFORMANCE.md` rewritten against his own ComfyUI install: its
  constants, why the wholesale pin failed where theirs does not, and the one
  honest number for the comparison. It was about 8× per byte of model this
  morning and is about 1.7× now.

## 2.38.0

- **fix** — the text encoder was being offloaded as a single 16.58 GiB group,
  because block detection only looks one level into a model and this one keeps
  its layers two levels down. Put on an 8 GiB card in one call, Windows
  oversubscribes rather than failing, and the card is left with no free VRAM,
  so every step after an encode ran in paged memory. Offloaded by leaf now.
  **A cold four-step edit went from 845 seconds to 257**, and a twenty-step one
  from about forty-nine minutes to about thirteen.
- **feat** — a draft is quicker in both of the ways it can be: four steps of
  the twenty, and a quarter of the pixels. Measured at a fifth off a step; the
  note under the switch says what it costs, which is a little of the
  composition.
- **fix** — the allocator's cache is emptied only when something was actually
  dropped. It was being emptied before every edit, which returns every warm
  block in it for nothing.
- **fix** — "preparing the model — takes a few minutes" is only said when it is
  true. A run whose prompt is already known reaches its first step in 1.2
  seconds.

## 2.37.0

- **feat** — an edit remembers the prompt it has already encoded. The text
  encoder is sixteen gigabytes streamed from disk and it ran twice on every
  run; Draft first and then the same instruction at twenty steps asks it the
  identical question. Measured at 254 seconds a run.
- **fix** — two twelve-gigabyte pipelines, one eight-gigabyte card, and neither
  dropped the other: a clip followed by an edit found six and a half gigabytes
  of the card gone and died of CUDA out of memory after 218 seconds of
  preparing. `/evict` could not free it either.
- **chore** — `PERFORMANCE.md`: where an edit's time actually goes, measured,
  including the ten-times-faster fix that does not fit on this machine and what
  it would take.

## 2.36.0

- **feat** — a dial for how far from the painting an edit ends up, and both of
  the numbers that decide how an edit looks are sliders rather than fields. A
  slider is range-checked by the engine like any other number, which it was
  not.

## 2.35.0

- **feat** — two more states for Screenlight's glitch, both made under the new
  hand: a third whole canvas and a fifth girl. The figures now go between
  four states and she between five, each with its own soft distance.
- **fix** — the box offering the ready-made flows kept showing the line for
  starting the engine by hand to an engine that had just been started. The
  switch fetched the palette and not the flows; now it fetches both.

---

## 2.34.0

- **feat** — a run refuses to start if the style names a painter the model
  has never read about. Asked about the seven in his hand, it could place
  two. A name it does not know is not a style — it is whatever the
  model associates with the shape of the name — and half an hour is too long
  to find that out at the end. Each name is judged once when the hand is
  saved, written down beside it, and marked on the page.
- **fix** — a save refused with 403 renews the credential and sends the same
  bytes again, once. If it still fails, the message says the piece is still
  on the engine and to press Save rather than reload — reloading was the only
  thing that actually lost it.

---

## 2.33.0

- **fix** — the atelier's boxes were white with pale text on them in dark
  mode. `--surface` was asked for in six stylesheets and defined in none, so
  every one took its white fallback. It is defined in both palettes now, and
  a new test found three more of the same fault on the catalogue and publish
  pages.
- **fix** — turning a phone killed a generative page. A canvas with no height
  makes `drawImage` throw, the throw escaped the frame, and nothing asked for
  another one. A frame that throws no longer takes the loop with it, and a
  size that is not a size is not passed to the sketch at all.
- **fix** — the painting could still be chosen in a strip above the canvas as
  well as in the Painting box. The strip is gone; the box is the only place.

---

## 2.32.1

- **chore** — the third generative piece is called _Screenlight_. It was
  _Ipad light_ while it was being made. Its address is unchanged: a name is a
  name, an address is a promise.

---

## 2.32.0

- **feat** — a generative page covers itself while the sketch fetches its
  pictures, with a spinner in the middle of the room it has, and fades into
  the piece rather than cutting to it. A black rectangle is what a failed
  page looks like too.

---

## 2.31.0

- **feat** — Ipad light glitches between five states rather than two: the
  canvas at dusk, the canvas in daylight, the big figure corrupted and two
  more of her, all of them his. The figures go between three and she goes
  between four, on separate clocks, and a layer with fewer states than its
  clock wraps round its own — so the sky can stay at dusk while the figures
  are something else.

---

## 2.30.0

- **feat** — Ipad light's softness follows the depth map instead of the cuts:
  the sky goes, the field goes a little, the hand in front of her does not.
- **feat** — a kept piece's buttons are icons with their words on hover, and
  one of them copies the piece's address.
- **feat** — the painting is chosen inside the Painting box on the canvas,
  with its thumbnail and its name, instead of in a strip above a diagram
  whose first box is labelled Painting.
- **fix** — Stop looked as though it did nothing. It stops between denoising
  steps and one step of an edit is the best part of a minute, so it now says
  what it is waiting for; and stopping a clip was reported as a failed run
  rather than a stopped one.

---

## 2.29.0

- **feat** — **Draft first**, on the two nodes that take minutes. The same
  picture in four steps instead of twenty, with everything that decides what
  the picture is left alone, so the full run is the thing the draft promised.
  Fewer steps rather than fewer pixels: the model is streamed from disk every
  step, so the pixels are the rounding error and the steps are the run.

---

## 2.28.0

- **feat** — every picture and clip the atelier makes is told not to be
  cartoonish, an illustration or a comic, and is told whose hand to lean
  towards. The negative is in the repository because it is a fact about the
  models; the painters are not, because they are his — they live in a file
  the engine keeps and git ignores, editable from the page, and a clone that
  has never been told behaves exactly as before.
- **feat** — a kept piece can be worked from, which makes it the painting the
  page works on, and seen full size.
- **fix** — a list holding both pictures and clips laid out as two different
  things at once. Every tile has the same box now and the buttons sit along
  the foot of the row, with the order they were made in left alone.
- **feat** — a token id typed into the atelier fetches itself once the typing
  stops, and the Fetch button beside it is gone. Enter does not wait; an
  empty field and an id already loaded are not requests.
- **chore** — the atelier's stylesheet had grown past the size a component
  stylesheet is allowed, which fails the build. Every button on the page is
  one rule now instead of four copies of the same mixin, and the engine's
  on/off switch has its own file, because it is its own thing.
- **chore** — the command the page gives for starting the engine by hand
  carries the folder to run it from, and the two places that show it share
  one string.

---

## 2.27.0

- **feat** — _Ipad light_, a third generative page, built from what the
  atelier kept of _Reflejo de luz de iPad_: his cuts of the painting — the
  girl, the blue shirt, the limbs, and a ground with his own paint pushed in
  ring by ring under where they were cut out — each at its own parallax,
  drifting on three turns at once at a speed that never falls away and
  following the pointer at a rate it cannot exceed, snow falling through
  them, and the paint the tablet lights — keyed on #DBDBDB, riding on the
  girl's cut — going dark and lighting up again as a screen does, at
  intervals never twice the same, taking a red, a blue or a yellow cast laid
  on so that it changes the colour of her face without changing its
  brightness; shafts of it thrown up into the snow, the flakes that fall
  through it lighting up, the depth of field opening and closing behind her,
  and the screen caught in the eyes of both birds; and the whole canvas
  breaking into its other state and back, landscape and girl on separate
  clocks, in torn strips rather than a dissolve — and running broken almost
  all the time, which is the setting he chose to publish, with the quieter
  timings written beside it.
- **fix** — marking a painting by hand selected the wrong part of it. Clicks
  were measured against the panel rather than the picture, so on a portrait
  painting every mark was recorded at a fraction of a painting it had not been
  put on — and the dots still landed under the cursor, so nothing looked
  wrong. The picture is its own box now, the panel no longer scrolls, and the
  marks say `+` and `−` as well as being green and red.
- **fix** — the atelier's shelf is empty on the catalogue page. Every route on
  the backend answers `{ success, message, data }` and the shelf read the body
  as the list, so it held the envelope: nothing rendered, and a save spread it
  and threw. The envelope is opened now by one shared function, and a shape
  that is still wrong says which shape it was. The essay panel had the same
  bug.

## 2.26.1

- **fix** — the assets kept for a painting show on its row in the catalogue.
  The list is fetched once per visit and a refusal was remembered as the
  answer: asked before the sign-in had been restored it got a 403, and every
  painting then said it had nothing kept for it. A failure is retried by the
  next panel that opens, and the panel says why rather than looking empty.
- **fix** — the catalogue search matches the start of a token id, not only
  the whole of it. Typing the first digits of a painting found nothing while
  three beginning with them were in the list.

## 2.26.0

- **feat** — the shelf shows each kept piece as a picture, or a player for a
  clip, with a Download beside Forget. A clip could not be seen at all before
  and a picture that failed to fetch left a blank card.
- **fix** — a failed fetch says which of the three things it was: the sign-in
  has lapsed, the piece is no longer in the bucket, or the status the backend
  gave. It used to be swallowed, so a shelf of pieces with no pictures and no
  labels looked exactly like a shelf of things that never saved.

## 2.25.3

- **fix** — the clip budget is a quarter over the measured point rather than
  twice it. The two was a guess; the measurement came in at eight hours. A
  hundred and one frames at 1152×640 ran for twenty-two minutes of diffusion
  and then seven and a half hours of decode, and came back as the staged
  first frame held still — the model is trained near 480p and stops composing
  a scene far past it. The refusal now names both reasons.

## 2.25.2

- **fix** — a staged clip drops a second and a quarter of settling rather than
  three quarters. The last of the staged ground was showing as a pale band
  across the bottom of the frame for the first third of a second.

## 2.25.1

- **fix** — the easel is drawn into the staged frame instead of being left to
  the model. Sitting the canvas on the horizon made it read as a far ridge:
  the painting hung in the air over a valley with no easel at all. Now the
  horizon is in the distance, the canvas is in front of it, and two strokes
  of dark paint show where the legs go — which the model sharpens into wood.

## 2.25.0

- **fix** — the staged frame is a place rather than a blurred copy of the
  painting, so nothing peels off it like a blanket in the first second, and
  the painting stands on the horizon so the easel the model invents has ground
  under it. The three quarters of a second the staging takes to resolve is
  generated and then dropped.
- **feat** — a box on the atelier canvas can be dragged wider or narrower by
  its bottom corner, and the width is kept with the graph. The default went
  from 210 to 260: the longest labels were cut off mid-word.
- **fix** — the wheel scrolls an open explanation instead of zooming the
  canvas underneath it.
- **feat** — a free-text setting fills the width of its box, with no caption
  taking a third of it, and is five rows tall rather than three.
- **fix** — the three presses in _Which copy?_ are one row of equals, and the
  one that backs out is amber. The help above them is a note rather than
  prose at full size.

## 2.24.0

- **feat** — a switch on **Video** and **Scenes**: _The painting in a scene_.
  Off, the painting is the whole frame and the sentence is what happens on the
  canvas. On, the painting is an object standing in a wider sixteen-by-nine
  frame and the sentence is what is around it — an easel, a mountain, people
  arriving. The model is image-to-video, so a frame full of painting can only
  be read as the scene; this builds a first frame that says otherwise.
- **fix** — a clip is generated at a multiple of 32, which is what the
  pipeline actually requires. It was 16, and anything else was quietly
  adjusted — "Adjusting (464, 832) -> (448, 832)" — so every clip came out a
  slightly different shape from the one computed for it, and the note went by
  in a log nobody reads.

## 2.23.0

- **feat** — a clip can run longer than one pass, in scenes. **Scenes** takes
  one sentence per scene, one to a line, and each starts from the last frame
  of the one before, so six scenes at three seconds is eighteen seconds of
  film on a card that cannot hold six seconds in a single pass. The paint
  softens with every hop, which is why six is the most it will chain. The flow
  **Film it in scenes** arrives wired.

## 2.22.0

- **feat** — the essay for a painting is written on his own machine, from a
  panel under it in the catalogue. The brief and the painting come from the
  backend, the model on the card writes, the backend counts the countable
  rules and fetches every link, the model fixes what was named and then
  translates it, and both languages are stored as a draft. No paid call
  anywhere, and nothing published: the public route still waits for him to
  read it.

## 2.21.1

- **fix** — a setting cannot be given a value that can only fail. A number
  field draws min and max and a browser enforces neither, and the engine took
  whatever arrived: twelve seconds reached a video node whose maximum is five
  and asked the card for nineteen gigabytes, and a guidance of fifty reached
  an editor built for ten and came back black. The engine now refuses, naming
  the box, the setting and the range, before any box runs; the page brings a
  typed number back into range as it is typed.
- **fix** — a clip too big for the card is refused before the model loads,
  measured against the largest combination known to fit, and a card that runs
  out anyway says which number to lower instead of printing allocator
  arithmetic.

## 2.21.0

- **feat** — a duration is said the way a person says it: 47s, 20m 47s,
  2h 04m. An edit is a hundred seconds a pass and a clip is twenty minutes, so
  a run used to read 1247s and the reader divided.
- **fix** — a clip comes out the shape the painting is. The model needs sides
  that are multiples of sixteen, which a painting almost never is, so the
  frames are generated at the model's size and written at the painting's.
  Width out and Height out ask for something else: one typed and the other
  follows from the painting, both typed and both are obeyed.
- **feat** — **Edit** has the style switch, and **My style** is gone as a
  separate box. It was this one with two reference images and a sentence in
  front: same model, same mask, same minutes. The _In my style_ flow stays and
  drops an Edit with the switch set.
- **feat** — **Make it move** paints in behind the nearest thing and the
  parallax draws it underneath every slice. A shifted slice used to leave a
  smear of the edge it dragged along; now there is paint back there.
- **chore** — the requirements check recognises `test_*.py` as proof. The glob
  was widened for the engine's tests when it moved into this repository and
  this was not, so a requirement proved only by an engine test was reported as
  having none.

## 2.20.1

- **fix** — keeping a layer answered "f is not iterable" after the bytes had
  already reached the bucket. The shelf stored whatever the list route
  answered, list or not, and the next save spread it; a non-list now leaves
  the shelf empty and says what arrived in the console, and the spread is
  guarded. `KeptService` had no test, alone among the services in that click.
- **fix** — those bytes were fetched without `targetAddressSpace: 'loopback'`,
  the one engine request in the page that was not annotated. Chrome refuses an
  unannotated request from a public page to 127.0.0.1.

## 2.20.0

- **feat** — a free-text setting is a box rather than a line. An instruction is
  a sentence and was being typed with its beginning scrolled out of sight.
- **feat** — a number outside the band that is sensible for it gets a line of
  red underneath, in the engine's own words: twelve steps comes back as mush,
  fifty costs an hour and looks like thirty-five. The band is not the limit and
  nothing is refused. Every number in the table was measured or read off a run
  that went wrong, and lives beside the prose that explains the setting.
- **fix** — a box dropped by a flow arrives with every setting filled in. It
  carried only the ones the flow was about; the rest ran on the engine's
  defaults and drew empty, so the number about to be used was the one thing not
  written where he could see it. The same for a graph restored from before a
  setting existed.

## 2.19.0

- **feat** — Run asks which copy of the painting to use: **web quality**, the
  small one already loaded, or **high quality**, the original reduced to the
  medium download first. Typing a token id now fetches the small copy rather
  than the original, because a graph takes minutes and what goes in decides
  what comes out at the same size — the small one answers whether the
  instruction is right. A file chosen by hand runs without being asked: there
  is no bigger copy of it to fetch.
- **feat** — everything kept from the atelier carries a `web` or `high` badge
  on its thumbnail, in the atelier's shelf and under each painting in the
  catalogue. Read off its own pixels, against the same 2500 px the medium
  download is defined by, because a stored label would be a claim about an
  intention and would be wrong for everything kept before it existed.
- **chore** — the medium-size reduction left the download button it was
  written in. Two callers now share it: a buyer's download and an atelier run
  mean the same thing by "big enough".

## 2.18.0

- **feat** — the writer is Qwen3-VL-30B-A3B through llama.cpp, in place of the
  8B through transformers. Thirty-one billion parameters with three active per
  token: the card keeps attention and the shared expert, system memory keeps
  the routed experts. On the same painting and the same brief: 752 words
  against 1,279, two antitheses against eleven, fourteen em dashes against
  forty-three, and ninety seconds against two hundred and seventy-three.
- **feat** — a box called **My style** and a flow called **In my style**:
  the editor shown two of his own paintings, oil or watercolour, so whatever
  it repaints comes back in his hand. No training and nothing new downloaded.
  The references come from his own catalogue by medium, through the MCP.
- **feat** — a setting can be a list of values rather than a typed string.
  The engine publishes what they are, so a third style is an option on the
  deployed page with nothing released.

## 2.17.2

- **feat** — a flow for the plainest edit there is: a painting, a sentence, a
  new image, no mask. **Repaint the whole thing**, and it says in its own
  description that the brushwork drifts and which flow to use instead when
  only one part should change.
- **fix** — the ready-made flows are the first thing on the atelier page,
  above the painting and the Run button. Below them they read as something to
  notice after wiring a graph by hand, which is the opposite of what they are
  for.

## 2.17.1

- **fix** — the atelier and the pieces page are in the workshop menu. Both
  were added behind the guard and never linked from anywhere, so they were
  reachable only by typing the address. The menu is now checked against the
  route table rather than against a list of its own, which is the only thing
  that notices the next one.
- **fix** — an engine answering without flows says so, with the command to
  restart it, instead of hiding the row. Quiet about an old engine reads as a
  feature that was never built.

## 2.17.0

- **feat** — the engine writes the short descriptions. `POST /describe` on the
  local service takes the prompt and the painting and hands back the text; the
  prompt comes from the backend rather than being copied into the engine,
  because the backend owns both languages and a second copy would drift.
  Needs backend 3.5.0 to store the result.

## 2.16.2

- **chore** — the local writer is quantised to 4-bit, so the whole model sits
  on the card instead of half of it streaming from system memory: the same
  essay took four and a half minutes where it took thirty-six. One new
  package, `bitsandbytes`, MIT and 46 days old with a prebuilt Windows wheel.
  It buys speed and nothing else — the model makes exactly the same mistakes.

## 2.16.1

- **chore** — `.mcp.json`: working on this repository now reaches the site's
  own MCP server, so the catalogue can be asked rather than guessed at. It
  corrected a wrong year and a wrong size within a minute of being connected.

## 2.16.0

- **feat** — `/pieces`: the generative pieces that have been kept, each
  runnable in the same sandboxed frame the atelier uses. A piece could only be
  seen inside the atelier before, on the machine that wrote it. Keeping is
  still not publishing, and the page says so and offers no way to.
- **feat** — a written piece can be kept, as code, through the same route a
  layer takes. Needs backend 3.1.0.
- **chore** — `DIRECTION.md`: where the project has gone and why, including
  what was built and then removed, derived from all 203 changelog entries.
- **chore** — `hands01` to `hands04.png` deleted, 144 KB referenced by nothing
  and shipping to every visitor.

## 2.15.0

- **feat** — a clip carries a silent audio track. Meta's spec lists audio
  requirements and never says audio is optional, so a video-only reel might be
  refused — and the only way to find that out was to publish one. Silence
  weighs a few kilobytes.
- **chore** — a clip from the real encoder is now measured against every
  clause of Meta's REELS specification with `ffprobe`, so the question "would
  this publish?" is answered without publishing.
- **fix** — the product page said the video was generated and published
  automatically. It is filmed by hand in the atelier now and goes out only
  after he has watched it, and the paragraph describing the studio did not
  mention filming at all. Both languages.

## 2.14.0

- **feat** — a kept clip can be made into a reel. **Make a reel** sits beside a
  clip under its painting on the catalogue page; it writes a note that puts the
  clip on `/publish` with the caption as it reads today, and publishes nothing.
- **feat** — a waiting reel is private. `/publish` fetches the clip through the
  guarded backend instead of playing it from a public url, which is where every
  unapproved reel used to sit. Needs backend 3.0.0.

## 2.13.1

- **fix** — a kept picture never displayed. The route that serves it is behind
  the admin guard, the guard reads the `Authorization` header and nothing
  else, and an `img` cannot send one — so the shelf had shown broken images
  since 2.10.0 and nobody had noticed, because nothing had been kept yet. The
  bytes are fetched with the credential and handed to the tag as a blob.

## 2.13.0

- **feat** — a clip can be kept, and what has been kept appears under its
  painting on the catalogue page: a player for a clip, an `img` for a picture,
  and forgetting asked about twice. Under the artwork rather than on a page of
  its own, because that page already exists to stop lists of the same thing
  multiplying. Nothing is listed publicly — the page, the routes and the bucket
  are all closed. Needs backend 2.2.0.

## 2.12.0

- **feat** — a painting and a sentence become a few seconds of video. **Video**
  runs Wan 2.2 TI2V-5B on this machine and writes an mp4; **Film it** is the
  flow for it. It does not replace the parallax and was never meant to — that
  one can only move pixels he painted, which is why it stays faithful, and this
  one invents every frame after the first. Apache 2.0 throughout, quantised to
  5.4 GB, and no new Python dependency: ffmpeg is installed on the machine, and
  the prompt embedding is done here rather than pulling in `ftfy` to repair
  mojibake that typed text cannot have.
- **fix** — the engine served every file as `image/png`, so a clip was
  downloaded and never played, with nothing said about why.

## 2.11.2

- **chore** — removed _Wind direction_, which has not been a page for a while.
  It was commented out of the registry and still in the repository, so its
  layers — `head.png`, `head-angel.png` and three sizes of `head-girl` — kept
  shipping in every build. Two sketches are published, _Believe_ and _Hide
  until everybody is dead_, and the registry test now names exactly those
  rather than merely checking they are among them.

## 2.11.1

- **fix** — the deploy failed on the build: the flow row's styles pushed
  `atelier.component.scss` 255 bytes past the 6 kB a component stylesheet is
  allowed. The row is its own component now, like every other piece of that
  page, which is where those rules belonged anyway.

## 2.11.0

- **feat** — the atelier writes a generative piece from a sentence, and runs it
  where it can do no harm. **Sketch** hands a sentence to Qwen2.5-Coder and gets
  back a Canvas 2D class; the page runs it in an iframe at an opaque origin with
  no network at all, so code nobody has read costs nothing to try. 7B and 1.5B,
  both Apache 2.0 — the 3B in between forbids commercial use.
- **feat** — the common graphs arrive already wired up. **Make it move**,
  **Change one part**, **Take a figure out** and **Write a piece**, published by
  the engine rather than written into the page, so a flow added to `flows.py` is
  a button on the deployed site with nothing released.
- **fix** — `verify-requirements` could not see a Python test it was told to
  read. The glob had `.py` and the pattern that recognises a cited file did not,
  so a requirement proved by an engine test was not citing a file at all, and
  that test could be renamed or deleted in silence.

## 2.10.0

- **feat** — what the atelier makes can be kept. Every layer a run produced has
  a Save beside it, and nothing leaves this machine until one is pressed; what
  is kept goes to the bucket through the backend and appears on a shelf at the
  foot of the page, so it can be found again when the engine is not running.
  Needs backend 2.1.0.

## 2.9.0

- **feat** — a painting moves, without a video model. The new **Depth** node
  reads how far away each part of a canvas is, and the page slices the painting
  by depth and shifts each slice through the parallax logic already written for
  the generative pieces. Every pixel on screen is one he painted, moved — there
  is nothing invented, which is why it still reads as his brushwork. Four and a
  half seconds and 284 MiB, against eighteen minutes and twelve gigabytes for
  an edit.

## 2.8.0

- **feat** — a run says what it is doing and can be stopped. The engine answers
  at once with the run's name and the page follows it: which box, how far
  through, how long so far, and — when there is nothing countable — what is
  happening, because the first edit of a session spends four minutes loading
  before step one. Stopping takes effect between steps, and stopped is told
  apart from broken. A run now survives a reload: `/health` names it and the
  page picks it up again.

## 2.7.0

- **feat** — a thing can be pointed at instead of named. The new **Brush** node
  opens the painting, takes clicks for what to keep and shift-clicks for what to
  leave out, and feeds those marks to **Isolate** — which now accepts a box, or
  marks, or both. Marks are held in the painting's own pixels, so they survive a
  resize and still mean the same thing against the full-resolution original.
  This is the answer to a name that keeps finding the wrong thing.

## 2.6.1

- **fix** — a box short of a wire says so before the graph is run. The engine's
  refusal was accurate but arrived after a round trip and read like the model
  had failed to find something, when a connection was missing: Isolate wants
  the painting as well as the box. Required ports with nothing joined are now
  outlined in red, Run is disabled, and a line names which box needs what.

## 2.6.0

- **feat** — a painting can be chosen in the atelier by typing its token id, not
  only by finding the file. It fetches the full-resolution original rather than
  the thumbnail a tile would use, since cutting a layer from a 95 KB copy gives
  a 95 KB layer, and says which painting and which copy it got. A host that
  refuses a cross-origin read is stepped past rather than thrown.

## 2.5.0

- **feat** — the engine can be switched on and off from `/atelier`, and says
  _Switching on…_ or _Switching off…_ while it does. Stopping is a request to
  the engine; starting cannot be, because a browser cannot launch a program —
  so the page asks Windows through an `atelier://` handler registered once, and
  waits for the engine to answer. Stopping is refused while a run is going, an
  edit being eighteen minutes long.

## 2.4.0

- **feat** — `/atelier` is a node editor. Drag boxes onto a canvas, join a port
  to a port, press Run. Nine kinds of box so far, including **Edit**, which
  changes part of a painting by asking in words. The page knows the name of
  none of them: the palette, the ports, the controls and the explanation behind
  each **?** all come from the engine, so a capability added there appears here
  without the site being touched. Every box has a ? beside its name that says
  what it is for, what it is bad at, and what each control does.

## 2.3.0

- **feat** — `/atelier` is back, and this time the models run on his own
  machine. Name the things in a painting and each is cut to its own layer, with
  the background they were lifted off and, if asked, that background with the
  holes painted over. Guarded and client-rendered like every other admin page.
  When the local engine is not answering the page says so, says the site is not
  at fault, and names all three causes — including Chrome refusing the local
  connection, which is indistinguishable from the engine being stopped. Nothing
  is saved anywhere until he says so.

## 2.2.2

- **chore** — the atelier engine gets its HTTP service, on 127.0.0.1 only, and
  LaMa filling in behind a cut. Also `constraints.txt` and `tools/check_ages.py`:
  pinning what the engine imports left eleven transitive packages newer than the
  thirty-day rule, including one published that morning. No site behaviour
  changes.

## 2.2.1

- **chore** — the atelier engine gets its core: a model registry that keeps one
  model in VRAM at a time and evicts before loading the next, the find and
  isolate operations, and layers written as transparent pngs with a softened
  edge. The background is the remainder of the figures rather than a thing asked
  for. No site behaviour changes — nothing is wired to a page yet.

## 2.2.0

- **feat** — the product page says whose machine the AI runs on: a section on the
  studio that runs the models locally, why the weights are run here rather than
  called from a service, and why open weights is not open source. The models
  themselves, their licences and what they measured are written up in
  `docs/atelier-models.md` and drawn in `docs/atelier-schema.svg`.

## 2.1.0

- **feat** — the gas ceiling says what it is, and can be moved. "Too expensive!"
  showed the price but not the number it had failed, and the only way to mint
  anyway was to edit the constant and deploy. The ceiling is now printed beside
  the price in the input that changes it, in all three places the gate appears.
  An emptied or absurd entry leaves it where it was rather than refusing
  everything or allowing everything; a reload returns to 0.06 gwei. The
  backend's own ceiling is untouched.

## 2.0.0

- **break** — the atelier is gone: the page, its route, the cost display, the
  derived assets beside each painting in the catalogue, the piece sketch that
  drew a saved piece, and the requirements that described all of it. It had
  drifted out of focus, and what it was for — cutting a painting into layers a
  model could not reliably find — it did not do well enough to keep.
- **break** — the spending row on the activity page goes with it. The atelier
  was the only thing that spent through the ledger, so the row would have read
  "$0.00 of $5.00" for ever.
- **chore** — `/generative/<id>` is unchanged: every sketch is written and
  registered by hand, as it already was. No piece was registered, so no page is
  lost.

## 1.113.0

- **feat** — a layer can be cut by hand. _Or cut one by hand_ starts an empty
  stencil and hands it straight to the brush, so a painting the model cannot
  read no longer blocks the atelier. It costs nothing and asks nothing.
- **fix** — the page no longer claims the mask comes back as a picture and is
  scaled up over the original. It has been an outline in numbers since the
  polygon change, and the cut is made here at full size.

## 1.112.0

- **feat** — an outline of hundreds of points is refused rather than cut, and
  the page says which label rambled. Measured over two paintings, the model
  answers in twenty to forty points when it has found the thing and in hundreds
  when it has not — 106, 167, 229, 348, every one a shape that follows nothing.
  More points is the symptom, never the cure.
- **chore** — a self-crossing test was tried first and rejected: an outline that
  passes behind an arm genuinely touches itself, and it threw away a good cut of
  a field.

## 1.111.0

- **feat** — a cut layer's edge is a curve rather than twenty straight runs. A
  cardinal spline bends the runs between the model's points without moving any
  of them, so nothing is invented about where the edge is — only about how it
  travels. Run tighter than the usual Catmull-Rom, which at a right angle swings
  an eighth of the run wide and takes paint that was never inside the outline.
- **feat** — the edge is softened in proportion to the painting rather than by a
  flat pixel and a half, which on a photograph three thousand across was no
  softness at all. A layer now reads as paint rather than as paper stuck on.

## 1.110.1

- **feat** — the atelier turns a mark on the button that is waiting. Every press
  there is a call to a model and several take most of a minute; disabled buttons
  said that something was happening and not which. Fill behind is keyed by its
  layer, so only the one pressed turns.

## 1.110.0

- **feat** — cutting a painting into layers works. The shape now arrives from
  the model as a polygon of `[x, y]` points rather than as a png it cannot
  spell, and is filled straight onto the full-resolution painting: nothing is
  scaled up, nothing blurs, and the edge is the browser's own antialiasing.
- **feat** — the outline is saved with each layer. The png is the layer at one
  resolution; the outline is its shape at any of them.
- **chore** — the mask-image path is gone, and with it the local region-grow
  experiment. Neither is reachable now that the shape arrives as numbers.

## 1.109.0

- **fix** — the ordering by average watch time is gone, and the one by
  interactions now reads numbers that exist. Both were sorting on metrics
  Instagram had never sent: what goes out nightly is a carousel of photographs,
  which has no watch time, so the reel metrics are refused and the basic set
  comes back instead. Checked against the stored insights — `reach`, `likes`,
  `comments` and `saved` on all fifty, `ig_reels_avg_watch_time` and
  `total_interactions` on none.
- **feat** — _Most interactions_ adds up likes, comments, shares and saves,
  which is that quantity by its own definition, and the row shows the same
  figure. The watch-time reading beside each painting is gone with the ordering.

## 1.108.0

- **feat** — _Oldest first_ in the catalogue, beside the other orderings.
  _Newest_ already arranged by year, so what was missing was the direction
  rather than the ordering: the early work, which is otherwise the half you
  scroll to reach. A painting with no year goes to the end rather than to the
  front as year nought.

## 1.108.0

- **feat** — every ordering in the catalogue turns round when its button is
  pressed again, and says which way it is pointing: _Reached most_ becomes
  _Reached least_, _Newest first_ becomes _Oldest first_. One button per
  ordering now, rather than two for the two ends of one.
- **feat** — what has no answer stays at the end whichever way round. "Least
  reached" is a statement about paintings that were posted; one that was never
  posted is not the least reached of them, so turning the order round never
  brings it to the front.

## 1.107.1

- **chore** — the title of the product page comes after _Where I come from_,
  not before it. He wanted a reader to know whose account this is before being
  told what it is called.
- **chore** — his opening paragraph rewritten in both languages: the art world,
  web3 and cultural management, and the industries he has worked the technology
  layer of — IoT, tolls, construction.

## 1.107.0

- **feat** — the product page opens with who is writing. _Where I come from_
  moves above everything: a reader deciding whether to read the rest wants to
  know whose account this is before being told how the thing is built.
- **feat** — _Product description_ now comes before _Keeping control_. What the
  thing is, then how it is kept honest.
- **chore** — _The half nobody sees_ is gone from both languages. It said again
  what the rest of the page already says.
- **fix** — the type no longer changes in the middle of the page. The opening
  paragraphs about the architecture were bare `<p>` outside any section, so they
  missed the line height every other paragraph has.
- **fix** — the text a shared link shows was years out of date and counted 147
  requirements, a figure he had already taken off the page. Rewritten in both
  languages, with no number in it to go stale.

## 1.106.0

- **feat** — every row on the activity page carries a mark: a green check when
  the last run was clean, an error mark when it was not, each with a word beside
  it rather than colour alone. A row with a failure opens to show what failed;
  a row without one offers nothing to open.
- **feat** — the last fourteen runs read the same way — `ok`, or the failure
  with the same disclosure.
- **feat** — what a failure shows is a kind and a time, `instagram — AxiosError
429`, and never a message. Nothing in either repository writes a log down,
  because an error message from Meta or Google is the request url and the url
  carries the token.
- **chore** — the page is called **Activity** and sits first in the admin menu,
  above Mint. The address is unchanged.

## 1.105.0

- **chore** — the Threads mark is gone from the catalogue, with its icon and its
  entry in the network list. The backend no longer posts there, so nothing would
  ever have worn it. Removed with the backend's own Threads code in the same
  breath; `git revert` brings both back together.

## 1.104.2

- **fix** — a mask that is just its own bounding box, filled, is refused rather
  than cut. It was cutting a rectangle of the painting, which is the failure
  that looks most like success: squares sliding over each other. The message
  says it is the model and not the painting, because it is — asked for a mask, a
  chat model spells one out as base64 and returns a PNG header it cannot fill.
  Checked against Vertex on a real painting: the lite tier returned a 163-byte
  PNG declaring 800×1080, and the flash tier a file whose header fails its own
  CRC and whose image chunk claims more bytes than the file holds.

## 1.104.1

- **fix** — cutting a painting into layers no longer blacks the stage out. A
  mask that survives the threshold nowhere cuts a fully transparent layer, and
  it was being stacked anyway: the painting disappeared and the pointer moved
  layers nobody could see, so the page looked broken rather than unsuccessful.
  Each stencil is measured before it is stacked — on a small copy, and on the
  stencil rather than the cut, which holds a cross-origin painting and cannot be
  read back. What cut nothing is named in the message instead.
- **fix** — replacing the stack stops the brush. It otherwise still pointed at a
  layer of the previous stack, and the stage then drew neither the correction nor
  the preview: the same black rectangle, by the other route.

## 1.104.0

- **feat** — signing in lands on `/activity` instead of `/mint`. It is the one
  page whose answer he wants before picking a task, and every task is a link
  away from it.
- **chore** — the cron run is called the cron everywhere, rather than the night:
  "Last cron", and "The last cron runs" over the list. The backup row says
  "Last Firestore backup" rather than "everything written down", which named
  what it was by not naming it.
- **chore** — the list of other pages at the foot of the page is gone. Every one
  of them is already reachable from the row that is about it, or from the menu.

## 1.103.0

- **feat** — a guarded **Latest activity** page at `/activity`. Dates and counts
  for everything the machine does by itself: the last nightly run and the
  fortnight before it, the last backup, the last post, the oldest essay, a reel
  waiting, and the day's spend against its ceiling. Anything not quiet goes to
  the top, and every row links to wherever it is answered. It is here because
  four things have broken quietly in this repository — a bucket name that
  vanished and turned the reel renderer off, a run killed by its memory limit
  with nothing left to report it, a search billing 186 calls a build, and a
  version that stopped moving for six pushes.
- **feat** — the catalogue sorts by reach, watch time and likes as well as by
  date, from numbers the nightly work has already collected, so changing the
  order asks Instagram nothing. A painting nobody has measured goes to the end
  rather than ranking last.

## 1.102.0

- **chore** — _Rockets win_ is gone, and so is everything that existed for it:
  the sketch, the ember simulation, and the method the timeline grew to tell a
  cross-fade how far into a frame it was. Nothing else used any of it. The three
  paintings it drew are untouched — they are assets of the piece `rockets-win-i`
  and still listed under painting 195 in the catalogue.
- **chore** — the five versions below shipped under the number 1.99.1. A bump
  was written as a plain find-and-replace with no check that it found anything,
  and once one of them failed every later one looked for a version that was
  never there and quietly changed nothing. The code went out; only the label and
  these notes stayed behind.

## 1.101.2

- **fix** — _Rockets win_ cuts back to the start instead of fading. The loop
  faded the loaded launcher in over four tenths of an eighteen-hundred
  millisecond step, so the rocket went on climbing underneath it for another
  seven hundred — which does not read as a fade, it reads as the last frame
  refusing to leave.

## 1.101.1

- **fix** — _Rockets win_ plays its paintings in the right order: the painting
  itself is the **second** state, not the last. Its rocket is barely clear of
  the tube and the bloom around it is still soft, where the variant that
  followed it has the same moment a breath later with the bloom dense and white.
- **fix** — the exhaust comes out of an area and in a scatter rather than along
  a line. One emitter sliding up the frame draws a stripe however much the
  particles scatter afterwards; it became several patches, spaced back down the
  way the rocket came, each wandering every frame and spreading wider the
  further back it is.

## 1.101.0

- **feat** — a new generative piece, _Rockets win_, at `/generative/rockets-win`.
  Four paintings of one canvas held for lengths that make a launch rather than a
  slideshow, with sparks and smoke over them. (Removed again in 1.102.0.)

## 1.100.0

- **feat** — a shared link previews as one of his paintings. Every page but an
  artwork's own advertised a file baked into `index.html` — a painting that is
  not in the catalogue any more — so sending anybody the site in WhatsApp showed
  somebody else's work. The landing page's painting is the answer now, and an
  artwork page keeps its own. The web-sized copy rather than the original: a
  preview is fetched by somebody's phone, and thirteen megabytes is what a
  messaging app gives up on and shows nothing for.

## 1.99.2

- **fix** — the frame takes its shape from the photograph when the shape it has
  is the canvas. The traits of a canvas measured 20 x 25 are 0.8000 where the
  photograph of it is 0.8081 — a per cent, seven pixels, a fade of blurred paint
  down each side — and which arrival path you took decided which of the two the
  frame kept. It corrects a disagreement above half a per cent now and ignores
  anything under it, which is the same photograph measured at two scalings.

## 1.99.1

- **fix** — the frame around a painting paints nothing. Its job is to reserve a
  space, and a space that holds a colour is a panel: any moment the painting
  does not fill it exactly, for any reason, there is a band of that colour
  around the picture. That band was reported twice — blue while the blurred
  preview filled the frame and stretched into it, grey once the preview was
  fitted and the frame's own colour showed instead — and neither cause was ever
  reproduced away from the artist's browser. Unfilled space shows the page now,
  which is what unfilled space should look like. Fullscreen keeps its black,
  where letterbox bars are deliberate.

## 1.99.0

- **feat** — saving a piece no longer publishes it. `/generative/<id>` drew a
  piece for any id it was handed, so the saving and the publishing were one act
  and only one of them was meant. A piece is drawn there once a line is added
  for it in the registry, `pieceSketch('<piece id>')` — one line, and a
  decision. The drawing is unchanged; existing is no longer enough.

## 1.98.2

- **fix** — the blurred preview waits for the frame to be the shape of the
  photograph rather than the shape of the canvas its traits describe. Fitted
  into the wrong one it sat in the middle of the frame with the frame's own grey
  either side and the blur's soft edge against it. Nothing is lost by waiting:
  the shape arrives with the thumbnail that is measured to find it, so both
  appear together.

## 1.98.1

- **fix** — the blurred preview is fitted to the same box as the painting, not
  filled to the frame. Filled, it covered the whole frame — so at any moment
  the frame is still the shape the painting was _measured_ as rather than the
  shape the photograph is, the sharp image letterboxed inside it and the bars
  either side filled with stretched blurred paint: a second, wider, wrong copy
  beside the real one. It was only ever hidden in fullscreen for this reason,
  and fullscreen was never the only place it happened. Fitted, it cannot bleed
  anywhere, so fullscreen stops being a case.

## 1.98.0

- **feat** — the atelier works on a bench rather than on "the painting". The
  painting and every variant made from it sit in a strip, one of them chosen,
  and asking for a variant, cutting into layers and filling in behind one all
  act on whichever is chosen — so a variant can be cut up, and a variant of a
  variant asked for. Each stack is parked on the picture it was cut from, so
  clicking between them loses nothing that was paid for. The strip says how
  many pixels across each one is, because a variant comes back about a thousand
  where the painting is several thousand, and layers cut from one carry less
  paint. Discarding a variant takes anything made from it along, since a variant
  of a discarded variant has nothing left to be a variant of.

## 1.97.0

- **feat** — a variant can be downloaded where it is made, kept or not. Keeping
  one makes it a frame of the piece and downloading it takes it somewhere else
  entirely, and a variant worth using elsewhere is not always one worth saving
  here. Named after the painting and the sentence that made it, because the
  filename is all the description a downloaded file has.

## 1.96.1

- **chore** — a pass that finds nothing names the one cause nobody would guess.
  Segmentation now runs on the cheap tier, where returning a mask is a
  capability that can simply be absent — and a model without it answers with no
  masks for every painting and every word, which on screen is indistinguishable
  from a painting that has no sky in it.

## 1.96.0

- **fix** — the atelier showed the painting you chose. It drew the layers and
  nothing else, so choosing a picture gave a dark rectangle, and a pass that
  found nothing left it dark and said nothing. Both were the first thing anybody
  saw.
- **feat** — the atelier no longer makes you cut a painting up first. A variant
  asked for in words is a piece on its own; the stage, the variant and the
  cutting are three things you reach in any order, and Keep it appears as soon
  as there is anything to keep.
- **feat** — a painting's row in the catalogue shows what has been made from it:
  a thumbnail of every layer and frame on a chequer, each one a download, and a
  button to throw the whole piece away after asking. It had all gone into a
  bucket and was visible nowhere.

## 1.95.1

- **fix** — the frame on an artwork page holds its width, so the painting comes
  into focus instead of juddering. The shape was measured three times for every
  painting — the canvas, then the preview, then the sharp file — and the frame's
  width is derived from it, with the row of buttons bound to the same value. The
  third measurement landed at the exact moment the sharp image was fading in, so
  the eye followed a resize rather than the focus. Measured in Chrome across
  three paintings: `[889 892]` and `[900 901]` became `[889]` and `[900]`.

## 1.95.0

- **feat** — a painting comes into focus the same way everywhere. On an artwork
  page the blurred preview was removed the moment the sharp image arrived,
  which crossed two opacities: halfway through the swap both sat near half and
  the painting visibly paled. It stays underneath now, so the sharp one
  resolves over it, which is what the hero on the home page has always done.
  Still hidden in fullscreen, where a `cover` preview under a `contain`
  painting would show blurred paint in the letterbox bars. The catalogue grid
  already sharpened rather than crossed; its timing now matches the other two.
- **chore** — robots.txt names every guarded address. /pendingmint, /catalogue
  and /atelier arrived after it was written and were never added, and /latest
  was still disallowed after the route became part of /catalogue. The atelier
  is in the admin menu, where it was reachable only by typing the address.

## 1.94.0

- **feat** — the page a certificate is prepared on is at `/mint`, where it was
  at `/studio`. With the atelier next to it the two names read as the same room,
  and they are not: one turns a photograph into a certificate, the other cuts a
  painting into layers. The old address still redirects, because it is in his
  bookmarks, and is still disallowed to crawlers and still refused to the
  prerender — it is a way in whatever it is called.

## 1.93.1

- **chore** — the atelier takes a catalogue number where it took the address of
  a file in the bucket. The catalogue is already in the session and already
  knows where every painting's picture is and which copy is the best one, so
  typing the address was copying out something the page was holding. The piece
  is named after the painting too. Choosing a file by hand is still there, for
  the studio photographs that were never in the catalogue.

## 1.93.0

- **feat** — the atelier's masks come from Gemini, which answers with a
  probability map for the inside of a bounding box rather than a stencil for the
  whole frame. Both of those have to be undone before a layer is cut: the box is
  read onto the full-size painting, and brightness becomes transparency at a
  threshold. Either one left out produces a layer that looks deliberate and is
  the wrong part of the picture — a head stretched across a wall, or the whole
  rectangle kept because a probability map is opaque even where it is black.

## 1.92.0

- **feat** — the atelier: a guarded page that cuts one painting into parallax
  layers. Name what to find, in your own words; a hosted model answers with a
  mask for each, which is scaled up over the original and corrected with a
  brush, because the model's two seconds get you most of the way and the last
  of it is thirty seconds by hand. The stack is ordered and given depth by
  hand too — which layer is in front is the one thing no model can read off a
  painting. Every button that spends money says what the press costs, and the
  day's running total sits at the top. A saved piece is a generative piece at
  `/generative/<its id>` with no deploy, and can be recorded as a reel in the
  browser, with the pointer replaced by a scripted path.

## 1.91.3

- **chore** — the product page carries five pictures, each under the text it
  illustrates. The page the catalogue is managed from moved beside the aim about
  the week's work being automated, which is what that page does; the screenshots
  of the texts page and the cv are gone, because neither said anything the
  paragraph above it did not.

## 1.91.2

- **chore** — the picture of the page the catalogue is managed from shows the
  whole of it, form included; only the blank page margin either side is trimmed.
- **fix** — every picture on the product page carries its own height. They were
  all declared 820 tall and one of them is 1115, so the browser reserved the
  wrong space and the page jumped as it loaded.
- **chore** — a margin under every picture there, so one does not end where the
  next paragraph begins.

## 1.91.1

- **fix** — a certificate form showed the first option of every dropdown instead
  of what the certificate says: a 2010 watercolour opened reading "Oil on
  canvas, 2026". `[value]` on a `<select>` is applied before `@for` has rendered
  its options. Pressing _Correct on chain_ would have written those onto a
  permanent record. Fixed on both forms, and pinned by tests that render the
  form rather than ask the class — the only place the fault was visible.
- **fix** — the network icons read at one weight. The one that is a link was
  drawn at full strength while the rest were dimmed, and a filled glyph carries
  more ink at 16px than a stroked one.
- **feat** — the product page carries the site under its first paragraph and the
  page the catalogue is managed from under its third, which is the paragraph
  about managing it. That one is shown and never linked: an anchor to a page the
  reader cannot open is a promise the page cannot keep.

## 1.91.0

- **feat** — the networks on a catalogue row are their own icons rather than two
  letters, drawn in the page as the WhatsApp mark already is. Instagram and a
  reel stay distinct: a frame with a play triangle is what says "this one is the
  video" at 16px.
- **feat** — the catalogue lists by the year the painting was made, latest
  first. A token id is the order the paintings were certified, which is the
  order he got round to them.
- **feat** — the product page opens on how the thing is put together: the
  diagram and its paragraphs are in the opening rather than in a section three
  screens down, which is what somebody reads that page to find out.
- **chore** — the chart of paintings per year and the section around it are
  gone. They measured the work rather than the machinery.

## 1.90.0

- **feat** — every network wears its own mark on a catalogue row, and Instagram
  wears two: a painting on the feed and a painting filmed as a reel are two
  different things to have done with it. Threads, Bluesky and Facebook are
  marked beside them.
- **feat** — a post that no longer exists can be forgotten from a row, which
  puts the painting back in that network's queue. Confirmed first, and nothing
  is touched on the network itself.
- **feat** — the product page counts the catalogue it describes: a column per
  year, computed at build time from the same catalogue the site reads, drawn as
  svg so it is there without JavaScript, with the figures in a table beside it.
- **feat** — two more photographs through the product page, and a section on the
  half of the application no reader sees — described, never addressed.
- **fix** — the build's list of addresses that may not appear on the product
  page covered the two that existed when it was written. It covers every guarded
  address now, matched as whole paths so `/catalogue` does not fire on the
  public `/catalogue.json`.

## 1.89.0

- **feat** — the three guarded pages that each listed the catalogue are one:
  `/catalogue`. What had lately gone to Instagram is an order rather than a
  page, a dossier is built by choosing rows, and opening a row is the way into
  that certificate. They were the same list wearing different clothes, and
  choosing between them meant knowing which of three things you wanted to do to
  a painting you had not found yet.
- **fix** — the pictures in that list are drawn at 48px. The image on the chain
  is 64–192px wide and the old grid drew it at 112, enlarging the smallest ones
  nearly twice; now nothing is ever scaled up.
- **chore** — the correcting, freezing and destroying of a certificate is its
  own component rather than part of a list: it is a state machine — connect,
  build, sign, settle — and a list that also held that was a list nobody could
  read.
- **fix** — `/latest` used the translate pipe for a page that had no Spanish
  twin. Its two orphaned keys are gone; the one the public artwork page shares
  stays.
- **fix** — the mouse-navigation e2e waits for the tile to be laid out before
  measuring it. `waitForSelector` answers when the element is in the document,
  which under a full suite's load is before the grid has placed it — the
  assertion this suite has now failed on twice, on commits that touched none of
  it.

## 1.88.0

- **feat** — `/certificates`, where a certificate already on the chain can be
  corrected, frozen or destroyed. One row per token rather than per painting.
  Nothing is signed by the server: the api encodes an owner-only call and the
  wallet in the browser signs it, and a wallet the contract will not obey is
  refused before the transaction is built. The chain is asked what may be done
  before anything is offered, freezing asks for confirmation, destroying asks
  for the number to be typed back, and a certificate a collector holds can be
  corrected but never destroyed.

## 1.87.1

- **fix** — a price over 999 printed as "1 /000 €". The thousands separator was
  a narrow no-break space, which jsPDF's built-in WinAnsi fonts cannot draw: one
  character outside the encoding forces the whole string to two bytes, and the
  pair `20 2F` renders as a space and a slash. It is an ordinary no-break space
  now, which stays inside the encoding, and the separator is pinned by a test.

## 1.87.0

- **feat** — dossiers are made at `/dossier`, behind the admin guard and linked
  from the workshop menu, on a dense grid where clicking sets the order. The
  catalogue no longer makes them: the right-click gesture, the selection overlay
  and the download button are gone from the page every reader sees.
- **feat** — a dossier can carry prices. A switch, off by default, reveals two
  multipliers starting at 11: height plus width in centimetres times the first
  for paintings, the second for work on paper. No price is stored anywhere —
  not on a certificate, not in the api, not between one dossier and the next —
  and a sold painting keeps its red dot instead of a figure.

## 1.86.0

- **feat** — the "For the essay" note can be written or changed on the
  correction form too, for as long as the certificate is waiting, and emptying
  the box takes it back. A correction that could not read the stored note leaves
  it alone rather than sending an empty one, so fixing a title cannot throw the
  note away.

## 1.85.0

- **feat** — a painting can be certified with a note for its essay: a "For the
  essay" box on the mint form, written while the painting is still fresh and
  read months later by whatever writes its text. The one field there that never
  reaches the chain and never reaches the site, and the hint says so. Nothing is
  sent when nothing is typed.

## 1.84.0

- **feat** — the landing page shows the painting `homeTokenId` names, and is set
  to 202, _Electricidad estática II_. The setting was in both environment files
  already and nothing read it; the page took the newest frontal view by year,
  which cannot reach a particular painting when six of them share a year and
  nothing breaks the tie. Empty still falls back to the newest, and a name the
  catalogue does not have is ignored rather than obeyed.

## 1.83.0

- **feat** — every artwork page can be asked about on WhatsApp, beside the
  cart, with the painting and the page already written into the message. No
  telephone number is in this repository or in any page it produces: the button
  links to the service, which holds the number in a secret and redirects. Off
  until the service has one.

## 1.82.3

- **fix** — the seal opens the painting's certificate rather than the
  photograph's. Pressing it while looking at a detail or a canvas caught
  half-finished gave a certificate of that photograph, with that photograph
  printed in it; it now opens the frontal view, and the current one where a
  painting has been photographed again.

## 1.82.2

- **chore** — the zone outside the cloud in the architecture diagram is called
  ON-CHAIN, on one line, as he asked.

## 1.82.1

- **fix** — the four photographs are spread through the product page, each
  under the paragraph it illustrates, instead of gathered in a block at the
  foot where the reader met them after the text that gave them a reason.

## 1.82.0

- **feat** — the product page shows the product: four photographs of the real
  site, taken from the build that published them, each opening the page it is a
  photograph of in a new tab.
- **feat** — two maps on the same page: the routes a reader can walk to, and
  the endpoints the service answers. Both leave out everything behind the
  credential and say that they do.
- **chore** — the zone in the architecture diagram is named for what it holds:
  on-chain and immutable distributed storage.
- **fix** — the build check that watches for a page having asked the billed
  image search reads the transferred state rather than the whole page. Naming
  the address in a map of the endpoints is not the same as having called it.

## 1.81.0

- **feat** — the product page is his text as he last edited it, in his order:
  keeping control of the requirements first, then where he comes from, what the
  product is, how it is built, the agents, and the tests. The two figures and
  the second opening paragraph are gone because he took them out, and a block
  written as several paragraphs now renders as several.
- **feat** — the architecture diagram is redrawn from what he wrote and nothing
  else: the static site, the cloud with its service, AI services, database and
  bucket, and — outside both — the chain and the permanent distributed storage.

## 1.80.1

- **fix** — `/pendingmint` no longer reports "nothing is waiting" when what
  actually happened is that it could not reach the api. Every failure was being
  written down as an empty list, so a certificate waiting perfectly well looked
  like none at all until the page was reloaded. It now asks twice before giving
  up — the service sleeps when nobody is using it — and says plainly when it
  could not ask, with a way to ask again.

## 1.80.0

- **feat** — a painting can be photographed again: preparing a frontal view for
  a painting that already has one now asks whether it replaces it, and writes a
  version when it does. Saying no prepares nothing. The old certificate is not
  rewritten — the catalogue simply stops calling it the frontal view and lists
  it as work in progress.

## 1.79.1

- **fix** — both forms send the field nobody can see along with the message, so
  the api can refuse what fills it. The browser refusing to submit only ever
  stopped a sender that had loaded the page, which is not how a form like this
  is abused.

## 1.79.0

- **feat** — a painting can be marked sold, or unmarked, from its own page: a
  switch beside the technical line that only the artist sees, writing to the
  api. Which paintings are sold is no longer a list in this repository, so a
  sale is one tap from a gallery rather than an edit, a commit and a deploy.

## 1.78.1

- **fix** — the certificate's disclaimer ran off the left of the printed page.
  Centred text is placed by its middle, so giving it the left edge of its
  column put half the paragraph beyond the paper; it now sits in that column
  like the sentence above it.

## 1.78.0

- **feat** — the certificate says what it does not certify: the authorship of
  the physical work and nothing about who owns it, in the artist’s own words,
  at the foot of the panel and at the foot of the printed page. The printed one
  is still a single sheet — the painting gives up the room the sentence needs.

## 1.77.0

- **feat** — who the artist is is published too, at `/artist.json`: the
  statement, the gallery, and the career with every show, award and residency,
  in both languages, written by the build out of the cv page's own data. The
  catalogue said what the paintings were and nothing about whose they are, so
  an assistant asked about the painter had nothing to answer from.

## 1.76.0

- **feat** — the catalogue can now be called as well as read, and both the
  product page and the file assistants read first say so: the address, the
  three read-only tools, and the rule that no price is served by any of them.

## 1.75.0

- **feat** — the whole catalogue is published as one file, `/catalogue.json`,
  written by the build out of the pages themselves: every painting once, with
  its measurements, availability, both texts, both addresses and its
  certificate. An assistant comparing ten paintings asks once instead of
  fetching ten pages. No price in it, and no address that costs money to
  serve — both refused by the build rather than left to good intentions.
- **feat** — the product page says what the catalogue publishes for machines,
  and the two limits decided before the interface an assistant could call is
  written: read-only but for one way of making contact, and nothing served per
  request that carries a bill.

## 1.74.0

- **feat** — the product page draws the architecture rather than only
  describing it: reader and artist, the pages they each get, the private
  service everything fans out from, what it reaches for, and the one arrow
  that leaves the machinery — the transaction the artist signs on a phone.
  Inline svg, one colour, every label a translation key, and nothing in it
  named after what it is bought from.
- **feat** — the page is in his own words throughout, in both languages; the
  section about what the work cost is gone, and it now leads on two figures
  instead of four.

## 1.73.0

- **feat** — the product page opens in the artist's own words, in both
  languages: what the product is based on, and how each requirement proving
  itself is what heads off the greatest risk in a project implemented and
  deployed largely by agents. Where he is coming from is his text too, including
  why he worked close to product owners as a developer.
- **chore** — the section of decisions and what each cost is removed, at his
  request, along with everything that drew it.

## 1.72.0

- **feat** — the page about running this product is rewritten to its author's
  outline. It now opens with where he is coming from — ten years building, two
  leading, two designing, over a background in art rather than software — then
  what the product is for as three numbered aims, then how it is put together,
  and only then the argument about keeping control, which means nothing until a
  reader knows what "it" is.
- **feat** — the architecture is described without naming anything that runs it.
  "A containerised service", "a document database", "object storage": which
  cloud, which database and which indexer are nobody's business and are exactly
  what makes a page like this useful to the wrong reader. The build now refuses
  the page if any of those names appears in it, which was checked by planting
  each one and watching it fail.

## 1.71.3

- **chore** — the biography button is commented out of the cv page. What the
  brief writes is correct about the facts and empty of the person, which is
  worse than no biography. Everything behind it stays — the api still writes and
  keeps one, and a dossier can still carry it — so turning it back on is
  uncommenting one line, once the brief writes something worth reading.

## 1.71.2

- **fix** — the three setting icons in the bar are smaller, 36px against the
  40px of the words beside them. At full weight an icon in a row of text reads
  as the most important thing there, which is the opposite of what they are.

## 1.71.1

- **fix** — the browser test for the remembered theme clicked a "More" tab that
  no longer exists. The toggle moved into the bar in 1.70.0 and the unit tests
  were updated with it, but the end-to-end suite is not part of the deploy and
  was not run: it drives a real browser against a running site, so nothing
  noticed until it was run by hand.

## 1.71.0

- **feat** — the cv can be read as a life rather than a table. A button beside
  the download offers the same career as three or four paragraphs, and a dossier
  can carry either. A gallery wants the list, which is scanned rather than read;
  somebody deciding whether to open the list at all wants the paragraph.
  Downloading is anybody's and writing it is his — it costs a model call, and it
  is a biography of a living person written by a machine.
- **feat** — the cv downloaded on its own now opens with his name and the line
  that places him: Alcalá la Real (Jaén), 1986, living in Madrid, represented by
  Galería Zunino. Inside a dossier it does not, because the cover has said both
  already.

## 1.70.0

- **feat** — the theme, the language and the way into the workshop are icons at
  the end of the bar instead of items behind a "More" tab. A word in a row of
  words asks to be read; a symbol at the end of one does not, which is the work
  the tab was doing. Each is a press shorter now.
- **feat** — the last of those icons is the workshop menu when signed in and the
  door when not. The door used to appear only on a browser that had signed in
  before, so that signing out could not take away the way back; shown to
  everybody, there is no state left where the way back is hidden.
- **feat** — the list of Instagram posts is packed tighter: tiles of 7rem rather
  than 11, with less air between them, so a normal window holds five or six a
  row instead of three. It is a dozen paintings somebody is scanning for one
  they half remember, and more of them in the eye at once is the point of it.

## 1.69.0

- **feat** — a page about how this product is run, at
  `/about-certificates-project`, in both languages and out of the menu. Written
  for somebody deciding whether to hire the person running it: counted figures
  rather than adjectives, decisions with what each one cost, the one that solved
  the wrong end, and the constraint that turned out to be a human step rather
  than anything technical. It says outright that most of the code is written by
  an agent to a specification and a review, which is the argument rather than
  the disclaimer.
- **feat** — the build refuses that page if it names the private repository, an
  address behind a guard, a credential or the cloud it runs on. It is the only
  page whose subject is the machinery, so it is the one page where a useful
  detail and a dangerous one look alike.

## 1.68.0

- **feat** — a painting's frame is the right shape before anything loads, so
  nothing moves when the image arrives. It used to be reserved at the shape the
  canvas was measured as, and a photograph is never quite that: 130 x 130
  measured is 80 x 82 photographed, which showed as a gap beside the blurred
  preview and a frame that resized when the full file landed.

  The photograph's own shape was in the catalogue all along. Every certificate
  carries a two-kilobyte thumbnail of its painting and a jpeg holds its
  dimensions in its header, so the shape is four bytes and a walk along the
  markers — no decoding, nothing asynchronous, no canvas, which is what lets it
  answer during the prerender. Measuring it in the browser cannot work: the
  preview is painted out of the prerendered html before any javascript runs.

  Checked in Chrome on a throttled connection — a square canvas, a portrait
  crop and a painting whose photograph matches its measurements each hold one
  shape from the first paint to the full image.

## 1.67.1

- **fix** — the blurred preview no longer leaves a gap down each side of the
  painting until the full image arrives. The frame is the shape the painting was
  measured as until a file decodes, and a photograph is never quite that shape;
  fitted, the difference showed as two empty strips that closed a moment later.
  The preview fills the frame now instead of fitting inside it, which on
  something already blurred costs two per cent of crop nobody can see. Measuring
  the preview first cannot solve this — the page is prerendered with the
  thumbnail in it, so the gap is there on the first paint, before any javascript
  has run.

## 1.67.0

- **feat** — the cv, the statement, the technical sheet and the certificate are
  A4. They had all inherited the dossier's square page, which is right for a
  book of paintings and wrong for a document that gets filed with other paper.
  The dossier stays square.
- **fix** — the certificate is one page. It was two: the image took a fixed
  share of the page and whatever was left had to hold a sentence that runs to
  five or six lines, so one line either way decided it. Now the writing is
  measured first and the painting is given what remains, and the address at the
  foot is pinned to the bottom margin instead of being written in the flow.
- **feat** — the printed certificate carries the whole sentence the panel
  shows, rather than the short one that had been written for it.

## 1.66.0

- **feat** — the certificate can be printed. A download in the panel writes a
  page carrying the painting, what it is, when it was recorded, and the token,
  contract address and transaction hash in full — nothing abbreviated, because
  `0x6E8b…5548` is a tidy label on screen and useless on paper. The image is at
  print density and a higher quality than a catalogue page: one painting on one
  page, kept, is worth bytes that thirty are not.
- **chore** — the line about the token not being ownership is gone, at the
  artist's request, and the sentence above it now says the recording was
  irreversible. It is: the transaction is in its block permanently. What a later
  amendment could still change is what `tokenURI` returns today, which is how
  a certificate with the wrong measurements will be corrected.

## 1.65.0

- **feat** — a painting says where it is written down. A seal joins the icons
  above it, and behind it is what Ethereum holds: the work's own line, the day
  the artist recorded it, the certificate number, the contract, and the
  transaction that carries the date — each linking out to Etherscan so none of
  it has to be taken on trust. The last line says what it is not, because a
  token beside a painting invites exactly one wrong conclusion. The date is the
  only part fetched, and the panel reads correctly without it.
- **feat** — the same provenance in the page's structured data, as `identifier`
  and `sameAs`. A claim made on the artist's own website is worth what any such
  claim is worth; the same one written into Ethereum, with the address to read
  it, can be followed and checked without asking him.

## 1.64.0

- **fix** — a Spanish reader following a link from Instagram no longer lands on
  a 404. The redirect that sends a language-free address to its Spanish twin
  built `/es/?utm_source=…` for anything arriving at the root with parameters
  on it, and the router reads `/es/` as two segments, matches nothing and draws
  the 404 page. The bare address had always worked, which is why this was
  invisible from inside and universal from outside: every link Instagram and
  Facebook hand out carries tracking parameters.
- **feat** — `/latest` is the artist's own page now, behind the admin guard and
  in the admin menu as "Latest IG posts", never prerendered and disallowed to
  crawlers. It was the public landing for the link in the Instagram profile;
  that link points at the root of the site instead.

## 1.63.0

- **feat** — an artwork page now tells a machine which catalogue the painting
  belongs to and whether it can still be bought. Both were on the page already
  and neither survived it being read as text: the works were a hundred and
  eighty-six unrelated paintings by the same person, and having sold was a red
  circle. The word "sold" is now beside that circle too, out of sight, for
  screen readers and for anything reading the text rather than the picture of a
  page. No price, anywhere, on purpose — what a painting costs is answered to
  whoever asks. The build refuses an artwork page missing either fact.
- **fix** — a Spanish artwork page no longer describes itself as the English
  one. Its structured data gave the address of the English page and a trail
  reading Home > Paintings, contradicting the page's own canonical, because the
  address was written out with no language prefix. All 201 Spanish pages are
  checked for it now.
- **chore** — the paragraph above the new-certificate form is gone.

## 1.62.0

- **feat** — a reel waiting to be published can go out with no critic. Clearing
  the box now publishes the technical sheet alone rather than being refused by
  the api, and the character count says so before the button is pressed. Saving
  an empty critic over a stored one is still refused: publishing and updating
  the critic remain two separate acts, and only the second changes the essay on
  the artwork's page.

## 1.61.0

- **feat** — the studio can take the shine off a photograph. Varnish and oil
  return the lamp as well as the paint, as hundreds of tiny white glints —
  2,235 on one 2006 canvas — and a tick beside the sliders finds and mends them.
  A glint is told from brushwork by being small in every direction: the baseline
  is the best of four openings, so a stroke survives the one that runs along it
  and registers as nothing. Off by default, shown in the preview, and what goes
  back is the paint around the glint rather than a guess at it.
- **fix** — the end-to-end check for the view counter waits for the counter
  rather than for the heading above it, which is the same fault the share
  control's check had: the heading is prerendered and the counter arrives with
  the painting.

## 1.60.0

- **feat** — the studio questions measurements that do not match the corners.
  It compares the shape the four corners describe with the shape the typed
  height and width describe, and when they disagree by more than six per cent it
  says how far the painting would be stretched and what it measures with the
  corners where they are, both ways round. A word, never a refusal, and only
  while the squaring is on. A canvas 23 × 30,7 cm typed in as 27,33 × 23 came
  out an eighth too wide with nothing said, and a certificate cannot be
  corrected once it is frozen.
- **fix** — the end-to-end check for the share control waits for the control
  rather than for the bar it sits in. It failed about half the time on this
  machine, which is worse than no gate at all.

## 1.59.0

- **feat** — a certificate waiting to be written can be corrected where it
  waits. Each row opens into the fields the studio asks for and saves them
  against that certificate; before, a typo in a title meant throwing the draft
  away and preparing it again. Not the photograph — what is stored is the
  flattened picture, and the corners and brushwork that shaped it were never
  stored anywhere — so changing the measurements is allowed and says in red that
  it corrects what the certificate reads, not the shape of the picture.

## 1.58.1

- **chore** — the claim that a bow never moves anything along the side it bends
  is now measured rather than reasoned about. The displacement field moved from
  the warp into the geometry so a test can reach it, and four tests sweep the
  whole picture with a bow far larger than any photograph needs, checking the
  component along the bent side is zero to nine decimal places. No behaviour
  changed; the warp calls the same arithmetic from its new home.

## 1.58.0

- **fix** — a side's handles can no longer stretch the painting along that side.
  They were free to move in two dimensions, and the movement _along_ the side
  bent nothing: it changed how fast the side was travelled, so one stretch of
  the painting came out bigger than it is and its neighbour smaller, with the
  outline still running neatly through the corners and still looking like the
  edge of the canvas. A bow is now two distances from the chord rather than two
  points, so the slide cannot be expressed at all. The handles still move the
  cut line across, which is what they were added for.
- **chore** — the correction is quicker with it: the warp was evaluating eight
  cubic Béziers per pixel of the result and subtracting them in pairs, where a
  distance along four directions settled before the loop says the same thing.

## 1.57.1

- **fix** — the requirements check passes again, and with it the deploy. R98's
  proof quoted "back to as shot" as though it were the name of a test; the
  check reads a quoted phrase in a _Proven by_ line as a claim that those exact
  words are in the file named, and they were not. 1.56.0 and 1.57.0 both failed
  on it and neither reached the site.

## 1.57.0

- **feat** — every certificate waiting to be written offers its photograph for
  download, full size or medium, with the same button the artwork pages carry.
  A prepared certificate was the one place the file existed in full and could
  not be reached: it has no page yet, because it is not on the chain, and the
  list showed a thumbnail the size of a postage stamp. The button moved from the
  artwork feature into `@shared`, which is where a component two features use
  belongs.

## 1.56.0

- **feat** — the light and colour sliders stay where they were left, between
  photographs and between sessions, so the next picture opens with the
  correction already set. A studio is one room with one set of lights. Moving a
  slider writes it down, and so does saying the photograph needed nothing; the
  zeroing that keeps a change where it was made does not, or picking up the
  brush would throw the settings away.
- **chore** — the handle-size slider is gone. It was restored to the page in
  1.54.0 after a spell unreachable, and went unused: magnifying the picture is
  what it was standing in for, and the ring already holds its size on screen
  through that. The rings are drawn at 46 px.

## 1.55.0

- **feat** — the studio gets the hand tool, and the tonal sliders come apart.
  Holding space and dragging moves the magnified picture under the pointer
  rather than hunting for the scrollbars; the key is claimed only when there is
  somewhere to pan to and never while something is being typed into. The one
  range slider is now whites and darks, each reaching the end it is named for
  and leaving the midtones alone, because a canvas photographed against a lit
  wall generally needs one of them and not the other. And a colour slider, from
  grey to stronger, measured around each pixel's own grey so a hue keeps its
  brightness while it changes.

## 1.54.0

- **feat** — the studio stands a sideways photograph up, and goes in close. A
  quarter-turn button turns the pixels and the corners together, so a painting a
  camera recorded nothing about comes out of the straightening the right way up
  rather than squeezed into the shape of an upright one; the brushed area comes
  round with it. The stage magnifies up to four times with the rings and the
  outline keeping their size on screen, which is what the browser's own zoom was
  standing in for. The handle-size slider and the button that puts a bent side
  back on its chord are on the page again — both were left unreachable by the
  layout of 1.50.0. And a certificate that is saved or signed now clears the
  whole studio, the chosen file included, rather than only the form beneath it.

## 1.53.2

- **fix** — a raw file is recognised by its name alone. It also consulted the
  type the operating system reports, and Windows answering `image/nef` was read
  as a claim the browser could open it — so a perfectly good NEF came back as
  "that file could not be read as an image".

## 1.53.1

- **fix** — the raw-file test built its fixture out of the machine's temp
  directory, so it passed where it was written and failed on the deploy. The
  fixture is built inside the test now and depends on nothing outside the
  repository.

## 1.53.0

- **feat** — the studio opens raw files. A browser cannot develop a raw, but
  every raw carries the JPEG the camera made at the moment of the shot: on a
  real NEF from the artist's camera that is the full 6016 × 4000 frame, found in
  32 ms and decoded in 80. Written back at the top of the scale, since a raw has
  no quality of its own to match. NEF, NRW, CR2, CR3, ARW, ORF, RAF, RW2, PEF,
  DNG and SRW.

## 1.52.0

- **feat** — the fees the api works out are passed to the wallet rather than
  dropped. Left to itself the wallet tipped 0.1 gwei while the chain was
  charging 0.0495, which was two thirds of what a certificate cost. Passed on
  exactly as they arrive, and left out entirely when they are absent — half a
  fee is a transaction a wallet may refuse.

## 1.51.0

- **feat** — the height and width start empty and have to be given. They used to
  offer the last size typed, or the photograph's own proportions, and a
  measurement already in the box is one nobody reads before pressing on. The
  note under them is gone.
- **feat** — the gas ceiling is 0.06 gwei, down from 0.7.
- **fix** — signing says what it is doing at every step and cannot hang. A wallet
  that never answers hands back a promise that never settles, so the page sat
  silent for as long as anyone watched it: a mint that "took forever" and never
  reached the chain, with nothing said. Every wallet call now has an end, and
  the transaction is shown in full and linked, because slow and never-sent look
  identical from here.

## 1.50.0

- **feat** — a certificate that is saved or signed says so in a floating message
  and clears the form, instead of showing a copy of itself below the fold. The
  thumbnail, title and description were all already known and none of them
  needed a decision.
- **feat** — failures say so the same way, in red, rather than as a line of text
  in the middle of the page.
- **feat** — the three warnings are drawn in the colours Material uses for an
  error, with its warning icon. They were neutral, which read as an aside.

## 1.49.0

- **feat** — the studio says when a photograph is already certified. Every
  certificate carries its thumbnail inside the token, so the whole collection is
  in the browser already: the comparison costs a quarter of a second of this
  machine's time, once, and nothing else. Measured on the collection, the same
  photograph at very different sizes differs by 2 to 7 bits of 64 and two
  different paintings never by fewer than 14, so 10 is the line.

## 1.48.0

- **feat** — the studio says when a title is already used, or nearly. Sharing a
  title is how a second photograph of one painting is grouped with the first, so
  an exact match is often right; a title one letter out is how a painting gets
  quietly split from its own other photographs, which nothing else would
  mention. Both link to what they found, and neither stops anything.

## 1.47.1

- **fix** — the viewer no longer shows a band of empty frame while the blurred
  preview is up. The frame reserves its shape from the painting's measured width
  and height, which is right for a photograph of the whole canvas and wrong for
  a second one — a detail is a different crop of the same painting. The preview
  knows its own proportions, so it is asked, and the frame is the right shape
  from the first blurred pixels rather than snapping straight later.

## 1.47.0

- **feat** — the studio asks for each thing once. Height, width and unit were
  typed in the corrector and asked for again in the certificate; there were two
  file inputs for one photograph and the artist's name in both places. The
  certificate now shows what the corrector already knows.
- **feat** — one action instead of three rows. "Preview and prepopulate" is
  gone: the full-size render happens when **Save for later** or **Prepare and
  sign** is pressed, because that is when the result is going to be used.
  Downloading the JPEG is a quiet link, not a row.
- **feat** — the photograph stays beside its controls on a wide screen, and
  stays put as they scroll. Every slider used to sit below the thing it moved.
- **chore** — the rights fields fold into a disclosure that says whose it is.
  They are filled in and remembered, and were sitting in the path of everything.
- **chore** — ten stylesheet rules removed that nothing had used since the
  markup around them went.

## 1.46.2

- **chore** — a `.gitattributes` that checks out LF, so switching branches on
  Windows no longer leaves every file modified by carriage returns alone and
  fails the lint before a push.

## 1.46.1

- **feat** — after signing, the page says whether the painting is on the site
  already or waiting for tonight's catalogue read.

## 1.46.0

- **fix** — a decimal can be typed. Both forms tidied away a trailing comma on
  every keystroke, so the comma of "140,5" was removed by the key that made it
  and the 5 landed on the whole number: 1405. No measurement with a decimal
  could be entered anywhere, by anybody.
- **fix** — the corrector's height and width take the collection's own notation.
  They were number inputs stepping in tenths, which refuse a comma outright and
  call two decimal places invalid.

## 1.45.1

- **fix** — throwing a certificate away says whether it worked. The failure was
  caught and dropped, so when the browser refused to send the request at all the
  button did nothing and explained nothing.

## 1.45.0

- **fix** — the studio's second button prepares the certificate and takes you to
  the waiting list to sign it, instead of asking the server to mint. The server
  has no minting key, by choice, so that could never work — and it asked for
  everything waiting to be written rather than the one just prepared.
- **fix** — a failure after the certificate is stored no longer claims nothing
  was stored. It reported "The api could not prepare that. Nothing was stored."
  over a certificate that had been stored perfectly, which led to the same
  painting being prepared twice.

## 1.44.2

- **fix** — the mint api's answers are read out of the envelope the backend puts
  everything in. Read as though they were the value itself, a stored certificate
  showed as "Token — undefined" and the waiting list as empty, though the
  certificate was stored correctly and its image already on Arweave. The tests
  now send the envelope the server sends, and fail without the unwrapping.

## 1.44.1

- **fix** — every call to the mint api now carries the artist's token. None of
  them did, so all six were refused with "Forbidden resource": preparing a
  certificate stored nothing and minting stopped before a wallet was ever
  opened. This application has no interceptor — each service attaches its own —
  and these had never been given one.

## 1.44.0

- **feat** — "Square the picture up to these", beside the measurements and on by
  default. Off, the corners are still straightened but the result keeps the
  shape they describe rather than being stretched to the painting's
  measurements — for a detail, or a canvas photographed half-finished, where the
  measurements belong to the work and the photograph shows part of it. The
  measurements still go on the certificate either way.
- **chore** — the switch reaches the brush as well as the picture. Both are
  measured in the straightened rectangle, and a mask built to one shape while
  the pixels were built to another would land in the wrong place.

## 1.43.0

- **fix** — a change now stays where it was made. The sliders described one
  change to whatever was selected at that moment, so brightening one corner and
  then selecting another carried the brightening across and undid it on the
  first: the correction followed the brush around. Changes are kept the moment
  the selection is about to differ, and the sliders start again, so successive
  edits accumulate.
- **feat** — the preview shows all of them stacked, as the saved file will, and
  the page says how many are kept. "Back to as shot" discards every one.

## 1.42.0

- **feat** — the corrected photograph is written back the way it arrived. The
  quality and the colour sampling are read out of the chosen file's own header,
  and the encoder is given a number rather than a constant: a full-colour
  photograph is saved at the top of the scale, one whose colour was already
  halved comes back at the quality it came in at instead of being inflated.
- **feat** — the page says what it read — "quality 98, full colour" — under the
  file's name, because a saved file larger than the original is otherwise a
  mystery. It is not extra detail; maximum quality faithfully records the grain
  and the original's own compression.

## 1.41.1

- **feat** — a link that opens the waiting list inside the Base app's own
  browser, where the wallet is. A plain link the app registers, so nothing is
  installed and no relay is involved.

## 1.41.0

- **feat** — a certificate can be signed from the phone. Opened inside a wallet
  app's browser, `/pendingmint` offers **Sign** on each waiting certificate: the
  api assembles it and encodes the call, the wallet signs as the artist, and the
  list clears only once the chain says the token is there.
- **feat** — the wallet is reached through the page's own provider. No connector
  library, no project id and no new dependency: the site already talks to a node
  over plain fetch, and this is the same idea.
- **fix** — the chain is checked before anything is signed. A wallet on another
  network would otherwise sign something meaningless and report success.

## 1.40.0

- **feat** — pnpm replaces npm, pinned by the `packageManager` field and
  installed by corepack, which ships with Node. `yarn.lock` is gone; nothing
  referenced it.
- **feat** — a package must have been on the registry **thirty days** before it
  can be installed, checked on every install and not only when resolving, so a
  young package cannot arrive by way of a lockfile either. The 36 versions
  already running when the rule came in are carried over at their exact
  versions, so the exemption expires by itself.
- **feat** — dependency install scripts are refused. Only `esbuild` is allowed
  one, because Angular's bundler is a binary it downloads; the four refusals are
  written down as decisions rather than left silent.
- **fix** — `@types/node` is declared. `tsconfig.spec.json` has always asked for
  it and npm's hoisting supplied it by accident.

## 1.39.2

- **chore** — deleted 795 lines of image code nothing called: the lighting,
  glare, rim and colour passes removed in 1.38.0, still carrying tests that
  proved code no page could reach. R22, R23, R31, R61 and R62 went with them.
- **chore** — one `MintApiService` instead of two components holding their own
  copy of the same four calls and their own `PendingMint`, which disagreed.
- **chore** — the photograph corrector is 966 lines rather than 1,089: the brush
  and the rights panel are objects of their own, each with its own tests, and
  neither has anything to do with correcting a photograph.
- **chore** — the outlined-button recipe was written out three times; it is a
  mixin now, and the gate's styles moved out of the component into a file like
  every other component's.
- **fix** — the years-menu test measured an overlay before it had been laid out
  and failed only under the load of the full suite. It waits for the box now.

## 1.39.1

- **feat** — the brush erases as well as selects. Taking a selection back was
  only ever on shift, which is nowhere a person would find it, and pulling an
  edge back is most of what selecting an area is. Shift now reverses whichever
  tool is in hand, and the ring under the pointer goes dashed while erasing.
- **fix** — a brush finer than one of the mask's cells could fall between four
  of them, reach none and paint nothing at all, silently. The smallest brush is
  now 1% rather than 4%, and a dab always reaches at least the cell it is in.
- **fix** — "Save for later" sat lower than "Mint now": it kept a top margin
  from when it stood alone under the form.
- **fix** — the selection has been drawn as a dashed outline since 1.38.3, but
  the note beside it still said it was shown in blue.

## 1.39.0

- **feat** — the price of gas is shown beside every mint button and refreshed
  every fifteen seconds. Above 0.7 gwei it says **Too expensive!** and the
  button will not press: writing a certificate is about three quarters of a
  million gas, so the price of gas is the whole of what one costs.
- **feat** — a certificate can be saved for later instead of written now. The
  night's work writes whatever is waiting, and only while gas is under the same
  0.7 gwei.
- **feat** — `/pendingmint`, behind the admin guard, lists what is waiting with
  the live price at the top, a button to write them all, and a way to discard
  one. Written certificates leave the list.

## 1.38.3

- **fix** — the saved JPEG was encoded at 0.95, which turned a 2.35 MB
  photograph into 0.50 MB and strayed up to 19 levels from the straightened
  pixels. At maximum the same image is 2.09 MB and strays 4 at worst.
- **feat** — the selection is drawn as a dashed contour rather than a blue wash,
  so the colours underneath can still be judged, and the brush shows a ring at
  the width it would cover.

## 1.38.2

- **fix** — the brush selected nothing at all. Every dab was mapped through a
  homography read as nine numbers when the solver returns eight, so each landed
  at NaN and painted silently outside the picture.
- **chore** — the corner size and straighten-the-sides controls are gone, the
  rights fields sit below the image controls rather than between them, and the
  notice comes filled in with this year.

## 1.38.1

- **feat** — the preview changes as the sliders move, and the brushed area is
  washed in blue on the photograph so it can be seen. "Unselect all" is always
  there rather than appearing once something is selected.

## 1.38.0

- **feat** — the photograph is corrected by hand: brightness, temperature and
  range, each starting at the photograph as it arrived, with a brush to say
  where they apply. Nothing brushed means everywhere.
- **feat** — a corrected photograph and its size go straight to the certificate
  form, instead of being downloaded and chosen again from disk. Downloading is
  still there.
- **chore** — the five automatic corrections are gone. Each measured the
  photograph and decided for itself, and none could tell a lamp that fell off
  from paint that is dark.

## 1.37.2

- **fix** — the end-to-end theme test reaches the toggle through the More menu,
  where it now lives. Two deploys failed on it.
- **chore** — height is asked for before width, in the studio and in the mint
  form, which is the order the collection is written in.

## 1.37.1

- **fix** — the studio's rights fields come filled in with the artist's name and
  the terms page, instead of holding the answer in a placeholder and letting a
  photograph go out unattributed when it was not typed again.

## 1.37.0

- **feat** — the theme, the language and the artist's own way in are gathered
  behind a "More" menu. The bar had grown to eight items, three of which were
  settings rather than places, and the language now opens as a submenu.

## 1.36.1

- **fix** — the grid softens a tile while it is still showing the picture the
  certificate carries. That image is about 112px, so at tile size it was sharp
  and pixelated, which reads as a bad photograph rather than as one loading.

## 1.36.0

- **feat** — the catalogue comes from the certificates on Ethereum, which carry
  their own metadata and a small image of the painting inside the token itself.
- **fix** — images load smallest first again. The token's own thumbnail used to
  be the middling one and is now the smallest there is, so ranking it where it
  had always been made the page visibly worse as it loaded.
- **feat** — the studio describes a new painting from a fixed vocabulary and
  prepares its certificate, leaving the signing to a wallet.

## 1.35.1

- **fix** — the years menu took the whole height of the window; it now shows
  about seven at a time and scrolls to the rest.

## 1.35.0

- **feat** — a _Regenerate_ button on each waiting reel makes the video again
  with whatever the render does now; it takes minutes, so the page watches for
  the new one rather than waiting on the request.

## 1.34.2

- **fix** — `/publish` showed two empty boxes for reels made before the caption
  was kept in halves; it recovers them from the caption when they are missing.

## 1.34.1

- **chore** — a pre-push hook runs lint and the type check, so formatting cannot
  reach a deploy and fail it there.

## 1.34.0

- **feat** — `/publish` edits the technical sheet and the critic in separate
  boxes, and a new _Update critic_ button saves the essay everywhere it is read
  rather than only on the video being published.

## 1.33.0

- **fix** — sixty artwork pages were being published with no painting on them:
  the catalogue is now fetched once per build instead of once per page, and the
  build refuses to publish a page like that again.
- **feat** — the second photograph of a painting names the painting's own page
  as its canonical, and the sitemap lists only pages that stand for themselves.

## 1.32.0

- **feat** — the caption on `/publish` can be rewritten before the reel is
  published, with a count against Instagram's limit.

## 1.31.1

- **chore** — the menu item holding the private pages is called Admin rather
  than Workshop.

## 1.31.0

- **feat** — a Workshop item appears in the menu when he is signed in, holding
  every private address — the studio, the reels waiting, and signing out. A
  reader never sees it.

## 1.30.0

- **feat** — `/publish`, behind his own account: the reels made overnight, with
  the caption each would go out with, to publish, discard or download. Instagram
  has no draft an API can write to, so the video waits in the bucket instead.

## 1.29.0

- **feat** — an essay appears on an artwork page only once the artist has been
  over it. Unreviewed drafts are no longer shown, announced, or waited for.

## 1.28.0

- **feat** — the button that puts a generative sketch full screen is no longer
  drawn once it is: nothing is left over the drawing, and Escape brings it
  back.

## 1.27.0

- fix: a build never asks the reverse image search. It rendered 186 artwork
  pages and asked once for each, and while that endpoint re-ran the search when
  its answer had aged, every build was 186 billed Google calls — a few days of
  building came to about ninety euros. `getLinks` now refuses outside a
  browser, the answer is kept out of the transfer cache so an empty build-time
  one cannot silence the browser, and `verify-render` fails the build if any
  page shows that it asked. Nothing is lost from the page: the list lives
  behind a button, in a dialog, which nothing without javascript can open

## 1.26.0

- feat: the painting on the landing page leans towards the pointer, the way the
  catalogue tiles do — 17 to 21 pixels of it, where the drift it replaces moved
  about five and could not be seen. At rest it is drawn at its own size, so the
  page shows the whole work uncropped until somebody approaches it. Where there
  is no pointer the drift stays, and is twice what it was; never both at once,
  since a picture already wandering cannot be seen to lean towards anything

## 1.25.0

- feat: the painting on the landing page never quite settles. The same movement
  the reels are built from — a slow push in and across the work — done as a
  transform on the image the page was already loading, so it costs no bytes, no
  video and no request. It returns exactly where it began, so the loop has no
  seam, and it holds still for a reader who has asked for less movement
- chore: the catalogue's lean is 4.5% rather than 6%. Still half again what it
  was when the whole grid moved together, and the image goes back to being
  drawn at 1.1 instead of 1.14 — every bit of extra scale is another bit of the
  painting cropped away, on two hundred of them

## 1.24.0

- feat: only the tile under the pointer leans, and it leans twice as far. The
  effect measured from the centre of the viewport and was written once on the
  grid, so all two hundred tiles moved together — the page appearing to slide
  rather than answering the pointer, and small because two hundred things
  moving at once has to be. Confined to one tile it can be 6% instead of 3% and
  still be quieter overall. The image is drawn 1.14 rather than 1.1 to keep the
  slack the bigger lean needs

## 1.23.0

- feat: the essay no longer carries a heading. It sits under the painting's
  name, which the page gives directly above it, so a second title said the same
  thing twice. The editor loses its title field one release after gaining it,
  and the line that held the heading is drawn only when it has something to say
  — for a reader it is not there at all rather than standing empty above the
  text (needs backend 1.18.0)

## 1.22.0

- feat: the essay's heading can be changed from the page it is on. It was the
  one part of an essay that could not be, so retitling meant editing Firestore
  by hand. The heading is sent only when it has actually been changed, so an
  edit to the prose alone asks for exactly what it always did
  (needs backend 1.17.0)

## 1.21.0

- feat: the build checks REQUIREMENTS.md the way it already checks the rendered
  pages. A requirement number used twice, a requirement with nothing said about
  what proves it, a proof naming a file that has been deleted, or a proof
  quoting a test that has been renamed — any of them fails the build. It also
  reports, without failing, the requirements whose only proof is prose: 19 of
  the 64, which is the honest number
- fix: four requirements had been marked "met · proven by" three Cypress specs
  deleted in 1.14.0, and five numbers were used twice for unrelated things.
  Nobody had been careless; there was simply nothing checking

## 1.20.1

- chore: the gallery link is out of the footer. It is still on the contact page
  and in the cv, where it belongs to something being said

## 1.20.0

- feat: a page at /latest showing the paintings most recently put on Instagram,
  newest first, each leading to its own page. This is where the link in the
  Instagram profile can point: the account gets one clickable link and a
  caption cannot carry another, so until now a follower who had just seen a
  painting had no route to the page about it. The order is read from what was
  actually posted, so it matches what somebody scrolling has just seen, and it
  stays current without anyone editing it. On the artist's own domain, with no
  tracking and nothing that can start charging
- feat: each artwork page links to the Instagram post about it, when there is
  one — the direction a caption cannot carry. Absent for the rest of the
  catalogue, which has never been posted
- fix: a failed request no longer reads as an empty account. The list told
  apart "nothing has been posted" from "could not ask", because answering one
  with the other puts a claim that there are no paintings over a page that had
  twelve

## 1.19.0

- feat: a footer, on every page. The site had none — pages simply stopped — and
  the only link to Instagram anywhere on it was one sentence on the contact
  page, the least-visited page there is. Privacy and Terms are in it too: four
  prerendered pages that were linked from nowhere at all. Plain links, no
  follow widget: the privacy page promises no third-party anything, and an
  embed would make that untrue on all 388 pages at once
- feat: the share button shares the painting. It floated over every page at
  z-index 9999, on top of the first tile in the grid, and handed the operating
  system the same three lines wherever it was pressed — the artist's name, the
  words "Contemporary Art", and whatever address was showing. It now sits in
  the artwork's own toolbar and passes on the title and the technical sheet.
  Where the browser has no share sheet it copies the link instead of hiding
  itself

## 1.18.0

- feat: a catalogue narrowed to nothing says so, where before the page simply
  ended after the controls and read as broken rather than as narrowed. The grid
  is not rendered at all when it is empty: an empty mat-grid-list does not
  collapse, it keeps the height it had when it was full, which would have left
  the message some seventeen thousand pixels below the fold

## 1.17.1

- fix: the row of controls above the catalogue did not line up. The chosen
  value in each select sat 4px above the words in the chips beside it — the
  infix is a block, so its line rested at the top of the box instead of in the
  middle — and the year picker showed its label as a placeholder while the
  availability picker showed its own above the box, so the two read as
  different kinds of thing. The year now says "Year" above it like its
  neighbour, and "All" underneath until a year is chosen. Both boxes are
  narrower: they were half full of nothing between chips as wide as their words
- chore: the artist's edited-essay controls sit after everything a reader is
  offered, with room around them, instead of above the sort chips

## 1.17.0

- feat: a picker beside the year, for showing everything, only what has sold,
  or only what has not. It reads the way the year does — pick one and it
  becomes a chip in the row, take the chip off and it is gone — but it holds a
  single answer rather than collecting them, and it is remembered on the
  reader's own device instead of going into the address, because it says how
  somebody is looking rather than which paintings a link is about

## 1.16.0

- fix: back, on an artwork, no longer leaves the site. Most people arrive at a
  painting from Instagram or a search result, and the history entry behind
  theirs belongs to somebody else — the button only asked whether an entry
  existed, which it always does. It now goes back only when the entry beneath
  is one of ours, and otherwise home, in the language being read
- feat: the catalogue keeps its sort chips as they were. Filtering by material
  and by availability is gone: it put rows of controls above a page whose
  subject is the paintings. What stays is the key to the red dot, and the fact
  that the sort is remembered on the reader's own device

## 1.15.1

- fix: the essay editor carried one painting's words to the next. Pressing next
  does not rebuild the page — the route is the same and only the parameter
  changes — so a saved essay stayed behind and was handed to the editor several
  paintings later, ready to be saved over the wrong one. What has been saved
  now names the painting it belongs to, the editor closes when the reader moves
  on, and an answer that arrives late is filed under the painting it was
  written for
- fix: the description went with it, quietly. Left standing while the next one
  was fetched, it was the previous painting's — and it is the picture's alt
  text and the page's description for search, so it misled exactly the readers
  who cannot see the painting
- fix: the technical sheet printed a pixelated painting. Images were drawn at 4
  pixels per millimetre — 101.6 dpi, a screen density — so a square painting
  was 584 pixels wide out of a 3000-pixel source. Now 300 dpi, which is 1724
  pixels over the same 146mm, and it never upscales a photograph that has
  fewer

## 1.15.0

- fix: the featured painting on the Spanish landing page led into the English
  artwork page, and every way out of the 404 led into English too. Both were
  written as absolute paths while the catalogue beside them had always built
  links for the language being read. The 404's four buttons are links now, so
  they can also be middle-clicked and opened in a new tab
- feat: the catalogue narrows by material and by availability, not only by year,
  and remembers how it was left — sorted, ordered, filtered — on the reader's
  own device. Material is grouped: the catalogue records eight mediums, three of
  which cover 176 of the 186 paintings, so it offers Oil, Watercolour and
  Drawing rather than two rows of chips distinguishing board from cardboard. A
  remembered material no longer on offer shows everything rather than nothing
- feat: the site can be read dark. It follows the system until asked otherwise
  and then follows the reader, stamped before the first paint so no page starts
  light and turns
- feat: nothing moves for a reader whose system asks for less movement — the
  tiles' entrance, the route cross-fade, the viewer's slide, and the parallax,
  which had to be stopped in the directive rather than in css
- feat: a skip link past the toolbar, and a visible focus ring on everything
  Material draws none for. The sort chips say Year, Size and Medium instead of
  three icons whose meaning lived in a tooltip that does not exist on a touch
  screen — and they can now be operated from the keyboard
- feat: the viewer says what it has always answered to: double-click for
  fullscreen, Esc to leave, arrow keys between views
- feat: the red dot on a sold painting is explained, whenever there is one on
  screen. It was drawn and never named — a screen reader was told while anyone
  looking at it was not
- feat: the contact form takes 2000 characters instead of 256, and says so when
  a message is too long instead of blocking the form with an empty error
- chore: REQUIREMENTS R8 and R9 cited Cypress specs deleted in 1.14.0

## 1.14.0

- feat: the browser suite covers the artwork page, the language a menu link
  lands you in, the Spanish front door with a trailing slash, and whether the
  page hydrated at all — ten tests where there were three, all of them in CI
- chore: Cypress is gone. Ten specs that CI never ran and whose binary would not
  start on the machine, one of them cited in REQUIREMENTS as proof and one
  broken by a menu rename nobody would have noticed

## 1.13.1

- chore: the menu calls the page Statement, in both languages, which is what the
  page has called itself all along. The photographs at the head of the statement
  and the cv are gone: neither said anything the text below it did not

## 1.13.0

- feat: the statement is rewritten, in his words. Four parts instead of five,
  and the "constants and variables" scheme is gone — it split one account, of
  images found on the internet and then generated and then broken on purpose,
  across two headings that were telling the same story. The declamations went
  with it, and so did a newspaper's compliment about him that he had been
  quoting back at himself

## 1.12.1

- fix: the essays name their author. He is Juanma Moreno Sánchez, which he has
  stated plainly; the previous reasoning for leaving it out was not his

## 1.12.0

- feat: an artwork page now says that it carries writing _about_ that painting,
  as an Article joined to the artwork by `about`. The catalogue entry said what
  the painting is; nothing said several hundred words had been written on it,
  which is the only thing here that exists nowhere else. No author is claimed,
  because there is no honest single answer
- fix: the sitemap dated all 388 pages to the last build, so every deploy told
  crawlers the whole catalogue had been rewritten. Pages carrying an essay now
  state when that essay last changed, and the dates spread across the days the
  work actually happened

## 1.11.0

- feat: the sitemap names the painting on each page, so the catalogue can be
  found by the pictures rather than only by the words around them
- fix: every artwork page was handing search engines a four to five hundred
  character description, which is cut off around a hundred and fifty-five. They
  now end where a sentence ends. The full text still goes into the structured
  data, which has no such limit
- fix: artwork pages described themselves as og:type website, and no page said
  which language it was in. Sharing a Spanish page attached no language at all
- fix: robots.txt did not disallow the Spanish addresses of the studio, which
  redirect rather than 404

## 1.10.2

- fix: Angular moved from 22.0.4 to 22.1.4, which closes a high-severity XSS in
  the server-side rendering this whole site is built on, and a moderate one in a
  dependency of the pdf export. The frontend now reports no known
  vulnerabilities at all

## 1.10.1

- fix: the studio's sign in and sign out sat outside the toolbar, loose under
  the bar. It belongs with the other menu items, which also puts it in the
  drawer on a narrow screen instead of leaving it stranded

## 1.10.0

- feat: the studio session renews itself. Google's token lasts an hour and
  nothing was replacing it, so the studio stopped recognising the artist
  wherever he stood — which looked like every release signing him out, a release
  being about how long he tends to be away. It is now renewed a few minutes
  before it runs out, silently
- feat: a way in and out of the studio in the menu bar, on the browser he has
  signed in on and nowhere else. A reader is never shown it and never loads
  Google's script at all
- chore: the suite allows a test twenty seconds rather than five. Three tests
  that warp photographs or render the whole catalogue had begun failing on time
  alone, passing on a quiet machine and timing out on a busy one

## 1.9.0

- feat: the catalogue can be narrowed to the essays gone over by hand, and to
  the ones still waiting, with a count beside it. Only the artist sees the
  control, and only he can get the answer behind it

## 1.8.1

- fix: the home page's featured painting was checked by driving a synthetic
  mouse across it, which fails about a quarter of the time on that element and
  never on a catalogue tile, at any drift from four pixels up. It blocked two
  deploys for a fault nobody has ever met by hand. It is now checked for the
  thing that was actually wrong with it — that the link and its images refuse to
  be dragged — which is deterministic and still catches the regression that
  happened

## 1.8.0

- feat: an essay that cites another of the artist's paintings now shows it. The
  pointer resting on the link brings the painting up beside it, with its title,
  and takes it away again on leaving. The thumbnail only — the full painting is
  what the link itself is for — and nothing is fetched until the pointer has
  actually reached the link

## 1.7.0

- feat: the list of places a painting has been found is grouped by site rather
  than listed page by page. A painting used as a record sleeve turns up once for
  every listener who saved it; flat, that reads as fifty findings and buries the
  one new gallery among them. Each site shows how many pages it accounts for and
  opens on click, busiest first
- chore: the bowed-sides test that compares two full warps byte for byte is
  given room. It ran within a quarter second of the default limit and failed on
  a loaded machine while passing on a quiet one

## 1.6.0

- feat: a shadow or a bright rim along the edges of the painting — where a
  canvas lifts off the ground, or the side facing the lamp — is found one side
  at a time and evened out, fading to nothing before it reaches the paint
- feat: the size boxes come filled in: with the last size given, or on a first
  visit with the proportions of the photograph, so nothing has to be typed
- fix: taking hold of a corner moved it to the cursor, throwing away the placing
  already made and hiding the point being aimed at under the hand aiming it. The
  offset it was grabbed at is kept, so the corner travels exactly as far as the
  hand does. The same for the control points on a bowed side

## 1.5.2

- fix: the home page mouse test failed about two runs in five and blocked the
  deploy. It counted drags on `window`, and a click landing before the page has
  hydrated follows the link as a plain anchor and replaces the document, taking
  the counter with it — which then read as "the link was dragged". The count is
  kept where it outlives the navigation

## 1.5.1

- fix: a white garment in a painting was read as light rather than as paint,
  and shaded to put the imagined lamp out. On an evenly lit canvas the lighting
  pass reported 121% unevenness and darkened the garment from 244 to 181; both
  are now left alone. The light is fitted as a plane, which can say one side got
  more light than the other and cannot say a garment
- fix: white paint broken up by dark marks — a patterned jumper — was filled in
  as though each patch between the marks were a separate highlight, which shaded
  it with the colour of its own marks

## 1.5.0

- feat: the corner handles carry a cross, so a corner is placed on a point
  rather than somewhere under a circle, and the photograph is shown as large as
  the window allows instead of at the width of a paragraph
- feat: the corrected painting saves as JPEG at 95 rather than PNG
- fix: auto levels came back too heavy. Capping the steepness while still
  pinning the darkest pixel to black is a different correction, not a gentler
  one — the dark end arrives, the light end never does, and every tone between
  is dragged down. On the photograph that prompted this, 44 to 197, the midtone
  went 120 to 101; it now goes to 123 while the top lifts 197 to 223

## 1.4.1

- fix: the catalogue mouse test waited for the page to finish loading, which
  waits on a hundred and sixty thumbnails from someone else's CDN. It asks
  whether the address changed now. This is what stopped 1.4.0 reaching the site

## 1.4.0

- feat: the studio judges the colour too. It opens the tones back out when the
  photograph never reached either end, takes off a blue or yellow cast when
  there is something pale enough in the painting to judge one by, and says
  which of those it did. Both measure first and do nothing when nothing is wrong
- feat: it also warns when part of the painting came out soft, told apart from
  flat paint by the ratio of fine detail to coarse
- fix: the photograph never appeared — the canvas is inside the block that
  opening a file reveals, so it did not exist yet at the moment it was drawn
  into. Without it a mis-found corner could not be dragged, which made every
  other failure unrecoverable
- fix: switching to Spanish anywhere in the studio answered 404. The switcher
  builds /es/<wherever you are> from the address, and the studio has no Spanish
  twin; those two addresses now lead back to the pages they are the translation
  of
- fix: a shadow along the edge of a canvas laid on the ground dragged the crop
  badly. Gaps inside the silhouette were closed by spanning each row between its
  extremes, which also joined anything else that row touched; only enclosed
  holes are filled now. Moss against the rim is outvoted by consensus fitting
  rather than averaged in
- fix: auto levels read its black point from luminance and applied it per
  channel, which drove a saturated red's other two channels to nothing

## 1.3.1

- fix: the studio could not find a painting in a real photograph. It looked for
  the strongest straight lines, but a painting's rim against the wall is often
  the faintest line in the shot while the boldest is inside the composition. It
  now separates painting from wall by colour and texture and fits the four
  sides of that silhouette, then puts each side on the boundary at full
  resolution. Measured on real paintings across wall tones, framings and
  lighting: 7 of 24 before, 22 of 24 now, most within 3px of true

## 1.3.0

- feat: the studio flattens a photograph of a painting — finds its four corners,
  squares up the perspective to the painting's real proportions, evens out
  uneven lighting and fills in the glare off the varnish, then hands back a PNG.
  Computer vision over the real pixels, in the browser: nothing is uploaded and
  no part of the picture is regenerated

## 1.2.1

- fix: the door had no Google client id, so it could not open at all

## 1.2.0

- feat: `/studio`, opening only for the one allowed account, and `/door` to sign
  in with Google. Neither is prerendered, indexed or in the sitemap
- fix: a slow backend could exceed a prerendered route's time budget and fail
  the whole build; a page now ships without its essay rather than not at all
- chore: REQUIREMENTS.md, so behaviours can be checked rather than remembered
- chore: this changelog

## 1.1.1

- chore: removed duplicated aspect-ratio and content-language logic, renamed
  four misleading identifiers, covered SeoTitleStrategy for the first time
- fix: the backend e2e suite had never run — its jest config could not resolve
  the path aliases

## 1.1.0

- feat: medium-resolution download, at least 2500 px and at most 5 MB, chosen
  from a menu beside the full-resolution one
- fix: the download button's spinner never stopped, because its state was a
  plain field in a zoneless app

## 1.0.2

- fix: the home page printed the backend version from build time rather than the
  one answering, so it was reliably a release out of date

## 1.0.1

- chore: documented the endpoints, the three places configuration lives, and
  deploying

## 1.0.0

- feat: deploy on push, for both halves, with the build verifying its own
  prerendered output first
- feat: both versions printed at the foot of the home page
- feat: `/texts`, referencing published writing about the work
- feat: Spanish at `/es`, every page prerendered in both languages with hreflang
- feat: essays about each artwork, shown on the artwork page in the reader's
  language
- feat: prerendering — 388 pages readable without JavaScript, each with its own
  canonical, title and structured data
