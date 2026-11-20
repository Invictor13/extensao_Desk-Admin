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
import { formatBytes } from '../../utils/formatters.js';

export const COMPRESSION_PRESETS = {
  max: {
    id: 'max',
    name: 'Máxima',
    label: 'Máxima',
    rasterize: true,
    targetDpi: 90,
    jpegQuality: 0.45,
    ratioEstimate: 0.25,
    targetBytesPerPage: 25 * 1024,
    hint: 'Redução extrema para portais e e-mails com limite rígido.'
  },
  high: {
    id: 'high',
    name: 'Alta',
    label: 'Alta',
    rasterize: true,
    targetDpi: 110,
    jpegQuality: 0.60,
    ratioEstimate: 0.40,
    targetBytesPerPage: 45 * 1024,
    hint: 'Alta redução mantendo boa legibilidade para anexos.'
  },
  medium: {
    id: 'medium',
    name: 'Média',
    label: 'Média',
    rasterize: true,
    targetDpi: 130,
    jpegQuality: 0.70,
    ratioEstimate: 0.60,
    targetBytesPerPage: 70 * 1024,
    hint: 'Equilíbrio ideal entre nitidez e tamanho de arquivo.'
  },
  low: {
    id: 'low',
    name: 'Baixa',
    label: 'Baixa',
    rasterize: false,
    useObjectStreams: true,
    ratioEstimate: 0.85,
    hint: 'Otimização estrutural leve. Preserva textos e gráficos pesquisáveis.'
  },
  none: {
    id: 'none',
    name: 'Sem Compactação',
    label: 'Sem Compactação',
    rasterize: false,
    useObjectStreams: false,
    ratioEstimate: 1.0,
    hint: 'Preserva bytes originais, apenas reorganizando páginas.'
  }
};

/**
 * Calcula a estimativa real de tamanho com base no tamanho do documento importado
 * @param {number} originalBytes Total de bytes do documento
 * @param {number} activePages Quantidade de páginas selecionadas
 * @param {number} totalOriginalPages Quantidade de páginas originais
 * @param {string} presetId ID do preset (max, high, medium, low, none)
 * @returns {{ estimatedBytes: number, reductionPercent: number, formattedEstimate: string, formattedOriginal: string }}
 */
