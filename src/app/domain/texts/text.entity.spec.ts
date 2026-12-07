import { asFootnote, excerpt, previewExcerpt } from './text.entity';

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

describe('previewExcerpt', () => {
  it('stops at the first line break so a heading does not run into the body', () => {
    const body = '## Castigos y milagros\n\nEste texto trata de la culpa y el asombro.';
    expect(previewExcerpt(body)).toBe('Castigos y milagros');
  });

  it('cuts at the last full stop that fits when there is no early break', () => {
    const body = 'Primera frase. Segunda frase que ya no cabe entera en el hueco.';
    expect(previewExcerpt(body, 20)).toBe('Primera frase.');
  });

  it('hard-cuts with an ellipsis when there is no break and no full stop', () => {
    expect(previewExcerpt('one two three four five', 12)).toBe('one two thr…');
  });

  it('returns a short single-line body whole', () => {
    expect(previewExcerpt('A short line')).toBe('A short line');
  });

  it('is empty for an empty body', () => {
    expect(previewExcerpt('')).toBe('');
  });
});

describe('asFootnote', () => {
  it('leaves an object footnote as it is and wraps a bare string', () => {
    expect(asFootnote({ text: 'a', url: 'https://x' })).toEqual({ text: 'a', url: 'https://x' });
    expect(asFootnote('legacy')).toEqual({ text: 'legacy' });
  });
});
