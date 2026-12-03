import { PdfWriter } from './pdf-writer';

describe('PdfWriter.toWinAnsi', () => {
  it('leaves Spanish and cp1252 punctuation untouched', () => {
    expect(PdfWriter.toWinAnsi('«Pintó con ñ: á é í ó ú, ¿y la Ü?»')).toBe(
      '«Pintó con ñ: á é í ó ú, ¿y la Ü?»'
    );
    expect(PdfWriter.toWinAnsi('“quote” — dash…')).toBe('“quote” — dash…');
  });

  it('folds a character the built-in font cannot draw to its base letter', () => {
    // ő (U+0151), which jsPDF's WinAnsi font breaks on, becomes a plain o.
    expect(PdfWriter.toWinAnsi('Erdős')).toBe('Erdos');
  });

  it('drops a character with no Latin-1 base', () => {
    expect(PdfWriter.toWinAnsi('a字b')).toBe('ab');
  });
});
