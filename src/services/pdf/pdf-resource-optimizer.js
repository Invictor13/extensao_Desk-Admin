import { getPdfLib } from './pdf-engine.js';
import { consolidateTrueTypeSubsets } from './pdf-font-optimizer.js';

const IMAGE_PROFILES = {
  high: { quality: 0.76, maxSide: 2200, scale: 0.9, floor: 400, smoothing: 'low' },
  max: { quality: 0.43, maxSide: 1200, scale: 0.62, floor: 300, smoothing: 'high' }
};
const MAX_IMAGE_PIXELS = 16_000_000;
const MAX_STREAM_BYTES = 8 * 1024 * 1024;
const SIMPLE_IMAGE_KEYS = new Set([
  '/Type', '/Subtype', '/Width', '/Height', '/ColorSpace',
  '/BitsPerComponent', '/Filter', '/Length', '/Interpolate', '/DecodeParms', '/DL'
]);
const SIMPLE_FORM_KEYS = new Set([
  '/Type', '/Subtype', '/FormType', '/BBox', '/Matrix', '/Resources', '/Group',
  '/Filter', '/Length', '/DecodeParms'
]);

const PATH_RUN_RE = /q 1 0 0 1 [\d.-]+ [\d.-]+ cm\n(?:[\d.-]+ [\d.-]+ (?:m|l|[\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+ c)\n|h\n)+f\nQ/g;
const GLYPH_RE = /[\d.-]+ [\d.-]+ m\nh\n(?:(?![\d.-]+ [\d.-]+ m\nh\n)(?:[\d.-]+ [\d.-]+ (?:m|l|[\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+ c)\n|h\n))+/g;

let cachedOpenJpegPromise = null;

async function getOpenJpegDecoder() {
  if (cachedOpenJpegPromise) return cachedOpenJpegPromise;
  cachedOpenJpegPromise = (async () => {
    try {
      const wasmUrl = new URL('../../vendor/pdfjs/wasm/openjpeg.wasm', import.meta.url);
      let wasmBytes;
      if (wasmUrl.protocol === 'file:') {
        const { readFile } = await import('node:fs/promises');
        wasmBytes = await readFile(wasmUrl);
      } else {
        const res = await fetch(wasmUrl);
        if (!res.ok) return null;
        wasmBytes = await res.arrayBuffer();
      }
      const wasmModule = await WebAssembly.compile(wasmBytes);
      let memory, u8, i32, u32;
      let imageData = null;
      function updateViews() {
        const buf = memory.buffer;
        u8 = new Uint8Array(buf);
        i32 = new Int32Array(buf);
        u32 = new Uint32Array(buf);
      }
      const imports = {
        a: {
          a: () => {},
          b: (_fd, _iov, _iovcnt, pnum) => { u32[pnum >> 2] = 0; return 0; },
          c: requested => {
            const pages = ((requested >>> 0) - memory.buffer.byteLength + 65535) >>> 16;
            try { memory.grow(pages); updateViews(); return 1; } catch { return 0; }
          },
          d: () => 70,
          e: () => {},
          f: (ptr, len) => { imageData = new Uint8ClampedArray(u8.slice(ptr, ptr + len).buffer); },
          g: (srcPtr, compIdx, numComps, count) => {
            const src = i32.subarray(srcPtr >> 2, (srcPtr >> 2) + count);
            for (let i = 0, dst = compIdx; i < count; i++, dst += numComps) imageData[dst] = src[i];
          },
          h: size => { imageData = new Uint8ClampedArray(size); }
        }
      };
      const instance = await WebAssembly.instantiate(wasmModule, imports);
      const exports = instance.exports;
      memory = exports.i;
      updateViews();
      exports.j();
      return function decodeJpx(bytes, numComponents = 3) {
        const ptr = exports.k(bytes.length);
        try {
          u8.set(bytes, ptr);
          const err = exports.m(ptr, bytes.length, numComponents, false, false, 0, true);
          if (err) return null;
          const out = imageData;
          imageData = null;
          return out;
        } finally {
          imageData = null;
          exports.l(ptr);
        }
      };
    } catch {
      return null;
    }
  })();
  return cachedOpenJpegPromise;
}

async function inflateBounded(contents, limit, signal) {
  const reader = new Blob([contents]).stream()
    .pipeThrough(new DecompressionStream('deflate')).getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      signal?.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) return null;
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function compressPlainStreams(doc, { PDFName, PDFRawStream }, signal) {
  const key = PDFName.of;
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    signal?.throwIfAborted();
    if (!(object instanceof PDFRawStream)) continue;
    const { dict } = object;
    const contents = object.getContents();
    const type = dict.get(key('Type'))?.toString();
    if (contents.length >= 32 && contents.length <= MAX_STREAM_BYTES &&
        !['/XRef', '/ObjStm', '/Metadata', '/EmbeddedFile'].includes(type) &&
        !['Filter', 'DecodeParms', 'F', 'FFilter', 'FDecodeParms'].some(name => dict.has(key(name)))) {
      const compressed = doc.context.flateStream(contents).getContents();
      if (compressed.length + 18 < contents.length) {
        const next = dict.clone();
        next.set(key('Filter'), key('FlateDecode'));
        doc.context.assign(ref, PDFRawStream.of(next, compressed));
      }
    }
  }
}

function fmtCoord(n) {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? '0' : String(r);
}

function normalizeOutlinedGlyph(block) {
  const lines = block.trim().split('\n');
  const m0 = lines[0].match(/^([\d.-]+)\s+([\d.-]+)\s+m$/);
  if (!m0 || lines[1]?.trim() !== 'h') return null;
  const x0 = parseFloat(m0[1]);
  const y0 = parseFloat(m0[2]);
  const relLines = [];
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  function track(dx, dy) {
    if (dx < minX) minX = dx;
    if (dx > maxX) maxX = dx;
    if (dy < minY) minY = dy;
    if (dy > maxY) maxY = dy;
  }
  for (let i = 2; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === 'h') {
      relLines.push('h');
      continue;
    }
    const parts = line.split(/\s+/);
    const op = parts[parts.length - 1];
    if ((op === 'm' || op === 'l') && parts.length === 3) {
      const dx = parseFloat(parts[0]) - x0;
      const dy = parseFloat(parts[1]) - y0;
      track(dx, dy);
      relLines.push(`${fmtCoord(dx)} ${fmtCoord(dy)} ${op}`);
    } else if (op === 'c' && parts.length === 7) {
      const dx1 = parseFloat(parts[0]) - x0, dy1 = parseFloat(parts[1]) - y0;
      const dx2 = parseFloat(parts[2]) - x0, dy2 = parseFloat(parts[3]) - y0;
      const dx3 = parseFloat(parts[4]) - x0, dy3 = parseFloat(parts[5]) - y0;
      track(dx1, dy1);
      track(dx2, dy2);
      track(dx3, dy3);
      relLines.push(`${fmtCoord(dx1)} ${fmtCoord(dy1)} ${fmtCoord(dx2)} ${fmtCoord(dy2)} ${fmtCoord(dx3)} ${fmtCoord(dy3)} c`);
    } else {
      return null;
    }
  }
  return {
    x0: fmtCoord(x0),
    y0: fmtCoord(y0),
    body: relLines.join('\n'),
    bbox: [Math.floor(minX - 2), Math.floor(minY - 2), Math.ceil(maxX + 2), Math.ceil(maxY + 2)]
  };
}

