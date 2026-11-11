/**
 * Desk-Admin - PDF Progressive Thumbnail Renderer (CODIUM & VISIO)
 * Renderização assíncrona progressiva de miniaturas com:
 *  - Priorização de viewport via IntersectionObserver (rootMargin: '200px')
 *  - Pool estrito de concorrência (MAX_CONCURRENT_RENDERS = 2)
 *  - Cancelamento determinístico de tarefas antigas (generationId + RenderTask.cancel())
 *  - Descarte explícito de memória gráfica (releaseCanvasMemory + pdfDoc.cleanup/destroy)
 */

import { releaseCanvasMemory } from '../../../utils/file-handlers.js';

export const MAX_CONCURRENT_RENDERS = 2;
const THUMBNAIL_TARGET_WIDTH_PX = 160;

export class PdfThumbnailScheduler {
  /**
   * @param {Object} options
   * @param {Function} [options.onProgress] Callback ({ renderedCount, totalCount })
   */
  constructor(options = {}) {
    this.onProgress = options.onProgress || null;
    this.pdfJsDoc = null;
    this.docsRegistry = new Map(); // docId -> PDFDocumentProxy
    this.generationId = 0;
    this.queue = []; // Array<{ pageId, originalIndex, canvas, priority, docId }>
    this.activeRenders = new Map(); // pageId -> { renderTask, canvas }
    this.renderedPages = new Set(); // pageId
    this.totalExpected = 0;
    this.observer = null;
    this.cardRegistry = new Map(); // Element -> { pageId, originalIndex, canvas, docId }
  }

  /**
   * Vincula um novo documento PDF.js à fila de miniaturas, cancelando qualquer sessão anterior
   * @param {Object} pdfJsDoc Instância PDFDocumentProxy do PDF.js
   * @param {number} totalPages
   * @param {string} [docId='main']
   */
    attachDocument(pdfJsDoc, totalPages, docId = 'main') {
      this.cancelAll();
      this.generationId++;
      this.pdfJsDoc = pdfJsDoc;
      this.docsRegistry.clear();
      this.docsRegistry.set(docId, pdfJsDoc);
      this.totalExpected = totalPages;
      this.renderedPages.clear();
      this._setupObserver();
    }

    /**
     * Registra um documento adicional (para merge contínuo) na fila de miniaturas
     * @param {string} docId
     * @param {Object} pdfJsDoc
     * @param {number} additionalPages
     */
    registerDocument(docId, pdfJsDoc, additionalPages = 0) {
      this.docsRegistry.set(docId, pdfJsDoc);
      this.totalExpected += additionalPages;
    }

    /**
     * Configura o IntersectionObserver para priorizar miniaturas visíveis na viewport da mesa
     */
    _setupObserver() {
      if (this.observer) {
        this.observer.disconnect();
      }

      if (typeof IntersectionObserver === 'undefined') {
        this.observer = null;
        return;
      }

      this.observer = new IntersectionObserver(
        (entries) => {
          let boosted = false;
          for (const entry of entries) {
            const meta = this.cardRegistry.get(entry.target);
            if (!meta) continue;
            if (entry.isIntersecting) {
              this._boostPriority(meta.pageId);
              boosted = true;
            }
          }
          if (boosted) {
            this._pumpQueue();
          }
        },
        {
          root: null,
          rootMargin: '200px 0px',
          threshold: 0.01
        }
      );
    }

    /**
     * Invalida o cache de páginas renderizadas mantendo os documentos ativos
     * Chamado quando o DOM da grade é reconstruído (ex: Restaurar documento)
     */
    invalidateRenderedPages() {
      this.cancelAll();
      this.renderedPages.clear();
      this._setupObserver();
    }

    /**
     * Registra um cartão de página recém-criado para renderização progressiva
     * @param {HTMLElement} cardEl Elemento DOM do cartão
     * @param {HTMLCanvasElement} canvasEl Elemento Canvas da miniatura
     * @param {string} pageId Identificador único do item na mesa
     * @param {number} originalIndex Índice base 0 da página no PDF original
     * @param {boolean} [isInitiallyVisible=false]
     * @param {string} [docId='main']
     */
      registerPageCard(
        cardEl,
        canvasEl,
        pageId,
        originalIndex,
        isInitiallyVisible = false,
        docId = 'main'
      ) {
        const targetDoc = this.docsRegistry.get(docId) || this.pdfJsDoc;
        if (!targetDoc) return;

        this.cardRegistry.set(cardEl, { pageId, originalIndex, canvas: canvasEl, docId });
        if (this.observer) {
          this.observer.observe(cardEl);
        }

        // Se a página já foi renderizada anteriormente e o canvas está desenhado, reutiliza
        if (this.renderedPages.has(pageId) && canvasEl && canvasEl.width > 1 && canvasEl.height > 1) {
          if (cardEl) {
            cardEl.classList.remove('thumb-loading');
            cardEl.classList.add('thumb-ready');
          }
          return;
        }

        if (this.activeRenders.has(pageId)) {
          return;
        }

        const existingIdx = this.queue.findIndex((item) => item.pageId === pageId);
        if (existingIdx !== -1) {
          if (isInitiallyVisible) {
            this.queue[existingIdx].priority = 1;
          }
          return;
        }

        this.queue.push({
          pageId,
          originalIndex,
          canvas: canvasEl,
          cardEl,
          docId,
          priority: isInitiallyVisible ? 1 : 0
        });

        this._sortQueue();
        this._pumpQueue();
      }

      /**
       * Eleva a prioridade de uma página que entrou na área visível da tela
       * @param {string} pageId
       */
      _boostPriority(pageId) {
        const item = this.queue.find((q) => q.pageId === pageId);
        if (item && item.priority < 2) {
          item.priority = 2;
          this._sortQueue();
        }
      }

