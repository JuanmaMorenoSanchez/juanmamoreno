import { blocks, isRef, Segment } from './footnotes';

const text = (segment: Segment): string => (isRef(segment) ? `[${segment.ref}]` : segment.text);

/** The prose blocks' segments, for the tests that only care about prose. */
const prose = (body: string): readonly (readonly Segment[])[] =>
  blocks(body).map((block) => (block.kind === 'prose' ? block.segments : []));

describe('blocks', () => {
  it('splits prose on blank lines and drops the empty ones', () => {
    const out = prose('One.\n\nTwo.\n\n\n  \n\nThree.');
    expect(out.length).toBe(3);
    expect(out.map((p) => p.map(text).join(''))).toEqual(['One.', 'Two.', 'Three.']);
  });

  it('pulls [n] markers out as references between the text around them', () => {
    const [para] = prose('A claim[1] and another[2].');
    expect(para).toEqual([
      { text: 'A claim' },
      { ref: 1 },
      { text: ' and another' },
      { ref: 2 },
      { text: '.' },
    ]);
  });

  it('handles a marker at the very start and the very end', () => {
    const [para] = prose('[3] opens, and closes [4]');
    expect(para[0]).toEqual({ ref: 3 });
    expect(para.at(-1)).toEqual({ ref: 4 });
  });

  it('keeps a paragraph with no markers as one run of text', () => {
    const [para] = prose('Nothing to cite here.');
    expect(para).toEqual([{ text: 'Nothing to cite here.' }]);
  });

  it('is empty for an empty body', () => {
    expect(blocks('')).toEqual([]);
    expect(blocks('   \n\n  ')).toEqual([]);
  });

  it('reads a paragraph of just [[n]] as an illustration of that painting', () => {
    expect(blocks('[[197]]')).toEqual([{ kind: 'figure', artwork: 197 }]);
  });

  it('keeps an illustration between its paragraphs, and never as a footnote', () => {
    const out = blocks('Before.\n\n[[42]]\n\nAfter[1].');
    expect(out[0]).toEqual({ kind: 'prose', segments: [{ text: 'Before.' }] });
    expect(out[1]).toEqual({ kind: 'figure', artwork: 42 });
    expect(out[2]).toEqual({ kind: 'prose', segments: [{ text: 'After' }, { ref: 1 }, { text: '.' }] });
  });

  it('reads a line that opens with ## as a section heading', () => {
    const out = blocks('Opening.\n\n## A new part\n\nMore.');
    expect(out[1]).toEqual({ kind: 'heading', text: 'A new part' });
    // A ## inside a multi-line paragraph is not a heading.
    expect(blocks('## not alone\nstill prose')[0].kind).toBe('prose');
  });
});
