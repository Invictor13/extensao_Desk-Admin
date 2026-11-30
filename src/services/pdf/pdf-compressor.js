import { inspectPdfFidelity, evaluateExportFidelityGate, exportStructuralPdf, PdfFidelityError } from './pdf-engine.js';
import { optimizePdfResources } from './pdf-resource-optimizer.js';
import { exportRasterizedPdf } from './pdf-raster-export.js';

export const COMPRESSION_PRESETS = {
  raster: {
    id: 'raster',
    name: 'Páginas como imagens',
    label: 'Agressiva',
    hint: 'Reduz a resolução e a nitidez das páginas. A cópia perde busca e seleção de texto, links, formulários e assinaturas digitais.'
  },
  max: {
    id: 'max',
    name: 'Fotos menores',
    label: 'Máxima',
    hint: 'Aplica uma redução mais forte nas fotos elegíveis para gerar arquivos menores. Preserva o texto pesquisável.'
  },
  high: {
    id: 'high',
    name: 'Fotos equilibradas',
    label: 'Alta',
    hint: 'Recomprime fotos elegíveis com redução moderada da resolução. Preserva o texto pesquisável.'
  },
  medium: {
    id: 'medium',
    name: 'Sem perda',
    label: 'Média',
    hint: 'Comprime a estrutura e reaproveita recursos idênticos. Mantém a qualidade visual.'
  },
  low: {
    id: 'low',
    name: 'Baixa',
    label: 'Baixa',
    hint: 'Otimização estrutural leve. Preserva textos e gráficos pesquisáveis.'
  },
  none: {
    id: 'none',
    name: 'Sem Compactação',
    label: 'Sem Compactação',
    hint: 'Preserva bytes originais, apenas reorganizando páginas.'
  }
};

export async function processAndExportPdf(originalBytes, pagePlan, options = {}) {
  const { mode = 'standard', allowFidelityLimitations = false, fidelityReport, signal, onProgress } = options;
  const preset = COMPRESSION_PRESETS[mode === 'standard' ? 'medium' : mode];
  if (!preset) throw new Error('Modo de compactação desconhecido: ' + mode);
  if (mode === 'raster') {
    return exportRasterizedPdf(new Map([['main', { originalBytes }]]),
      pagePlan.map(item => ({ ...item, docId: 'main' })), options);
  }

  signal?.throwIfAborted();
  const report = fidelityReport || await inspectPdfFidelity(originalBytes);
  const gate = evaluateExportFidelityGate(report, mode, pagePlan);
  if (gate.requiresConfirmation && !allowFidelityLimitations) {
    throw new PdfFidelityError(
      'Confirmação explícita necessária devido às características de fidelidade do documento.',
      gate.reasons,
      'FIDELITY_CONFIRMATION_REQUIRED'
    );
  }

  const unchangedPlan = pagePlan.length === report.pageCount &&
    pagePlan.every((page, index) => page.originalIndex === index && !((page.rotationDelta || 0) % 360));
  if (unchangedPlan && (report.hasSignatures || mode === 'none')) {
    onProgress?.({ percent: 100, message: 'PDF original mantido intacto.' });
    return {
      bytes: originalBytes, originalSize: originalBytes.byteLength, outputSize: originalBytes.byteLength,
      mode, pageCount: report.pageCount, savedBytes: 0, reductionPercent: 0, wasReduced: false,
      signaturePreserved: Boolean(report.hasSignatures)
    };
  }
  onProgress?.({ percent: 15, message: 'Otimizando a estrutura do PDF...' });
  let photos;
  const result = await exportStructuralPdf(originalBytes, pagePlan, {
    allowFidelityLimitations: true,
    fidelityReport: report,
    prepareDocument: async doc => {
      onProgress?.({ percent: 45, message: 'Otimizando os recursos internos...' });
      photos = await optimizePdfResources(doc, mode, signal);
    }
  });
  signal?.throwIfAborted();
  const originalSize = originalBytes.byteLength;
  const bytes = unchangedPlan && result.bytes.byteLength >= originalSize ? originalBytes : result.bytes;
  const outputSize = bytes.byteLength;
  onProgress?.({ percent: 100, message: 'Exportação concluída.' });
  return {
    bytes, originalSize, outputSize, mode, pageCount: result.pageCount,
    photos: bytes === originalBytes && photos ? { ...photos, optimized: 0, savedBytes: 0 } : photos,
    savedBytes: Math.max(0, originalSize - outputSize),
    reductionPercent: Number((100 * (1 - outputSize / originalSize)).toFixed(1)),
    wasReduced: outputSize < originalSize
  };
}