async function deduplicateVectorFormGlyphs(doc, pdfLib, signal) {
  const { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream } = pdfLib;
  const key = PDFName.of;
  const candidateForms = [];
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    signal?.throwIfAborted();
    if (!(obj instanceof PDFRawStream) || obj.dict.get(key('Subtype')) !== key('Form')) continue;
    const len = obj.getContents().length;
    if (len < 32768 || len > MAX_STREAM_BYTES) continue;
    const filter = obj.dict.lookup(key('Filter'));
    const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
    if (single !== key('FlateDecode')) continue;
    candidateForms.push([ref, obj]);
  }
  if (!candidateForms.length) return;

  const glyphCounts = new Map();
  const glyphBBox = new Map();
  const decodedForms = [];
  const decoder = new TextDecoder('latin1');
  const encoder = new TextEncoder();

  for (const [ref, obj] of candidateForms) {
    signal?.throwIfAborted();
    const raw = await inflateBounded(obj.getContents(), MAX_STREAM_BYTES, signal);
    if (!raw) continue;
    const str = decoder.decode(raw);
    const runs = str.match(PATH_RUN_RE);
    if (!runs || !runs.length) continue;
    decodedForms.push({ ref, obj, str });
    for (const run of runs) {
      for (const block of run.match(GLYPH_RE) || []) {
        const norm = normalizeOutlinedGlyph(block);
        if (norm) {
          glyphCounts.set(norm.body, (glyphCounts.get(norm.body) || 0) + 1);
          if (!glyphBBox.has(norm.body)) glyphBBox.set(norm.body, norm.bbox);
        }
      }
    }
  }
  if (!decodedForms.length) return;

  const sharedGlyphs = new Map();
  let gid = 0;
  for (const [body, count] of glyphCounts.entries()) {
    if (count >= 3 && body.length >= 120) {
      const name = `DG${gid++}`;
      const bbox = glyphBBox.get(body);
      const streamBytes = encoder.encode(`${body}\nf`);
      const flate = doc.context.flateStream(streamBytes, {
        Type: 'XObject',
        Subtype: 'Form',
        FormType: 1,
        BBox: doc.context.obj(bbox)
      });
      sharedGlyphs.set(body, { name, keyName: key(name), ref: doc.context.register(flate) });
    }
  }
  if (!sharedGlyphs.size) return;

  for (const { ref, obj, str } of decodedForms) {
    signal?.throwIfAborted();
    const usedInForm = new Map();
    const rewritten = str.replace(PATH_RUN_RE, run => {
      const header = run.match(/^q 1 0 0 1 [\d.-]+ [\d.-]+ cm\n/)?.[0];
      if (!header) return run;
      const inner = run.slice(header.length, -3);
      const blocks = inner.match(GLYPH_RE);
      if (!blocks || blocks.join('') !== inner) return run;
      const out = [header.trim()];
      let pendingPath = [];
      for (const block of blocks) {
        const norm = normalizeOutlinedGlyph(block);
        const shared = norm && sharedGlyphs.get(norm.body);
        if (shared) {
          if (pendingPath.length) {
            out.push(pendingPath.join('\n') + '\nf');
            pendingPath = [];
          }
          usedInForm.set(shared.keyName, shared.ref);
          out.push(`q 1 0 0 1 ${norm.x0} ${norm.y0} cm /${shared.name} Do Q`);
        } else {
          pendingPath.push(block.trim());
        }
      }
      if (pendingPath.length) out.push(pendingPath.join('\n') + '\nf');
      out.push('Q');
      return out.join('\n');
    });

    if (!usedInForm.size) continue;
    const compressed = doc.context.flateStream(encoder.encode(rewritten)).getContents();
    if (compressed.length + 256 >= obj.getContents().length) continue;

    const next = obj.dict.clone();
    let resources = next.lookup(key('Resources'));
    if (!(resources instanceof PDFDict)) {
      resources = doc.context.obj({});
      next.set(key('Resources'), resources);
    } else {
      resources = resources.clone();
      next.set(key('Resources'), resources);
    }
    let xobjects = resources.lookup(key('XObject'));
    if (!(xobjects instanceof PDFDict)) {
      xobjects = doc.context.obj({});
      resources.set(key('XObject'), xobjects);
    } else {
      xobjects = xobjects.clone();
      resources.set(key('XObject'), xobjects);
    }
    for (const [kName, gRef] of usedInForm.entries()) {
      xobjects.set(kName, gRef);
    }
    next.set(key('Filter'), key('FlateDecode'));
    next.set(key('Length'), PDFNumber.of(compressed.length));
    doc.context.assign(ref, PDFRawStream.of(next, compressed));
  }
}

