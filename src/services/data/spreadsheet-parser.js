/**
 * Desk-Admin - Local Spreadsheet & OpenDocument Parser/Exporter (.ods, .odt, .xlsx, .csv, .tsv, .json)
 * 100% Client-Side using built-in Web Streams (DecompressionStream / CompressionStream) and DOMParser.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

async function inflateRaw(compressedBytes) {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Extracts named entries from a ZIP archive (e.g., .ods, .odt, .xlsx).
 * @param {ArrayBuffer|Uint8Array} buffer
 * @param {string[]} targetNames
 * @returns {Promise<Map<string, Uint8Array>>}
 */
export async function extractZipEntries(buffer, targetNames) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  const targets = new Set(targetNames);
  const result = new Map();

  // Locate End of Central Directory (EOCD: 0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Arquivo ZIP/OpenDocument inválido ou corrompido.');
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let pos = cdOffset;

  for (let i = 0; i < cdEntries && pos + 46 <= bytes.length; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (!targets.has(entryName)) continue;
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) continue;

    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      result.set(entryName, rawSlice);
    } else if (method === 8) {
      result.set(entryName, await inflateRaw(rawSlice));
    }
  }

  return result;
}

function trimTrailingEmptyCells(row) {
  let end = row.length;
  while (end > 0 && (row[end - 1] === '' || row[end - 1] == null)) end--;
  return row.slice(0, end);
}

function getElementsByLocalName(root, localName) {
  const out = [];
  const walk = (node) => {
    for (let child = node.firstElementChild; child; child = child.nextElementSibling) {
      if (child.localName === localName) out.push(child);
      else walk(child);
    }
  };
  walk(root);
  return out;
}

function getDirectChildrenByLocalName(parent, localName) {
  const out = [];
  for (let child = parent.firstElementChild; child; child = child.nextElementSibling) {
    if (child.localName === localName) out.push(child);
  }
  return out;
}

function extractOpenDocTables(xmlDoc) {
  const tables = getElementsByLocalName(xmlDoc.documentElement, 'table');
  const rows = [];

  for (const table of tables) {
    const tableRows = getDirectChildrenByLocalName(table, 'table-row');
    for (const tr of tableRows) {
      const rowRepeat = Math.min(200, Number(tr.getAttribute('table:number-rows-repeated') || 1) || 1);
      const cells = [];
      for (let child = tr.firstElementChild; child; child = child.nextElementSibling) {
        if (child.localName !== 'table-cell' && child.localName !== 'covered-table-cell') continue;
        const colRepeat = Math.min(200, Number(child.getAttribute('table:number-columns-repeated') || 1) || 1);
        const ps = getElementsByLocalName(child, 'p');
        let text = ps.map((p) => (p.textContent || '').trim()).filter(Boolean).join(' ');
        if (!text) {
          text = child.getAttribute('office:value') || child.getAttribute('office:date-value') || '';
        }
        for (let c = 0; c < colRepeat; c++) {
          cells.push(text);
        }
      }
      const trimmed = trimTrailingEmptyCells(cells);
      if (trimmed.length > 0) {
        for (let r = 0; r < rowRepeat; r++) {
          rows.push([...trimmed]);
        }
      }
    }
    if (rows.length > 0) break; // Use first non-empty table
  }
  return rows;
}

export async function parseOdsOrOdtFile(file) {
  const entries = await extractZipEntries(await file.arrayBuffer(), ['content.xml']);
  const contentBytes = entries.get('content.xml');
  if (!contentBytes) {
    throw new Error(`Não foi possível localizar content.xml em "${file.name}".`);
  }

  const xmlText = new TextDecoder('utf-8').decode(contentBytes);
  const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
  let rows = extractOpenDocTables(xmlDoc);

  if (rows.length === 0) {
    // Fallback for .odt text documents without tables: extract paragraphs/headings
    const body = getElementsByLocalName(xmlDoc.documentElement, 'text')[0] || xmlDoc.documentElement;
    const paragraphs = [];
    for (let child = body.firstElementChild; child; child = child.nextElementSibling) {
      if (child.localName === 'p' || child.localName === 'h') {
        const line = (child.textContent || '').trim();
        if (line) paragraphs.push(line);
      }
    }
    if (paragraphs.length > 0) {
      const hasTabs = paragraphs.some((p) => p.includes('\t'));
      const hasSemicolon = !hasTabs && paragraphs.some((p) => p.includes(';'));
      rows = paragraphs.map((p) =>
        hasTabs ? p.split('\t').map((s) => s.trim()) : hasSemicolon ? p.split(';').map((s) => s.trim()) : [p]
      );
    }
  }

  if (rows.length === 0) {
    throw new Error(`Nenhum dado tabular ou texto encontrado em "${file.name}".`);
  }
  return rows;
}

