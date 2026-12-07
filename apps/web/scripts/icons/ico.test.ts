import { describe, expect, it } from "vitest";
import { icoFromPngs, pngSize } from "./ico.ts";

/** The smallest valid-looking PNG start: signature, then the IHDR chunk with width and height. */
function fakePng(width: number, height: number, extra = 4): Buffer {
  const png = Buffer.alloc(24 + extra);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12, "ascii");
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  return png;
}

describe("pngSize", () => {
  it("reads the width and height a PNG says it has", () => {
    expect(pngSize(fakePng(180, 180))).toEqual({ width: 180, height: 180 });
  });

  it("refuses something that is not a PNG", () => {
    expect(() => pngSize(Buffer.from("<svg></svg>"))).toThrow("not a PNG");
  });
});

describe("icoFromPngs", () => {
  it("packs PNGs into one .ico, each listed with its size, kind and place in the file", () => {
    const small = fakePng(16, 16, 10);
    const big = fakePng(32, 32, 20);

    const ico = icoFromPngs([small, big]);

    // Header: reserved 0, type 1 (icon), 2 images.
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 2]);
    // First entry (16 bytes, after the 6-byte header): 16 × 16, 32 bits a pixel, its length and where it starts.
    expect([ico.readUInt8(6), ico.readUInt8(7), ico.readUInt16LE(12)]).toEqual([16, 16, 32]);
    expect(ico.readUInt32LE(14)).toBe(small.length);
    expect(ico.readUInt32LE(18)).toBe(6 + 2 * 16);
    expect(ico.readUInt32LE(18 + 16)).toBe(6 + 2 * 16 + small.length);
    // The images follow, unchanged.
    expect(ico.subarray(6 + 32, 6 + 32 + small.length)).toEqual(small);
    expect(ico.subarray(ico.length - big.length)).toEqual(big);
  });

  it("writes 256-pixel images as 0, as the format requires", () => {
    const ico = icoFromPngs([fakePng(256, 256)]);

    expect([ico.readUInt8(6), ico.readUInt8(7)]).toEqual([0, 0]);
  });

  it("refuses images over 256 pixels, which an .ico cannot hold", () => {
    expect(() => icoFromPngs([fakePng(512, 512)])).toThrow("256");
  });
});
