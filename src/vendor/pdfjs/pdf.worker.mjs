/**
 * Re-exporta o worker minificado da mesma versão exata (PDF.js v6.5.438)
 * para compatibilidade com o fallback interno #mainThreadWorkerMessageHandler do pdf.min.mjs.
 */
export * from './pdf.worker.min.mjs';
