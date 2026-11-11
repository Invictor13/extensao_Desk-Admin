/**
 * Desk-Admin - PDF Stamps and Page Numbering Service (CODIUM & VISIO)
 * Aplicação 100% client-side de carimbos administrativos e numeração de páginas
 * utilizando pdf-lib vetorial direto na memória, sem dependências externas nem fontes adicionais.
 */

import { getPdfLib } from './pdf-engine.js';

export const PRESET_STAMPS = {
  copia: {
    id: 'copia',
    label: '📄 CÓPIA',
    text: 'CÓPIA',
    color: { r: 0.35, g: 0.40, b: 0.45 }, // Slate / Grafite
    borderColor: { r: 0.45, g: 0.50, b: 0.55 },
    bgColor: { r: 0.95, g: 0.96, b: 0.98 }
  },
  conferido: {
    id: 'conferido',
    label: '✅ CONFERIDO',
    text: 'CONFERIDO',
    color: { r: 0.11, g: 0.35, b: 0.85 }, // Azul Cobalto
    borderColor: { r: 0.20, g: 0.45, b: 0.90 },
    bgColor: { r: 0.93, g: 0.96, b: 1.0 }
  },
  pago: {
    id: 'pago',
    label: '💰 PAGO',
    text: 'PAGO',
    color: { r: 0.08, g: 0.55, b: 0.25 }, // Verde Esmeralda
    borderColor: { r: 0.12, g: 0.65, b: 0.30 },
    bgColor: { r: 0.92, g: 0.98, b: 0.94 }
  },
  recebido: {
    id: 'recebido',
    label: '📥 RECEBIDO',
    text: 'RECEBIDO',
    color: { r: 0.05, g: 0.48, b: 0.55 }, // Azul Petróleo / Teal
    borderColor: { r: 0.10, g: 0.58, b: 0.65 },
    bgColor: { r: 0.92, g: 0.98, b: 0.98 }
  },
  urgente: {
    id: 'urgente',
    label: '⚠️ URGENTE',
    text: 'URGENTE',
    color: { r: 0.85, g: 0.15, b: 0.15 }, // Vermelho Alerta
    borderColor: { r: 0.90, g: 0.20, b: 0.20 },
    bgColor: { r: 1.0, g: 0.94, b: 0.94 }
  },
  confidencial: {
    id: 'confidencial',
    label: '🔒 CONFIDENCIAL',
    text: 'CONFIDENCIAL',
    color: { r: 0.88, g: 0.40, b: 0.05 }, // Laranja Âmbar
    borderColor: { r: 0.92, g: 0.45, b: 0.10 },
    bgColor: { r: 1.0, g: 0.96, b: 0.92 }
  }
};

/**
 * Aplica carimbo oficial ou marca d'água em uma página do documento
 * @param {PDFPage} page Instância da página do pdf-lib
 * @param {Object} options Configurações do carimbo
 * @param {PDFFont} boldFont Fonte padrão embutida
 * @param {Function} rgb Helper de cor do pdf-lib
 * @param {Function} degrees Helper de rotação do pdf-lib
 */
function drawStampOnPage(page, options, boldFont, rgb, degrees) {
  const { width, height } = page.getSize();
  const text = (options.text || 'CONFIDENCIAL').toUpperCase();
  const position = options.position || 'top-right'; // 'top-right' | 'center-diagonal'
  const colorSpec = options.color || { r: 0.15, g: 0.45, b: 0.85 };
  const borderColorSpec = options.borderColor || colorSpec;
  const bgColorSpec = options.bgColor || { r: 0.95, g: 0.97, b: 1.0 };

  if (position === 'center-diagonal') {
    // Marca d'água translúcida no centro com 45 graus de inclinação
    const fontSize = Math.min(54, Math.max(28, Math.round(width / 12)));
    const textWidth = boldFont.widthOfTextAtSize(text, fontSize);
    const textHeight = boldFont.heightAtSize(fontSize);

    const centerX = width / 2;
    const centerY = height / 2;
    const rad = (45 * Math.PI) / 180;
    const offsetX = (textWidth / 2) * Math.cos(rad) - (textHeight / 2) * Math.sin(rad);
    const offsetY = (textWidth / 2) * Math.sin(rad) + (textHeight / 2) * Math.cos(rad);

    page.drawText(text, {
      x: centerX - offsetX,
      y: centerY - offsetY,
      size: fontSize,
      font: boldFont,
      color: rgb(colorSpec.r, colorSpec.g, colorSpec.b),
      opacity: 0.22,
      rotate: degrees(45)
    });
  } else {
    // Carimbo sóbrio de cabeçalho no canto superior direito
    const fontSize = 11;
    const textWidth = boldFont.widthOfTextAtSize(text, fontSize);
    const boxPadX = 10;
    const boxPadY = 6;
    const boxWidth = textWidth + boxPadX * 2;
    const boxHeight = fontSize + boxPadY * 2;

    const marginX = 24;
    const marginY = 24;
    const boxX = width - boxWidth - marginX;
    const boxY = height - boxHeight - marginY;

    // Fundo do selo
    page.drawRectangle({
      x: boxX,
      y: boxY,
      width: boxWidth,
      height: boxHeight,
      color: rgb(bgColorSpec.r, bgColorSpec.g, bgColorSpec.b),
      borderColor: rgb(borderColorSpec.r, borderColorSpec.g, borderColorSpec.b),
      borderWidth: 1.5,
      opacity: 0.92
    });

    // Texto do carimbo
    page.drawText(text, {
      x: boxX + boxPadX,
      y: boxY + boxPadY + 1,
      size: fontSize,
      font: boldFont,
      color: rgb(colorSpec.r, colorSpec.g, colorSpec.b),
      opacity: 0.98
    });
  }
}

