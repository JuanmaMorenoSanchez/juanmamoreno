import { asFootnote, excerpt } from './text.entity';

describe('excerpt', () => {
  it('strips heading, illustration and footnote markers and collapses space', () => {
    const body = '## A part\n\nA claim[1] about\n[[197]]\nthe work.';
    expect(excerpt(body)).toBe('A part A claim about the work.');
  });

  it('cuts to the limit with an ellipsis', () => {
    expect(excerpt('one two three four five', 12)).toBe('one two thr…');
  });

  it('is empty for an empty body', () => {
    expect(excerpt('')).toBe('');
  });
});

describe('asFootnote', () => {
  it('leaves an object footnote as it is and wraps a bare string', () => {
    expect(asFootnote({ text: 'a', url: 'https://x' })).toEqual({ text: 'a', url: 'https://x' });
    expect(asFootnote('legacy')).toEqual({ text: 'legacy' });
  });
});
