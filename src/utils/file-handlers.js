/**
 * Desk-Admin - File Handlers Utility
 * Manipulação de arquivos, streams, blobs e downloads 100% Client-Side.
 */

/**
 * Lê um objeto File ou Blob como texto UTF-8
 * @param {Blob|File} file 
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de texto.'));
    reader.readAsText(file, 'UTF-8');
  });
}

/**
 * Lê um objeto File ou Blob como Data URL (base64)
 * @param {Blob|File} file 
 * @returns {Promise<string>}
 */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Falha ao ler arquivo como Data URL.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Lê um objeto File ou Blob como ArrayBuffer
 * @param {Blob|File} file 
 * @returns {Promise<ArrayBuffer>}
 */
export function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Falha ao ler arquivo como ArrayBuffer.'));
    reader.readAsArrayBuffer(file);
  });
}

// Conjunto para rastreamento de URLs de download ativas
const activeDownloadUrls = new Set();

// Liberação determinística no encerramento da página ou navegação
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const url of activeDownloadUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {
        // Ignora erros de URLs já invalidadas pelo navegador
      }
    }
    activeDownloadUrls.clear();
  });
}

/**
 * Dispara o download de um conteúdo no navegador sem tocar em servidores
 * @param {Blob|string} content Conteúdo (Blob ou string)
 * @param {string} filename Nome do arquivo para download
 * @param {string} mimeType Tipo MIME caso content seja string
 * @returns {string} URL do objeto criada para o download
 */
export function triggerFileDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  activeDownloadUrls.add(objectUrl);

  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return objectUrl;
}

/**
 * Copia texto para a área de transferência do sistema
 * @param {string} text 
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    // Fallback legado
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textarea);
    return successful;
  } catch (err) {
    console.error('Falha ao copiar:', err);
    return false;
  }
}

/**
 * Converte string CSV simples em matriz de dados para visualização em tabela
 * @param {string} csvText 
 * @param {string} delimiter 
 * @returns {string[][]}
 */
export function parseCSV(csvText, delimiter = ',') {
  if (!csvText) return [];

  // Tenta autodetectar delimitador se não explicitado (ponto-e-vírgula comum no Brasil)
  const firstLine = csvText.split('\n')[0] || '';
  let actualDelimiter = delimiter;
  if (delimiter === ',' && firstLine.includes(';') && (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length) {
    actualDelimiter = ';';
  }

  const lines = csvText.trim().split(/\r\n|\r|\n/);
  return lines.map(line => {
    // Parser simples com suporte a aspas básicas
    const result = [];
    let insideQuote = false;
    let entry = '';
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        insideQuote = !insideQuote;
      } else if (char === actualDelimiter && !insideQuote) {
        result.push(entry.trim());
        entry = '';
      } else {
        entry += char;
      }
    }
    result.push(entry.trim());
    return result;
  });
}

/**
 * Aplica transformações (rotação e filtros) em uma imagem via Canvas
 * @param {string} dataUrl Data URL da imagem original
 * @param {number} rotationDegrees Ângulo (0, 90, 180, 270)
 * @param {Object} filters { grayscale: boolean, invert: boolean, contrast: number }
 * @returns {Promise<{ blob: Blob, dataUrl: string }>}
 */
export function processImageCanvas(dataUrl, rotationDegrees = 0, filters = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const radians = (rotationDegrees * Math.PI) / 180;
      const isPerpendicular = rotationDegrees % 180 !== 0;

      canvas.width = isPerpendicular ? img.height : img.width;
      canvas.height = isPerpendicular ? img.width : img.height;

      // Monta filtros CSS do canvas
      const filterParts = [];
      if (filters.grayscale) filterParts.push('grayscale(100%)');
      if (filters.invert) filterParts.push('invert(100%)');
      if (filters.contrast && filters.contrast !== 100) filterParts.push(`contrast(${filters.contrast}%)`);
      ctx.filter = filterParts.length ? filterParts.join(' ') : 'none';

      // Posiciona e rotaciona
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(radians);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Falha ao processar canvas'));
          return;
        }
        const newDataUrl = canvas.toDataURL('image/png');
        resolve({ blob, dataUrl: newDataUrl });
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Erro ao carregar imagem no Canvas.'));
    img.src = dataUrl;
  });
}