function stripDocumentStructureTree(doc, { PDFDict, PDFName }, signal) {
  const key = PDFName.of;
  if (!doc.catalog.has(key('StructTreeRoot'))) return;
  doc.catalog.delete(key('StructTreeRoot'));
  doc.catalog.delete(key('MarkInfo'));
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    signal?.throwIfAborted();
    if (obj instanceof PDFDict) {
      obj.delete(key('StructParents'));
      obj.delete(key('StructParent'));
    }
  }
}

function removeUnreferencedObjects(doc, { PDFArray, PDFDict, PDFRawStream, PDFRef }, signal) {
  const pending = Object.values(doc.context.trailerInfo);
  const visited = new Set();
  while (pending.length) {
    signal?.throwIfAborted();
    const object = pending.pop();
    if (visited.has(object)) continue;
    visited.add(object);
    if (object instanceof PDFRef) pending.push(doc.context.lookup(object));
    else if (object instanceof PDFRawStream) pending.push(object.dict);
    else if (object instanceof PDFDict) pending.push(...object.values());
    else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index++) pending.push(object.get(index));
    }
  }
  for (const [ref] of doc.context.enumerateIndirectObjects()) {
    if (!visited.has(ref)) doc.context.delete(ref);
  }
}

function rewriteReferences(doc, objects, replacements, { PDFArray, PDFDict, PDFRawStream }) {
  const seen = new Set();
  function rewrite(object) {
    if (seen.has(object)) return;
    seen.add(object);
    if (object instanceof PDFRawStream) rewrite(object.dict);
    else if (object instanceof PDFDict) {
      for (const [name, value] of object.entries()) {
        if (replacements.has(value)) object.set(name, replacements.get(value));
        else rewrite(value);
      }
    } else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index++) {
        const value = object.get(index);
        if (replacements.has(value)) object.set(index, replacements.get(value));
        else rewrite(value);
      }
    }
  }
  for (const [, object] of objects) rewrite(object);
  for (const [name, value] of Object.entries(doc.context.trailerInfo)) {
    if (replacements.has(value)) doc.context.trailerInfo[name] = replacements.get(value);
    else rewrite(value);
  }
  for (const ref of replacements.keys()) doc.context.delete(ref);
}