function colRefToIndex(ref) {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export async function parseXlsxFile(file) {
  const entries = await extractZipEntries(await file.arrayBuffer(), [
    'xl/sharedStrings.xml',
    'xl/worksheets/sheet1.xml'
  ]);
  const sheetBytes = entries.get('xl/worksheets/sheet1.xml');
  if (!sheetBytes) {
    throw new Error(`Não foi possível localizar a primeira planilha em "${file.name}".`);
  }

  const decoder = new TextDecoder('utf-8');
  const parser = new DOMParser();

  const sharedStrings = [];
  const ssBytes = entries.get('xl/sharedStrings.xml');
  if (ssBytes) {
    const ssDoc = parser.parseFromString(decoder.decode(ssBytes), 'text/xml');
    for (const si of getElementsByLocalName(ssDoc.documentElement, 'si')) {
      sharedStrings.push((si.textContent || '').trim());
    }
  }

  const sheetDoc = parser.parseFromString(decoder.decode(sheetBytes), 'text/xml');
  const rows = [];
  for (const rowEl of getElementsByLocalName(sheetDoc.documentElement, 'row')) {
    const cells = [];
    for (const cEl of getDirectChildrenByLocalName(rowEl, 'c')) {
      const ref = cEl.getAttribute('r') || '';
      const colIdx = ref ? colRefToIndex(ref) : cells.length;
      const type = cEl.getAttribute('t') || '';
      const vEl = getDirectChildrenByLocalName(cEl, 'v')[0];
      const isEl = getDirectChildrenByLocalName(cEl, 'is')[0];
      let val = '';
      if (type === 's' && vEl) {
        val = sharedStrings[Number(vEl.textContent)] ?? '';
      } else if (type === 'inlineStr' && isEl) {
        val = (isEl.textContent || '').trim();
      } else if (vEl) {
        val = vEl.textContent || '';
      }
      while (cells.length <= colIdx) cells.push('');
      cells[colIdx] = val;
    }
    const trimmed = trimTrailingEmptyCells(cells);
    if (trimmed.length > 0) rows.push(trimmed);
  }

  if (rows.length === 0) {
    throw new Error(`A planilha "${file.name}" está vazia.`);
  }
  return rows;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStoredZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBytes = encoder.encode(name);
    const payload = typeof data === 'string' ? encoder.encode(data) : data;
    const sum = crc32(payload);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true); // stored
    lv.setUint32(14, sum, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, payload.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, payload.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localParts.push(local, payload);
    centralParts.push(central);
    offset += local.length + payload.length;
  }

  let cdSize = 0;
  for (const c of centralParts) cdSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.oasis.opendocument.spreadsheet'
  });
}

/**
 * Exports a 2D array of rows into an OpenDocument Spreadsheet (.ods) Blob.
 * @param {Array<Array<string>>} rows
 * @returns {Blob}
 */
export function buildOdsBlob(rows) {
  const xmlRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => `<table:table-cell office:value-type="string"><text:p>${escapeXml(cell)}</text:p></table:table-cell>`)
        .join('');
      return `<table:table-row>${cells}</table:table-row>`;
    })
    .join('');

  const contentXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" ' +
    'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" ' +
    'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">' +
    '<office:body><office:spreadsheet><table:table table:name="Planilha1">' +
    xmlRows +
    '</table:table></office:spreadsheet></office:body></office:document-content>';

  const manifestXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">' +
    '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/>' +
    '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>' +
    '</manifest:manifest>';

  return buildStoredZip([
    { name: 'mimetype', data: 'application/vnd.oasis.opendocument.spreadsheet' },
    { name: 'META-INF/manifest.xml', data: manifestXml },
    { name: 'content.xml', data: contentXml }
  ]);
}
