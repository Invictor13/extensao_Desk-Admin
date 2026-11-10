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

/**
 * Cria uma cópia isolada de Uint8Array a partir de um ArrayBuffer ou Uint8Array
 * Necessário porque o worker do PDF.js transfere (detaches) o ArrayBuffer recebido.
 * @param {ArrayBuffer|Uint8Array} bufferOrBytes
 * @returns {Uint8Array}
 */
export function cloneBytes(bufferOrBytes) {
  if (!bufferOrBytes) return new Uint8Array(0);
  if (bufferOrBytes instanceof Uint8Array) {
    const copy = new Uint8Array(bufferOrBytes.byteLength);
    copy.set(bufferOrBytes);
    return copy;
  }
  return new Uint8Array(bufferOrBytes.slice(0));
}

// ============================================================================
// GERENCIADOR CENTRALIZADO DE CICLO DE VIDA DE BLOB URLs (CODIUM & LEX)
// ============================================================================

const DOWNLOAD_URL_TTL_MS = 60000; // 60 segundos para garantir que o download não seja interrompido

// Escopo 1: URLs de visualização vinculadas a documentos abertos (docId -> Set<string>)
const activeViewUrlsByDoc = new Map();
const standaloneViewUrls = new Set();

// Escopo 2: URLs de download com expiração controlada (url -> { timerId, createdAt })
const activeDownloadUrls = new Map();

/**
 * Cria e registra uma Blob URL de visualização vinculada a um documento.
 * Deve ser revogada imediatamente ao fechar ou substituir o documento.
 * @param {Blob|File} blob
 * @param {string} [docId] Identificador opcional do documento associado
 * @returns {string} Object URL criada
 */
export function createViewObjectUrl(blob, docId = null) {
  const url = URL.createObjectURL(blob);
  if (docId) {
    if (!activeViewUrlsByDoc.has(docId)) {
      activeViewUrlsByDoc.set(docId, new Set());
    }
    activeViewUrlsByDoc.get(docId).add(url);
  } else {
    standaloneViewUrls.add(url);
  }
  return url;
}

/**
 * Revoga uma URL de visualização específica imediatamente.
 * @param {string} url
 */
export function revokeViewObjectUrl(url) {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch (_) {
    // Ignora URLs já revogadas
  }
  standaloneViewUrls.delete(url);
  for (const [, urlSet] of activeViewUrlsByDoc.entries()) {
    urlSet.delete(url);
  }
}

/**
 * Revoga determinística e imediatamente todas as URLs de visualização de um documento
 * (ou todas as URLs de visualização ativas se docId for omitido).
 * @param {string} [docId]
 */
export function revokeDocumentViewUrls(docId = null) {
  if (docId) {
    const urlSet = activeViewUrlsByDoc.get(docId);
    if (urlSet) {
      for (const url of urlSet) {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
      }
      urlSet.clear();
      activeViewUrlsByDoc.delete(docId);
    }
    return;
  }

  for (const [, urlSet] of activeViewUrlsByDoc.entries()) {
    for (const url of urlSet) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    urlSet.clear();
  }
  activeViewUrlsByDoc.clear();

  for (const url of standaloneViewUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch (_) {}
  }
  standaloneViewUrls.clear();
}

/**
 * Revoga uma URL de download controlada após sua janela de transferência.
 * @param {string} url
 */
export function revokeDownloadObjectUrl(url) {
  if (!url) return;
  const entry = activeDownloadUrls.get(url);
  if (entry && entry.timerId) {
    clearTimeout(entry.timerId);
  }
  activeDownloadUrls.delete(url);
  try {
    URL.revokeObjectURL(url);
  } catch (_) {}
}

/**
 * Revoga todas as URLs (visualização e download) no encerramento da página (`pagehide`).
 */
export function revokeAllTrackedUrls() {
  revokeDocumentViewUrls();
  for (const [url, entry] of activeDownloadUrls.entries()) {
    if (entry && entry.timerId) {
      clearTimeout(entry.timerId);
    }
    try {
      URL.revokeObjectURL(url);
    } catch (_) {}
  }
  activeDownloadUrls.clear();
}

/**
 * Retorna estatísticas do registro de URLs para auditoria e testes.
 * @returns {{ viewUrlsCount: number, downloadUrlsCount: number }}
 */
export function getTrackedUrlsStats() {
  let viewCount = standaloneViewUrls.size;
  for (const [, set] of activeViewUrlsByDoc.entries()) {
    viewCount += set.size;
  }
  return {
    viewUrlsCount: viewCount,
    downloadUrlsCount: activeDownloadUrls.size
  };
}

// Liberação determinística no encerramento da página ou navegação
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    revokeAllTrackedUrls();
  });
}

/**
 * Dispara o download de um conteúdo no navegador sem tocar em servidores.
 * NÃO revoga a URL sincronamente no mesmo fluxo do clique para evitar interrupção
 * da transferência pelo gerenciador de downloads do navegador.
 * @param {Blob|Uint8Array|string} content Conteúdo (Blob, Uint8Array ou string)
 * @param {string} filename Nome do arquivo para download
 * @param {string} mimeType Tipo MIME caso content não seja Blob
 * @returns {string} URL do objeto criada para o download
 */
export function triggerFileDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  let blob;
  if (content instanceof Blob) {
    blob = content;
  } else if (content instanceof Uint8Array || content instanceof ArrayBuffer) {
    blob = new Blob([content], { type: mimeType });
  } else {
    blob = new Blob([String(content)], { type: mimeType });
  }

  const objectUrl = URL.createObjectURL(blob);

  // Agenda limpeza controlada sem cortar downloads iniciados
  const timerId = setTimeout(() => {
    revokeDownloadObjectUrl(objectUrl);
  }, DOWNLOAD_URL_TTL_MS);

  activeDownloadUrls.set(objectUrl, {
    timerId,
    createdAt: Date.now()
  });

  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return objectUrl;
}

/**
 * Zera e libera explicitamente a memória gráfica de um elemento Canvas
 * @param {HTMLCanvasElement} canvas
 */
export function releaseCanvasMemory(canvas) {
  if (!canvas) return;
  try {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.width = 0;
    canvas.height = 0;
  } catch (_) {}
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