function deduplicateStreams(doc, pdfLib, key, signal) {
  const { PDFRawStream } = pdfLib;
  const objects = doc.context.enumerateIndirectObjects();
  const groups = new Map();
  const replacements = new Map();
  for (const [ref, stream] of objects) {
    signal?.throwIfAborted();
    if (!(stream instanceof PDFRawStream)) continue;
    const { dict } = stream;
    const bytes = stream.getContents();
    if (bytes.length < 16) continue;
    const plain = dict.keys().every(name => ['/Filter', '/Length'].includes(name.toString()));
    const jpeg = dict.get(key('Subtype')) === key('Image') &&
      dict.get(key('Filter')) === key('DCTDecode') &&
      dict.keys().every(name => SIMPLE_IMAGE_KEYS.has(name.toString()));
    const fontProgram = dict.has(key('Length1')) &&
      dict.keys().every(name => ['/Filter', '/Length', '/Length1', '/Length2', '/Length3'].includes(name.toString()));
    const reusableForm = dict.get(key('Subtype')) === key('Form') &&
      dict.keys().every(name => SIMPLE_FORM_KEYS.has(name.toString()));
    if (!plain && !jpeg && !fontProgram && !reusableForm) continue;
    const entries = dict.entries().filter(([name]) => name !== key('Length'))
      .map(([name, value]) => [name.toString(), value.toString()]).sort();
    const fingerprint = JSON.stringify([entries, bytes.length, bytes[0], bytes[bytes.length - 1]]);
    const candidates = groups.get(fingerprint) || [];
    const duplicate = candidates.find(item => bytes.every((value, index) => value === item.bytes[index]));
    if (duplicate) replacements.set(ref, duplicate.ref);
    else {
      candidates.push({ ref, bytes });
      groups.set(fingerprint, candidates);
    }
  }
  if (!replacements.size) return;
  rewriteReferences(doc, objects, replacements, pdfLib);
}

