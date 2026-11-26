import './libpdf-polyfills';
import './sync-font-stores';
import './index.css';

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PDFViewer } from '@react-pdf/renderer';
import { PDFViewer as LibpdfPDFViewer } from '@react-pdf/renderer-libpdf';

import EXAMPLES from './examples';
import SVGViewer from './svg-viewer';

type PreviewMode = 'pdf' | 'svg' | 'pdfjs';

// URL is `#<id>` for PDF, `#<id>/svg`, or `#<id>/pdfjs`.
const parseHash = (raw: string): { id: string; mode: PreviewMode } => {
  const [id, segment] = raw.split('/');
  let mode: PreviewMode = 'pdf';
  if (segment === 'svg') mode = 'svg';
  else if (segment === 'pdfjs') mode = 'pdfjs';
  return { id: id || 'page-wrap', mode };
};

const modePath = (mode: PreviewMode) =>
  mode === 'svg' ? '/svg' : mode === 'pdfjs' ? '/pdfjs' : '';

const ExamplesPage = () => {
  const [{ id, mode }, setLocation] = useState(
    parseHash(window.location.hash.substring(1)),
  );

  const index = EXAMPLES.findIndex((example) => example.id === id);

  useEffect(() => {
    const syncLocation = () =>
      setLocation(parseHash(window.location.hash.substring(1)));

    window.addEventListener('hashchange', syncLocation);
    window.addEventListener('popstate', syncLocation);

    return () => {
      window.removeEventListener('hashchange', syncLocation);
      window.removeEventListener('popstate', syncLocation);
    };
  }, []);

  const { Document } = EXAMPLES[index] ?? EXAMPLES[0];

  return (
    <main className="w-screen h-screen flex">
      <nav className="bg-slate-100 w-60 flex flex-col">
        <div className="flex border-b border-slate-300 text-sm">
          <a
            href={`#${id}`}
            className={`flex-1 text-center py-2 ${mode === 'pdf' ? 'bg-slate-300 font-semibold' : 'hover:bg-slate-200'}`}
          >
            PDF
          </a>
          <a
            href={`#${id}/svg`}
            className={`flex-1 text-center py-2 ${mode === 'svg' ? 'bg-slate-300 font-semibold' : 'hover:bg-slate-200'}`}
          >
            SVG
          </a>
          <a
            href={`#${id}/pdfjs`}
            className={`flex-1 text-center py-2 ${mode === 'pdfjs' ? 'bg-slate-300 font-semibold' : 'hover:bg-slate-200'}`}
          >
            PDFJS
          </a>
        </div>

        <ul className="overflow-auto">
          {EXAMPLES.map((example) => (
            <li
              key={example.id}
              className="hover:bg-slate-200 w-full px-4 py-1 cursor-pointer transition-all border-b border-slate-300 flex"
            >
              <a
                href={`#${example.id}${modePath(mode)}`}
                className="flex-1"
              >
                {example.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div key={`${id}/${mode}`} className="h-full flex-1">
        {mode === 'svg' ? (
          <SVGViewer Document={Document} />
        ) : mode === 'pdfjs' ? (
          <LibpdfPDFViewer showToolbar={false} className="size-full">
            <Document />
          </LibpdfPDFViewer>
        ) : (
          <PDFViewer showToolbar={false} className="size-full">
            <Document />
          </PDFViewer>
        )}
      </div>
    </main>
  );
};

const MOUNT_ELEMENT = document.createElement('div');

document.body.appendChild(MOUNT_ELEMENT);

const root = createRoot(MOUNT_ELEMENT);

root.render(<ExamplesPage />);