export function estimateOutputSize(originalBytes, activePages, totalOriginalPages, presetId) {
  const preset = COMPRESSION_PRESETS[presetId] || COMPRESSION_PRESETS.medium;
  const pageRatio = totalOriginalPages > 0 ? activePages / totalOriginalPages : 1;
  const baseSize = originalBytes * pageRatio;

  if (presetId === 'none') {
    const est = Math.round(baseSize);
    return {
      estimatedBytes: est,
      reductionPercent: 0,
      formattedOriginal: formatBytes(originalBytes),
      formattedEstimate: formatBytes(est)
    };
  }

  const avgBytesPerPage = totalOriginalPages > 0 ? originalBytes / totalOriginalPages : originalBytes;
  const isAlreadyUltraLight = avgBytesPerPage < 120 * 1024; // Arquivo leve/vetorial

  let estimated;
  if (preset.rasterize && preset.targetBytesPerPage) {
    const rasterBase = activePages * preset.targetBytesPerPage;
    if (isAlreadyUltraLight && avgBytesPerPage <= preset.targetBytesPerPage * 1.3) {
      // Se o documento original já é leve e próximo ao raster, rasterizar não reduzirá
      estimated = Math.min(Math.round(baseSize), Math.max(Math.round(baseSize * 0.95), rasterBase));
    } else {
      const proportional = baseSize * preset.ratioEstimate;
      estimated = Math.round(Math.min(rasterBase, proportional * 1.15));
    }
  } else {
    estimated = Math.round(baseSize * (preset.ratioEstimate || 0.85));
  }

  // Garante limite realista e nunca promete redução impossível
  estimated = Math.max(2048, Math.min(Math.round(baseSize * 0.98), estimated));
  const saved = originalBytes - estimated;
  const reductionPercent =
    originalBytes > 0 ? Math.max(0, Math.round((saved / originalBytes) * 100)) : 0;

  return {
    estimatedBytes: estimated,
    reductionPercent,
    formattedOriginal: formatBytes(originalBytes),
    formattedEstimate: formatBytes(estimated)
  };
}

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

  // Modo 'none', 'low' ou 'standard': utiliza exportação estrutural vetorial (pdf-lib)
  if (mode === 'none' || mode === 'low' || mode === 'standard') {
    const useStreams = mode === 'low' || mode === 'standard';
    if (typeof onProgress === 'function') {
      onProgress({
        current: 1,
        total: 2,
        percent: 45,
        message: useStreams
          ? 'Otimizando estrutura interna e fluxos de objetos...'
          : 'Reestruturando páginas selecionadas...'
      });
    }

    await yieldToEventLoop();
    checkAborted();

    const structuralResult = await exportStructuralPdf(originalBytes, pagePlan, {
      useObjectStreams: useStreams,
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

  // Modos de Rasterização / Presets (max, high, medium)
  const isRasterMode = ['max', 'high', 'medium'].includes(mode);
  if (!isRasterMode) {
    throw new Error(`Modo de compactação desconhecido: ${mode}`);
  }

  const currentPreset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.medium;
  const effectiveDpi = options.targetDpi || currentPreset.targetDpi || 144;
  const effectiveQuality = options.jpegQuality || currentPreset.jpegQuality || 0.75;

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
      let outputSize = outUint8.byteLength;
      let finalBytes = outUint8;
      let noBloatGuarded = false;

      // GUARDA DE NÃO-INFLAÇÃO (NO-BLOAT GUARANTEE):
      // Se a rasterização gerou um arquivo maior ou igual ao original (típico de PDFs vetoriais/digitais):
      if (outputSize >= originalSize) {
        if (typeof onProgress === 'function') {
          onProgress({
            current: totalPages,
            total: totalPages,
            percent: 92,
            message: 'Aplicando guarda de não-inflação e otimização estrutural...'
          });
        }

        try {
          const structuralResult = await exportStructuralPdf(originalBytes, pagePlan, {
            useObjectStreams: true,
            allowFidelityLimitations: true,
            fidelityReport: report
          });

          // Se a otimização estrutural for mais leve que a rasterização, adota ela
          if (structuralResult.bytes.byteLength < outputSize) {
            finalBytes = structuralResult.bytes;
            outputSize = structuralResult.bytes.byteLength;
            noBloatGuarded = true;
          }
        } catch (_) {
          // Mantém fallback seguro
        }
      }

      checkAborted();
      // O original só é uma alternativa válida quando o plano não altera páginas.
      const keepsOriginalPages = pagePlan.length === report.pageCount &&
        pagePlan.every((item, index) => item.originalIndex === index && !(item.rotationDelta % 360));
      if (keepsOriginalPages && outputSize >= originalSize) {
        finalBytes = originalBytes;
        outputSize = originalSize;
        noBloatGuarded = true;
      }

      const diffBytes = originalSize - outputSize;
      const reductionPercent =
        originalSize > 0 ? Number(((diffBytes / originalSize) * 100).toFixed(1)) : 0;

      if (typeof onProgress === 'function') {
        onProgress({
          current: totalPages,
          total: totalPages,
          percent: 100,
          message: noBloatGuarded
            ? 'Processamento concluído com guarda de não-inflação ativa.'
            : 'Compactação concluída com sucesso.'
        });
      }

      return {
        bytes: finalBytes,
        originalSize,
        outputSize,
        savedBytes: Math.max(0, diffBytes),
        reductionPercent: Math.max(0, reductionPercent),
        wasReduced: outputSize < originalSize,
        noBloatGuarded,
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