/**
 * Aplica numeração de página no rodapé
 * @param {PDFPage} page
 * @param {number} pageNumber Número ordinal da página (1-based)
 * @param {number} totalPages Total de páginas no documento
 * @param {Object} options Configurações de numeração
 * @param {PDFFont} regularFont
 * @param {Function} rgb
 */
function drawPageNumberOnPage(page, pageNumber, totalPages, options, regularFont, rgb) {
  const { width } = page.getSize();
  const format = options.format || 'page_of_total'; // 'page_of_total' | 'page_only' | 'slash'
  const position = options.position || 'bottom-center'; // 'bottom-center' | 'bottom-right'

  let numStr = `Página ${pageNumber} de ${totalPages}`;
  if (format === 'page_only') {
    numStr = `- ${pageNumber} -`;
  } else if (format === 'slash') {
    numStr = `${pageNumber} / ${totalPages}`;
  }

  const fontSize = 9.5;
  const textWidth = regularFont.widthOfTextAtSize(numStr, fontSize);
  const bottomMargin = 22;

  let x = (width - textWidth) / 2;
  if (position === 'bottom-right') {
    x = width - textWidth - 32;
  }

  page.drawText(numStr, {
    x,
    y: bottomMargin,
    size: fontSize,
    font: regularFont,
    color: rgb(0.38, 0.44, 0.52),
    opacity: 0.90
  });
}

/**
 * Aplica carimbo e/ou numeração de páginas em um documento PDF (pdf-lib)
 *
 * @param {PDFDocument} pdfDoc Instância carregada do pdf-lib
 * @param {Object} options
 * @param {Object} [options.stamp] Configuração do carimbo ({ text, presetId, position, color })
 * @param {Object} [options.numbering] Configuração da numeração ({ enabled, format, position })
 * @param {Array<number>|'all'} [options.targetPageIndices='all'] Índices base 0 das páginas alvo
 * @returns {Promise<void>}
 */
export async function applyStampAndNumberingToPdf(pdfDoc, options = {}) {
  const { stamp = null, numbering = null, targetPageIndices = 'all' } = options;

  if (!stamp && (!numbering || !numbering.enabled)) {
    return;
  }

  const PDFLib = await getPdfLib();
  const { StandardFonts, rgb, degrees } = PDFLib;

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetSet =
    targetPageIndices === 'all'
      ? new Set(pages.map((_, i) => i))
      : new Set(targetPageIndices);

  for (let idx = 0; idx < totalPages; idx++) {
    if (!targetSet.has(idx)) continue;
    const page = pages[idx];

    // 1. Aplica carimbo se configurado
    if (stamp && stamp.text) {
      let resolvedColor = stamp.color;
      let resolvedBorder = stamp.borderColor;
      let resolvedBg = stamp.bgColor;

      if (stamp.presetId && PRESET_STAMPS[stamp.presetId]) {
        const p = PRESET_STAMPS[stamp.presetId];
        resolvedColor = p.color;
        resolvedBorder = p.borderColor;
        resolvedBg = p.bgColor;
      }

      drawStampOnPage(
        page,
        {
          text: stamp.text,
          position: stamp.position || 'top-right',
          color: resolvedColor,
          borderColor: resolvedBorder,
          bgColor: resolvedBg
        },
        boldFont,
        rgb,
        degrees
      );
    }

    // 2. Aplica numeração de página se habilitada
    if (numbering && numbering.enabled) {
      drawPageNumberOnPage(
        page,
        idx + 1,
        totalPages,
        numbering,
        regularFont,
        rgb
      );
    }
  }
}

