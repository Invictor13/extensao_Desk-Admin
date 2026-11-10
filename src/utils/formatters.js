/**
 * Desk-Admin - Formatter Utilities
 * Utilitários de formatação de texto, dados e arquivos.
 */

/**
 * Formata bytes em representação amigável (B, KB, MB, GB)
 * @param {number} bytes 
 * @param {number} decimals 
 * @returns {string}
 */
export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  if (!bytes || isNaN(bytes)) return '-';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Formata timestamp ou data em padrão legível (pt-BR)
 * @param {Date|number|string} date 
 * @returns {string}
 */
export function formatDate(date) {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Conta linhas, palavras e caracteres de uma string
 * @param {string} text 
 * @returns {{ lines: number, words: number, chars: number }}
 */
export function countTextStats(text) {
  if (!text) {
    return { lines: 0, words: 0, chars: 0 };
  }

  const lines = text.split(/\r\n|\r|\n/).length;
  const words = (text.trim().match(/\S+/g) || []).length;
  const chars = text.length;

  return { lines, words, chars };
}

/**
 * Determina a categoria de um arquivo com base em tipo MIME e extensão
 * @param {string} filename 
 * @param {string} mimeType 
 * @returns {'text'|'pdf'|'image'|'csv'|'json'|'other'}
 */
export function getDocumentCategory(filename, mimeType = '') {
  const ext = (filename.split('.').pop() || '').toLowerCase();

  if (mimeType.includes('pdf') || ext === 'pdf') {
    return 'pdf';
  }
  if (mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (ext === 'csv' || mimeType.includes('csv')) {
    return 'csv';
  }
  if (ext === 'json' || mimeType.includes('json')) {
    return 'json';
  }
  if (
    mimeType.startsWith('text/') ||
    ['txt', 'md', 'markdown', 'log', 'xml', 'html', 'js', 'css'].includes(ext)
  ) {
    return 'text';
  }
  return 'other';
}

