// @ts-nocheck
import { PDF, rgb, ops, StandardFonts } from '@libpdf/core';
import { EventEmitter } from 'events';
import { Readable } from 'stream';

import { LibPDFGradient } from './gradient';
import { toLibpdfColor } from './color';
import {
  asImageBytes,
  imageDimensions,
  isJpegBytes,
  isPngBytes,
} from './image';

const fmt = (n) => {
  if (Number.isInteger(n)) return String(n);
  const rounded = Math.round(n * 1e6) / 1e6;
  return String(rounded);
};

const isNode =
  typeof process !== 'undefined' && typeof process.versions?.node === 'string';

/**
 * One-shot PDF output for `toBlob` / Node `pipe`.
 * Browser: EventEmitter only (avoids stream polyfills that need `process`).
 * Node: real Readable so `renderToFile` can pipe.
 */
const bufferToReadable = (buffer) => {
  if (isNode) {
    const stream = new Readable();
    stream._read = () => {};
    stream.push(buffer);
    stream.push(null);
    return stream;
  }

  const stream = new EventEmitter();
  // Macrotask: `toBlob()` registers listeners in a microtask after `render()` resolves.
  // A microtask here would emit before those handlers exist (blank iframe).
  setTimeout(() => {
    stream.emit('data', buffer);
    stream.emit('end');
  }, 0);
  return stream;
};

const defaultStyle = () => ({
  fillColor: '#000',
  strokeColor: '#000',
  fillOpacity: 1,
  strokeOpacity: 1,
  opacity: 1,
  lineWidth: 1,
  lineCap: null,
  lineJoin: null,
  miterLimit: null,
  dashArray: null,
  dashPhase: null,
});

