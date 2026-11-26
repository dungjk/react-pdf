const readUInt32BE = (bytes, offset) =>
  ((bytes[offset] << 24) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]) >>>
  0;

const asBytes = (data) => {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(data))
    return new Uint8Array(data);
  return null;
};

const isPng = (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50;
const isJpeg = (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8;

export const imageDimensions = (data) => {
  const bytes = asBytes(data);
  if (!bytes) return null;
  if (isPng(bytes)) {
    return {
      width: readUInt32BE(bytes, 16),
      height: readUInt32BE(bytes, 20),
    };
  }
  return null;
};

export const asImageBytes = asBytes;
export const isJpegBytes = isJpeg;
export const isPngBytes = isPng;
