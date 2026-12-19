import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Minimal pure-Node PNG encoder (RGBA) to create crisp PWA icons without external native binaries
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createIconPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const bg = [246, 244, 238, 255]; // #F6F4EE
  const card = [18, 75, 56, 255]; // #124B38
  const lime = [168, 232, 112, 255]; // #A8E870
  const cream = [246, 244, 238, 255];

  const cx = size / 2;
  const cy = size / 2;
  const pad = size * 0.1;
  const radius = size * 0.24;

  function insideRoundedRect(x, y, x0, y0, x1, y1, r) {
    const qx = Math.max(x0 + r - x, 0, x - (x1 - r));
    const qy = Math.max(y0 + r - y, 0, y - (y1 - r));
    return Math.hypot(qx, qy) - r;
  }

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      let color = bg;

      // Inner rounded dark emerald card
      const dCard = insideRoundedRect(x, y, pad, pad, size - pad, size - pad, radius);
      if (dCard <= 0) {
        color = card;

        // Leaf shape rotated 45 deg around center
        const nx = (x - cx) / (size * 0.32);
        const ny = (y - cy) / (size * 0.32);
        const rx = (nx - ny) * 0.7071;
        const ry = (nx + ny) * 0.7071;

        // Pointed leaf equation
        const leafDist = Math.abs(rx) - 0.52 * Math.max(0, 1 - ry * ry * 1.15);
        if (Math.abs(ry) < 0.92 && leafDist < 0) {
          color = lime;
          // Fork cutout inside leaf
          if (ry > -0.35 && ry < 0.42) {
            if (Math.abs(rx) < 0.045 || Math.abs(Math.abs(rx) - 0.15) < 0.042) {
              color = card;
            }
          }
          if (ry >= 0.42 && ry < 0.95 && Math.abs(rx) < 0.05) {
            color = card;
          }
        }
        // Stem at bottom-left
        if (ry >= 0.65 && ry < 1.12 && Math.abs(rx) < 0.065) {
          color = cream;
        }
      }

      raw[idx] = color[0];
      raw[idx + 1] = color[1];
      raw[idx + 2] = color[2];
      raw[idx + 3] = color[3];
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

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const pubDir = path.resolve('public');
fs.mkdirSync(pubDir, { recursive: true });
fs.writeFileSync(path.join(pubDir, 'pwa-192x192.png'), createIconPng(192));
fs.writeFileSync(path.join(pubDir, 'pwa-512x512.png'), createIconPng(512));
fs.writeFileSync(path.join(pubDir, 'apple-touch-icon.png'), createIconPng(180));
console.log('Generated PWA PNG icons successfully.');