const STANDARD_FAMILIES = {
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

const unitsPerEmOf = (font) =>
  (typeof font === 'object' && font !== null && font.font?.unitsPerEm) ||
  (typeof font === 'object' && font !== null && font.unitsPerEm) ||
  1000;

export class LibPDFDocument {
  constructor(options = {}) {
    this._options = options;
    this.info = { ...(options.info ?? {}) };
    this.compress = options.compress !== false;
    this.pdf = PDF.create();
    this._pages = [];
    this._currentPage = null;
    this._pageIndex = -1;
    this.page = { width: 0, height: 0, fonts: {}, annotations: [] };
    this._root = { data: {} };
    this._imageRegistry = {};
    this._acroform = { fonts: { ZaDi: {} } };
    this._font = null;
    this._fontSize = 12;
    this._embeddedFonts = new Map();
    this._destinations = [];
    this._outlineItems = [];
    this._savedBytes = null;

    this.style = defaultStyle();
    this.stack = [];
    this.currentPath = '';
    this._gradCounter = 0;
    this._flipInstalled = false;

    this.outline = {
      addItem: (title, opts = {}) => {
        const entry = {
          title,
          pageNumber: opts.pageNumber ?? this._pageIndex,
          top: opts.top ?? 0,
          left: opts.left ?? 0,
          expanded: !!opts.expanded,
          children: [],
        };
        this._outlineItems.push(entry);
        return {
          addItem: (childTitle, childOpts = {}) =>
            this.outline.addItem(childTitle, childOpts),
        };
      },
    };

    const meta = options.info ?? {};
    if (meta.Title) this.pdf.setTitle(meta.Title);
    if (meta.Author) this.pdf.setAuthor(meta.Author);
    if (meta.Subject) this.pdf.setSubject(meta.Subject);
    if (meta.Keywords != null && meta.Keywords !== '') {
      const keywords = Array.isArray(meta.Keywords)
        ? meta.Keywords.map((k) => String(k))
        : String(meta.Keywords).split(/,\s*/).filter(Boolean);
      if (keywords.length) this.pdf.setKeywords(keywords);
    }
    if (meta.Creator) this.pdf.setCreator(meta.Creator);
    if (meta.Producer) this.pdf.setProducer(meta.Producer);
    if (options.lang) this.pdf.setLanguage(options.lang);
    if (meta.CreationDate) this.pdf.setCreationDate(meta.CreationDate);
    if (meta.ModificationDate)
      this.pdf.setModificationDate(meta.ModificationDate);

    if (options.ownerPassword || options.userPassword) {
      this.pdf.setProtection({
        userPassword: options.userPassword,
        ownerPassword: options.ownerPassword,
        permissions: options.permissions,
      });
    }
  }

  get _fontFaceRef() {
    return this._font;
  }

  _resolvePaint(color) {
    if (color instanceof LibPDFGradient)
      return toLibpdfColor(color.firstColor());
    return toLibpdfColor(color);
  }

  _getPage() {
    if (!this._currentPage) throw new Error('No current PDF page');
    return this._currentPage;
  }

  _installPageFlip() {
    if (this._flipInstalled) return;
    const h = this.page.height;
    this._getPage().drawOperators([
      ops.pushGraphicsState(),
      ops.concatMatrix(1, 0, 0, -1, 0, h),
    ]);
    this._flipInstalled = true;
  }

  addPage({ size = [612, 792] } = {}) {
    const [width, height] = size;
    this._currentPage = this.pdf.addPage({ width, height });
    this._pageIndex += 1;
    this._pages.push(this._currentPage);
    this.page = { width, height, fonts: {}, annotations: [] };
    this.style = defaultStyle();
    this.currentPath = '';
    this.stack = [];
    this._flipInstalled = false;
    this._installPageFlip();
    return this;
  }

  end() {
    return this;
  }

  async finalize() {
    if (this._savedBytes) return this._savedBytes;
    this._savedBytes = await this.pdf.save({
      useObjectStreams: this.compress,
    });
    return this._savedBytes;
  }

  async toStream() {
    const bytes = await this.finalize();
    return bufferToReadable(Buffer.from(bytes));
  }

  save() {
    this.stack.push({ ...this.style });
    this._getPage().drawOperators([ops.pushGraphicsState()]);
    return this;
  }

  restore() {
    const entry = this.stack.pop();
    if (entry) this.style = entry;
    this._getPage().drawOperators([ops.popGraphicsState()]);
    return this;
  }

  linearGradient(x1, y1, x2, y2) {
    this._gradCounter += 1;
    return new LibPDFGradient(`grad-${this._gradCounter}`, 'linear', {
      x1,
      y1,
      x2,
      y2,
    });
  }

  radialGradient(fx, fy, r1, cx, cy, r) {
    this._gradCounter += 1;
    return new LibPDFGradient(`grad-${this._gradCounter}`, 'radial', {
      fx,
      fy,
      cx,
      cy,
      r,
    });
  }

  moveTo(x, y) {
    this.currentPath += `M${fmt(x)} ${fmt(y)}`;
    return this;
  }

  lineTo(x, y) {
    this.currentPath += `L${fmt(x)} ${fmt(y)}`;
    return this;
  }

  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    this.currentPath += `C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(x)} ${fmt(y)}`;
    return this;
  }

  quadraticCurveTo(cpx, cpy, x, y) {
    this.currentPath += `Q${fmt(cpx)} ${fmt(cpy)} ${fmt(x)} ${fmt(y)}`;
    return this;
  }

  closePath() {
    this.currentPath += 'Z';
    return this;
  }

  rect(x, y, width, height) {
    this.currentPath += `M${fmt(x)} ${fmt(y)}H${fmt(x + width)}V${fmt(y + height)}H${fmt(x)}Z`;
    return this;
  }

  roundedRect(x, y, width, height, r = 0) {
    const radius = Math.min(r, width / 2, height / 2);
    this.currentPath +=
      `M${fmt(x + radius)} ${fmt(y)}` +
      `H${fmt(x + width - radius)}` +
      `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x + width)} ${fmt(y + radius)}` +
      `V${fmt(y + height - radius)}` +
      `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x + width - radius)} ${fmt(y + height)}` +
      `H${fmt(x + radius)}` +
      `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x)} ${fmt(y + height - radius)}` +
      `V${fmt(y + radius)}` +
      `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x + radius)} ${fmt(y)}Z`;
    return this;
  }

  ellipse(x, y, rx, ry = rx) {
    this.currentPath +=
      `M${fmt(x - rx)} ${fmt(y)}` +
      `A${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(x + rx)} ${fmt(y)}` +
      `A${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(x - rx)} ${fmt(y)}Z`;
    return this;
  }

  circle(x, y, radius) {
    return this.ellipse(x, y, radius);
  }

  polygon(...points) {
    points.forEach(([px, py], index) => {
      this.currentPath += `${index === 0 ? 'M' : 'L'}${fmt(px)} ${fmt(py)}`;
    });
    this.currentPath += 'Z';
    return this;
  }

  path(d) {
    this.currentPath += d;
    return this;
  }

  fillColor(color) {
    if (color != null) this.style.fillColor = color;
    return this;
  }

  strokeColor(color) {
    if (color != null) this.style.strokeColor = color;
    return this;
  }

  fillOpacity(opacity) {
    this.style.fillOpacity = opacity;
    return this;
  }

  strokeOpacity(opacity) {
    this.style.strokeOpacity = opacity;
    return this;
  }

  opacity(value) {
    this.style.opacity = value;
    return this;
  }

  lineWidth(width) {
    this.style.lineWidth = width;
    return this;
  }

  lineCap(cap) {
    this.style.lineCap = cap;
    return this;
  }

  lineJoin(join) {
    this.style.lineJoin = join;
    return this;
  }

  miterLimit(limit) {
    this.style.miterLimit = limit;
    return this;
  }

  dash(length, options = {}) {
    this.style.dashArray = Array.isArray(length)
      ? length
      : [length, options.space ?? length];
    this.style.dashPhase = options.phase ?? 0;
    return this;
  }

  undash() {
    this.style.dashArray = null;
    this.style.dashPhase = null;
    return this;
  }

  _normalizeRule(rule) {
    if (!rule) return 'nonzero';
    return String(rule).replace('-', '');
  }

  _takePath() {
    const d = this.currentPath;
    this.currentPath = '';
    return d;
  }

  _strokeOptions() {
    const c = this._resolvePaint(this.style.strokeColor);
    const opacity = this.style.strokeOpacity * this.style.opacity;
    return {
      borderColor: rgb(c.r, c.g, c.b),
      borderWidth: this.style.lineWidth,
      borderOpacity: opacity,
      lineCap: this.style.lineCap ?? undefined,
      lineJoin: this.style.lineJoin ?? undefined,
      dashArray: this.style.dashArray ?? undefined,
    };
  }

  _fillOptions(rule) {
    const c = this._resolvePaint(this.style.fillColor);
    const opacity = this.style.fillOpacity * this.style.opacity;
    return {
      color: rgb(c.r, c.g, c.b),
      opacity,
      windingRule: this._normalizeRule(rule),
    };
  }

  fill(arg) {
    let rule = null;
    if (
      arg === 'even-odd' ||
      arg === 'evenodd' ||
      arg === 'non-zero' ||
      arg === 'nonzero'
    ) {
      rule = this._normalizeRule(arg);
    } else if (arg != null) {
      this.fillColor(arg);
    }
    const d = this._takePath();
    if (!d) return this;
    const page = this._getPage();
    page.drawSvgPath(d, {
      x: 0,
      y: 0,
      flipY: false,
      ...this._fillOptions(rule),
    });
    return this;
  }

  stroke(arg) {
    if (arg != null) this.strokeColor(arg);
    const d = this._takePath();
    if (!d) return this;
    this._getPage().drawSvgPath(d, {
      x: 0,
      y: 0,
      flipY: false,
      ...this._strokeOptions(),
    });
    return this;
  }

  fillAndStroke(arg) {
    let rule = null;
    if (
      arg === 'even-odd' ||
      arg === 'evenodd' ||
      arg === 'non-zero' ||
      arg === 'nonzero'
    ) {
      rule = this._normalizeRule(arg);
    } else if (arg != null && typeof arg !== 'string') {
      this.fillColor(arg);
      this.strokeColor(arg);
    } else if (arg != null) {
      this.fillColor(arg);
    }
    const d = this._takePath();
    if (!d) return this;
    const page = this._getPage();
    const fillOpt = this._fillOptions(rule);
    const strokeOpt = this._strokeOptions();
    page.drawSvgPath(d, {
      x: 0,
      y: 0,
      flipY: false,
      ...fillOpt,
      borderColor: strokeOpt.borderColor,
      borderWidth: strokeOpt.borderWidth,
      borderOpacity: strokeOpt.borderOpacity,
    });
    return this;
  }

  clip(rule) {
    let windingRule = null;
    if (
      rule === 'even-odd' ||
      rule === 'evenodd' ||
      rule === 'non-zero' ||
      rule === 'nonzero'
    ) {
      windingRule = this._normalizeRule(rule);
    }
    const d = this._takePath();
    if (!d) return this;
    const builder = this._getPage()
      .drawPath()
      .appendSvgPath(d, { x: 0, y: 0, flipY: false });
    if (windingRule === 'evenodd') builder.clipEvenOdd();
    else builder.clip();
    return this;
  }

  transform(a, b, c, d, e, f) {
    if (a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0)
      return this;
    this._getPage().drawOperators([ops.concatMatrix(a, b, c, d, e, f)]);
    return this;
  }

  translate(x, y) {
    if (x === 0 && y === 0) return this;
    return this.transform(1, 0, 0, 1, x, y);
  }

  rotate(angle, options = {}) {
    if (angle === 0) return this;
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const origin = options.origin;
    if (origin) {
      const [ox, oy] = origin;
      return this.translate(ox, oy)
        .transform(cos, sin, -sin, cos, 0, 0)
        .translate(-ox, -oy);
    }
    return this.transform(cos, sin, -sin, cos, 0, 0);
  }

  scale(xFactor, yFactorOrOptions, options = {}) {
    const hasY = typeof yFactorOrOptions === 'number';
    const yFactor = hasY ? yFactorOrOptions : xFactor;
    const opts = hasY ? options : yFactorOrOptions ?? {};
    if (xFactor === 1 && yFactor === 1) return this;
    const origin = opts.origin;
    if (origin) {
      const [ox, oy] = origin;
      return this.translate(ox, oy)
        .transform(xFactor, 0, 0, yFactor, 0, 0)
        .translate(-ox, -oy);
    }
    return this.transform(xFactor, 0, 0, yFactor, 0, 0);
  }

  registerFont() {
    return this;
  }

  addContent() {
    return this;
  }

  font(src, familyOrSize, size) {
    this._font = src;
    if (typeof familyOrSize === 'number') this._fontSize = familyOrSize;
    else if (typeof size === 'number') this._fontSize = size;
    return this;
  }

  fontSize(size) {
    this._fontSize = size;
    return this;
  }

  async _resolveEmbeddedFont(font) {
    if (!font || typeof font !== 'object') return null;
    const id = font.id ?? font.postscriptName ?? font.fullName;
    if (this._embeddedFonts.has(id)) return this._embeddedFonts.get(id);

    const data =
      font.font?.data ?? font.data ?? font._fontFile ?? font.font?._fontFile;
    if (!data) return null;

    const bytes = asImageBytes(data);
    if (!bytes) return null;

    const ref = await this.pdf.embedFont(bytes, {
      name: font.postscriptName ?? font.fullName ?? id,
    });
    this._embeddedFonts.set(id, ref);
    return ref;
  }

  _standardFontName(font) {
    if (typeof font === 'string') return STANDARD_FAMILIES[font] ?? font;
    const name = font?.fullName ?? font?.postscriptName ?? 'Helvetica';
    return STANDARD_FAMILIES[name] ?? StandardFonts.Helvetica;
  }

  text() {
    return this;
  }

  openImage(src) {
    const dims = imageDimensions(src) ?? { width: 0, height: 0 };
    const entry = {
      width: dims.width,
      height: dims.height,
      src,
      obj: null,
      embed: (ctx) => {
        const bytes = asImageBytes(src);
        if (!bytes) return;
        if (isJpegBytes(bytes)) entry.obj = ctx.pdf.embedJpeg(bytes);
        else if (isPngBytes(bytes)) entry.obj = ctx.pdf.embedPng(bytes);
        else entry.obj = ctx.pdf.embedImage(bytes);
        entry.embedded = entry.obj;
      },
    };
    if (typeof src === 'string') this._imageRegistry[src] = entry;
    return entry;
  }

  image(src, x, y, options = {}) {
    const source = this._resolveImageSource(src);
    const intrinsic = source.width
      ? { width: source.width, height: source.height }
      : imageDimensions(source.data);
    let width = options.width ?? intrinsic?.width ?? 0;
    let height = options.height ?? intrinsic?.height ?? 0;
    let posX = x;
    let posY = y;

    if (options.fit && intrinsic) {
      const scale = Math.min(
        options.fit[0] / intrinsic.width,
        options.fit[1] / intrinsic.height,
      );
      width = intrinsic.width * scale;
      height = intrinsic.height * scale;
      if (options.align === 'center') posX += (options.fit[0] - width) / 2;
      else if (options.align === 'right') posX += options.fit[0] - width;
      if (options.valign === 'center') posY += (options.fit[1] - height) / 2;
      else if (options.valign === 'bottom') posY += options.fit[1] - height;
    }

    let embedded =
      (typeof src === 'object' && src?.obj) ||
      source.embedded ||
      (typeof src === 'object' && src?.embedded);

    if (!embedded) {
      const bytes = asImageBytes(source.data);
      if (!bytes) return this;
      if (isJpegBytes(bytes)) embedded = this.pdf.embedJpeg(bytes);
      else if (isPngBytes(bytes)) embedded = this.pdf.embedPng(bytes);
      else embedded = this.pdf.embedImage(bytes);
    }

    const page = this._getPage();
    const opacity = this.style.fillOpacity * this.style.opacity;
    page.drawImage(embedded, {
      x: posX,
      y: posY,
      width,
      height,
      opacity,
    });
    return this;
  }

  _resolveImageSource(src) {
    if (src != null && typeof src === 'object') {
      if ('src' in src) {
        return {
          data: src.src,
          width: src.width,
          height: src.height,
          embedded: src.obj,
        };
      }
      if ('data' in src) {
        return {
          data: src.data,
          width: src.width ?? 0,
          height: src.height ?? 0,
          embedded: src.obj,
        };
      }
    }
    return { data: src, width: 0, height: 0, embedded: null };
  }

  link(x, y, width, height, url) {
    if (!url) return this;
    try {
      this._getPage().addLinkAnnotation({
        rect: { x, y, width, height },
        uri: String(url),
      });
    } catch {
      this.page.annotations.push({
        type: 'link',
        x,
        y,
        width,
        height,
        url: String(url),
      });
    }
    return this;
  }

  goTo(x, y, width, height, destName) {
    if (destName == null) return this;
    const dest = this._destinations.find((d) => d.name === String(destName));
    const targetPage = dest ? this._pages[dest.pageIndex] : null;
    try {
      if (dest && targetPage) {
        this._getPage().addLinkAnnotation({
          rect: { x, y, width, height },
          destination: {
            page: targetPage,
            type: 'XYZ',
            x: dest.x,
            y: dest.y,
          },
        });
      }
    } catch {
      this.page.annotations.push({
        type: 'goto',
        x,
        y,
        width,
        height,
        dest: String(destName),
      });
    }
    return this;
  }

  addNamedDestination(name, _format, x, y, _zoom) {
    if (!name) return this;
    this._destinations.push({
      name: String(name),
      pageIndex: this._pageIndex,
      x: x ?? 0,
      y: y ?? 0,
    });
    return this;
  }

  note() {
    return this;
  }

  annotate(x, y, width, height, dict = {}) {
    this.page.annotations.push({ x, y, width, height, dict });
    if (dict.AP) this._drawCheckboxMark(x, y, width, height, dict);
    else this._drawFieldValue(x, y, width, height, dict);
    return this;
  }

  _drawCheckboxMark(x, y, width, height, dict) {
    const keys = Object.keys(dict.AP?.N ?? {});
    if (!keys.length || dict.AS !== keys[0]) return;
    const size = Math.min(width, height);
    const left = x + (width - size) / 2;
    const top = y + (height - size) / 2;
    const pad = size * 0.2;
    this.save()
      .strokeColor('#000')
      .lineWidth(1.5)
      .moveTo(left + pad, top + size / 2)
      .lineTo(left + size / 2, top + size - pad)
      .lineTo(left + size - pad, top + pad)
      .stroke()
      .restore();
  }

  _drawFieldValue(x, y, width, height, dict) {
    const value = dict.value ?? dict.V ?? dict.select?.[0] ?? '';
    if (!value) return;
    const masked = dict.password ? '*'.repeat(String(value).length) : value;
    this.save()
      .font('Helvetica', 10)
      .fillColor('#000')
      .rect(x, y, width, height)
      .strokeColor('#ccc')
      .lineWidth(0.5)
      .stroke();
    this._getPage().drawText(String(masked), {
      x: x + 2,
      y: y + height - 12,
      size: 10,
      font: StandardFonts.Helvetica,
      color: rgb(0, 0, 0),
    });
    this.restore();
  }

  initForm() {
    this._root.data.AcroForm = {};
    return this;
  }

  formField() {
    return {};
  }

  formText() {
    return this;
  }

  formCombo(name, x, y, width, height, options = {}) {
    this._drawFieldValue(x, y, width, height, options);
    return this;
  }

  formList(name, x, y, width, height, options = {}) {
    this._drawFieldValue(x, y, width, height, options);
    return this;
  }

  textInput() {
    return this;
  }

  ref(data) {
    return { data: data ?? {}, write: () => {}, end: () => {} };
  }

  _fieldDict(name, type, options) {
    return { ...options, name, type };
  }

  _addToParent() {
    return this;
  }
}

export default LibPDFDocument;
