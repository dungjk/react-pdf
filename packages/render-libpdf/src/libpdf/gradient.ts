export class LibPDFGradient {
  constructor(id, type = 'linear', attrs = {}) {
    this.id = id;
    this.type = type;
    this.attrs = attrs;
    this.stops = [];
    this.emitted = false;
    this.matrix = null;
  }

  stop(offset, color, opacity = 1) {
    this.stops.push({ offset, color: String(color), opacity });
    return this;
  }

  setTransform(m11, m12, m21, m22, dx, dy) {
    this.matrix = [m11, m12, m21, m22, dx, dy];
    return this;
  }

  /** Fallback paint until gradient shading streams are implemented. */
  firstColor() {
    return this.stops[0]?.color ?? '#000';
  }
}
