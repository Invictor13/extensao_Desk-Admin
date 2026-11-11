/**
 * Desk-Admin - PDF Engine Service (CODIUM & LEX)
 * Motor de inspeção de fidelidade, validação de criptografia e manipulação estrutural 100% local.
 *
 * Princípios Pétreos (PR02 Rev. 3):
 * 1. O arquivo original nunca é alterado (opera sempre sobre cópias isoladas de bytes).
 * 2. Hardening estrito do PDF.js: isEvalSupported: false, enableXfa: false, disableAutoFetch: true, disableStream: true.
 * 3. Detecção de criptografia por exceção (PasswordException e EncryptedPDFError), sem ignoreEncryption.
 * 4. Nenhuma degradação silenciosa de formulários, anotações ou assinaturas digitais.
 */

import * as pdfjsLib from '../../vendor/pdfjs/pdf.min.mjs';
import { cloneBytes } from '../../utils/file-handlers.js';

// Configura o caminho local do Worker do PDF.js (mesma versão exata 6.5.438)
function configurePdfJsWorker() {
  if (!pdfjsLib || !pdfjsLib.GlobalWorkerOptions) return;
  if (pdfjsLib.GlobalWorkerOptions.workerSrc) return;

  if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('src/vendor/pdfjs/pdf.worker.min.mjs');
  } else {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  }
}

configurePdfJsWorker();

/**
 * Obtém a instância da biblioteca pdf-lib carregada localmente
 */
let cachedPdfLib = null;
export async function getPdfLib() {
  if (cachedPdfLib) return cachedPdfLib;
  if (typeof globalThis !== 'undefined' && globalThis.PDFLib) {
    cachedPdfLib = globalThis.PDFLib;
    return cachedPdfLib;
  }
  const mod = await import('../../vendor/pdflib/pdf-lib.esm.min.js');
  cachedPdfLib = mod.default || mod;
  return cachedPdfLib;
}

/**
 * Exceções tipadas de Segurança e Fidelidade Documental
 */
export class PdfSecurityError extends Error {
  constructor(message, code = 'ENCRYPTED_PDF', cause = null) {
    super(message);
    this.name = 'PdfSecurityError';
    this.code = code;
    this.cause = cause;
  }
}

export class PdfCorruptedError extends Error {
  constructor(message, cause = null) {
    super(message);
    this.name = 'PdfCorruptedError';
    this.code = 'CORRUPTED_PDF';
    this.cause = cause;
  }
}

export class PdfFidelityError extends Error {
  constructor(message, limitations = [], code = 'FIDELITY_LIMITATION') {
    super(message);
    this.name = 'PdfFidelityError';
    this.code = code;
    this.limitations = limitations;
  }
}

/**
 * Retorna os parâmetros normativos de hardening para getDocument() do PDF.js (Rev. 3)
 * @param {Uint8Array|ArrayBuffer} bytes
 * @param {Object} [extraOptions]
 */
export function buildHardenedPdfJsParams(bytes, extraOptions = {}) {
  configurePdfJsWorker();
  return {
    data: cloneBytes(bytes),
    isEvalSupported: false,       // Impede avaliação dinâmica de código/fontes
    enableXfa: false,             // Desabilita processamento de formulários XFA
    disableAutoFetch: true,       // Desabilita pré-busca (requer disableStream: true)
    disableStream: true,          // Opera estritamente sobre o buffer local fornecido
    disableFontFace: false,
    useSystemFonts: false,
    ...extraOptions
  };
}

/**
 * Abre um documento no PDF.js com hardening e tratamento explícito de PasswordException
 * @param {Uint8Array|ArrayBuffer} bytes
 * @param {Object} [extraOptions]
 * @returns {Promise<{ pdfDoc: Object, loadingTask: Object }>}
 */
