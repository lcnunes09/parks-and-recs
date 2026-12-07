/**
 * Two tiny helpers for the office's icon files, kept free of any image library (no new dependency).
 * A PNG states its size near the start of the file; an .ico is a short table of contents followed by PNGs.
 */

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface PixelSize {
  readonly width: number;
  readonly height: number;
}

/** The width and height a PNG declares in its first chunk (IHDR). */
export function pngSize(png: Buffer): PixelSize {
  if (
    png.length < 24 ||
    !png.subarray(0, 8).equals(PNG_SIGNATURE) ||
    png.toString("ascii", 12, 16) !== "IHDR"
  ) {
    throw new Error("not a PNG");
  }
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

const HEADER_BYTES = 6;
const ENTRY_BYTES = 16;
const ICO_MAX = 256;

/**
 * Packs square PNGs into one .ico file. Every browser since Windows Vista's era reads PNGs inside an .ico,
 * so the images go in unchanged. Each entry says the size (256 is written as 0), 32 bits a pixel, how many
 * bytes the image has and where it starts.
 */
export function icoFromPngs(pngs: readonly Buffer[]): Buffer {
  const header = Buffer.alloc(HEADER_BYTES);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);

  let offset = HEADER_BYTES + ENTRY_BYTES * pngs.length;
  const entries = pngs.map((png) => {
    const { width, height } = pngSize(png);
    if (width > ICO_MAX || height > ICO_MAX) throw new Error(`an .ico holds images up to ${ICO_MAX} pixels`);
    const entry = Buffer.alloc(ENTRY_BYTES);
    entry.writeUInt8(width % ICO_MAX, 0);
    entry.writeUInt8(height % ICO_MAX, 1);
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits a pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });

  return Buffer.concat([header, ...entries, ...pngs]);
}
