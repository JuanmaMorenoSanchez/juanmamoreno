import { Routes } from '@angular/router';
import { NotFoundComponent } from '@shared/components/not-found/not-found.component';
import { adminOnly } from '@shared/guards/admin.guard';
import { englishRoute, readerLanguage, spanishRoute } from '@shared/guards/language.guard';

// `title` + `data.description` are translation keys (see the `seo.*` block in
// the translation files), resolved per-language by the SeoTitleStrategy so
// every page gets a distinct, localized <title>, meta description and canonical
// URL. The :id routes carry a generic fallback; their components refine the
// title once the artwork or sketch has loaded.
//
// Every one of these is served twice: unprefixed and under /es. See the
// language guards for why the prefix exists.
const contentRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('@features/home/home.component').then((m) => m.HomeComponent),
    // No `title` → the SeoTitleStrategy falls back to "Juanma Moreno Sánchez —
    // artist", the right brand title for the landing. No breadcrumb: it's the
    // root entry, not a step in a trail.
    data: { description: 'seo.default.description', hideBreadcrumb: true },
  },
  {
    path: 'artworks',
    loadComponent: () =>
      import('@features/artworks/art-pieces-list.component').then((m) => m.ArtPiecesListComponent),
    title: 'seo.paintings.title',
    data: { breadcrumb: 'Paintings', description: 'seo.paintings.description' },
  },
  {
    path: 'artwork/:id',
    loadComponent: () =>
      import('@features/artwork/art-piece.component').then((m) => m.ArtPieceComponent),
    title: 'seo.artwork.title',
    data: { description: 'seo.paintings.description', hideBreadcrumb: true },
  },
  {
    path: 'generative/:id',
    loadComponent: () =>
      import('@features/generative/generative-piece.component').then(
        (m) => m.GenerativePieceComponent
      ),
    title: 'seo.generative.title',
    data: { description: 'seo.generative.description', hideBreadcrumb: true },
  },
  {
    /**
     * How the product is run, for somebody deciding whether to hire the person
     * running it. Written out in both languages like everything else, and left
     * out of the menu on purpose: a gallery arriving at the catalogue has no
     * use for it, and this is a page to be sent rather than come across.
     */
    path: 'about-certificates-project',
    loadComponent: () =>
      import('@features/project/project.component').then((m) => m.ProjectComponent),
    title: 'seo.project.title',
    // No breadcrumb: this is not a step in the catalogue's trail, and the label
    // would be looked up as a translation key, and `project` is the block of
    // copy for this very page: an object, which renders as [object Object].
    // The build caught it, which is the job the render check exists for.
    data: { description: 'seo.project.description', hideBreadcrumb: true },
  },
  {
    path: 'cv',
    loadComponent: () => import('@features/cv/cv.component').then((m) => m.CvComponent),
    title: 'seo.cv.title',
    data: { description: 'seo.cv.description', hideBreadcrumb: true },
  },
  {
    path: 'texts',
    loadComponent: () => import('@features/texts/texts.component').then((m) => m.TextsComponent),
    title: 'seo.texts.title',
    // No breadcrumb: the page is a single flat list with nowhere to descend to,
    // so a trail from Home to here says nothing the menu has not already said.
    data: { description: 'seo.texts.description', hideBreadcrumb: true },
  },
  {
    // One text he wrote, in full. The component refines the generic title to the
    // text's own once it has loaded, the way the artwork pages do.
    path: 'texts/:slug',
    loadComponent: () => import('@features/texts/text.component').then((m) => m.TextComponent),
    title: 'seo.texts.title',
    data: { description: 'seo.texts.description', hideBreadcrumb: true },
  },
  {
    // Writing about the work, published elsewhere. It was at /texts until the
    // texts he writes himself took that address; the references moved here.
    path: 'press',
    loadComponent: () => import('@features/press/press.component').then((m) => m.PressComponent),
    title: 'seo.press.title',
    data: { description: 'seo.press.description', hideBreadcrumb: true },
  },
  {
    path: 'about',
    loadComponent: () =>
      import('@features/statement/about.component').then((m) => m.AboutComponent),
    title: 'seo.about.title',
    data: { description: 'seo.about.description', hideBreadcrumb: true },
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('@features/contact/contact.component').then((m) => m.ContactComponent),
    title: 'seo.contact.title',
    data: { description: 'seo.contact.description', hideBreadcrumb: true },
  },
  {
    path: 'terms',
    loadComponent: () => import('@features/terms/terms.component').then((m) => m.TermsComponent),
    title: 'seo.terms.title',
    data: { description: 'seo.terms.description', hideBreadcrumb: true },
  },
  {
    path: 'privacy',
    loadComponent: () =>
      import('@features/privacy/privacy.component').then((m) => m.PrivacyComponent),
    title: 'seo.privacy.title',
    data: { description: 'seo.privacy.description', hideBreadcrumb: true },
  },
];

