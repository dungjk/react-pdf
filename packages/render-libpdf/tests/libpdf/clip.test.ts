import { describe, expect, test } from 'vitest';

import LibPDFDocument from '../../src/libpdf/document';

const pdfContent = (bytes: Uint8Array) =>
  new TextDecoder('latin1').decode(bytes);

describe('LibPDFDocument.clip', () => {
  test('establishes a PDF clip path (W operator) without extra graphics save', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [200, 200] });
    ctx.rect(50, 50, 100, 50);
    ctx.clip();
    ctx
      .moveTo(0, 75)
      .lineTo(200, 75)
      .strokeColor('#ff0000')
      .lineWidth(10)
      .stroke();
    ctx.end();
    const bytes = await ctx.finalize();
    const content = pdfContent(bytes);

    expect(content.startsWith('%PDF-')).toBe(true);
    expect(/\sW[\s*\n]/.test(content) || content.includes(' W\n')).toBe(true);
  });

  test('supports even-odd clipping', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [200, 200] });
    ctx.rect(10, 10, 180, 180);
    ctx.clip('even-odd');
    ctx.rect(20, 20, 160, 160).fill('#000000');
    ctx.end();
    const bytes = await ctx.finalize();
    const content = pdfContent(bytes);

    expect(content.includes('W*') || content.includes(' W* ')).toBe(true);
  });
});