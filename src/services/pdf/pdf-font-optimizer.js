const STATIC_TABLES = new Set(['cvt ', 'fpgm', 'gasp', 'post', 'prep']);
const REQUIRED_TABLES = ['head', 'hhea', 'maxp', 'hmtx', 'glyf', 'loca'];
const KEEP_TTF_TABLES = new Set([...REQUIRED_TABLES, ...STATIC_TABLES, 'OS/2', 'cmap']);
const MAX_FONT_BYTES = 1024 * 1024;
const MAX_GROUP_BYTES = 16 * 1024 * 1024;
const MAX_GLYPHS = 4096;

function view(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function equal(a, b) {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

function readTrueType(bytes) {
  const data = view(bytes);
  if (data.getUint32(0) !== 0x10000) return null;
  const tables = new Map();
  const count = data.getUint16(4);
  if (count > REQUIRED_TABLES.length + STATIC_TABLES.size) return null;
  for (let i = 0; i < count; i++) {
    const entry = 12 + i * 16;
    const tag = String.fromCharCode(...bytes.subarray(entry, entry + 4));
    const offset = data.getUint32(entry + 8);
    const length = data.getUint32(entry + 12);
    if (tables.has(tag) || offset + length > bytes.length ||
        (!STATIC_TABLES.has(tag) && !REQUIRED_TABLES.includes(tag))) return null;
    tables.set(tag, bytes.slice(offset, offset + length));
  }
  if (REQUIRED_TABLES.some(tag => !tables.has(tag))) return null;
  const head = view(tables.get('head'));
  const maxp = view(tables.get('maxp'));
  const hhea = view(tables.get('hhea'));
  const hmtx = view(tables.get('hmtx'));
  const loca = view(tables.get('loca'));
  const glyf = tables.get('glyf');
  const numGlyphs = maxp.getUint16(4);
  const longMetrics = hhea.getUint16(34);
  const format = head.getInt16(50);
  if (numGlyphs < 1 || numGlyphs > MAX_GLYPHS || longMetrics < 1 || longMetrics > numGlyphs ||
      (format !== 0 && format !== 1) || maxp.getUint32(0) !== 0x10000 ||
      (tables.has('post') && view(tables.get('post')).getUint32(0) !== 0x30000)) return null;
  const offset = format ? i => loca.getUint32(i * 4) : i => loca.getUint16(i * 2) * 2;
  const glyphs = [];
  for (let i = 0; i < numGlyphs; i++) {
    const start = offset(i);
    const end = offset(i + 1);
    if (start > end || end > glyf.length || (start !== end && end - start < 10)) return null;
    const metricIndex = Math.min(i, longMetrics - 1);
    const lsbOffset = i < longMetrics ? i * 4 + 2 : longMetrics * 4 + (i - longMetrics) * 2;
    glyphs.push({
      outline: glyf.subarray(start, end),
      advance: hmtx.getUint16(metricIndex * 4),
      lsb: hmtx.getInt16(lsbOffset)
    });
  }
  if (!glyphs[0].outline.length) return null;
  return { tables, glyphs };
}

function compatibleTables(a, b) {
  if (a.size !== b.size) return false;
  for (const [tag, bytes] of a) {
    const other = b.get(tag);
    if (!other) return false;
    if (tag === 'glyf' || tag === 'loca' || tag === 'hmtx') continue;
    if (bytes.length !== other.length) return false;
    for (let i = 0; i < bytes.length; i++) {
      if (tag === 'head' && ((i >= 8 && i < 12) || i === 50 || i === 51)) continue;
      if (tag === 'hhea' && (i === 34 || i === 35)) continue;
      if (tag === 'maxp' && (i === 4 || i === 5)) continue;
      if (bytes[i] !== other[i]) return false;
    }
  }
  return true;
}

function sameGlyph(a, b) {
  return a.advance === b.advance && a.lsb === b.lsb && equal(a.outline, b.outline);
}

function compositeIsCompatible(glyph, original, merged) {
  if (!glyph.outline.length) return true;
  const data = view(glyph.outline);
  if (data.getInt16(0) >= 0) return true;
  let offset = 10;
  let flags;
  do {
    flags = data.getUint16(offset);
    const component = data.getUint16(offset + 2);
    if (!original[component] || !sameGlyph(original[component], merged[component])) return false;
    offset += 4 + (flags & 1 ? 4 : 2);
    if (flags & 8) offset += 2;
    else if (flags & 64) offset += 4;
    else if (flags & 128) offset += 8;
  } while (flags & 32);
  return offset <= glyph.outline.length;
}

function checksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    sum = (sum + ((bytes[i] << 24) | ((bytes[i + 1] ?? 0) << 16) |
      ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0))) >>> 0;
  }
  return sum;
}

