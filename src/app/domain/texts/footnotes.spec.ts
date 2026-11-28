import { isRef, paragraphs, Segment } from './footnotes';

const text = (segment: Segment): string => (isRef(segment) ? `[${segment.ref}]` : segment.text);

describe('paragraphs', () => {
  it('splits on blank lines and drops the empty ones', () => {
    const out = paragraphs('One.\n\nTwo.\n\n\n  \n\nThree.');
    expect(out.length).toBe(3);
    expect(out.map((p) => p.map(text).join(''))).toEqual(['One.', 'Two.', 'Three.']);
  });

  it('pulls [n] markers out as references between the text around them', () => {
    const [para] = paragraphs('A claim[1] and another[2].');
    expect(para).toEqual([
      { text: 'A claim' },
      { ref: 1 },
      { text: ' and another' },
      { ref: 2 },
      { text: '.' },
    ]);
  });

  it('handles a marker at the very start and the very end', () => {
    const [para] = paragraphs('[3] opens, and closes [4]');
    expect(para[0]).toEqual({ ref: 3 });
    expect(para.at(-1)).toEqual({ ref: 4 });
  });

  it('keeps a paragraph with no markers as one run of text', () => {
    const [para] = paragraphs('Nothing to cite here.');
    expect(para).toEqual([{ text: 'Nothing to cite here.' }]);
  });

  it('is empty for an empty body', () => {
    expect(paragraphs('')).toEqual([]);
    expect(paragraphs('   \n\n  ')).toEqual([]);
  });
});