export async function openPdfJsDocument(bytes, extraOptions = {}) {
  const params = buildHardenedPdfJsParams(bytes, extraOptions);
  const loadingTask = pdfjsLib.getDocument(params);

  try {
    const pdfDoc = await loadingTask.promise;
    return { pdfDoc, loadingTask };
  } catch (err) {
    try {
      await loadingTask.destroy();
    } catch (_) { }

    if (
      err?.name === 'PasswordException' ||
      /password|encrypt|decrypt|crypt/i.test(String(err?.message || ''))
    ) {
      throw new PdfSecurityError(
        'Documento PDF protegido por senha ou criptografia. Desbloqueie o arquivo antes de processá-lo na bancada. O arquivo original foi preservado.',
        'ENCRYPTED_PDF',
        err
      );
    }

    throw new PdfCorruptedError(
      'Não foi possível ler a estrutura deste arquivo PDF. O arquivo pode estar corrompido ou em formato incompatível.',
      err
    );
  }
}

/**
 * Abre um documento na pdf-lib com detecção estrita de EncryptedPDFError (sem ignoreEncryption)
 * @param {Uint8Array|ArrayBuffer} bytes
 * @returns {Promise<Object>} Instância PDFDocument da pdf-lib
 */
export async function openPdfLibDocument(bytes) {
  const PDFLib = await getPdfLib();
  const { PDFDocument, EncryptedPDFError } = PDFLib;

  try {
    // Nunca usar ignoreEncryption: true (não descriptografa e degrada silenciosamente)
    const pdfDoc = await PDFDocument.load(cloneBytes(bytes), {
      updateMetadata: false,
      throwOnInvalidObject: false
    });
    return pdfDoc;
  } catch (err) {
    const isEncrypted =
      (EncryptedPDFError && err instanceof EncryptedPDFError) ||
      err?.name === 'EncryptedPDFError' ||
      /encrypted/i.test(String(err?.message || ''));

    if (isEncrypted) {
      throw new PdfSecurityError(
        'Documento PDF criptografado detectado (EncryptedPDFError). A edição foi bloqueada para evitar corrupção documental. O arquivo original foi preservado.',
        'ENCRYPTED_PDF',
        err
      );
    }

    throw new PdfCorruptedError(
      'Estrutura interna do PDF incompatível ou corrompida para manipulação estrutural.',
      err
    );
  }
}

/**
 * Inspeciona as características internas de fidelidade de um documento PDF
 * (Assinaturas digitais, AcroForms, XFA, Anotações, Fontes Incorporadas, Dimensões Mistas)
 * @param {Uint8Array} bytes
 * @param {Object} [existingPdfLibDoc]
 * @returns {Promise<Object>} Relatório de capacidades e avisos do documento
 */