function serializeTables(tables) {
  const tags = [...tables.keys()].sort();
  const directorySize = 12 + tags.length * 16;
  const out = new Uint8Array(directorySize + [...tables.values()]
    .reduce((size, bytes) => size + ((bytes.length + 3) & ~3), 0));
  const header = view(out);
  const exponent = Math.floor(Math.log2(tags.length));
  const range = (2 ** exponent) * 16;
  header.setUint32(0, 0x10000);
  header.setUint16(4, tags.length);
  header.setUint16(6, range);
  header.setUint16(8, exponent);
  header.setUint16(10, tags.length * 16 - range);
  let offset = directorySize;
  let headOffset = 0;
  for (const [i, tag] of tags.entries()) {
    const entry = 12 + i * 16;
    const bytes = tables.get(tag);
    if (tag === 'head') view(bytes).setUint32(8, 0);
    out.set([...tag].map(char => char.charCodeAt(0)), entry);
    header.setUint32(entry + 4, checksum(bytes));
    header.setUint32(entry + 8, offset);
    header.setUint32(entry + 12, bytes.length);
    if (tag === 'head') headOffset = offset;
    out.set(bytes, offset);
    offset += (bytes.length + 3) & ~3;
  }
  header.setUint32(headOffset + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out;
}

function writeTrueType(base, glyphs) {
  const tables = new Map(base);
  const loca = new Uint8Array((glyphs.length + 1) * 4);
  const hmtx = new Uint8Array(glyphs.length * 4);
  const glyf = new Uint8Array(glyphs.reduce((size, glyph) => size + ((glyph.outline.length + 3) & ~3), 0));
  const offsets = view(loca);
  const metrics = view(hmtx);
  let offset = 0;
  for (const [i, glyph] of glyphs.entries()) {
    offsets.setUint32(i * 4, offset);
    glyf.set(glyph.outline, offset);
    offset += (glyph.outline.length + 3) & ~3;
    metrics.setUint16(i * 4, glyph.advance);
    metrics.setInt16(i * 4 + 2, glyph.lsb);
  }
  offsets.setUint32(glyphs.length * 4, offset);
  tables.set('glyf', glyf);
  tables.set('loca', loca);
  tables.set('hmtx', hmtx);
  for (const tag of ['head', 'hhea', 'maxp']) tables.set(tag, tables.get(tag).slice());
  view(tables.get('head')).setInt16(50, 1);
  view(tables.get('hhea')).setUint16(34, glyphs.length);
  view(tables.get('maxp')).setUint16(4, glyphs.length);
  return serializeTables(tables);
}

const WIN_ANSI_EXTRA = {
  128: 0x20AC, 130: 0x201A, 131: 0x0192, 132: 0x201E, 133: 0x2026, 134: 0x2020, 135: 0x2021,
  136: 0x02C6, 137: 0x2030, 138: 0x0160, 139: 0x2039, 140: 0x0152, 142: 0x017D, 145: 0x2018,
  146: 0x2019, 147: 0x201C, 148: 0x201D, 149: 0x2022, 150: 0x2013, 151: 0x2014, 152: 0x02DC,
  153: 0x2122, 154: 0x0161, 155: 0x203A, 156: 0x0153, 158: 0x017E, 159: 0x0178
};

function combineSubsets(fonts) {
  const base = fonts[0].program;
  const glyphs = [];
  for (const { program } of fonts) {
    if (!compatibleTables(base.tables, program.tables) ||
        !sameGlyph(base.glyphs[0], program.glyphs[0])) return null;
    for (const [i, glyph] of program.glyphs.entries()) {
      const existing = glyphs[i];
      if (existing?.outline.length && glyph.outline.length && !sameGlyph(existing, glyph)) return null;
      if (!existing || glyph.outline.length) glyphs[i] = glyph;
    }
  }
  const emptyGlyphs = new Map();
  for (const [i, glyph] of glyphs.entries()) {
    if (!glyph.outline.length) emptyGlyphs.set(`${glyph.advance}/${glyph.lsb}`, i);
  }
  const maps = [];
  for (const { program, activeCids } of fonts) {
    let hasRedirect = false;
    const map = new Uint8Array(program.glyphs.length * 2);
    const gids = view(map);
    for (const [i, glyph] of program.glyphs.entries()) {
      if (!compositeIsCompatible(glyph, program.glyphs, glyphs)) return null;
      let gid = i;
      const isReferencedEmpty = !activeCids || activeCids.has(i);
      if (isReferencedEmpty && !glyph.outline.length && !sameGlyph(glyph, glyphs[i])) {
        // Keep an intentionally blank referenced CID blank when another subset defines its outline.
        const key = `${glyph.advance}/${glyph.lsb}`;
        if (!emptyGlyphs.has(key)) {
          emptyGlyphs.set(key, glyphs.length);
          glyphs.push(glyph);
        }
        gid = emptyGlyphs.get(key);
        if (gid !== i) hasRedirect = true;
      }
      gids.setUint16(i * 2, gid);
    }
    maps.push(hasRedirect ? map : null);
  }
  if (glyphs.length > MAX_GLYPHS) return null;
  return { program: writeTrueType(base.tables, glyphs), maps };
}

function parseToUnicodeCids(bytes) {
  const str = new TextDecoder('latin1').decode(bytes);
  const cids = new Set([0]);
  for (const match of str.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const line of match[1].trim().split(/[\r\n]+/)) {
      const parts = line.trim().match(/^<([0-9a-fA-F]+)>/);
      if (parts) cids.add(parseInt(parts[1], 16));
    }
  }
  for (const match of str.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const line of match[1].trim().split(/[\r\n]+/)) {
      const parts = line.trim().match(/^<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
      if (parts) {
        const start = parseInt(parts[1], 16);
        const end = parseInt(parts[2], 16);
        for (let cid = start; cid <= end && cid - start <= 4096; cid++) cids.add(cid);
      }
    }
  }
  return cids;
}

