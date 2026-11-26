import type LibPDFDocument from './libpdf/document';

export type Context = LibPDFDocument;

export interface RenderOptions {
  imageCache: Map<string | undefined, unknown>;
  fieldSets: unknown[];
}