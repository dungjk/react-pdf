# @react-pdf/render-libpdf

> React-pdf render engine backed by [@libpdf/core](https://github.com/LibPDF-js/core)

`@react-pdf/render` walks a resolved layout tree and issues drawing calls on a
pdfkit-shaped context. This package is a **fork of that render engine** paired
with `LibPDFDocument`, a pdfkit-compatible context implemented on top of
LibPDF instead of pdfkit.

Use it with the same pipeline as `@react-pdf/render`:

```ts
import layout from '@react-pdf/layout';
import render, { LibPDFDocument } from '@react-pdf/render-libpdf';

const resolved = await layout(documentTree, fontStore);

const ctx = new LibPDFDocument({
  compress: true,
  info: { Title: 'Hello' },
});

render(ctx, resolved);

const bytes = await ctx.finalize();
```

`@react-pdf/renderer-libpdf` wires React reconciliation into this package.

## Maintenance vs `@react-pdf/render`

| Area | Stay in sync with `packages/render` | LibPDF-specific |
|------|-------------------------------------|-----------------|
| Most `src/primitives/*` (View, Image, Svg, borders, …) | Yes — cherry-pick layout/render fixes | — |
| `src/libpdf/*`, `src/types.ts` | No | LibPDF document + glyph pipeline |
| `src/primitives/renderGlyphs.ts` | No | Uses `drawGlyphs` + LibPDF APIs |
| Form/link helpers | Partial | `utils/addFormAnnotation.ts` until LibPDF AcroForm is complete |

After each `@react-pdf/render` release, diff `packages/render/src` and port
non-pdfkit changes here.

## Requirements

- Node **>= 20**
- Pin `@libpdf/core` deliberately (beta API)

## Limitations

- PDF/A conformance is not implemented on LibPDF yet.
- Link annotations and named destinations are recorded on the context;
  full PDF link objects depend on LibPDF annotation APIs.
- Interactive AcroForm fields use visual fallbacks where LibPDF form APIs are
  not yet wired.