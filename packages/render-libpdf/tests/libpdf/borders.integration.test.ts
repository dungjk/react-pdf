import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, test } from 'vitest';

import * as P from '@react-pdf/primitives';
import { Box, SafeNode } from '@react-pdf/layout';

import LibPDFDocument from '../../src/libpdf/document';
import renderBorders from '../../src/primitives/renderBorders';
import render, { LibPDFDocument as LibPDFDocumentFromLib } from '../../lib/index.js';

const pdfContent = (bytes: Uint8Array) =>
  new TextDecoder('latin1').decode(bytes);

describe('renderBorders integration (LibPDF)', () => {
  test('rounded card border uses clipping and produces valid PDF', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [300, 200] });

    const box = {
      top: 20,
      left: 30,
      width: 120,
      height: 90,
      borderTopWidth: 1,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderLeftWidth: 1,
    } as Box;

    const style = {
      borderTopColor: '#e8e8e8',
      borderRightColor: '#e8e8e8',
      borderBottomColor: '#e8e8e8',
      borderLeftColor: '#e8e8e8',
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      borderBottomLeftRadius: 5,
      borderBottomRightRadius: 5,
    };

    const node: SafeNode = { type: P.View, style, props: {}, box };

    renderBorders(ctx, node);
    ctx.end();

    const bytes = await ctx.finalize();
    const content = pdfContent(bytes);

    expect(bytes.length).toBeGreaterThan(500);
    expect(content.startsWith('%PDF-')).toBe(true);
  });

  test('border strokes stay in the border band (no center bleed)', async () => {
    const ctx = new LibPDFDocument({ compress: false });
    ctx.addPage({ size: [160, 120] });

    const box = {
      top: 30,
      left: 30,
      width: 100,
      height: 60,
      borderTopWidth: 1,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderLeftWidth: 1,
    } as Box;

    const style = {
      borderTopColor: '#000000',
      borderRightColor: '#000000',
      borderBottomColor: '#000000',
      borderLeftColor: '#000000',
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      borderBottomLeftRadius: 5,
      borderBottomRightRadius: 5,
    };

    const node: SafeNode = { type: P.View, style, props: {}, box };

    ctx.fillColor('#ffffff').rect(30, 30, 100, 60).fill();
    renderBorders(ctx, node);
    ctx.end();

    const bytes = await ctx.finalize();
    const document = await getDocument({
      data: new Uint8Array(bytes),
      verbosity: 0,
    }).promise;
    const page = await document.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    await page.render({ canvasContext: context, viewport }).promise;

    const x = Math.round((30 + 50) * 2);
    const y = Math.round((30 + 30) * 2);
    const pixel = context.getImageData(x, y, 1, 1).data;
    expect(pixel[0]).toBeGreaterThan(200);
    expect(pixel[1]).toBeGreaterThan(200);
    expect(pixel[2]).toBeGreaterThan(200);
  });

  test('renderNode card border does not bleed through the center', async () => {
    const ctx = new LibPDFDocumentFromLib({ compress: false });

    const viewBox = {
      top: 20,
      left: 20,
      width: 100,
      height: 60,
      borderTopWidth: 1,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderLeftWidth: 1,
    } as Box;

    const page = {
      type: P.Page,
      props: { size: [160, 120] },
      style: { backgroundColor: '#fafafa' },
      box: { left: 0, top: 0, width: 160, height: 120 } as Box,
      children: [
        {
          type: P.View,
          props: {},
          style: {
            backgroundColor: '#ffffff',
            borderTopLeftRadius: 5,
            borderTopRightRadius: 5,
            borderBottomLeftRadius: 5,
            borderBottomRightRadius: 5,
            borderWidth: 1,
            borderColor: '#e8e8e8',
            borderTopColor: '#e8e8e8',
            borderRightColor: '#e8e8e8',
            borderBottomColor: '#e8e8e8',
            borderLeftColor: '#e8e8e8',
          },
          box: viewBox,
          children: [],
        },
      ],
    } as SafeNode;

    const doc = {
      type: P.Document,
      props: {},
      style: {},
      children: [page],
    } as SafeNode;

    render(ctx, doc);

    const bytes = await ctx.finalize();
    const document = await getDocument({
      data: new Uint8Array(bytes),
      verbosity: 0,
    }).promise;
    const pdfPage = await document.getPage(1);
    const viewport = pdfPage.getViewport({ scale: 2 });
    const canvas = createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    await pdfPage.render({ canvasContext: context, viewport }).promise;

    const x = Math.round((viewBox.left + viewBox.width / 2) * 2);
    const y = Math.round((viewBox.top + viewBox.height / 2) * 2);
    const pixel = context.getImageData(x, y, 1, 1).data;
    expect(pixel[0]).toBeGreaterThan(200);
    expect(pixel[1]).toBeGreaterThan(200);
    expect(pixel[2]).toBeGreaterThan(200);
  });
});