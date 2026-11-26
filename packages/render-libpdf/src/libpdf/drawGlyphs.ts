import { rgb, StandardFonts } from '@libpdf/core';
import type { Glyph, Position } from '@react-pdf/textkit';

import { type LibPDFDocument } from './document';

const STANDARD_FAMILIES: Record<string, StandardFonts> = {
  Helvetica: StandardFonts.Helvetica,
  'Helvetica-Bold': StandardFonts.HelveticaBold,
  'Helvetica-Oblique': StandardFonts.HelveticaOblique,
  'Helvetica-BoldOblique': StandardFonts.HelveticaBoldOblique,
  Courier: StandardFonts.Courier,
  'Courier-Bold': StandardFonts.CourierBold,
  'Courier-Oblique': StandardFonts.CourierOblique,
  'Courier-BoldOblique': StandardFonts.CourierBoldOblique,
  Times: StandardFonts.TimesRoman,
  'Times-Bold': StandardFonts.TimesRomanBold,
  'Times-Italic': StandardFonts.TimesRomanItalic,
  'Times-BoldItalic': StandardFonts.TimesRomanBoldItalic,
};

const unitsPerEmOf = (font: unknown) =>
  (typeof font === 'object' &&
    font !== null &&
    (font as { font?: { unitsPerEm?: number } }).font?.unitsPerEm) ||
  (typeof font === 'object' &&
    font !== null &&
    (font as { unitsPerEm?: number }).unitsPerEm) ||
  1000;

const standardFontName = (font: unknown) => {
  if (typeof font === 'string') return STANDARD_FAMILIES[font] ?? font;
  const name =
    (font as { fullName?: string; postscriptName?: string })?.fullName ??
    (font as { postscriptName?: string })?.postscriptName ??
    'Helvetica';
  return STANDARD_FAMILIES[name] ?? StandardFonts.Helvetica;
};

const drawGlyphs = (
  ctx: LibPDFDocument,
  glyphList: Glyph[],
  positions: Position[],
  x: number,
  y: number,
) => {
  if (!glyphList?.length) return ctx;

  const fontSize = ctx._fontSize;
  const offsetScale = fontSize / 1000;
  const page = ctx._getPage();
  const fill = ctx._resolvePaint(ctx.style.fillColor);
  const color = rgb(fill.r, fill.g, fill.b);
  const opacity = ctx.style.fillOpacity * ctx.style.opacity;

  const drawString = (text: string, startX: number, startY: number) => {
    if (!text) return;
    page.drawText(text, {
      x: startX,
      y: startY,
      size: fontSize,
      font: standardFontName(ctx._font),
      color,
      opacity,
    });
  };

  if (!glyphList[0].path) {
    let text = '';
    let pen = x;
    for (let i = 0; i < glyphList.length; i += 1) {
      const cps = glyphList[i].codePoints ?? [];
      const chunk = String.fromCodePoint(...cps);
      text += chunk;
      for (let j = 0; j < chunk.length; j += 1) {
        if (j < chunk.length - 1)
          pen += (positions[i]?.xAdvance || 0) / chunk.length;
      }
      pen += positions[i]?.xAdvance ?? 0;
    }
    try {
      page.drawText(text, {
        x,
        y,
        size: fontSize,
        font: standardFontName(ctx._font),
        color,
        opacity,
        characterSpacing: 0,
      });
    } catch {
      drawString(text, x, y);
    }
    return ctx;
  }

  const scale = fontSize / unitsPerEmOf(ctx._font);
  let pen = x;
  for (let i = 0; i < glyphList.length; i += 1) {
    const pos = positions[i] ?? {};
    const path = glyphList[i].path?.toSVG?.();
    if (path) {
      const gx = pen + (pos.xOffset || 0) * offsetScale;
      const gy = y - (pos.yOffset || 0) * offsetScale;
      page.drawSvgPath(path, {
        x: gx,
        y: gy,
        scale,
        flipY: true,
        color,
        opacity,
      });
    }
    pen += pos.xAdvance || 0;
  }
  return ctx;
};

export default drawGlyphs;