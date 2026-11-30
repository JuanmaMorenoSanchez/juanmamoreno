import { lineDiff, proposalsFrom } from './review';

describe('proposalsFrom', () => {
  it('reads a path-tagged block as a write, and leaves a plain fence as prose', () => {
    const reply = [
      'Here is the change:',
      '```src/app/x.ts',
      'export const x = 2;',
      '```',
      'and some shell, not a file:',
      '```bash',
      'npm test',
      '```',
    ].join('\n');

    const out = proposalsFrom(reply, new Set());
    expect(out).toEqual([{ path: 'src/app/x.ts', content: 'export const x = 2;' }]);
  });

  it('accepts a known root file by name, though it carries no slash', () => {
    const reply = '```package.json\n{\n  "x": 1\n}\n```';
    expect(proposalsFrom(reply, new Set(['package.json']))[0].path).toBe('package.json');
    // Same block, unknown, with no slash: not taken as a write.
    expect(proposalsFrom(reply, new Set())).toEqual([]);
  });

  it('keeps the last block when a path is restated', () => {
    const reply = '```a/b.ts\nfirst\n```\n```a/b.ts\nsecond\n```';
    expect(proposalsFrom(reply, new Set())).toEqual([{ path: 'a/b.ts', content: 'second' }]);
  });
});

describe('lineDiff', () => {
  it('marks a changed line as one removed and one added, keeping the rest', () => {
    const diff = lineDiff('a\nb\nc', 'a\nB\nc');
    expect(diff).toEqual([
      { sign: ' ', text: 'a' },
      { sign: '-', text: 'b' },
      { sign: '+', text: 'B' },
      { sign: ' ', text: 'c' },
    ]);
  });

  it('is all additions against an empty before, as for a new file', () => {
    expect(lineDiff('', 'one\ntwo')).toEqual([
      { sign: '+', text: 'one' },
      { sign: '+', text: 'two' },
    ]);
  });
});
