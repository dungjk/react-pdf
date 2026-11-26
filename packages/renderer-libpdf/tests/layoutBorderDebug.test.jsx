import { describe, expect, test } from 'vitest';
import * as P from '@react-pdf/primitives';

import { Document, Page, View, renderToBuffer } from '@react-pdf/renderer-libpdf';

const findView = (node) => {
  if (node?.type === P.View) return node;
  for (const child of node?.children || []) {
    const found = findView(child);
    if (found) return found;
  }
  return null;
};

const borderedNodes = (node, acc = []) => {
  if (
    node?.box?.borderTopWidth ||
    node?.box?.borderRightWidth ||
    node?.box?.borderBottomWidth ||
    node?.box?.borderLeftWidth
  ) {
    acc.push({ type: node.type, box: node.box });
  }
  for (const child of node?.children || []) borderedNodes(child, acc);
  return acc;
};

describe('layout border debug', () => {
  test('layout view has resolved border radii on style and widths on box', async () => {
    let layout;
    await renderToBuffer(
      <Document onRender={(props) => { layout = props._INTERNAL__LAYOUT__DATA_; }}>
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
      </Document>,
    );

    const view = findView(layout);
    expect(view).toBeTruthy();
    expect(view.style.borderTopLeftRadius).toBe(5);
    expect(view.box.borderTopWidth).toBe(1);
    expect(view.box).toMatchObject({
      left: 20,
      top: 20,
      width: 100,
      height: 60,
    });
    expect(borderedNodes(layout)).toHaveLength(1);
  });
});