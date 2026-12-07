export type TextLang = 'es' | 'en';

/** One footnote: its text, and optionally a link the reader can open. */
export interface Footnote {
  text: string;
  url?: string;
}

/** One language of a text: the artist's words, or their machine translation. */
export interface TextVersion {
  lang: TextLang;
  title: string;
  body: string;
  /**
   * Footnotes, in order. The body refers to them by number — [1], [2] — and
   * the page renders those as links down to this list. Translated alongside the
   * body, so the numbering lines up in both languages; each may carry a link.
   */
  footnotes: Footnote[];
}

/**
 * A footnote in the shape this app uses, from whatever the api gave.
 *
 * Footnotes were once plain strings; a text stored before links existed reads
 * one back as a string, so a bare string becomes a note with no link.
 */
export function asFootnote(note: Footnote | string): Footnote {
  return typeof note === 'string' ? { text: note } : note;
}

/**
 * A text the artist wrote, signed by him and served at /texts/:slug.
 *
 * Mirrors the backend entity of the same name: he writes one language, the
 * other is translated whenever he saves, and the slug is fixed at creation so
 * editing the title never moves a text that is already published and linked.
 * Unlike the press references (writing *about* the work), this is writing *by*
 * him, kept here in full.
 */
export interface PublishedText {
  slug: string;
  author: string;
  sourceLang: TextLang;
  versions: TextVersion[];
}

/** Takes the heading `##`, illustration `[[n]]` and footnote `[n]` markers out. */
function stripMarkers(body: string): string {
  return body
    .replace(/^##\s+/gm, '')
    .replace(/\[\[\d+\]\]/g, '')
    .replace(/\[\d+\]/g, '');
}

/**
 * The opening of a body as one line of plain text, every marker stripped.
 *
 * The page's meta description: a line as near `max` as it can be, so a search
 * result has something to read. Whitespace collapses to single spaces and it is
 * cut to `max` with an ellipsis. For the list preview, which wants a clean stop
 * rather than a full line, see {@link previewExcerpt}.
 */
export function excerpt(body: string, max = 160): string {
  const plain = stripMarkers(body).replace(/\s+/g, ' ').trim();
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
}

/**
 * The opening of a body for the preview under a title in the list.
 *
 * Stops at the first natural break rather than running one block into the next:
 * a line break within the window ends it there (so a heading does not run inline
 * into the paragraph below it), else the last sentence that fits, else — with no
 * break and no full stop — a hard cut to `max` with an ellipsis, as the meta
 * line is cut. Only that last case carries the ellipsis; the others are already
 * whole.
 */
export function previewExcerpt(body: string, max = 180): string {
  const text = stripMarkers(body)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  if (!text) return '';

  const lineBreak = text.indexOf('\n');
  if (lineBreak !== -1 && lineBreak <= max) return text.slice(0, lineBreak);
  if (text.length <= max) return text;

  const window = text.slice(0, max);
  const fullStop = window.lastIndexOf('.');
  if (fullStop > 0) return window.slice(0, fullStop + 1);
  return `${window.slice(0, max - 1).trimEnd()}…`;
}

/** The version in the page's language, or the one the artist wrote if absent. */
export function versionIn(text: PublishedText, lang: TextLang): TextVersion | undefined {
  return (
    text.versions.find((v) => v.lang === lang) ??
    text.versions.find((v) => v.lang === text.sourceLang) ??
    text.versions[0]
  );
}