export const routes: Routes = [
  // The mint page has no Spanish twin — it is one person's workshop, written
  // in one language — but the language switcher builds /es/<wherever you are>
  // from the address alone, and /es/mint matched nothing and answered 404.
  // Sending it back to the page it is the translation of keeps the switcher
  // honest, and catches a bookmarked /es address too. Listed before the `es`
  // parent, which would otherwise claim the prefix and fail on the child.
  { path: 'es/mint', redirectTo: '/certificates' },
  // It was /studio until the atelier arrived and the two names read as the same
  // room. The old address still answers, because it is in his bookmarks and a
  // renamed page should not become a 404 for the one person who uses it.
  { path: 'studio', redirectTo: '/certificates' },
  { path: 'es/studio', redirectTo: '/certificates' },
  // The queue and the form became one page. Both halves kept their address.
  { path: 'mint', redirectTo: '/certificates' },
  { path: 'pendingmint', redirectTo: '/certificates' },
  { path: 'es/pendingmint', redirectTo: '/certificates' },
  { path: 'es/door', redirectTo: '/door' },
  { path: 'es/publish', redirectTo: '/publish' },
  // Outside the language trees: these are not pages anyone reads, so they need
  // no Spanish twin, no hreflang pair and no place in the sitemap.
  {
    path: 'door',
    canActivate: [readerLanguage],
    loadComponent: () => import('@features/door/door.component').then((m) => m.DoorComponent),
    data: { title: 'Door', hideBreadcrumb: true, noindex: true },
  },
  // The queue and the writing of a certificate, which were two pages: you had
  // to know which of them you wanted before you had found the painting. Both
  // old addresses still answer, because they are in his bookmarks.
  {
    path: 'certificates',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/certificates/certificates.component').then((m) => m.CertificatesComponent),
    data: { title: 'Certificates', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/certificates', redirectTo: '/certificates' },
  // Reels made overnight and waiting to be looked at. Alongside the mint page and
  // for the same reasons: his, unreadable to anyone else, and not a page.
  {
    path: 'publish',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/publish/publish.component').then((m) => m.PublishComponent),
    data: { title: 'Publish', hideBreadcrumb: true, noindex: true },
  },

  // The catalogue as the artist sees it: one page where there were three —
  // what had lately gone to Instagram, the certificates that could be
  // corrected, and the paintings a dossier was built from. All three were the
  // same list wearing different clothes.
  {
    path: 'catalogue',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/catalogue-admin/catalogue-admin.component').then(
        (m) => m.CatalogueAdminComponent
      ),
    data: { title: 'Catalogue', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/catalogue', redirectTo: '/catalogue' },
  // The workshop where a painting is cut into parallax layers. His, like the
  // studio and the reels, and with one reason the others have not got: every
  // button on it spends money, so it is never reachable without the guard.
  // Whether the machine did its job. Everything else here is a place to do
  // something; this is the one that says whether the doing happened.
  {
    path: 'activity',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/activity/activity.component').then((m) => m.ActivityComponent),
    data: { title: 'Activity', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/activity', redirectTo: '/activity' },
  // Cutting a painting into layers, with the models running on this machine.
  // Guarded like the rest, and useless without the local engine — which is the
  // point rather than a flaw: it is a front end for a program on his computer,
  // and from anywhere else it says so and stops. Written out at build time like
  // every other page, because leaving one route out of the prerender is a
  // special case nothing else here has.
  {
    path: 'atelier',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/atelier/atelier.component').then((m) => m.AtelierComponent),
    data: { title: 'Atelier', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/atelier', redirectTo: '/atelier' },
  // Where a written piece can be looked at again, at an address, away from
  // the machine that wrote it. Guarded and noindex like the rest of his
  // pages: a piece kept here has not been published, and the whole point of
  // the distinction is that it is not on the public site.
  {
    path: 'pieces',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () => import('@features/pieces/pieces.component').then((m) => m.PiecesComponent),
    data: { title: 'Pieces', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/pieces', redirectTo: '/pieces' },
  // What the nights cut out of the catalogue, under the painting each came
  // from. Its own page rather than the atelier's shelf: that shelf is what
  // this session made, and hundreds of layers on it buried what the room is
  // for. It is also the only place that says how much of the catalogue has
  // been cut, since the ledger that knows lives on one laptop.
  //
  // **Not `/assets`, which cannot work.** The build writes the images, the
  // fonts and the translations into `assets/`, so a static host resolves that
  // address as the directory it is: it answered 301 to `/assets/` and then
  // 404, and the router was never reached. The page is called Assets
  // everywhere a person sees it; only the address had to give way.
  {
    path: 'parts',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () => import('@features/assets/assets.component').then((m) => m.AssetsComponent),
    data: { title: 'Assets', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/parts', redirectTo: '/parts' },
  // Every message the form has taken. They were always stored — saved before
  // either mail goes out — and until now the only way to read one was the
  // inbox copy, which is where "did I ever answer the gallery in Bilbao" goes
  // to die. Guarded like the rest: nobody else can read a stranger's message.
  {
    path: 'enquiries',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/enquiries/enquiries.component').then((m) => m.EnquiriesComponent),
    data: { title: 'Enquiries', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/enquiries', redirectTo: '/enquiries' },
  // Whether the copy on his own disk is still a copy of anything. Guarded like
  // the rest, and like the atelier it is a front end for something on his
  // machine: it reads the archive folder he points it at and is simply empty
  // anywhere else. Nothing on it restores anything — a restore is a command,
  // and the page's job is to hand it over with the folder already in it.
  {
    path: 'backups',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () =>
      import('@features/backups/backups.component').then((m) => m.BackupsComponent),
    data: { title: 'Backups', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/backups', redirectTo: '/backups' },
  // A chat with the models running on this machine, through Ollama. Guarded and
  // noindex like the rest, and like the atelier it is a front end for a program
  // on his computer: it talks straight to 127.0.0.1 and is simply empty anywhere
  // Ollama is not running. Nothing typed into it leaves the machine.
  {
    path: 'code',
    canActivate: [readerLanguage, adminOnly],
    loadComponent: () => import('@features/chat/chat.component').then((m) => m.ChatComponent),
    data: { title: 'Code', hideBreadcrumb: true, noindex: true },
  },
  { path: 'es/code', redirectTo: '/code' },
  { path: 'es', canActivate: [spanishRoute], children: contentRoutes },
  { path: '', canActivate: [englishRoute], children: contentRoutes },
  {
    path: '**',
    component: NotFoundComponent,
    title: 'seo.notFound.title',
  },
];
