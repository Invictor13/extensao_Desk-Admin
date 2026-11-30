import { getPdfLib, openPdfJsDocument, PdfFidelityError } from './pdf-engine.js';

const PAGE_SCALE = 1.5; // 108 dpi at the original page size.
const MAX_PAGE_SIDE = 1440;
const JPEG_PROFILES = [
  { scale: 1, quality: 0.48 },
  { scale: 2 / 3, quality: 0.36 },
  { scale: 0.55, quality: 0.30 }
];

async function encodePage(canvas, reducedCanvas, pageBudget, signal) {
  let smallest;
  for (const profile of JPEG_PROFILES) {
    signal?.throwIfAborted();
    let imageCanvas = canvas;
    if (profile.scale < 1) {
      reducedCanvas.width = Math.max(1, Math.round(canvas.width * profile.scale));
      reducedCanvas.height = Math.max(1, Math.round(canvas.height * profile.scale));
      const ctx = reducedCanvas.getContext('2d', { alpha: false });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, reducedCanvas.width, reducedCanvas.height);
      imageCanvas = reducedCanvas;
    }
    const candidate = await imageCanvas.convertToBlob({ type: 'image/jpeg', quality: profile.quality });
    if (candidate.type !== 'image/jpeg') throw new Error('O navegador não conseguiu gerar a imagem da página.');
    if (!smallest || candidate.size < smallest.size) smallest = candidate;
    if (smallest.size <= pageBudget) break;
  }
  return smallest;
}

export async function exportRasterizedPdf(sources, pagePlan, options = {}) {
  const { allowFidelityLimitations, signal, onProgress } = options;
  if (!allowFidelityLimitations) {
    throw new PdfFidelityError('Confirme a conversão das páginas em imagens.');
  }
  if (!pagePlan.length) throw new Error('Mantenha pelo menos uma página para exportar.');
  signal?.throwIfAborted();

  const { PDFDocument } = await getPdfLib();
  const output = await PDFDocument.create();
  const tasks = new Map();
  const canvas = new OffscreenCanvas(1, 1);
  const reducedCanvas = new OffscreenCanvas(1, 1);
  const sourceIds = new Set(pagePlan.map(item => item.docId ?? 'main'));
  const originalSize = [...sourceIds].reduce((size, id) => size + (sources.get(id)?.originalBytes.byteLength ?? 0), 0);
  const pageBudget = (originalSize / pagePlan.length) * 0.75;
  try {
    for (const [index, item] of pagePlan.entries()) {
      signal?.throwIfAborted();
      const sourceId = item.docId ?? 'main';
      const source = sources.get(sourceId);
      if (!source) throw new Error('Documento de origem da página não encontrado.');
      if (!tasks.has(sourceId)) {
        tasks.set(sourceId, await openPdfJsDocument(source.originalBytes, {
          stopAtErrors: true, useSystemFonts: true
        }));
      }
      signal?.throwIfAborted();
      const page = await tasks.get(sourceId).pdfDoc.getPage(item.originalIndex + 1);
      const rotation = ((page.rotate + (item.rotationDelta || 0)) % 360 + 360) % 360;
      const size = page.getViewport({ scale: 1, rotation });
      const scale = Math.min(PAGE_SCALE, MAX_PAGE_SIDE / Math.max(size.width, size.height));
      const viewport = page.getViewport({ scale, rotation });
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      const cancel = () => render.cancel();
      const render = page.render({ canvas, canvasContext: ctx, viewport, background: '#fff' });
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        await render.promise;
        signal?.throwIfAborted();
        // PDF.js may resolve an image to null when its decoder fails asynchronously.
        for (const [, resource] of page.objs) {
          if (resource === null) throw new Error(`Uma imagem da página ${item.originalIndex + 1} não pôde ser renderizada.`);
        }
        for (const [, resource] of page.commonObjs) {
          if (resource === null) throw new Error(`Uma imagem compartilhada pela página ${item.originalIndex + 1} não pôde ser renderizada.`);
        }
        const jpeg = await encodePage(canvas, reducedCanvas, pageBudget, signal);
        signal?.throwIfAborted();
        const image = await output.embedJpg(await jpeg.arrayBuffer());
        await image.embed();
        output.addPage([size.width, size.height]).drawImage(image, {
          x: 0, y: 0, width: size.width, height: size.height
        });
      } finally {
        signal?.removeEventListener('abort', cancel);
        page.cleanup();
        canvas.width = canvas.height = 1;
        reducedCanvas.width = reducedCanvas.height = 1;
      }
      onProgress?.({
        percent: Math.round(5 + 85 * (index + 1) / pagePlan.length),
        message: `Convertendo página ${index + 1} de ${pagePlan.length} em imagem...`
      });
    }
    signal?.throwIfAborted();
    const bytes = await output.save();
    signal?.throwIfAborted();
    onProgress?.({ percent: 100, message: 'Exportação concluída.' });
    return {
      bytes, originalSize, outputSize: bytes.byteLength,
      mode: 'raster', pageCount: pagePlan.length, wasReduced: bytes.byteLength < originalSize
    };
  } finally {
    canvas.width = canvas.height = 1;
    reducedCanvas.width = reducedCanvas.height = 1;
    await Promise.allSettled([...tasks.values()].map(({ loadingTask }) => loadingTask.destroy()));
  }
}
