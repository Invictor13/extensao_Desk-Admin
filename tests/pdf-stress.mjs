import assert from 'node:assert/strict';
import { getPdfLib, inspectPdfFidelity } from '../src/services/pdf/pdf-engine.js';
import { processAndExportPdf } from '../src/services/pdf/pdf-compressor.js';

const { PDFDocument, PDFName } = await getPdfLib();
const results = [];
for (const count of [100, 500, 1000]) {
  const document = await PDFDocument.create();
  for (let index = 0; index < count; index++) {
    document.addPage().drawText('Documento sintetico ' + (index + 1));
  }
  const input = await document.save({ useObjectStreams: false });
  const fidelityReport = await inspectPdfFidelity(input);
  const plan = Array.from({ length: count }, (_, originalIndex) => ({ originalIndex }));
  const times = [];
  let outputBytes;
  for (let run = 0; run < 3; run++) {
    const start = performance.now();
    const result = await processAndExportPdf(input, plan, {
      mode: 'low',
      fidelityReport,
      allowFidelityLimitations: true
    });
    times.push(performance.now() - start);
    const exported = await PDFDocument.load(result.bytes);
    assert.equal(exported.getPageCount(), count);
    assert.equal(result.outputSize, result.bytes.byteLength);
    outputBytes = result.bytes.byteLength;
  }
  times.sort((a, b) => a - b);
  results.push({
    pages: count,
    inputBytes: input.byteLength,
    outputBytes,
    reductionPercent: Number((100 * (1 - outputBytes / input.byteLength)).toFixed(2)),
    medianMs: Math.round(times[1])
  });
}
console.table(results);

const document = await PDFDocument.create();
const page = document.addPage();
const resource = document.context.register(document.context.flateStream(new Uint8Array(1024).fill(1)));
const orphan = document.context.register(document.context.stream(new Uint8Array(8192).fill(2)));
page.node.set(PDFName.of('DeskTestResource'), resource);
const input = await document.save();
const result = await processAndExportPdf(input, [{ originalIndex: 0 }], { mode: 'medium' });
const exported = await PDFDocument.load(result.bytes);
const retainedRef = exported.getPage(0).node.get(PDFName.of('DeskTestResource'));
assert.ok(exported.context.lookup(retainedRef), 'O recurso referenciado continua acessível');
assert.equal(exported.context.lookup(orphan), undefined, 'O objeto sem referência foi removido');
assert.ok(result.outputSize < result.originalSize);
