/**
 * Desk-Admin - PDF Compressor Service (CODIUM, VISIO & LEX)
 * Implementa presets calibrados para as necessidades de mercado e conformidade formal:
 *  1. Modo Padrão / Máxima Qualidade (standard): Otimização estrutural via Object Streams (preserva texto selecionável e vetores).
 *  2. Presets de Portais Oficiais (ecac, pje, whatsapp, high): Reconstrução por rasterização controlada em Canvas com DPI e qualidade JPEG balanceadas.
 *  3. Modo Apenas Reestruturar (none): Preserva bytes originais sem alteração de streams.
 *
 * Nunca promete redução percentual garantida e preserva sempre o documento original.
 */

import {
  getPdfLib,
  openPdfJsDocument,
  inspectPdfFidelity,
  evaluateExportFidelityGate,
  exportStructuralPdf,
  PdfFidelityError
} from './pdf-engine.js';
import { releaseCanvasMemory } from '../../utils/file-handlers.js';

export const COMPRESSION_PRESETS = {
  standard: {
    rasterize: false,
    useObjectStreams: true,
    label: '💎 Máxima Qualidade (Estrutural / Vetorial)',
    hint: 'Preserva texto pesquisável e gráficos vetoriais intactos via Object Streams.'
  },
  ecac: {
    rasterize: true,
    targetDpi: 144,
    jpegQuality: 0.72,
    label: '🏛️ e-CAC & SEI (Meta < 5 MB / 10 MB)',
    hint: 'Calibrado para sistemas federais e estaduais (Receita Federal, SEI, compras públicas).'
  },
  pje: {
    rasterize: true,
    targetDpi: 120,
    jpegQuality: 0.65,
    label: '⚖️ PJe & Tribunais (Meta < 3 MB)',
    hint: 'Calibrado para peticionamento eletrônico em tribunais (PJe, ESAJ, Projudi, TRTs, STJ).'
  },
  whatsapp: {
    rasterize: true,
    targetDpi: 100,
    jpegQuality: 0.55,
    label: '💬 WhatsApp & E-mail (Meta < 2 MB)',
    hint: 'Ultra compacto para envio rápido em mensagens corporativas e e-mails com anexos leves.'
  },
  high: {
    rasterize: true,
    targetDpi: 144,
    jpegQuality: 0.72,
    label: '⚡ Alta Compactação Geral (Raster 144 DPI)',
    hint: 'Rasterização de páginas a 144 DPI com compressão JPEG padrão.'
  },
  none: {
    rasterize: false,
    useObjectStreams: false,
    label: 'Apenas Reestruturar (Sem Compactar)',
    hint: 'Preserva bytes originais o máximo possível, aplicando apenas reorganização estrutural.'
  }
};

/**
 * Cede controle ao loop de eventos da thread principal para manter a UI responsiva
 */
function yieldToEventLoop() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Converte um HTMLCanvasElement em Uint8Array JPEG
 * @param {HTMLCanvasElement} canvas
 * @param {number} quality Qualidade entre 0.1 e 0.95
 * @returns {Promise<Uint8Array>}
 */