function deduplicateDictionaries(doc, pdfLib, key, signal) {
  const { PDFDict } = pdfLib;
  const PROTECTED_TYPES = new Set(['/Catalog', '/Pages', '/Page', '/Annot', '/Sig', '/AcroForm', '/StructElem', '/StructTreeRoot']);
  for (let pass = 0; pass < 2; pass++) {
    const objects = doc.context.enumerateIndirectObjects();
    const groups = new Map();
    const replacements = new Map();
    for (const [ref, dict] of objects) {
      signal?.throwIfAborted();
      if (!(dict instanceof PDFDict)) continue;
      const type = dict.get(key('Type'))?.toString();
      if (PROTECTED_TYPES.has(type) || dict.has(key('Parent')) || dict.has(key('P'))) continue;
      const fingerprint = JSON.stringify(
        dict.entries().map(([name, value]) => [name.toString(), value.toString()]).sort()
      );
      if (groups.has(fingerprint)) {
        replacements.set(ref, groups.get(fingerprint));
      } else {
        groups.set(fingerprint, ref);
      }
    }
    if (!replacements.size) break;
    rewriteReferences(doc, objects, replacements, pdfLib);
  }
}

function paeth(left, up, corner) {
  const prediction = left + up - corner;
  const a = Math.abs(prediction - left);
  const b = Math.abs(prediction - up);
  const c = Math.abs(prediction - corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

async function readFlatePhoto(contents, width, height, predictor, signal) {
  const stride = width * 3;
  const predicted = predictor !== 1;
  const rowLength = stride + Number(predicted);
  const bytes = await inflateBounded(contents, rowLength * height, signal);
  if (bytes?.length !== rowLength * height) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const colors = new Set();
  let smooth = 0;
  let sampled = 0;
  let nonZeroDelta = 0;
  for (let y = 0; y < height; y++) {
    signal?.throwIfAborted();
    const row = y * rowLength + Number(predicted);
    const filter = predicted ? bytes[row - 1] : 0;
    if (filter > 4) return null;
    for (let x = 0; x < stride; x++) {
      const i = row + x;
      if (filter) {
        const left = x >= 3 ? bytes[i - 3] : 0;
        const up = y ? bytes[i - rowLength] : 0;
        const corner = y && x >= 3 ? bytes[i - rowLength - 3] : 0;
        if (filter === 1) bytes[i] += left;
        else if (filter === 2) bytes[i] += up;
        else if (filter === 3) bytes[i] += (left + up) >> 1;
        else bytes[i] += paeth(left, up, corner);
      }
    }
    for (let x = 0; x < width; x++) {
      const i = row + 3 * x;
      const dest = (y * width + x) * 4;
      const r = bytes[i], g = bytes[i + 1], b = bytes[i + 2];
      pixels[dest] = r;
      pixels[dest + 1] = g;
      pixels[dest + 2] = b;
      pixels[dest + 3] = 255;
      if (x > 0 && x % 7 === 0 && y % 7 === 0) {
        colors.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));
        const delta = Math.abs(r - bytes[i - 3]) + Math.abs(g - bytes[i - 2]) + Math.abs(b - bytes[i - 1]);
        if (delta > 0) nonZeroDelta++;
        if (delta >= 4 && delta <= 72) smooth++;
        sampled++;
      }
    }
  }
  const hasRichPalette = colors.size >= 192 && (smooth >= sampled * 0.3 || (nonZeroDelta >= 64 && smooth >= nonZeroDelta * 0.25));
  const hasPhotoGradient = colors.size >= 11 && nonZeroDelta >= 48 && smooth >= nonZeroDelta * 0.22;
  return hasRichPalette || hasPhotoGradient ? new ImageData(pixels, width, height) : null;
}

