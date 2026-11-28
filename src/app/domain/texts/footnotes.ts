/**
 * Turning a written body into something a template can render.
 *
 * The artist writes plain prose: paragraphs separated by a blank line, and
 * footnotes referred to inline by number — `[1]`, `[2]`. The page shows those
 * markers as small links down to the note. So the body is split into
 * paragraphs, and each paragraph into runs of text and the numbered references
 * between them, here, where it can be tested — rather than with a regex in the
 * template where it cannot.
 */
export type Segment = { readonly text: string } | { readonly ref: number };

export function paragraphs(body: string): readonly (readonly Segment[])[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(segmentsOf);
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
