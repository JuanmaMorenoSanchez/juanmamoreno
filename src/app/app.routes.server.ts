import { environment } from '@environments/environment';
import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Every artwork in the catalogue, so each gets its own prerendered page rather
 * than the 404 GitHub Pages returns for a path with no file behind it.
 *
 * The essays are not written here: the critic request carries `generate=false`
 * when it comes from a build (see ArtworkInfraService), so a page ships the
 * essay only if one already exists, and picks it up at a later build otherwise.
 */
export async function artworkTokenIds(): Promise<string[]> {
  const response = await fetch(`${environment.backendUrl}nfts-snapshot`);
  const body = (await response.json()) as { data?: { tokenId?: string }[] };
  return (body.data ?? []).map((nft) => nft.tokenId).filter((id): id is string => !!id);
}

const artworkParams = async () => (await artworkTokenIds()).map((id) => ({ id }));

/**
 * Every text he has written, so each gets its own prerendered page — the essay
 * is in the html, read without javascript, like everything else here. Empty
 * until the first text is written, which prerenders no slug pages at all.
 */
async function textSlugs(): Promise<string[]> {
  const response = await fetch(`${environment.backendUrl}texts`);
  const body = (await response.json()) as { data?: { slug?: string }[] };
  return (body.data ?? []).map((text) => text.slug).filter((slug): slug is string => !!slug);
}

const textParams = async () => (await textSlugs()).map((slug) => ({ slug }));

export const serverRoutes: ServerRoute[] = [
  // Both languages: /artwork/5 carries the English essay, /es/artwork/5 the
  // Spanish one, and each is a page in its own right.
  { path: 'artwork/:id', renderMode: RenderMode.Prerender, getPrerenderParams: artworkParams },
  { path: 'es/artwork/:id', renderMode: RenderMode.Prerender, getPrerenderParams: artworkParams },
  // Both languages: /texts/:slug carries the English version, /es/texts/:slug
  // the Spanish one, each a page in its own right.
  { path: 'texts/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: textParams },
  { path: 'es/texts/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: textParams },
  // Never prerendered. The mint page's guard would run at build time, where
  // there is no signed-in anyone, and a prerendered file would put the admin
  // pages in the sitemap and in front of crawlers. Reached through the 404 fallback, so
  // the browser routes to them normally while the site has no page to show for
  // them at all.
  { path: 'door', renderMode: RenderMode.Client },
  { path: 'mint', renderMode: RenderMode.Client },
  { path: 'publish', renderMode: RenderMode.Client },
  { path: 'pendingmint', renderMode: RenderMode.Client },
  { path: 'catalogue', renderMode: RenderMode.Client },
  { path: 'certificates', renderMode: RenderMode.Client },
  { path: 'es/certificates', renderMode: RenderMode.Client },
  // What the nights cut, which needs the sign-in and the backend to show
  // anything at all. At `/parts` because the build writes its own `assets/`
  // directory and a static host resolves that first.
  { path: 'parts', renderMode: RenderMode.Client },
  { path: 'es/parts', renderMode: RenderMode.Client },
  // The messages, for the same reason: the sign-in and a list from the api.
  { path: 'enquiries', renderMode: RenderMode.Client },
  { path: 'es/enquiries', renderMode: RenderMode.Client },
  { path: 'es/door', renderMode: RenderMode.Client },
  { path: 'es/mint', renderMode: RenderMode.Client },
  { path: 'es/publish', renderMode: RenderMode.Client },
  { path: 'es/pendingmint', renderMode: RenderMode.Client },
  { path: 'es/catalogue', renderMode: RenderMode.Client },
  { path: 'activity', renderMode: RenderMode.Client },
  { path: 'es/activity', renderMode: RenderMode.Client },
  // The backups page reads a folder on his disk, so there is nothing at all to
  // write out at build time — and the Spanish address is a redirect, which
  // prerenders as a file with no canonical, no hreflang and no text.
  { path: 'backups', renderMode: RenderMode.Client },
  { path: 'es/backups', renderMode: RenderMode.Client },
  // The atelier needs a browser and a program running on this machine; there is
  // nothing about it that can be written out at build time. The Spanish address
  // is a redirect, and a redirect prerenders as a file with no canonical, no
  // hreflang and no text — which is the fault these two lines exist to avoid.
  { path: 'atelier', renderMode: RenderMode.Client },
  { path: 'pieces', renderMode: RenderMode.Client },
  { path: 'es/pieces', renderMode: RenderMode.Client },
  { path: 'es/atelier', renderMode: RenderMode.Client },
  // The chat page talks to Ollama on this machine; like the atelier there is
  // nothing to write out at build time, and the Spanish address is a redirect.
  { path: 'chat', renderMode: RenderMode.Client },
  { path: 'es/chat', renderMode: RenderMode.Client },
  // `/mint` was `/studio`, and the old address still redirects. A redirect has
  // nothing to render, so left to the prerenderer it is written out as a file
  // with no canonical, no hreflang and no text — which is what the build's own
  // check caught when these two lines were missing.
  { path: 'studio', renderMode: RenderMode.Client },
  { path: 'es/studio', renderMode: RenderMode.Client },
  // The generative pieces are p5-style canvases: nothing to prerender, and
  // they need a real browser to exist at all.
  { path: 'generative/:id', renderMode: RenderMode.Client },
  { path: 'es/generative/:id', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
