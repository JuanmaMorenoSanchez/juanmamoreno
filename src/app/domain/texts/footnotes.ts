/**
 * Turning a written body into something a template can render.
 *
 * The artist writes plain prose: paragraphs separated by a blank line, and
 * footnotes referred to inline by number — `[1]`, `[2]`. A paragraph that is
 * nothing but a doubled marker — `[[197]]` — is instead an illustration: one of
 * his paintings, by its catalogue number, dropped into the flow. So the body is
 * split into blocks, each a paragraph of prose (runs of text and the numbered
 * references between them) or a figure, here, where it can be tested — rather
 * than with a regex in the template where it cannot.
 */
export type Segment = { readonly text: string } | { readonly ref: number };

/** A block of a text: a paragraph of prose, or an illustration of one painting. */
export type Block =
  | { readonly kind: 'prose'; readonly segments: readonly Segment[] }
  | { readonly kind: 'figure'; readonly artwork: number };

/**
 * A paragraph that is nothing but `[[n]]` is an illustration of painting n.
 *
 * Matched whole, so the doubled brackets cannot be mistaken for the footnote
 * marker `[n]` the inner `[197]` would otherwise look like, and so an
 * illustration always stands on its own line between paragraphs.
 */
const FIGURE = /^\[\[(\d+)\]\]$/;

export function blocks(body: string): readonly Block[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const figure = FIGURE.exec(paragraph);
      return figure
        ? ({ kind: 'figure', artwork: Number(figure[1]) } as const)
        : ({ kind: 'prose', segments: segmentsOf(paragraph) } as const);
    });
}

/** Whether a segment is a footnote reference rather than a run of text. */
export function isRef(segment: Segment): segment is { readonly ref: number } {
  return 'ref' in segment;
}

function segmentsOf(paragraph: string): readonly Segment[] {
  const out: Segment[] = [];
  const marker = /\[(\d+)\]/g;
  let last = 0;
  let found: RegExpExecArray | null;
  while ((found = marker.exec(paragraph))) {
    if (found.index > last) out.push({ text: paragraph.slice(last, found.index) });
    out.push({ ref: Number(found[1]) });
    last = found.index + found[0].length;
  }
  if (last < paragraph.length) out.push({ text: paragraph.slice(last) });
  return out;
}