function parseWArrayCids(wArray, PDFArray) {
  const cids = new Set([0]);
  if (!(wArray instanceof PDFArray)) return cids;
  let i = 0;
  while (i < wArray.size()) {
    const first = wArray.lookup(i++)?.asNumber?.();
    const next = wArray.lookup(i++);
    if (typeof first !== 'number') break;
    if (next instanceof PDFArray) {
      for (let j = 0; j < next.size(); j++) cids.add(first + j);
    } else if (typeof next?.asNumber === 'function') {
      const last = next.asNumber();
      i++;
      for (let cid = first; cid <= last && cid - first <= 4096; cid++) cids.add(cid);
    }
  }
  return cids;
}

function parseCmapGids(cmapBytes, allowedCharCodes = null) {
  const dv = view(cmapBytes);
  if (cmapBytes.length < 4) return null;
  const numSubtables = dv.getUint16(2);
  const gids = new Set([0, 1, 2, 3]);
  const allowedCodepoints = allowedCharCodes ? new Set([0, 32, 160]) : null;
  if (allowedCharCodes) {
    for (const code of allowedCharCodes) {
      allowedCodepoints.add(code);
      allowedCodepoints.add(0xf000 + code);
      if (WIN_ANSI_EXTRA[code]) allowedCodepoints.add(WIN_ANSI_EXTRA[code]);
    }
  }
  for (let s = 0; s < numSubtables && 4 + s * 8 + 8 <= cmapBytes.length; s++) {
    const subOff = dv.getUint32(4 + s * 8 + 4);
    if (subOff + 14 > cmapBytes.length) continue;
    const fmt = dv.getUint16(subOff);
    if (fmt === 4) {
      const segCountX2 = dv.getUint16(subOff + 6);
      const segCount = segCountX2 >> 1;
      const endCodeOff = subOff + 14;
      const startCodeOff = endCodeOff + segCountX2 + 2;
      const idDeltaOff = startCodeOff + segCountX2;
      const idRangeOffsetOff = idDeltaOff + segCountX2;
      if (idRangeOffsetOff + segCountX2 > cmapBytes.length) continue;
      for (let i = 0; i < segCount; i++) {
        const endCode = dv.getUint16(endCodeOff + i * 2);
        const startCode = dv.getUint16(startCodeOff + i * 2);
        const idDelta = dv.getInt16(idDeltaOff + i * 2);
        const idRangeOffset = dv.getUint16(idRangeOffsetOff + i * 2);
        if (startCode > 0x2600 && startCode < 0xf000) continue;
        const limit = startCode >= 0xf000 ? Math.min(endCode, 0xf0ff) : Math.min(endCode, 0x2600);
        for (let c = startCode; c <= limit; c++) {
          if (allowedCodepoints && !allowedCodepoints.has(c)) continue;
          let gid = 0;
          if (idRangeOffset === 0) {
            gid = (c + idDelta) & 0xffff;
          } else {
            const glyphIndexOff = idRangeOffsetOff + i * 2 + idRangeOffset + (c - startCode) * 2;
            if (glyphIndexOff + 2 <= cmapBytes.length) {
              gid = dv.getUint16(glyphIndexOff);
              if (gid !== 0) gid = (gid + idDelta) & 0xffff;
            }
          }
          if (gid > 0) gids.add(gid);
        }
      }
    } else if (fmt === 0) {
      for (let c = 0; c < 256 && subOff + 6 + c < cmapBytes.length; c++) {
        if (allowedCodepoints && !allowedCodepoints.has(c)) continue;
        gids.add(cmapBytes[subOff + 6 + c]);
      }
    } else if (fmt === 6) {
      const firstCode = dv.getUint16(subOff + 6);
      const cnt = dv.getUint16(subOff + 8);
      for (let c = 0; c < cnt && subOff + 10 + c * 2 + 2 <= cmapBytes.length; c++) {
        if (allowedCodepoints && !allowedCodepoints.has(firstCode + c)) continue;
        gids.add(dv.getUint16(subOff + 10 + c * 2));
      }
    }
  }
  return gids.size > 4 ? gids : null;
}