async function readFlateGrayPhoto(contents, width, height, predictor, signal) {
  const stride = width;
  const predicted = predictor !== 1;
  const rowLength = stride + Number(predicted);
  const bytes = await inflateBounded(contents, rowLength * height, signal);
  if (bytes?.length !== rowLength * height) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const levels = new Set();
  let smooth = 0;
  let nonZeroDelta = 0;
  for (let y = 0; y < height; y++) {
    signal?.throwIfAborted();
    const row = y * rowLength + Number(predicted);
    const filter = predicted ? bytes[row - 1] : 0;
    if (filter > 4) return null;
    for (let x = 0; x < stride; x++) {
      const i = row + x;
      if (filter) {
        const left = x >= 1 ? bytes[i - 1] : 0;
        const up = y ? bytes[i - rowLength] : 0;
        const corner = y && x >= 1 ? bytes[i - rowLength - 1] : 0;
        if (filter === 1) bytes[i] += left;
        else if (filter === 2) bytes[i] += up;
        else if (filter === 3) bytes[i] += (left + up) >> 1;
        else bytes[i] += paeth(left, up, corner);
      }
    }
    for (let x = 0; x < width; x++) {
      const g = bytes[row + x];
      const dest = (y * width + x) * 4;
      pixels[dest] = g;
      pixels[dest + 1] = g;
      pixels[dest + 2] = g;
      pixels[dest + 3] = 255;
      if (x > 0 && x % 7 === 0 && y % 7 === 0) {
        levels.add(g >> 2);
        const delta = Math.abs(g - bytes[row + x - 1]);
        if (delta > 0) nonZeroDelta++;
        if (delta >= 2 && delta <= 40) smooth++;
      }
    }
  }
  return levels.size >= 16 && nonZeroDelta >= 48 && smooth >= nonZeroDelta * 0.25
    ? new ImageData(pixels, width, height)
    : null;
}

async function readJpxPhoto(contents, width, height, signal) {
  const decodeJpx = await getOpenJpegDecoder();
  if (!decodeJpx) return null;
  signal?.throwIfAborted();
  const rgb = decodeJpx(contents, 3);
  if (!rgb || rgb.length !== width * height * 3) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, src = 0, dst = 0; i < width * height; i++, src += 3, dst += 4) {
    pixels[dst] = rgb[src];
    pixels[dst + 1] = rgb[src + 1];
    pixels[dst + 2] = rgb[src + 2];
    pixels[dst + 3] = 255;
  }
  return new ImageData(pixels, width, height);
}

async function isOpaqueSoftMask(smask, width, height, signal) {
  if (!smask || !smask.dict) return false;
  const key = name => smask.dict.context.obj(name);
  const filter = smask.dict.lookup(key('/Filter'));
  const single = filter?.size?.() === 1 ? filter.lookup(0) : filter;
  if (single?.toString() !== '/FlateDecode') return false;
  if (smask.dict.lookup(key('/ColorSpace'))?.toString() !== '/DeviceGray') return false;
  if (smask.dict.lookup(key('/BitsPerComponent'))?.asNumber?.() !== 8) return false;
  if (smask.dict.has(key('/DecodeParms')) || smask.dict.has(key('/Matte'))) return false;
  const sw = smask.dict.lookup(key('/Width'))?.asNumber?.();
  const sh = smask.dict.lookup(key('/Height'))?.asNumber?.();
  if (!sw || !sh || sw * sh > MAX_IMAGE_PIXELS) return false;
  const raw = await inflateBounded(smask.getContents(), sw * sh, signal);
  if (!raw || raw.length !== sw * sh) return false;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== 255) return false;
  }
  return true;
}

async function recompressImage(source, width, height, profile, originalBytes, signal, keepDimensions) {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'none', colorSpaceConversion: 'none' });
  try {
    signal?.throwIfAborted();
    if (bitmap.width !== width || bitmap.height !== height) return null;
    const longestSide = Math.max(width, height);
    const target = Math.min(profile.maxSide, Math.max(profile.floor, longestSide * profile.scale));
    const scale = keepDimensions ? 1 : Math.min(1, target / longestSide);
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale))
    );
    try {
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.imageSmoothingQuality = profile.smoothing;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: profile.quality });
      if (jpeg.type !== 'image/jpeg' || jpeg.size >= originalBytes) return null;
      return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height };
    } finally {
      canvas.width = canvas.height = 1;
    }
  } finally {
    bitmap.close();
  }
}