export async function inspectPdfFidelity(bytes, existingPdfLibDoc = null) {
  const PDFLib = await getPdfLib();
  const { PDFName, PDFDict, PDFArray } = PDFLib;
  const pdfDoc = existingPdfLibDoc || (await openPdfLibDocument(bytes));

  const pages = pdfDoc.getPages();
  const pageCount = pages.length;

  const pagesMeta = [];
  let hasMixedDimensions = false;
  let hasMixedOrientations = false;
  let firstWidth = null;
  let firstHeight = null;
  let firstOrientation = null;

  let annotationsCount = 0;
  let nonWidgetAnnotationsCount = 0;
  let complexAnnotationsCount = 0;
  const annotationSubtypes = new Set();

  let hasEmbeddedFonts = false;
  let hasSignatures = false;
  let hasAcroForm = false;
  let hasXfa = false;
  let formFieldsCount = 0;
  let hasInteractiveScripts = false;

  // 1. Inspeção de Catálogo, AcroForm, XFA, Scripts e Assinaturas
  const catalog = pdfDoc.catalog;
  if (catalog) {
    const acroFormObj = catalog.lookup(PDFName.of('AcroForm'));
    if (acroFormObj && acroFormObj instanceof PDFDict) {
      hasAcroForm = true;
      if (acroFormObj.has(PDFName.of('XFA'))) {
        hasXfa = true;
      }
      const sigFlags = acroFormObj.lookup(PDFName.of('SigFlags'));
      if (sigFlags && typeof sigFlags.asNumber === 'function' && sigFlags.asNumber() > 0) {
        hasSignatures = true;
      }
      const fieldsArr = acroFormObj.lookup(PDFName.of('Fields'));
      if (fieldsArr && fieldsArr instanceof PDFArray) {
        formFieldsCount = fieldsArr.size();
        for (let i = 0; i < fieldsArr.size(); i++) {
          const fieldDict = fieldsArr.lookup(i);
          if (fieldDict && fieldDict instanceof PDFDict) {
            const ft = fieldDict.lookup(PDFName.of('FT'));
            if (ft && ft.toString() === '/Sig') {
              hasSignatures = true;
            }
            if (fieldDict.has(PDFName.of('AA')) || fieldDict.has(PDFName.of('JS'))) {
              hasInteractiveScripts = true;
            }
          }
        }
      }
    }

    if (catalog.has(PDFName.of('AA')) || catalog.has(PDFName.of('OpenAction'))) {
      const openAction = catalog.lookup(PDFName.of('OpenAction'));
      if (openAction instanceof PDFDict && (openAction.has(PDFName.of('JS')) || openAction.has(PDFName.of('S')))) {
        const sName = openAction.lookup(PDFName.of('S'));
        if (sName && sName.toString() === '/JavaScript') {
          hasInteractiveScripts = true;
        }
      }
    }
  }

  // Varredura rápida nos objetos indiretos para identificar dicionários de assinatura (/Type /Sig ou /ByteRange)
  // e fontes incorporadas (/FontFile, /FontFile2, /FontFile3)
  try {
    const indirectObjects = pdfDoc.context.enumerateIndirectObjects();
    for (const [, obj] of indirectObjects) {
      if (obj instanceof PDFDict) {
        const typeName = obj.lookup(PDFName.of('Type'));
        const ftName = obj.lookup(PDFName.of('FT'));
        if (
          (typeName && typeName.toString() === '/Sig') ||
          (ftName && ftName.toString() === '/Sig') ||
          (obj.has(PDFName.of('ByteRange')) && obj.has(PDFName.of('Contents')))
        ) {
          hasSignatures = true;
        }
        if (
          obj.has(PDFName.of('FontFile')) ||
          obj.has(PDFName.of('FontFile2')) ||
          obj.has(PDFName.of('FontFile3'))
        ) {
          hasEmbeddedFonts = true;
        }
      }
    }
  } catch (_) { }

  // 2. Inspeção página a página: dimensões, orientação, rotação e anotações
  const COMPLEX_ANNOT_SUBTYPES = new Set([
    '/3D',
    '/RichMedia',
    '/Movie',
    '/Sound',
    '/Screen',
    '/FileAttachment',
    '/Watermark',
    '/TrapNet'
  ]);

  for (let i = 0; i < pageCount; i++) {
    const page = pages[i];
    const mediaBox = page.getMediaBox();
    const cropBox = page.getCropBox();
    const rawRotation = page.getRotation().angle || 0;
    const rotation = ((rawRotation % 360) + 360) % 360;

    // Usa CropBox como caixa visível efetiva se definida, senão MediaBox
    const boxWidth = cropBox?.width || mediaBox.width;
    const boxHeight = cropBox?.height || mediaBox.height;

    const isRotatedPerpendicular = rotation === 90 || rotation === 270;
    const effectiveWidth = isRotatedPerpendicular ? boxHeight : boxWidth;
    const effectiveHeight = isRotatedPerpendicular ? boxWidth : boxHeight;
    const orientation = effectiveWidth > effectiveHeight ? 'landscape' : 'portrait';
    const aspectRatio = effectiveHeight > 0 ? effectiveWidth / effectiveHeight : 1 / 1.414;

    if (i === 0) {
      firstWidth = Math.round(effectiveWidth);
      firstHeight = Math.round(effectiveHeight);
      firstOrientation = orientation;
    } else {
      if (
        Math.abs(Math.round(effectiveWidth) - firstWidth) > 2 ||
        Math.abs(Math.round(effectiveHeight) - firstHeight) > 2
      ) {
        hasMixedDimensions = true;
      }
      if (orientation !== firstOrientation) {
        hasMixedOrientations = true;
      }
    }

    // Inspeciona /Annots da página
    try {
      const annotsArray = page.node.Annots();
      if (annotsArray && annotsArray instanceof PDFArray) {
        const count = annotsArray.size();
        for (let a = 0; a < count; a++) {
          annotationsCount++;
          const annotDict = annotsArray.lookup(a);
          if (annotDict instanceof PDFDict) {
            const subtypeObj = annotDict.lookup(PDFName.of('Subtype'));
            const subtype = subtypeObj ? subtypeObj.toString() : '/Unknown';
            annotationSubtypes.add(subtype);

            if (subtype !== '/Widget') {
              nonWidgetAnnotationsCount++;
            } else {
              const ft = annotDict.lookup(PDFName.of('FT'));
              if (ft && ft.toString() === '/Sig') {
                hasSignatures = true;
              }
            }

            if (COMPLEX_ANNOT_SUBTYPES.has(subtype) || annotDict.has(PDFName.of('AA'))) {
              complexAnnotationsCount++;
            }
          }
        }
      }
    } catch (_) { }

    pagesMeta.push({
      originalIndex: i,
      pageNumber: i + 1,
      width: Number(boxWidth.toFixed(2)),
      height: Number(boxHeight.toFixed(2)),
      effectiveWidth: Number(effectiveWidth.toFixed(2)),
      effectiveHeight: Number(effectiveHeight.toFixed(2)),
      mediaBox: {
        x: Number(mediaBox.x.toFixed(2)),
        y: Number(mediaBox.y.toFixed(2)),
        width: Number(mediaBox.width.toFixed(2)),
        height: Number(mediaBox.height.toFixed(2))
      },
      cropBox: {
        x: Number(cropBox.x.toFixed(2)),
        y: Number(cropBox.y.toFixed(2)),
        width: Number(cropBox.width.toFixed(2)),
        height: Number(cropBox.height.toFixed(2))
      },
      rotation,
      orientation,
      aspectRatio: Number(aspectRatio.toFixed(4))
    });
  }

  // 3. Construção de alertas e restrições de fidelidade
  const warnings = [];
  const limitations = [];

  if (hasSignatures) {
    warnings.push({
      id: 'DIGITAL_SIGNATURE',
      severity: 'warning',
      message:
        'Assinatura digital detectada: alterações estruturais, rotação, exclusão de páginas ou compactação podem invalidar ou comprometer a validação das assinaturas digitais existentes. O arquivo original será preservado.'
    });
  }

  if (hasXfa) {
    limitations.push({
      id: 'XFA_FORM',
      blockingByDefault: true,
      message:
        'Formulário dinâmico XFA detectado. A arquitetura local desabilita XFA por segurança e não garante a preservação da camada XFA na exportação.'
    });
  }

  if (hasAcroForm && formFieldsCount > 0) {
    warnings.push({
      id: 'ACROFORM_PRESENT',
      severity: 'info',
      message: `Formulário interativo detectado (${formFieldsCount} campo(s)). Na Alta Compactação (rasterização) ou em reconstruções de página, os campos deixam de ser editáveis.`
    });
    if (hasInteractiveScripts) {
      limitations.push({
        id: 'FORM_SCRIPTS',
        blockingByDefault: true,
        message:
          'O formulário possui scripts de validação/cálculo embutidos que podem não ser preservados após a reestruturação.'
      });
    }
  }

  if (nonWidgetAnnotationsCount > 0) {
    warnings.push({
      id: 'ANNOTATIONS_PRESENT',
      severity: 'info',
      message: `Documento contém ${nonWidgetAnnotationsCount} anotação(ões) (${Array.from(annotationSubtypes).join(', ')}). Preservação garantida apenas no modo estrutural quando suportada; na Alta Compactação, anotações visíveis são convertidas em imagem.`
    });
    if (complexAnnotationsCount > 0) {
      limitations.push({
        id: 'COMPLEX_ANNOTATIONS',
        blockingByDefault: true,
        message:
          'Foram detectadas anotações multimídia/anexos ou ações especiais que não possuem suporte garantido de preservação integral.'
      });
    }
  }

  if (hasMixedDimensions || hasMixedOrientations) {
    warnings.push({
      id: 'MIXED_DIMENSIONS',
      severity: 'info',
      message:
        'Páginas com dimensões ou orientações diferentes detectadas. A bancada preservará individualmente as proporções de cada página.'
    });
  }

  return {
    pageCount,
    pagesMeta,
    hasMixedDimensions,
    hasMixedOrientations,
    hasSignatures,
    hasAcroForm,
    hasXfa,
    formFieldsCount,
    hasInteractiveScripts,
    hasAnnotations: annotationsCount > 0,
    annotationsCount,
    nonWidgetAnnotationsCount,
    complexAnnotationsCount,
    annotationSubtypes: Array.from(annotationSubtypes),
    hasEmbeddedFonts,
    warnings,
    limitations
  };
}

