import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import React from 'react';

import {
  Document,
  Page,
  View,
  renderToBuffer as renderLibpdf,
} from '@react-pdf/renderer-libpdf';
import {
  Document as PdfkitDocument,
  Page as PdfkitPage,
  View as PdfkitView,
  renderToBuffer as renderPdfkit,
} from '@react-pdf/renderer';

const require = createRequire(import.meta.url);
const standardFontDataUrl = `${path.dirname(require.resolve('pdfjs-dist/package.json'))}/standard_fonts/`;

class CanvasFactory {
  create(width, height) {
    const canvas = createCanvas(width, height);
    return { canvas, context: canvas.getContext('2d') };
  }
  reset({ canvas }, width, height) {
    canvas.width = width;
    canvas.height = height;
  }
  destroy({ canvas, context }) {
    canvas.width = 0;
    canvas.height = 0;
    canvas = null;
    context = null;
  }
}

describe('border parity (libpdf vs pdfkit)', () => {
  test('rounded card interior sample matches pdfkit', async () => {
    const sample = async (buf) => {
      const document = await getDocument({
        data: new Uint8Array(buf),
        verbosity: 0,
        CanvasFactory,
        standardFontDataUrl,
      }).promise;
      const page = await document.getPage(1);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = createCanvas(viewport.width, viewport.height);
      const context = canvas.getContext('2d');
      await page.render({ canvasContext: context, viewport }).promise;
      return context.getImageData(140, 100, 1, 1).data;
    };

    const card = (
      <Document>
        <Page size={[160, 120]} style={{ padding: 20, backgroundColor: '#fafafa' }}>
          <View
            style={{
              width: 100,
              height: 60,
              backgroundColor: '#ffffff',
              borderRadius: 5,
              borderWidth: 1,
              borderColor: '#e8e8e8',
            }}
          />
        </Page>
      </Document>
    );

    const libCard = card;
    const kitCard = (
      <PdfkitDocument>
        <PdfkitPage size={[160, 120]} style={{ padding: 20, backgroundColor: '#fafafa' }}>
          <PdfkitView
            style={{
              width: 100,
              height: 60,
              backgroundColor: '#ffffff',
              borderRadius: 5,
              borderWidth: 1,
              borderColor: '#e8e8e8',
            }}
          />
        </PdfkitPage>
      </PdfkitDocument>
    );

    const [libPx, kitPx] = await Promise.all([
      sample(await renderLibpdf(libCard)),
      sample(await renderPdfkit(kitCard)),
    ]);

    for (let i = 0; i < 3; i += 1) {
      expect(Math.abs(libPx[i] - kitPx[i])).toBeLessThan(25);
    }
  });
});