function pruneTrueTypeProgram(raw, usedGids, keepCmap, allowedCharCodes = null) {
  if (raw.length < 12) return null;
  const dv = view(raw);
  if (dv.getUint32(0) !== 0x10000) return null;
  const numTables = dv.getUint16(4);
  if (numTables < 6 || numTables > 64 || 12 + numTables * 16 > raw.length) return null;
  const tables = new Map();
  let modified = false;
  for (let i = 0; i < numTables; i++) {
    const entry = 12 + i * 16;
    const tag = String.fromCharCode(...raw.subarray(entry, entry + 4));
    const offset = dv.getUint32(entry + 8);
    const length = dv.getUint32(entry + 12);
    if (offset + length > raw.length) return null;
    if (!KEEP_TTF_TABLES.has(tag) || (tag === 'cmap' && !keepCmap)) {
      modified = true;
      continue;
    }
    let tableBytes = raw.slice(offset, offset + length);
    if (tag === 'post' && length > 32 && view(tableBytes).getUint32(0) === 0x00020000) {
      tableBytes = tableBytes.slice(0, 32);
      view(tableBytes).setUint32(0, 0x00030000);
      modified = true;
    }
    tables.set(tag, tableBytes);
  }
  if (REQUIRED_TABLES.some(tag => !tables.has(tag))) return null;

  const head = view(tables.get('head'));
  const hhea = view(tables.get('hhea'));
  const maxp = view(tables.get('maxp'));
  const hmtx = view(tables.get('hmtx'));
  const loca = view(tables.get('loca'));
  const glyf = tables.get('glyf');
  const numGlyphs = maxp.getUint16(4);
  const longMetrics = hhea.getUint16(34);
  const format = head.getInt16(50);
  if (numGlyphs < 1 || numGlyphs > 65535 || longMetrics < 1 || longMetrics > numGlyphs ||
      (format !== 0 && format !== 1)) return null;
  const expectedLocaBytes = (numGlyphs + 1) * (format ? 4 : 2);
  const expectedHmtxBytes = longMetrics * 4 + (numGlyphs - longMetrics) * 2;
  if (loca.byteLength < expectedLocaBytes || hmtx.byteLength < expectedHmtxBytes) return null;

  let activeGids = usedGids ? new Set(usedGids) : null;
  if (!activeGids && tables.has('cmap')) {
    activeGids = parseCmapGids(tables.get('cmap'), allowedCharCodes);
  }

  const readOffset = format ? i => loca.getUint32(i * 4) : i => loca.getUint16(i * 2) * 2;
  if (activeGids) {
    for (let g = 0; g < Math.min(4, numGlyphs); g++) activeGids.add(g);
    const queue = [...activeGids];
    while (queue.length) {
      const gid = queue.pop();
      if (gid < 0 || gid >= numGlyphs) continue;
      const start = readOffset(gid);
      const end = readOffset(gid + 1);
      if (end <= start || start + 10 > glyf.length) continue;
      const gView = new DataView(glyf.buffer, glyf.byteOffset + start, end - start);
      if (gView.getInt16(0) >= 0) continue;
      let off = 10;
      let flags;
      do {
        if (off + 4 > end - start) break;
        flags = gView.getUint16(off);
        const compGid = gView.getUint16(off + 2);
        if (!activeGids.has(compGid)) {
          activeGids.add(compGid);
          queue.push(compGid);
        }
        off += 4 + (flags & 1 ? 4 : 2);
        if (flags & 8) off += 2;
        else if (flags & 64) off += 4;
        else if (flags & 128) off += 8;
      } while (flags & 32);
    }
  }

  const keptOutlines = [];
  let totalGlyfSize = 0;
  let zeroedMetrics = 0;
  for (let i = 0; i < numGlyphs; i++) {
    const start = readOffset(i);
    const end = readOffset(i + 1);
    if (start > end || end > glyf.length) return null;
    const keep = !activeGids || activeGids.has(i);
    if (keep && end > start) {
      const slice = glyf.subarray(start, end);
      keptOutlines.push(slice);
      totalGlyfSize += (slice.length + 3) & ~3;
    } else {
      if (end > start) modified = true;
      keptOutlines.push(new Uint8Array(0));
      if (i >= 4) {
        if (i < longMetrics) {
          if (hmtx.getUint32(i * 4) !== 0) {
            hmtx.setUint32(i * 4, 0);
            zeroedMetrics++;
          }
        } else {
          const lsbOff = longMetrics * 4 + (i - longMetrics) * 2;
          if (hmtx.getInt16(lsbOff) !== 0) {
            hmtx.setInt16(lsbOff, 0);
            zeroedMetrics++;
          }
        }
      }
    }
  }
  if (!modified && zeroedMetrics < 32) return null;

  const newGlyf = new Uint8Array(totalGlyfSize);
  const useShortLoca = totalGlyfSize <= 0x1fffe;
  const newLoca = new Uint8Array((numGlyphs + 1) * (useShortLoca ? 2 : 4));
  const newLocaView = view(newLoca);
  let gOff = 0;
  for (let i = 0; i < numGlyphs; i++) {
    if (useShortLoca) newLocaView.setUint16(i * 2, gOff >>> 1);
    else newLocaView.setUint32(i * 4, gOff);
    const outline = keptOutlines[i];
    if (outline.length) {
      newGlyf.set(outline, gOff);
      gOff += (outline.length + 3) & ~3;
    }
  }
  if (useShortLoca) newLocaView.setUint16(numGlyphs * 2, gOff >>> 1);
  else newLocaView.setUint32(numGlyphs * 4, gOff);

  head.setInt16(50, useShortLoca ? 0 : 1);
  tables.set('glyf', newGlyf);
  tables.set('loca', newLoca);
  return serializeTables(tables);
}