/**
 * Avalia se uma operação solicitada viola garantias de fidelidade documental (Critério Bloqueante Rev. 3)
 * @param {Object} fidelity Relatório retornado por inspectPdfFidelity
 * @param {'none'|'standard'|'high'} compressionMode
 * @param {Array<{ originalIndex: number, rotationDelta: number }>} pagePlan
 * @returns {{ requiresConfirmation: boolean, reasons: string[] }}
 */
export function evaluateExportFidelityGate(fidelity, compressionMode, pagePlan) {
  const reasons = [];

  if (!fidelity) {
    return { requiresConfirmation: false, reasons };
  }

  // 1. Limitações estruturais intrínsecas (XFA, scripts de formulário, anotações complexas)
  for (const lim of fidelity.limitations || []) {
    if (lim.blockingByDefault) {
      reasons.push(lim.message);
    }
  }

    // 2. Modos de Rasterização / Compactação Agressiva: degrada texto selecionável, formulários e anotações interativas
    const isRasterMode = ['high', 'ecac', 'pje', 'whatsapp'].includes(compressionMode);
    if (isRasterMode) {
      reasons.push(
      'O perfil selecionado reconstrói páginas como imagens JPEG otimizadas para atingir o limite de peso: textos deixarão de ser selecionáveis/pesquisáveis.'
      );
      if (fidelity.hasAcroForm && fidelity.formFieldsCount > 0) {
        reasons.push(
          `Os ${fidelity.formFieldsCount} campo(s) de formulário interativo serão achatados em imagem estática e não poderão mais ser preenchidos.`
        );
      }
      if (fidelity.nonWidgetAnnotationsCount > 0) {
        reasons.push(
          `As ${fidelity.nonWidgetAnnotationsCount} anotação(ões) deixarão de ser objetos editáveis independentes.`
        );
      }
    } else {
      // 3. Modo Estrutural: se houver AcroForm e páginas forem excluídas ou reordenadas,
      // alertar sobre possível impacto em referências cruzadas de campos
      const isOrderChanged = pagePlan.some((item, idx) => item.originalIndex !== idx);
      const isPageDeleted = pagePlan.length !== fidelity.pageCount;

      if (fidelity.hasAcroForm && fidelity.formFieldsCount > 0 && (isOrderChanged || isPageDeleted)) {
        reasons.push(
          'O documento possui campos de formulário (AcroForm) e sofreu exclusão ou reordenação de páginas. Campos vinculados às páginas alteradas serão removidos ou reindexados.'
        );
      }
    }

    return {
      requiresConfirmation: reasons.length > 0,
      reasons
    };
  }

  /**
   * Executa a manipulação estrutural de páginas (exclusão, rotação, reordenação) usando pdf-lib.
   * Preserva páginas em suas dimensões originais (MediaBox/CropBox), fontes incorporadas e anotações suportadas.
   *
   * @param {Uint8Array} originalBytes Bytes originais do PDF (imutáveis)
   * @param {Array<{ originalIndex: number, rotationDelta?: number }>} pagePlan Plano de páginas
   * @param {Object} [options]
   * @param {boolean} [options.useObjectStreams=true] Habilita compressão de Object Streams (Modo Padrão)
   * @param {boolean} [options.allowFidelityLimitations=false] Confirmação explícita quando houver limitação detectada
   * @param {Object} [options.fidelityReport] Relatório pré-calculado opcional
   * @returns {Promise<{ bytes: Uint8Array, pageCount: number, fidelityReport: Object }>}
   */
  export async function exportStructuralPdf(originalBytes, pagePlan, options = {}) {
    const {
      useObjectStreams = true,
      allowFidelityLimitations = false,
      fidelityReport = null
    } = options;

    if (!originalBytes || originalBytes.byteLength === 0) {
      throw new PdfCorruptedError('Nenhum dado de PDF fornecido para exportação.');
    }

    if (!Array.isArray(pagePlan) || pagePlan.length === 0) {
      throw new Error('O documento exportado deve conter pelo menos 1 página ativa.');
    }

    const PDFLib = await getPdfLib();
    const { degrees } = PDFLib;

    // Carrega uma instância limpa a partir de cópia dos bytes originais
    const workingDoc = await openPdfLibDocument(originalBytes);
    const report = fidelityReport || (await inspectPdfFidelity(originalBytes, workingDoc));

    // Verifica o Gate Bloqueante de Fidelidade
    const gate = evaluateExportFidelityGate(report, 'standard', pagePlan);
    if (gate.requiresConfirmation && !allowFidelityLimitations) {
      throw new PdfFidelityError(
        'A operação requer confirmação explícita de limitações de fidelidade documental antes de exportar.',
        gate.reasons,
        'FIDELITY_CONFIRMATION_REQUIRED'
      );
    }

    const totalOriginalPages = workingDoc.getPageCount();
    for (const step of pagePlan) {
      if (
        typeof step.originalIndex !== 'number' ||
        step.originalIndex < 0 ||
        step.originalIndex >= totalOriginalPages
      ) {
        throw new Error(`Índice de página inválido no plano de exportação: ${step.originalIndex}`);
      }
    }

    // Verifica se houve apenas rotações/exclusões em ordem monotônica ou se houve reordenação
    const isStrictlyIncreasing = pagePlan.every(
      (item, idx) => idx === 0 || item.originalIndex > pagePlan[idx - 1].originalIndex
    );

    if (isStrictlyIncreasing) {
      // Manipulação in-place na árvore original: preserva integralmente o catálogo (/AcroForm, /Annots, fontes)
      const keptSet = new Set(pagePlan.map((p) => p.originalIndex));
      const rotationByOriginalIndex = new Map(
        pagePlan.map((p) => [p.originalIndex, p.rotationDelta || 0])
      );

      // Aplica rotações nas páginas mantidas
      const allPages = workingDoc.getPages();
      for (const [origIdx, delta] of rotationByOriginalIndex.entries()) {
        if (delta % 360 !== 0) {
          const page = allPages[origIdx];
          const currentAngle = page.getRotation().angle || 0;
          const nextAngle = (((currentAngle + delta) % 360) + 360) % 360;
          page.setRotation(degrees(nextAngle));
        }
      }

      // Remove páginas excluídas de trás para frente para não deslocar índices anteriores
      for (let i = totalOriginalPages - 1; i >= 0; i--) {
        if (!keptSet.has(i)) {
          workingDoc.removePage(i);
        }
      }

      const savedBytes = await workingDoc.save({
        useObjectStreams: Boolean(useObjectStreams),
        addDefaultPage: false,
        updateFieldAppearances: false
      });

      return {
        bytes: new Uint8Array(savedBytes),
        pageCount: workingDoc.getPageCount(),
        fidelityReport: report
      };
    }

    // Caso haja reordenação da sequência de páginas:
    // Reordena diretamente as referências de páginas dentro do mesmo documento (ou copia páginas mantendo boxes e anotações)
    const originalPages = workingDoc.getPages();

    // Primeiro aplica as rotações necessárias nas páginas que serão utilizadas
    // Como cada índice original na mesa é único, podemos ajustar diretamente e remontar a árvore de páginas
    for (const item of pagePlan) {
      const delta = item.rotationDelta || 0;
      if (delta % 360 !== 0) {
        const page = originalPages[item.originalIndex];
        const currentAngle = page.getRotation().angle || 0;
        const nextAngle = (((currentAngle + delta) % 360) + 360) % 360;
        page.setRotation(degrees(nextAngle));
      }
    }

    // Reconstrói a ordem no workingDoc inserindo as páginas na sequência planejada e removendo as antigas
    const plannedPages = pagePlan.map((item) => originalPages[item.originalIndex]);
    for (let i = totalOriginalPages - 1; i >= 0; i--) {
      workingDoc.removePage(i);
    }
    for (let i = 0; i < plannedPages.length; i++) {
      workingDoc.insertPage(i, plannedPages[i]);
    }

    const savedBytes = await workingDoc.save({
      useObjectStreams: Boolean(useObjectStreams),
      addDefaultPage: false,
      updateFieldAppearances: false
    });

    return {
      bytes: new Uint8Array(savedBytes),
      pageCount: workingDoc.getPageCount(),
      fidelityReport: report
    };
  }

