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

/**
 * The opening of a body as one line of plain text, every marker stripped.
 *
 * Used for the page's meta description and for the preview under each title in
 * the list. Heading `##`, illustration `[[n]]` and footnote `[n]` markers all
 * come out, whitespace collapses, and it is cut to `max` with an ellipsis.
 */
export function excerpt(body: string, max = 160): string {
  const plain = body
    .replace(/^##\s+/gm, '')
    .replace(/\[\[\d+\]\]/g, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
}

/** The version in the page's language, or the one the artist wrote if absent. */
export function versionIn(text: PublishedText, lang: TextLang): TextVersion | undefined {
  return (
    text.versions.find((v) => v.lang === lang) ??
    text.versions.find((v) => v.lang === text.sourceLang) ??
    text.versions[0]
  );
}