async function pruneIndividualTrueTypeFonts(doc, pdfLib, inflateBounded, signal) {
  const { PDFArray, PDFDict, PDFName, PDFRawStream, PDFRef } = pdfLib;
  const key = PDFName.of;
  const streamUsers = new Map();

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    signal?.throwIfAborted();
    if (!(obj instanceof PDFDict) || obj.get(key('Type')) !== key('Font')) continue;
    const subtype = obj.get(key('Subtype'))?.toString();
    if (subtype === '/Type0') {
      const descendants = obj.lookup(key('DescendantFonts'));
      const cid = descendants instanceof PDFArray && descendants.size() === 1 ? descendants.lookup(0) : null;
      if (!(cid instanceof PDFDict)) continue;
      const descriptor = cid.lookup(key('FontDescriptor'));
      const ref = descriptor instanceof PDFDict ? descriptor.get(key('FontFile2')) : null;
      const stream = descriptor instanceof PDFDict ? descriptor.lookup(key('FontFile2')) : null;
      if (!(ref instanceof PDFRef) || !(stream instanceof PDFRawStream)) continue;
      const entry = streamUsers.get(ref) || { stream, keepCmap: false, gids: new Set([0]), validCidSet: true };
      if (cid.get(key('CIDToGIDMap')) === key('Identity') && cid.has(key('W'))) {
        for (const gid of parseWArrayCids(cid.lookup(key('W')), PDFArray)) entry.gids.add(gid);
        const toUnicode = obj.lookup(key('ToUnicode'));
        if (toUnicode instanceof PDFRawStream) {
          const filter = toUnicode.dict.lookup(key('Filter'));
          const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
          const raw = single === key('FlateDecode')
            ? await inflateBounded(toUnicode.getContents(), 256 * 1024, signal)
            : (!single ? toUnicode.getContents() : null);
          if (raw) {
            for (const gid of parseToUnicodeCids(raw)) entry.gids.add(gid);
          }
        }
      } else {
        entry.validCidSet = false;
      }
      streamUsers.set(ref, entry);
    } else if (subtype === '/TrueType') {
      const descriptor = obj.lookup(key('FontDescriptor'));
      const ref = descriptor instanceof PDFDict ? descriptor.get(key('FontFile2')) : null;
      const stream = descriptor instanceof PDFDict ? descriptor.lookup(key('FontFile2')) : null;
      if (!(ref instanceof PDFRef) || !(stream instanceof PDFRawStream)) continue;
      const entry = streamUsers.get(ref) || {
        stream, keepCmap: true, gids: new Set([0]), validCidSet: false,
        charCodes: new Set([0, 32]), validCharCodes: true
      };
      entry.keepCmap = true;
      entry.validCidSet = false;
      const enc = obj.get(key('Encoding'));
      const firstChar = obj.lookup(key('FirstChar'))?.asNumber?.();
      const widths = obj.lookup(key('Widths'));
      if ((!enc || enc === key('WinAnsiEncoding') || enc === key('MacRomanEncoding')) &&
          Number.isInteger(firstChar) && widths instanceof PDFArray && entry.validCharCodes) {
        for (let i = 0; i < widths.size(); i++) {
          if ((widths.lookup(i)?.asNumber?.() ?? 0) > 0) {
            entry.charCodes.add(firstChar + i);
          }
        }
      } else {
        entry.validCharCodes = false;
      }
      streamUsers.set(ref, entry);
    }
  }

  for (const [ref, { stream, keepCmap, gids, validCidSet, charCodes, validCharCodes }] of streamUsers.entries()) {
    signal?.throwIfAborted();
    try {
      const filter = stream.dict.lookup(key('Filter'));
      const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
      if (single && single !== key('FlateDecode')) continue;
      const encoded = stream.getContents();
      if (encoded.length < 4096 || encoded.length > MAX_FONT_BYTES) continue;
      const raw = single ? await inflateBounded(encoded, MAX_GROUP_BYTES, signal) : encoded;
      if (!raw) continue;
      const usedGids = validCidSet && gids.size > 1 ? gids : null;
      const allowedChars = !usedGids && validCharCodes && charCodes?.size > 2 ? charCodes : null;
      const pruned = pruneTrueTypeProgram(raw, usedGids, keepCmap, allowedChars);
      if (!pruned) continue;
      const compressed = doc.context.flateStream(pruned).getContents();
      if (compressed.length + 128 >= encoded.length) continue;
      const next = stream.dict.clone();
      next.set(key('Filter'), key('FlateDecode'));
      next.set(key('Length1'), pdfLib.PDFNumber.of(pruned.length));
      next.delete(key('DecodeParms'));
      doc.context.assign(ref, PDFRawStream.of(next, compressed));
    } catch {
      signal?.throwIfAborted();
    }
  }
}

