import { Glyph, Position } from '@react-pdf/textkit';

import drawGlyphs from '../libpdf/drawGlyphs';
import { Context } from '../types';

const renderGlyphs = (
  ctx: Context,
  glyphs: Glyph[],
  positions: Position[],
  x: number,
  y: number,
) => drawGlyphs(ctx, glyphs, positions, x, y);

export default renderGlyphs;