function canvasToJpegBytes(canvas, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            reject(new Error('Falha ao codificar página rasterizada em JPEG.'));
            return;
          }
          try {
            const arrayBuffer = await blob.arrayBuffer();
            resolve(new Uint8Array(arrayBuffer));
          } catch (err) {
            reject(err);
          }
        },
        'image/jpeg',
        quality
      );
      return;
    }

    // Fallback via toDataURL
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const base64 = dataUrl.split(',')[1] || '';
      const binaryStr = atob(base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      resolve(bytes);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Executa a exportação/compactação do PDF conforme o modo selecionado e plano de páginas.
 *
 * @param {Uint8Array} originalBytes Bytes originais do PDF (imutáveis)
 * @param {Array<{ originalIndex: number, rotationDelta?: number }>} pagePlan Plano de páginas ativas
 * @param {Object} [options]
 * @param {'none'|'standard'|'high'} [options.mode='standard'] Modo de compactação
 * @param {boolean} [options.allowFidelityLimitations=false] Confirmação explícita do usuário sobre limitações
 * @param {Object} [options.fidelityReport] Relatório de fidelidade pré-inspecionado
 * @param {AbortSignal} [options.signal] Sinal de cancelamento de operação
 * @param {Function} [options.onProgress] Callback ({ current, total, percent, message })
 * @param {number} [options.targetDpi=144] DPI alvo para Alta Compactação (padrão 144 DPI = 2x sobre 72pt)
 * @param {number} [options.jpegQuality=0.72] Qualidade JPEG na Alta Compactação
 * @param {Function} [options.canvasFactory] Fábrica opcional de canvas (para testes automatizados)
 * @returns {Promise<{
 *   bytes: Uint8Array,
 *   originalSize: number,
 *   outputSize: number,
 *   savedBytes: number,
 *   reductionPercent: number,
 *   wasReduced: boolean,
 *   mode: string,
 *   pageCount: number
 * }>}
 */
export async function processAndExportPdf(originalBytes, pagePlan, options = {}) {
  const {
    mode = 'standard',
    allowFidelityLimitations = false,
    fidelityReport = null,
    signal = null,
    onProgress = null,
    targetDpi = 144,
    jpegQuality = 0.72,
    canvasFactory = null
  } = options;

  const checkAborted = () => {
    if (signal && signal.aborted) {
      const abortErr = new Error('Operação cancelada pelo usuário.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
  };

  checkAborted();

  const originalSize = originalBytes.byteLength;
  const report = fidelityReport || (await inspectPdfFidelity(originalBytes));

  // Verifica o Gate Bloqueante de Fidelidade para o modo solicitado
  const gate = evaluateExportFidelityGate(report, mode, pagePlan);
  if (gate.requiresConfirmation && !allowFidelityLimitations) {
    throw new PdfFidelityError(
      'Confirmação explícita necessária devido às características de fidelidade do documento.',
      gate.reasons,
      'FIDELITY_CONFIRMATION_REQUIRED'
    );
  }

  // Modo 'none' ou 'standard': utiliza exportação estrutural (pdf-lib)
  if (mode === 'none' || mode === 'standard') {
    if (typeof onProgress === 'function') {
      onProgress({
        current: 1,
        total: 2,
        percent: 45,
        message:
          mode === 'standard'
            ? 'Otimizando estrutura interna e fluxos de objetos...'
            : 'Reestruturando páginas selecionadas...'
      });
    }

    await yieldToEventLoop();
    checkAborted();

    const structuralResult = await exportStructuralPdf(originalBytes, pagePlan, {
      useObjectStreams: mode === 'standard',
      allowFidelityLimitations: true,
      fidelityReport: report
    });

    checkAborted();

    const outputSize = structuralResult.bytes.byteLength;
    const savedBytes = originalSize - outputSize;
    const reductionPercent =
      originalSize > 0 ? Number(((savedBytes / originalSize) * 100).toFixed(1)) : 0;

    if (typeof onProgress === 'function') {
      onProgress({
        current: 2,
        total: 2,
        percent: 100,
        message: 'Processamento estrutural concluído.'
      });
    }

    return {
      bytes: structuralResult.bytes,
      originalSize,
      outputSize,
      savedBytes,
      reductionPercent,
      wasReduced: outputSize < originalSize,
      mode,
      pageCount: structuralResult.pageCount
    };
  }

    // Modos de Rasterização / Presets de Portais e Mensageiros (high, ecac, pje, whatsapp)
    const isRasterMode = ['high', 'ecac', 'pje', 'whatsapp'].includes(mode);
    if (!isRasterMode) {
      throw new Error(`Modo de compactação desconhecido: ${mode}`);
    }

    const currentPreset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.high;
    const effectiveDpi = options.targetDpi || currentPreset.targetDpi || 144;
    const effectiveQuality = options.jpegQuality || currentPreset.jpegQuality || 0.72;

    const PDFLib = await getPdfLib();
    const { PDFDocument } = PDFLib;

    const { pdfDoc: pdfJsDoc } = await openPdfJsDocument(originalBytes);
    let activeRenderTask = null;

    const onAbortListener = () => {
      if (activeRenderTask && typeof activeRenderTask.cancel === 'function') {
        try {
          activeRenderTask.cancel();
        } catch (_) { }
      }
    };

    if (signal) {
      signal.addEventListener('abort', onAbortListener, { once: true });
    }

    try {
      const outPdfDoc = await PDFDocument.create();
      const totalPages = pagePlan.length;
      const baseScale = Math.max(1.0, Math.min(3.0, effectiveDpi / 72));
      const MAX_CANVAS_DIMENSION = 2200; // Proteção de memória gráfica para páginas gigantes (ex.: A0/A1)

      for (let i = 0; i < totalPages; i++) {
        checkAborted();

        const item = pagePlan[i];
        const pageNum = item.originalIndex + 1;
        const rotationDelta = (((item.rotationDelta || 0) % 360) + 360) % 360;

        if (typeof onProgress === 'function') {
          const percent = Math.round(((i + 0.2) / totalPages) * 100);
          onProgress({
            current: i + 1,
            total: totalPages,
            percent,
          message: `Otimizando página ${i + 1} de ${totalPages} (${currentPreset.label})...`
          });
        }

        const pdfJsPage = await pdfJsDoc.getPage(pageNum);
        const intrinsicRotation = pdfJsPage.rotate || 0;
        const totalRotation = (((intrinsicRotation + rotationDelta) % 360) + 360) % 360;

        // Viewport na escala 1.0 (72 DPI) preserva as dimensões exatas em pontos PDF (pt) da página já rotacionada
        const ptViewport = pdfJsPage.getViewport({
          scale: 1.0,
          rotation: totalRotation
        });

        const pageWidthPt = Number(ptViewport.width.toFixed(2));
        const pageHeightPt = Number(ptViewport.height.toFixed(2));

        // Calcula escala efetiva respeitando o teto de memória gráfica sem distorcer o aspect ratio
        const maxSideAtScale = Math.max(pageWidthPt * baseScale, pageHeightPt * baseScale);
        const effectiveScale =
          maxSideAtScale > MAX_CANVAS_DIMENSION
            ? MAX_CANVAS_DIMENSION / Math.max(pageWidthPt, pageHeightPt)
            : baseScale;

        const renderViewport = pdfJsPage.getViewport({
          scale: effectiveScale,
          rotation: totalRotation
        });

        const canvas =
          typeof canvasFactory === 'function'
            ? canvasFactory(Math.ceil(renderViewport.width), Math.ceil(renderViewport.height))
            : document.createElement('canvas');

        canvas.width = Math.max(1, Math.ceil(renderViewport.width));
        canvas.height = Math.max(1, Math.ceil(renderViewport.height));

        const ctx = canvas.getContext('2d', { alpha: false });
        // Fundo branco explícito pois JPEG não possui canal de transparência
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        try {
          activeRenderTask = pdfJsPage.render({
            canvasContext: ctx,
            viewport: renderViewport
          });
          await activeRenderTask.promise;
          activeRenderTask = null;

          checkAborted();

          const jpegBytes = await canvasToJpegBytes(canvas, effectiveQuality);
          const embeddedJpeg = await outPdfDoc.embedJpg(jpegBytes);

          // Cria página com as dimensões em pontos exatas da página individual (suporta tamanhos mistos A4/A3/Carta)
          const newPage = outPdfDoc.addPage([pageWidthPt, pageHeightPt]);
          newPage.drawImage(embeddedJpeg, {
            x: 0,
            y: 0,
            width: pageWidthPt,
            height: pageHeightPt
          });
        } finally {
          activeRenderTask = null;
          releaseCanvasMemory(canvas);
          try {
            pdfJsPage.cleanup();
          } catch (_) { }
        }

        await yieldToEventLoop();
      }

      checkAborted();

      const savedBytes = await outPdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false
      });

      const outUint8 = new Uint8Array(savedBytes);
      const outputSize = outUint8.byteLength;
      const diffBytes = originalSize - outputSize;
      const reductionPercent =
        originalSize > 0 ? Number(((diffBytes / originalSize) * 100).toFixed(1)) : 0;

      if (typeof onProgress === 'function') {
        onProgress({
          current: totalPages,
          total: totalPages,
          percent: 100,
        message: 'Compactação concluída com sucesso.'
        });
      }

      return {
        bytes: outUint8,
        originalSize,
        outputSize,
        savedBytes: diffBytes,
        reductionPercent,
        wasReduced: outputSize < originalSize,
        mode,
        pageCount: outPdfDoc.getPageCount()
      };
    } finally {
      if (signal) {
        signal.removeEventListener('abort', onAbortListener);
      }
      try {
        await pdfJsDoc.cleanup();
      } catch (_) { }
      try {
        await pdfJsDoc.destroy();
      } catch (_) { }
    }
  }