export async function consolidateTrueTypeSubsets(doc, pdfLib, inflateBounded, signal) {
  const { PDFArray, PDFDict, PDFName, PDFRawStream, PDFRef } = pdfLib;
  const key = PDFName.of;
  const groups = new Map();
  const objects = doc.context.enumerateIndirectObjects();
  const horizontalFonts = new Set();
  const blockedDescriptors = new Set();
  for (const [, type0] of objects) {
    signal?.throwIfAborted();
    if (!(type0 instanceof PDFDict) || type0.get(key('Subtype')) !== key('Type0')) continue;
    const descendants = type0.lookup(key('DescendantFonts'));
    if (!(descendants instanceof PDFArray)) continue;
    for (let i = 0; i < descendants.size(); i++) {
      const cid = descendants.lookup(i);
      if (!(cid instanceof PDFDict)) continue;
      if (descendants.size() === 1 && type0.get(key('Encoding')) === key('Identity-H') &&
          cid.get(key('Subtype')) === key('CIDFontType2') && cid.get(key('CIDToGIDMap')) === key('Identity')) {
        horizontalFonts.add(cid);
      } else {
        blockedDescriptors.add(cid.lookup(key('FontDescriptor')));
      }
    }
  }
  for (const [, font] of objects) {
    if (font instanceof PDFDict && font.has(key('FontDescriptor')) && !horizontalFonts.has(font)) {
      blockedDescriptors.add(font.lookup(key('FontDescriptor')));
    }
  }
  for (const cid of horizontalFonts) {
    signal?.throwIfAborted();
    const descriptor = cid.lookup(key('FontDescriptor'));
    if (!(descriptor instanceof PDFDict) || blockedDescriptors.has(descriptor)) continue;
    const name = descriptor.get(key('FontName'))?.toString().match(/^\/[A-Z]{6}\+([^+]+)$/)?.[1];
    const ref = descriptor.get(key('FontFile2'));
    const stream = descriptor.lookup(key('FontFile2'));
    if (!name || !(ref instanceof PDFRef) || !(stream instanceof PDFRawStream) ||
        stream.dict.keys().some(k => !['/Length', '/Length1', '/Filter'].includes(k.toString()))) continue;
    const candidates = groups.get(name) || new Map();
    const entry = candidates.get(ref) || { stream, users: [] };
    entry.users.push({ descriptor, cid });
    candidates.set(ref, entry);
    groups.set(name, candidates);
  }
  for (const candidates of groups.values()) {
    if (candidates.size < 2) continue;
    try {
      const fonts = [];
      let decodedSize = 0;
      for (const { stream, users } of candidates.values()) {
        signal?.throwIfAborted();
        const filter = stream.dict.get(key('Filter'));
        if (filter && filter !== key('FlateDecode')) continue;
        const encoded = stream.getContents();
        if (encoded.length > MAX_FONT_BYTES) continue;
        const limit = Math.min(MAX_FONT_BYTES, MAX_GROUP_BYTES - decodedSize);
        if (limit <= 0) break;
        const bytes = filter ? await inflateBounded(encoded, limit, signal) : encoded;
        if (!bytes || bytes.length > limit) continue;
        decodedSize += bytes.length;
        const program = bytes && readTrueType(bytes);
        if (program) {
          let activeCids = new Set([0]);
          for (const { cid } of users) {
            if (cid.has(key('W'))) {
              for (const c of parseWArrayCids(cid.lookup(key('W')), PDFArray)) activeCids.add(c);
            } else {
              activeCids = null;
              break;
            }
          }
          fonts.push({ program, users, encodedSize: encoded.length, activeCids });
        }
      }
      if (fonts.length < 2) continue;
      const combined = combineSubsets(fonts);
      if (!combined) continue;
      const shared = doc.context.flateStream(combined.program, { Length1: combined.program.length });
      const maps = combined.maps.map(bytes => bytes ? doc.context.flateStream(bytes) : null);
      const newSize = shared.getContentsSize() + maps.reduce((total, map) => total + (map ? map.getContentsSize() + 100 : 0), 0);
      if (newSize >= fonts.reduce((total, font) => total + font.encodedSize, 0)) continue;
      signal?.throwIfAborted();
      const sharedRef = doc.context.register(shared);
      for (const [i, { users }] of fonts.entries()) {
        const mapRef = maps[i] ? doc.context.register(maps[i]) : key('Identity');
        for (const { descriptor, cid } of users) {
          descriptor.set(key('FontFile2'), sharedRef);
          cid.set(key('CIDToGIDMap'), mapRef);
        }
      }
    } catch {
      // Unsupported or malformed subsets are left untouched.
      signal?.throwIfAborted();
    }
  }
  await pruneIndividualTrueTypeFonts(doc, pdfLib, inflateBounded, signal);
}