      /**
       * Ordena a fila priorizando cartões visíveis e mantendo a sequência natural de leitura
       */
      _sortQueue() {
        this.queue.sort((a, b) => {
          if (b.priority !== a.priority) {
            return b.priority - a.priority;
          }
          return a.originalIndex - b.originalIndex;
        });
      }

      /**
       * Dispara novas tarefas de renderização respeitando MAX_CONCURRENT_RENDERS = 2
       */
      _pumpQueue() {
        if (!this.pdfJsDoc) return;

        while (this.activeRenders.size < MAX_CONCURRENT_RENDERS && this.queue.length > 0) {
          const nextTask = this.queue.shift();
          if (!nextTask || this.renderedPages.has(nextTask.pageId)) {
            continue;
          }
          this._renderSingleThumbnail(nextTask, this.generationId);
        }
      }

  /**
   * Renderiza uma única miniatura de página no Canvas com suporte a cancelamento
   * @param {Object} task
   * @param {number} genId
   */
  async _renderSingleThumbnail(task, genId) {
        const { pageId, originalIndex, canvas, cardEl, docId } = task;
        const targetDoc = (docId && this.docsRegistry.get(docId)) || this.pdfJsDoc;
        if (!targetDoc || genId !== this.generationId) return;

        this.activeRenders.set(pageId, { renderTask: null, canvas });

        try {
          const pageNumber = originalIndex + 1;
          const pdfPage = await targetDoc.getPage(pageNumber);

          if (genId !== this.generationId || !this.activeRenders.has(pageId)) {
            return;
          }

          const baseViewport = pdfPage.getViewport({ scale: 1.0 });
          const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
          const isWidescreen = typeof window !== 'undefined' && window.innerWidth >= 900;

          // Em widescreen (desktop), miniaturas proporcionalmente ampliadas e nítidas (PR 9.3)
          const isLandscape = baseViewport.width > baseViewport.height;
          const baseTargetWidth = isWidescreen ? (isLandscape ? 380 : 300) : 175;
          const targetWidth = baseTargetWidth * dpr;
          const scale = Math.max(0.15, Math.min(2.2, targetWidth / Math.max(1, baseViewport.width)));
          const viewport = pdfPage.getViewport({ scale });

          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));

          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const renderTask = pdfPage.render({
            canvasContext: ctx,
            viewport
          });

          const activeEntry = this.activeRenders.get(pageId);
          if (activeEntry) {
            activeEntry.renderTask = renderTask;
          }

          await renderTask.promise;

          if (genId !== this.generationId) {
            releaseCanvasMemory(canvas);
            return;
          }

          this.renderedPages.add(pageId);
          if (cardEl) {
            cardEl.classList.remove('thumb-loading');
            cardEl.classList.add('thumb-ready');
          }

          if (typeof this.onProgress === 'function') {
            this.onProgress({
              renderedCount: this.renderedPages.size,
              totalCount: this.totalExpected
            });
          }

          try {
            pdfPage.cleanup();
          } catch (_) { }
        } catch (err) {
          const isCancelled =
            err?.name === 'RenderingCancelledException' ||
            /cancelled|canceled/i.test(String(err?.message || ''));
          if (!isCancelled && genId === this.generationId && cardEl) {
            cardEl.classList.remove('thumb-loading');
            cardEl.classList.add('thumb-error');
          }
        } finally {
          this.activeRenders.delete(pageId);
          if (genId === this.generationId) {
            // Cede um ciclo ao navegador antes de iniciar a próxima miniatura
            setTimeout(() => this._pumpQueue(), 0);
          }
        }
      }

      /**
       * Remove uma página específica da fila/memória quando excluída pelo usuário
       * @param {string} pageId
       * @param {HTMLCanvasElement} [canvasEl]
       */
      evictPage(pageId, canvasEl = null) {
        this.queue = this.queue.filter((q) => q.pageId !== pageId);
        const active = this.activeRenders.get(pageId);
        if (active) {
          if (active.renderTask && typeof active.renderTask.cancel === 'function') {
            try {
              active.renderTask.cancel();
            } catch (_) { }
          }
          if (active.canvas) {
            releaseCanvasMemory(active.canvas);
          }
          this.activeRenders.delete(pageId);
        }
        if (canvasEl) {
          releaseCanvasMemory(canvasEl);
        }
        this.renderedPages.delete(pageId);
      }

      /**
       * Cancela imediatamente todas as renderizações em andamento e pendentes
       */
      cancelAll() {
        this.generationId++;
        this.queue = [];

        for (const [, active] of this.activeRenders.entries()) {
          if (active.renderTask && typeof active.renderTask.cancel === 'function') {
            try {
              active.renderTask.cancel();
            } catch (_) { }
          }
        }
        this.activeRenders.clear();

        if (this.observer) {
          this.observer.disconnect();
        }
        this.cardRegistry.clear();
      }

  /**
   * Destrói a sessão atual, libera todos os Canvas registrados e encerra o worker do PDF.js
   * @param {HTMLElement} [gridContainer] Container de onde os elementos <canvas> serão limpos
   */
  async destroyDocumentSession(gridContainer = null) {
        this.cancelAll();

        if (gridContainer) {
          const canvases = gridContainer.querySelectorAll('canvas');
          canvases.forEach((c) => releaseCanvasMemory(c));
        }

        this.renderedPages.clear();
        this.totalExpected = 0;

        const docToClose = this.pdfJsDoc;
        this.pdfJsDoc = null;

        if (docToClose) {
          try {
            await docToClose.cleanup();
          } catch (_) { }
          try {
            await docToClose.destroy();
          } catch (_) { }
        }
      }
    }

