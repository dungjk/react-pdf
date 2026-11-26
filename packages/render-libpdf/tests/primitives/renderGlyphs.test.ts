import { describe, expect, test } from 'vitest';

import LibPDFDocument from '../../src/libpdf/document';
import renderGlyphs from '../../src/primitives/renderGlyphs';

describe('renderGlyphs (LibPDF)', () => {
  test('draws codepoint glyphs into a PDF page', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [200, 200] });
    ctx.font('Helvetica', 12);
    ctx.fillColor('#000000');
    const glyphs: any[] = [{ codePoints: [72], advanceWidth: 500 }];
    const positions: any[] = [
      { xAdvance: 10, yAdvance: 0, xOffset: 0, yOffset: 0 },
    ];

    renderGlyphs(ctx, glyphs, positions, 10, 20);
    ctx.end();
    const bytes = await ctx.finalize();

    expect(bytes.length).toBeGreaterThan(100);
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');
  });
});