export async function optimizePdfResources(doc, mode, signal) {
  const photos = { optimized: 0, savedBytes: 0, encoderAvailable: false };
  if (!['standard', 'medium', 'high', 'max'].includes(mode)) return photos;
  const pdfLib = await getPdfLib();
  const { PDFArray, PDFDict, PDFName, PDFNull, PDFNumber, PDFRawStream } = pdfLib;
  const key = name => PDFName.of(name);

  if (mode === 'high' || mode === 'max') {
    stripDocumentStructureTree(doc, pdfLib, signal);
  }
  await compressPlainStreams(doc, pdfLib, signal);
  await consolidateTrueTypeSubsets(doc, pdfLib, inflateBounded, signal);
  await deduplicateVectorFormGlyphs(doc, pdfLib, signal);
  removeUnreferencedObjects(doc, pdfLib, signal);
  deduplicateStreams(doc, pdfLib, key, signal);
  deduplicateDictionaries(doc, pdfLib, key, signal);
  removeUnreferencedObjects(doc, pdfLib, signal);

  const profile = IMAGE_PROFILES[mode];
  const canEncodeImages = profile && typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function';
  photos.encoderAvailable = Boolean(canEncodeImages);
  if (!canEncodeImages) return photos;

  const smaskRefs = new Set();
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream && object.dict.has(key('SMask'))) {
      smaskRefs.add(object.dict.get(key('SMask')));
    }
  }

  let removedOpaqueMasks = false;
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    signal?.throwIfAborted();
    if (!(object instanceof PDFRawStream)) continue;
    const { dict } = object;
    const contents = object.getContents();

    let hasSoftMask = dict.has(key('SMask'));
    const isSoftMaskTarget = smaskRefs.has(ref);
    if (dict.get(key('Subtype')) !== key('Image') ||
        dict.get(key('BitsPerComponent'))?.asNumber?.() !== 8 ||
        dict.keys().some(name => name !== key('SMask') && !SIMPLE_IMAGE_KEYS.has(name.toString()))) continue;
    const colorSpace = dict.lookup(key('ColorSpace'));
    const deviceRGB = colorSpace === key('DeviceRGB');
    const deviceGray = colorSpace === key('DeviceGray');
    const calibratedRGB = colorSpace instanceof PDFArray && colorSpace.size() === 2 &&
      colorSpace.lookup(0) === key('CalRGB');
    const icc = colorSpace instanceof PDFArray && colorSpace.size() === 2 &&
      colorSpace.lookup(0) === key('ICCBased') ? colorSpace.lookup(1) : null;
    const iccRGB = icc instanceof PDFRawStream && icc.dict.lookup(key('N'))?.asNumber?.() === 3 &&
      !icc.dict.has(key('Range'));
    if (!deviceRGB && !calibratedRGB && !iccRGB && !deviceGray) continue;
    const filters = dict.lookup(key('Filter'));
    const singleFilterArray = filters instanceof PDFArray && filters.size() === 1;
    const filter = singleFilterArray ? filters.lookup(0) : filters;
    const wrapped = filter instanceof PDFArray && filter.size() === 2 &&
      filter.lookup(0) === key('FlateDecode') && filter.lookup(1) === key('DCTDecode');
    const flate = filter === key('FlateDecode');
    const jpx = filter === key('JPXDecode');
    if (filter !== key('DCTDecode') && !wrapped && !flate && !jpx) continue;
    const decodeParams = dict.lookup(key('DecodeParms'));
    if (singleFilterArray && decodeParams && decodeParams !== PDFNull &&
        (!(decodeParams instanceof PDFArray) || decodeParams.size() !== 1)) continue;
    const params = singleFilterArray && decodeParams instanceof PDFArray ? decodeParams.lookup(0) : decodeParams;
    let jpegParams = params;
    if (wrapped && params) {
      if (!(params instanceof PDFArray) || params.size() !== 2 || params.lookup(0) !== PDFNull) continue;
      jpegParams = params.lookup(1);
    }
    if (!flate && !jpx && jpegParams && jpegParams !== PDFNull &&
        (!(jpegParams instanceof PDFDict) || jpegParams.keys().some(name => name !== key('Quality')))) continue;
    const width = dict.lookup(key('Width'))?.asNumber?.();
    const height = dict.lookup(key('Height'))?.asNumber?.();
    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width < 64 || height < 64 || width * height < 10000 || width * height > MAX_IMAGE_PIXELS) continue;

    let dropOpaqueMask = false;
    if (hasSoftMask) {
      const smaskObj = dict.lookup(key('SMask'));
      if (await isOpaqueSoftMask(smaskObj, width, height, signal)) {
        hasSoftMask = false;
        dropOpaqueMask = true;
      }
    }

    let smaller;
    try {
      let source;
      let encodingProfile = profile;
      if (flate) {
        if ((!deviceRGB && !iccRGB && !deviceGray) || contents.length < 4096 ||
            (params && params !== PDFNull && !(params instanceof PDFDict))) continue;
        const read = (name, fallback) => {
          if (!(params instanceof PDFDict) || !params.has(key(name))) return fallback;
          return params.lookup(key(name))?.asNumber?.();
        };
        const predictor = read('Predictor', 1);
        const expectedColors = deviceGray ? 1 : 3;
        if (predictor !== 1 && (!Number.isInteger(predictor) || predictor < 10 || predictor > 15 ||
            read('Colors', 1) !== expectedColors || read('BitsPerComponent', 8) !== 8 || read('Columns', 1) !== width)) continue;
        source = deviceGray
          ? await readFlateGrayPhoto(contents, width, height, predictor, signal)
          : await readFlatePhoto(contents, width, height, predictor, signal);
        if (!source) continue;
      } else if (jpx) {
        if ((!deviceRGB && !iccRGB) || contents.length < 16384) continue;
        source = await readJpxPhoto(contents, width, height, signal);
        if (!source) continue;
      } else {
        if (deviceGray) continue;
        const jpeg = wrapped ? await inflateBounded(contents, MAX_STREAM_BYTES, signal) : contents;
        if (jpeg?.[0] !== 0xff || jpeg[1] !== 0xd8) continue;
        source = new Blob([jpeg], { type: 'image/jpeg' });
        const sourceQuality = jpegParams instanceof PDFDict ? jpegParams.get(key('Quality'))?.asNumber?.() : null;
        if (sourceQuality >= 1 && sourceQuality <= 100) {
          encodingProfile = { ...profile, quality: Math.min(profile.quality, sourceQuality / 100) };
        }
      }
      // Keep the alpha mask and its pixel alignment when encoding only the color plane.
      smaller = await recompressImage(source, width, height, encodingProfile, contents.length, signal, hasSoftMask || isSoftMaskTarget);
    } catch {
      // An unsupported image remains intact.
      signal?.throwIfAborted();
      continue;
    }
    signal?.throwIfAborted();
    if (!smaller) continue;
    const next = dict.clone();
    next.set(key('Width'), PDFNumber.of(smaller.width));
    next.set(key('Height'), PDFNumber.of(smaller.height));
    next.set(key('Filter'), key('DCTDecode'));
    next.delete(key('DecodeParms'));
    next.delete(key('DL'));
    if (dropOpaqueMask) {
      next.delete(key('SMask'));
      removedOpaqueMasks = true;
    }
    doc.context.assign(ref, PDFRawStream.of(next, smaller.bytes));
    photos.optimized++;
    photos.savedBytes += contents.length - smaller.bytes.length;
  }
  if (removedOpaqueMasks) {
    removeUnreferencedObjects(doc, pdfLib, signal);
  }
  return photos;
}
