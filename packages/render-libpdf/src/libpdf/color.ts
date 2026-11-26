const parseHex = (color) => {
  if (!color || typeof color !== 'string') return null;
  const hex = color.replace('#', '');
  if (hex.length === 3) {
    const [r, g, b] = hex.split('');
    return [
      parseInt(r + r, 16) / 255,
      parseInt(g + g, 16) / 255,
      parseInt(b + b, 16) / 255,
    ];
  }
  if (hex.length === 6 || hex.length === 8) {
    return [
      parseInt(hex.slice(0, 2), 16) / 255,
      parseInt(hex.slice(2, 4), 16) / 255,
      parseInt(hex.slice(4, 6), 16) / 255,
    ];
  }
  return null;
};

export const toLibpdfColor = (color) => {
  if (!color) return { r: 0, g: 0, b: 0 };
  if (typeof color === 'object' && 'r' in color) return color;
  const rgb = parseHex(String(color));
  if (rgb) return { r: rgb[0], g: rgb[1], b: rgb[2] };
  if (String(color).startsWith('rgb')) {
    const match = String(color).match(/[\d.]+/g);
    if (match && match.length >= 3) {
      return {
        r: Number(match[0]) / 255,
        g: Number(match[1]) / 255,
        b: Number(match[2]) / 255,
      };
    }
  }
  return { r: 0, g: 0, b: 0 };
};
