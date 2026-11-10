/**
 * Desk-Admin - Gerador de Ícones PNG
 * Executar via Node.js para gerar icon16.png, icon48.png e icon128.png
 * sem necessidade de pacotes externos.
 * 
 * Uso: node src/assets/icons/generate-icons.js
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createPNG(size) {
  const scanlineLength = 1 + size * 4;
  const rawData = Buffer.alloc(scanlineLength * size);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * scanlineLength;
    rawData[rowOffset] = 0; // Filter byte: None

    for (let x = 0; x < size; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;

      const cx = (x - size / 2) / (size / 2);
      const cy = (y - size / 2) / (size / 2);
      const dist = Math.max(Math.abs(cx), Math.abs(cy));

      const docLeft = Math.floor(size * 0.22);
      const docRight = Math.floor(size * 0.78);
      const docTop = Math.floor(size * 0.16);
      const docBottom = Math.floor(size * 0.84);

      if (dist < 0.95) {
        let r = 37, g = 99, b = 235, a = 255; // #2563EB

        if (x >= docLeft && x <= docRight && y >= docTop && y <= docBottom) {
          const foldSize = Math.floor(size * 0.2);
          if (x >= docRight - foldSize && y <= docTop + foldSize && (x - (docRight - foldSize)) > (foldSize - (y - docTop))) {
            r = 191; g = 219; b = 254; a = 255;
          } else {
            r = 255; g = 255; b = 255; a = 255;

            const line1Y = Math.floor(size * 0.45);
            const line2Y = Math.floor(size * 0.58);
            const line3Y = Math.floor(size * 0.70);
            const isLine = (y === line1Y || y === line2Y || y === line3Y);
            if (isLine && x >= docLeft + 3 && x <= docRight - 3) {
              r = 37; g = 99; b = 235; a = 255;
            }
          }
        }

        rawData[pixelOffset] = r;
        rawData[pixelOffset + 1] = g;
        rawData[pixelOffset + 2] = b;
        rawData[pixelOffset + 3] = a;
      } else {
        rawData[pixelOffset] = 0;
        rawData[pixelOffset + 1] = 0;
        rawData[pixelOffset + 2] = 0;
        rawData[pixelOffset + 3] = 0;
      }
    }
  }

  const compressedData = zlib.deflateSync(rawData);

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      if (c & 1) c = 0xedb88320 ^ (c >>> 1);
      else c = c >>> 1;
    }
    crcTable[n] = c;
  }

  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function createChunk(type, data) {
    const len = data.length;
    const buf = Buffer.alloc(12 + len);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, 4, 'ascii');
    data.copy(buf, 8);
    const typeAndData = buf.subarray(4, 8 + len);
    const crc = crc32(typeAndData);
    buf.writeUInt32BE(crc, 8 + len);
    return buf;
  }

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdrChunk = createChunk('IHDR', ihdrData);
  const idatChunk = createChunk('IDAT', compressedData);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

[16, 48, 128].forEach(size => {
  const png = createPNG(size);
  const filePath = path.join(__dirname, `icon${size}.png`);
  fs.writeFileSync(filePath, png);
  console.log(`[Desk-Admin] Ícone gerado: ${filePath} (${png.length} bytes)`);
});

