/**
 * Turning a written body into something a template can render.
 *
 * The artist writes plain prose: paragraphs separated by a blank line, and
 * footnotes referred to inline by number — `[1]`, `[2]`. A paragraph that is
 * nothing but a doubled marker — `[[197]]` — is instead an illustration: one of
 * his paintings, by its catalogue number, dropped into the flow. A paragraph
 * opening with `## ` is a section heading, set like the headings on the CV and
 * statement pages. So the body is split into blocks — prose, a figure or a
 * heading — here, where it can be tested, rather than with a regex in the
 * template where it cannot.
 */
export type Segment = { readonly text: string } | { readonly ref: number };

/** A block of a text: prose, an illustration of one painting, or a heading. */
export type Block =
  | { readonly kind: 'prose'; readonly segments: readonly Segment[] }
  | { readonly kind: 'figure'; readonly artwork: number }
  | { readonly kind: 'heading'; readonly text: string };

/**
 * A paragraph that is nothing but `[[n]]` is an illustration of painting n.
 *
 * Matched whole, so the doubled brackets cannot be mistaken for the footnote
 * marker `[n]` the inner `[197]` would otherwise look like, and so an
 * illustration always stands on its own line between paragraphs.
 */
const FIGURE = /^\[\[(\d+)\]\]$/;

/** A one-line paragraph opening with `## ` is a section heading. */
const HEADING = /^##\s+(.+)$/;

export function blocks(body: string): readonly Block[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const figure = FIGURE.exec(paragraph);
      if (figure) return { kind: 'figure', artwork: Number(figure[1]) } as const;
      const heading = HEADING.exec(paragraph);
      if (heading) return { kind: 'heading', text: heading[1].trim() } as const;
      return { kind: 'prose', segments: segmentsOf(paragraph) } as const;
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
