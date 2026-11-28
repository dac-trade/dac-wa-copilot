import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function createPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = size * 0.22;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const dx = Math.max(radius - x, 0, x - (size - 1 - radius));
      const dy = Math.max(radius - y, 0, y - (size - 1 - radius));
      const dist = Math.hypot(dx, dy);
      const inside = dist <= radius;

      // Normalized coordinates [0, 1]
      const nx = x / size;
      const ny = y / size;

      // Draw a clean white speech-bubble + translate bars glyph inside emerald tile
      const inBubble =
        nx >= 0.22 && nx <= 0.78 && ny >= 0.24 && ny <= 0.68 &&
        Math.hypot(Math.max(0.32 - nx, 0, nx - 0.68), Math.max(0.34 - ny, 0, ny - 0.58)) <= 0.1;
      const inTail = ny > 0.66 && ny <= 0.78 && nx >= 0.30 && nx <= 0.30 + (0.78 - ny) * 1.1;
      const inLine1 = nx >= 0.34 && nx <= 0.66 && ny >= 0.38 && ny <= 0.44;
      const inLine2 = nx >= 0.34 && nx <= 0.56 && ny >= 0.50 && ny <= 0.56;

      let r = 20, g = 90, b = 69, a = inside ? 255 : 0; // #145a45
      if (inside && (inBubble || inTail)) {
        r = 255; g = 255; b = 255;
        if (inLine1 || inLine2) {
          r = 20; g = 90; b = 69;
        }
      }

      const p = rowStart + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

const outDir = path.resolve("icons");
fs.mkdirSync(outDir, { recursive: true });
for (const size of [16, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `icon${size}.png`), createPng(size));
}
console.log("Generated icons/icon16.png, icon48.png, icon128.png");
