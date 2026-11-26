# @react-pdf/renderer-libpdf

PDF generation for [react-pdf](https://react-pdf.org) using [@libpdf/core](https://github.com/LibPDF-js/core) instead of pdfkit. Rendering is implemented by [`@react-pdf/render-libpdf`](../render-libpdf).

## Install

```bash
yarn add @react-pdf/renderer-libpdf
```

Requires **Node.js 20+** (LibPDF requirement).

## Usage

Same JSX API as `@react-pdf/renderer`:

```js
import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from '@react-pdf/renderer-libpdf';

const styles = StyleSheet.create({
  page: { padding: 30 },
});

const doc = (
  <Document>
    <Page style={styles.page}>
      <Text>Hello from LibPDF</Text>
    </Page>
  </Document>
);

const buffer = await renderToBuffer(doc);
```

## When to use

| Package | Backend | Best for |
|---------|---------|----------|
| `@react-pdf/renderer` | pdfkit | Smallest bundle, mature output |
| `@react-pdf/renderer-libpdf` | LibPDF | Encryption, form filling ecosystem, LibPDF interoperability |

## Known limitations

- **PDF/A** (`conformance` on `<Document>`): not supported; a dev warning is logged.
- **TrueType Collections (.ttc)**: not supported by LibPDF — register individual fonts.
- **Streaming**: `toBuffer` / `toBlob` use a single in-memory `save()`; the returned stream is a one-shot Readable shim (API-compatible, not incremental).
- **@libpdf/core** is beta; pin versions deliberately in production apps.

Visual regression tests use baselines under `tests/snapshots-libpdf/` (separate from pdfkit renderer snapshots).

## License

MIT