import { test, expect } from 'vitest';
import { Document, Page, Text, View } from '@react-pdf/renderer-libpdf';
import { renderToBuffer } from '@react-pdf/renderer-libpdf';

test('renders minimal document as valid PDF bytes', async () => {
  const buffer = await renderToBuffer(
    <Document>
      <Page size={[200, 100]}>
        <View style={{ width: 50, height: 20, backgroundColor: 'red' }} />
        <Text>Hello</Text>
      </Page>
    </Document>,
  );

  expect(buffer.length).toBeGreaterThan(100);
  expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
});