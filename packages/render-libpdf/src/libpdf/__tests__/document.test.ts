import { describe, test, expect } from 'vitest';
import LibPDFDocument from '../document';

describe('LibPDFDocument', () => {
  test('addPage and draw rect produces PDF bytes', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [100, 100] });
    ctx.fillColor('#ff0000').rect(10, 10, 30, 20).fill();
    ctx.end();
    const bytes = await ctx.finalize();
    expect(bytes.length).toBeGreaterThan(50);
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');
  });

  test('toStream emits PDF bytes', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [100, 100] });
    ctx.end();
    const stream = await ctx.toStream();
    const chunks: Buffer[] = [];

    await new Promise<void>((resolve, reject) => {
      stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      stream.on('end', () => resolve());
      stream.on('error', reject);
    });

    const bytes = Buffer.concat(chunks);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('finalize returns stable bytes on second call', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [50, 50] });
    ctx.fillColor('#00ff00').rect(5, 5, 10, 10).fill();
    const first = await ctx.finalize();
    const second = await ctx.finalize();
    expect(second).toBe(first);
  });
});
