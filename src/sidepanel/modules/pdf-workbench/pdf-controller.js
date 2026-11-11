/**
 * Desk-Admin - PDF Workbench Controller (OKAMI, VISIO, CODIUM & LEX)
 * Controlador principal da Bancada de PDF (Prioridade 1 do Produto).
 * Opera os 4 estados formais de interface: Empty, Processing, Ready e Error.
 */

import {
  openPdfJsDocument,
  inspectPdfFidelity,
  evaluateExportFidelityGate,
  getPdfLib,
  PdfSecurityError,
  PdfFidelityError
} from '../../../services/pdf/pdf-engine.js';
import {
  processAndExportPdf,
  COMPRESSION_PRESETS
} from '../../../services/pdf/pdf-compressor.js';
import { PdfThumbnailScheduler } from './pdf-thumbnails.js';
import { PdfPagePlanState } from './pdf-actions.js';
import {
  readFileAsArrayBuffer,
  cloneBytes,
  triggerFileDownload,
  revokeDocumentViewUrls,
  releaseCanvasMemory
} from '../../../utils/file-handlers.js';
import { formatBytes } from '../../../utils/formatters.js';

export class PdfWorkbenchController {
  /**
   * @param {Object} options
   * @param {Function} options.showToast Callback global de notificação
   */
  constructor(options = {}) {
    this.showToast = options.showToast || (() => { });
    this.pagePlanState = new PdfPagePlanState();
    this.thumbnailScheduler = new PdfThumbnailScheduler({
      onProgress: ({ renderedCount, totalCount }) => {
        this._updateThumbProgressIndicator(renderedCount, totalCount);
      }
    });

    this.activeDoc = null; // { id, name, size, originalBytes, fidelityReport }
    this.documents = new Map(); // docId -> { id, name, size, originalBytes, pdfJsDoc, fidelityReport }
    this.cardElementsByPageId = new Map(); // pageId -> HTMLElement
    this.activeAbortController = null;
    this.dragSourceIndex = null;
    this.pendingFidelityConfirmation = false;
    this.currentPreviewItem = null;
    this.previewRenderTask = null;

    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      // Estados da bancada PDF
      emptyState: document.getElementById('pdf-empty-state'),
      processingState: document.getElementById('pdf-processing-state'),
      errorState: document.getElementById('pdf-error-state'),
      readyState: document.getElementById('pdf-ready-state'),

      // Dropzone PDF
      dropzone: document.getElementById('pdf-dropzone'),
      fileInput: document.getElementById('pdf-file-input'),
      btnBrowse: document.getElementById('btn-pdf-browse'),

      // Estado de Processamento / Progresso
      processingTitle: document.getElementById('pdf-processing-title'),
      processingDetail: document.getElementById('pdf-processing-detail'),
      progressBarFill: document.getElementById('pdf-progress-fill'),
      btnCancelOperation: document.getElementById('btn-pdf-cancel-op'),

      // Estado de Erro
      errorTitle: document.getElementById('pdf-error-title'),
      errorMessage: document.getElementById('pdf-error-message'),
      btnErrorRetry: document.getElementById('btn-pdf-error-retry'),

      // Cabeçalho do Documento Ativo
      docName: document.getElementById('pdf-doc-name'),
      docMetaSummary: document.getElementById('pdf-doc-meta'),
      thumbStatusBadge: document.getElementById('pdf-thumb-status'),
      btnResetChanges: document.getElementById('btn-pdf-reset'),
      btnCloseDoc: document.getElementById('btn-pdf-close'),

      // Avisos de Assinatura Digital e Fidelidade Documental
      warningsList: document.getElementById('pdf-warnings-container'),

      // Barra de Seleção e Ações em Lote (com Inverter Ordem e Anexar - PR09)
      selectionCounter: document.getElementById('pdf-selection-count'),
      btnSelectAll: document.getElementById('btn-pdf-select-all'),
      btnInvertSelection: document.getElementById('btn-pdf-invert-sel'),
      btnDeselectAll: document.getElementById('btn-pdf-deselect-all'),
      btnReverseOrder: document.getElementById('btn-pdf-reverse-order'),
      btnAddMore: document.getElementById('btn-pdf-add-more'),
      fileInputAdd: document.getElementById('pdf-add-file-input'),
      btnBatchRotateLeft: document.getElementById('btn-pdf-batch-rot-left'),
      btnBatchRotateRight: document.getElementById('btn-pdf-batch-rot-right'),
      btnBatchDelete: document.getElementById('btn-pdf-batch-delete'),

      // Grade de Miniaturas (Mesa de Páginas 3D)
      pagesGrid: document.getElementById('pdf-pages-grid'),

      // Rodapé de Compactação e Exportação 3D
      compressionModeSelect: document.getElementById('pdf-compression-mode'),
      presetHint: document.getElementById('pdf-preset-hint'),
      highCompressionNotice: document.getElementById('pdf-high-compression-notice'),
      fidelityGateBox: document.getElementById('pdf-fidelity-gate-box'),
      fidelityGateReasons: document.getElementById('pdf-fidelity-gate-reasons'),
      chkConfirmFidelity: document.getElementById('chk-pdf-confirm-fidelity'),
      exportResultBanner: document.getElementById('pdf-export-result-banner'),
      btnExportPdf: document.getElementById('btn-pdf-export'),

      // Modal de Quick Preview / Lupa de Página (PR09)
      previewModal: document.getElementById('pdf-preview-modal'),
      previewBackdrop: document.getElementById('pdf-preview-backdrop'),
      previewClose: document.getElementById('btn-pdf-preview-close'),
      previewTitle: document.getElementById('pdf-preview-title'),
      previewSubmeta: document.getElementById('pdf-preview-submeta'),
      previewLoading: document.getElementById('pdf-preview-loading'),
      previewCanvas: document.getElementById('pdf-preview-canvas'),
      previewRotLeft: document.getElementById('btn-pdf-preview-rot-left'),
      previewRotRight: document.getElementById('btn-pdf-preview-rot-right'),
      previewPrev: document.getElementById('btn-pdf-preview-prev'),
      previewNext: document.getElementById('btn-pdf-preview-next'),
      previewPager: document.getElementById('pdf-preview-pager')
    };
  }

  _bindEvents() {
    // Upload e Drag & Drop de Arquivo
    if (this.el.btnBrowse) {
      this.el.btnBrowse.addEventListener('click', (e) => {
        e.stopPropagation();
        this.el.fileInput?.click();
      });
    }

    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', (e) => {
        if (e.target !== this.el.btnBrowse) {
          this.el.fileInput?.click();
        }
      });

      this.el.dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.el.fileInput?.click();
        }
      });

      this.el.dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        this.el.dropzone.classList.add('dragover');
      });

      this.el.dropzone.addEventListener('dragleave', () => {
        this.el.dropzone.classList.remove('dragover');
      });

      this.el.dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        this.el.dropzone.classList.remove('dragover');
        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
          this.loadPdfFile(files[0]);
        }
      });
    }

    if (this.el.fileInput) {
      this.el.fileInput.addEventListener('change', (e) => {
        const files = e.target.files;
        if (files && files.length > 0) {
          this.loadPdfFile(files[0]);
          this.el.fileInput.value = '';
        }
      });
    }

    // Cancelamento e Recuperação de Erro
    this.el.btnCancelOperation?.addEventListener('click', () => this.cancelActiveOperation());
    this.el.btnErrorRetry?.addEventListener('click', () => this.closeActiveDocument());

    // Ações de Topo do Documento
    this.el.btnCloseDoc?.addEventListener('click', () => this.closeActiveDocument());
    this.el.btnResetChanges?.addEventListener('click', () => this.resetPageModifications());

    // Seleção e Ações em Lote
    this.el.btnSelectAll?.addEventListener('click', () => {
      this.pagePlanState.selectAll();
      this._syncGridDomOrderAndState();
    });

    this.el.btnInvertSelection?.addEventListener('click', () => {
      this.pagePlanState.invertSelection();
      this._syncGridDomOrderAndState();
    });

    this.el.btnDeselectAll?.addEventListener('click', () => {
      this.pagePlanState.deselectAll();
      this._syncGridDomOrderAndState();
    });

    // Inverter Ordem Completa do Documento (PR09 - para digitalizações de trás para frente)
    this.el.btnReverseOrder?.addEventListener('click', () => {
      if (this.pagePlanState.reverseOrder()) {
        this._syncGridDomOrderAndState();
        this.showToast('Ordem do documento invertida com sucesso!');
      }
    });

    // Anexar Mais Páginas / Merge Contínuo (PR09)
    this.el.btnAddMore?.addEventListener('click', () => {
      this.el.fileInputAdd?.click();
    });

    this.el.fileInputAdd?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) {
        await this.appendPdfOrImageFiles(files);
        this.el.fileInputAdd.value = '';
      }
    });

    this.el.btnBatchRotateLeft?.addEventListener('click', () => this._handleBatchRotate(-90));
    this.el.btnBatchRotateRight?.addEventListener('click', () => this._handleBatchRotate(90));
    this.el.btnBatchDelete?.addEventListener('click', () => this._handleBatchDelete());

    // Seletor de Modo de Compactação / Presets de Portais
    this.el.compressionModeSelect?.addEventListener('change', () => {
      this._updateCompressionAndFidelityUi();
    });

    this.el.chkConfirmFidelity?.addEventListener('change', () => {
      this._updateExportButtonState();
    });

    // Controles do Modal de Quick Preview / Lupa de Página (PR09)
    this.el.previewClose?.addEventListener('click', () => this._closePagePreview());
    this.el.previewBackdrop?.addEventListener('click', () => this._closePagePreview());
    this.el.previewRotLeft?.addEventListener('click', () => this._rotatePreviewItem(-90));
    this.el.previewRotRight?.addEventListener('click', () => this._rotatePreviewItem(90));
    this.el.previewPrev?.addEventListener('click', () => this._navigatePreview(-1));
    this.el.previewNext?.addEventListener('click', () => this._navigatePreview(1));

    // Tecla ESC para fechar preview modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.el.previewModal && !this.el.previewModal.hidden) {
        this._closePagePreview();
      }
    });

    // Exportação
    this.el.btnExportPdf?.addEventListener('click', () => this.handleExportPdf());
  }

  /**
   * Alterna entre os 4 estados visuais formais da bancada de PDF
   * @param {'empty'|'processing'|'ready'|'error'} viewState
   */
  _setViewState(viewState) {
    if (this.el.emptyState) this.el.emptyState.hidden = viewState !== 'empty';
    if (this.el.processingState) this.el.processingState.hidden = viewState !== 'processing';
    if (this.el.readyState) this.el.readyState.hidden = viewState !== 'ready';
    if (this.el.errorState) this.el.errorState.hidden = viewState !== 'error';
  }

  /**
   * Carrega e inspeciona um arquivo PDF selecionado pelo usuário
   * @param {File} file
   */
  async loadPdfFile(file) {
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this._showErrorState(
        'Formato de Arquivo Inválido',
        `O arquivo "${file.name}" não é um documento PDF válido. Selecione um arquivo com extensão .pdf.`
      );
      return;
    }

    // Limpa documento anterior e libera buffers/workers/canvas antes de iniciar novo
    await this.closeActiveDocument({ silent: true });

    this.activeAbortController = new AbortController();
    const { signal } = this.activeAbortController;

    this._setViewState('processing');
    this._updateProcessingStatus(
      'Inspecionando documento PDF...',
      `Lendo bytes locais de "${file.name}" (${formatBytes(file.size)})`,
      15
    );

    try {
      const arrayBuffer = await readFileAsArrayBuffer(file);
      if (signal.aborted) return;

      const originalBytes = cloneBytes(arrayBuffer);
      if (originalBytes.byteLength === 0) {
        throw new Error('O arquivo PDF selecionado está vazio (0 bytes).');
      }

      this._updateProcessingStatus(
        'Validando segurança e fidelidade documental...',
        'Verificando criptografia, assinaturas, formulários, anotações e dimensões',
        45
      );

      // 1. Valida e inspeciona estrutura via pdf-lib (detecta EncryptedPDFError)
      const fidelityReport = await inspectPdfFidelity(originalBytes);
      if (signal.aborted) return;

      // 2. Abre documento no PDF.js com hardening estrito (detecta PasswordException)
      const { pdfDoc: pdfJsDoc } = await openPdfJsDocument(originalBytes);
      if (signal.aborted) {
        await pdfJsDoc.destroy();
        return;
      }

      const docId = `pdf_${Date.now()}`;
      this.activeDoc = {
        id: docId,
        name: file.name,
        size: file.size,
        originalBytes,
        pdfJsDoc,
        fidelityReport
      };

      this.documents.clear();
      this.documents.set(docId, this.activeDoc);

      const mappedMeta = (fidelityReport.pagesMeta || []).map((m) => ({
        ...m,
        docId,
        docName: file.name
      }));

      this.pagePlanState.initialize(mappedMeta);
      this.thumbnailScheduler.attachDocument(pdfJsDoc, fidelityReport.pageCount, docId);

      this._renderWorkbenchReadyState();
      this._setViewState('ready');
    } catch (err) {
      if (err?.name === 'AbortError' || signal.aborted) {
        this._setViewState('empty');
        return;
      }

      if (err instanceof PdfSecurityError || err?.code === 'ENCRYPTED_PDF') {
        this._showErrorState('PDF Protegido por Senha ou Criptografia', err.message);
        return;
      }

      this._showErrorState(
        'Não foi possível abrir o PDF',
        err?.message || 'O arquivo encontra-se corrompido ou possui estrutura incompatível.'
      );
    } finally {
      this.activeAbortController = null;
    }
  }

  /**
   * Exibe painel de diagnóstico de erro preservando o arquivo original
   */
  _showErrorState(title, message) {
    if (this.el.errorTitle) this.el.errorTitle.textContent = title;
    if (this.el.errorMessage) this.el.errorMessage.textContent = message;
    this._setViewState('error');
  }

  /**
   * Atualiza barra de progresso durante operações de leitura ou compactação
   */
  _updateProcessingStatus(title, detail, percent = 0) {
    if (this.el.processingTitle) this.el.processingTitle.textContent = title;
    if (this.el.processingDetail) this.el.processingDetail.textContent = detail;
    if (this.el.progressBarFill) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      this.el.progressBarFill.style.width = `${clamped}%`;
    }
  }

  /**
   * Atualiza o badge de progresso da renderização progressiva de miniaturas
   */
  _updateThumbProgressIndicator(renderedCount, totalCount) {
    if (!this.el.thumbStatusBadge) return;
    if (renderedCount >= totalCount) {
      this.el.thumbStatusBadge.textContent = `${totalCount} miniatura(s) pronta(s)`;
      this.el.thumbStatusBadge.classList.remove('status-rendering');
    } else {
      this.el.thumbStatusBadge.textContent = `Miniaturas: ${renderedCount}/${totalCount}`;
      this.el.thumbStatusBadge.classList.add('status-rendering');
    }
  }

  /**
   * Monta a Mesa Ativa de PDF (Estado Ready) com placeholders progressivos
   */
  _renderWorkbenchReadyState() {
    if (!this.activeDoc) return;

    if (this.el.exportResultBanner) {
      this.el.exportResultBanner.hidden = true;
    }
    if (this.el.chkConfirmFidelity) {
      this.el.chkConfirmFidelity.checked = false;
    }

    this._updateDocSummaryBar();
    this._renderWarningsBanner();
    this._buildAllPageCards();
    this._syncGridDomOrderAndState();
  }

  /**
   * Renderiza avisos permanentes sobre preservação de original, assinaturas digitais e características detectadas
   */
  _renderWarningsBanner() {
    if (!this.el.warningsList || !this.activeDoc) return;
    this.el.warningsList.innerHTML = '';

    const report = this.activeDoc.fidelityReport;

    // Aviso padrão sobre assinaturas digitais e preservação do arquivo original (Requisito 3 da Emenda)
    const baseNotice = document.createElement('div');
    baseNotice.className = `fidelity-banner ${report.hasSignatures ? 'banner-warning' : 'banner-neutral'}`;
    baseNotice.textContent = report.hasSignatures
      ? 'Assinatura digital detectada: alterações estruturais, rotação, exclusão de páginas ou compactação podem invalidar ou comprometer a validação das assinaturas digitais existentes. O arquivo original é sempre preservado.'
      : 'O arquivo original permanece intocado. Nota: modificações estruturais ou compactação podem invalidar ou comprometer a validação de assinaturas digitais existentes.';
    this.el.warningsList.appendChild(baseNotice);

    // Avisos adicionais de AcroForm, XFA, Anotações ou Dimensões Mistas
    for (const warning of report.warnings || []) {
      if (warning.id === 'DIGITAL_SIGNATURE') continue; // já exibido acima com destaque
      const item = document.createElement('div');
      item.className = 'fidelity-banner banner-info';
      item.textContent = warning.message;
      this.el.warningsList.appendChild(item);
    }
  }

  /**
   * Cria os cartões DOM de todas as páginas como esqueletos proporcionais e agenda renderização no PdfThumbnailScheduler
   */
  _buildAllPageCards() {
    if (!this.el.pagesGrid) return;

    this.cardElementsByPageId.clear();
    this.el.pagesGrid.innerHTML = '';

    const items = this.pagePlanState.getItems();
    this._updateThumbProgressIndicator(0, items.length);

    items.forEach((item, index) => {
      const card = this._createPageCardElement(item, index);
      this.cardElementsByPageId.set(item.id, card);
      this.el.pagesGrid.appendChild(card);

      const canvas = card.querySelector('.page-thumb-canvas');
      // As primeiras 6 páginas entram com prioridade inicial imediata (visíveis na abertura)
      const isInitiallyVisible = index < 6;
      this.thumbnailScheduler.registerPageCard(
        card,
        canvas,
        item.id,
        item.originalIndex,
        isInitiallyVisible,
        item.docId || 'main'
      );
    });
  }

  /**
   * Constrói o elemento DOM de um cartão de página individual
   */
  _createPageCardElement(item, currentPositionIndex) {
    const card = document.createElement('article');
    card.className = 'pdf-page-card thumb-loading';
    card.draggable = true;
    card.dataset.pageId = item.id;

    // Topo do Cartão: Checkbox + Numeração + Badge de Origem/Dimensão
    const header = document.createElement('div');
    header.className = 'page-card-header';

    const selectLabel = document.createElement('label');
    selectLabel.className = 'page-select-wrap';
    selectLabel.title = 'Selecionar página (use Shift+Clique para intervalo)';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'page-select-chk';
    checkbox.checked = item.selected;
    checkbox.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pagePlanState.toggleSelectPage(item.id, checkbox.checked, e.shiftKey);
      this._syncGridDomOrderAndState();
    });

    const pageNumSpan = document.createElement('span');
    pageNumSpan.className = 'page-seq-number';
    pageNumSpan.textContent = `Pág. ${currentPositionIndex + 1}`;

    selectLabel.appendChild(checkbox);
    selectLabel.appendChild(pageNumSpan);

    const badgesGroup = document.createElement('div');
    badgesGroup.className = 'page-badges-group';

    const origBadge = document.createElement('span');
    origBadge.className = 'page-orig-badge';
    const docLabel = item.docName ? `[${item.docName}] ` : '';
    origBadge.textContent = `#${item.originalPageNumber}`;
    origBadge.title = `${docLabel}Página original #${item.originalPageNumber} (${Math.round(item.effectiveWidth || 0)}×${Math.round(item.effectiveHeight || 0)} pt)`;

    const rotBadge = document.createElement('span');
    rotBadge.className = 'page-rot-badge';
    rotBadge.hidden = true;

    badgesGroup.appendChild(origBadge);
    badgesGroup.appendChild(rotBadge);

    header.appendChild(selectLabel);
    header.appendChild(badgesGroup);

    // Palco da Miniatura com proporção preservada (clique duplo abre Lupa/Quick Preview)
    const stage = document.createElement('div');
    stage.className = 'page-thumb-stage';
    stage.title = 'Clique para selecionar • Duplo-clique para ampliar (Lupa)';
    stage.addEventListener('click', (e) => {
      this.pagePlanState.toggleSelectPage(item.id, undefined, e.shiftKey);
      this._syncGridDomOrderAndState();
    });
    stage.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this._openPagePreview(item);
    });

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'page-canvas-wrap';

    const canvas = document.createElement('canvas');
    canvas.className = 'page-thumb-canvas';
    canvasWrap.appendChild(canvas);

    const placeholder = document.createElement('span');
    placeholder.className = 'page-thumb-placeholder';
    placeholder.textContent = `${item.originalPageNumber}`;

    stage.appendChild(canvasWrap);
    stage.appendChild(placeholder);

    // Barra de Controles Rápidos da Página: Mover Esq, Girar -90, Lupa, Girar +90, Mover Dir, Excluir
    const actionsBar = document.createElement('div');
    actionsBar.className = 'page-card-actions';

    const btnMovePrev = document.createElement('button');
    btnMovePrev.type = 'button';
    btnMovePrev.className = 'btn-page-ctrl btn-move-prev';
    btnMovePrev.title = 'Mover página para trás';
    btnMovePrev.textContent = '◀';
    btnMovePrev.addEventListener('click', (e) => {
      e.stopPropagation();
      const currIdx = this.pagePlanState.getItems().findIndex((p) => p.id === item.id);
      if (currIdx > 0 && this.pagePlanState.reorderPage(currIdx, currIdx - 1)) {
        this._syncGridDomOrderAndState();
      }
    });

    const btnRotLeft = document.createElement('button');
    btnRotLeft.type = 'button';
    btnRotLeft.className = 'btn-page-ctrl';
    btnRotLeft.title = 'Girar 90° para a esquerda';
    btnRotLeft.textContent = '↺';
    btnRotLeft.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pagePlanState.rotatePage(item.id, -90);
      this._syncGridDomOrderAndState();
    });

    // Botão de Quick Preview / Lupa (PR09)
    const btnPreview = document.createElement('button');
    btnPreview.type = 'button';
    btnPreview.className = 'btn-page-ctrl btn-page-preview';
    btnPreview.title = 'Visualização ampliada da página (Quick Preview / Lupa)';
    btnPreview.textContent = '🔍';
    btnPreview.addEventListener('click', (e) => {
      e.stopPropagation();
      this._openPagePreview(item);
    });

    const btnRotRight = document.createElement('button');
    btnRotRight.type = 'button';
    btnRotRight.className = 'btn-page-ctrl';
    btnRotRight.title = 'Girar 90° para a direita';
    btnRotRight.textContent = '↻';
    btnRotRight.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pagePlanState.rotatePage(item.id, 90);
      this._syncGridDomOrderAndState();
    });

    const btnMoveNext = document.createElement('button');
    btnMoveNext.type = 'button';
    btnMoveNext.className = 'btn-page-ctrl btn-move-next';
    btnMoveNext.title = 'Mover página para frente';
    btnMoveNext.textContent = '▶';
    btnMoveNext.addEventListener('click', (e) => {
      e.stopPropagation();
      const items = this.pagePlanState.getItems();
      const currIdx = items.findIndex((p) => p.id === item.id);
      if (currIdx !== -1 && currIdx < items.length - 1 && this.pagePlanState.reorderPage(currIdx, currIdx + 1)) {
        this._syncGridDomOrderAndState();
      }
    });

    const btnDelete = document.createElement('button');
    btnDelete.type = 'button';
    btnDelete.className = 'btn-page-ctrl btn-page-del';
    btnDelete.title = 'Excluir esta página';
    btnDelete.textContent = '✕';
    btnDelete.addEventListener('click', (e) => {
      e.stopPropagation();
      this._handleSingleDelete(item.id);
    });

    actionsBar.appendChild(btnMovePrev);
    actionsBar.appendChild(btnRotLeft);
    actionsBar.appendChild(btnPreview);
    actionsBar.appendChild(btnRotRight);
    actionsBar.appendChild(btnMoveNext);
    actionsBar.appendChild(btnDelete);
    actionsBar.appendChild(btnMoveNext);
    actionsBar.appendChild(btnDelete);

    card.appendChild(header);
    card.appendChild(stage);
    card.appendChild(actionsBar);

    // Eventos HTML5 Drag and Drop para reordenação direta
    card.addEventListener('dragstart', (e) => {
      const idx = this.pagePlanState.getItems().findIndex((p) => p.id === item.id);
      this.dragSourceIndex = idx;
      card.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(idx));
      }
    });

    card.addEventListener('dragend', () => {
      this.dragSourceIndex = null;
      card.classList.remove('dragging');
      this.el.pagesGrid
        ?.querySelectorAll('.drag-target')
        .forEach((el) => el.classList.remove('drag-target'));
    });

    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }
      card.classList.add('drag-target');
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('drag-target');
    });

    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('drag-target');
      const targetIdx = this.pagePlanState.getItems().findIndex((p) => p.id === item.id);
      if (
        this.dragSourceIndex !== null &&
        targetIdx !== -1 &&
        this.dragSourceIndex !== targetIdx
      ) {
        this.pagePlanState.reorderPage(this.dragSourceIndex, targetIdx);
        this._syncGridDomOrderAndState();
      }
      this.dragSourceIndex = null;
    });

    return card;
  }

  /**
   * Sincroniza a ordem dos elementos DOM, badges de rotação, checkboxes e contadores
   * sem destruir os elementos <canvas> já renderizados.
   */
  _syncGridDomOrderAndState() {
    if (!this.activeDoc || !this.el.pagesGrid) return;

    const items = this.pagePlanState.getItems();
    const totalOriginal = this.activeDoc.fidelityReport.pageCount;

    // Cabeçalho do documento
    if (this.el.docName) {
      this.el.docName.textContent = this.activeDoc.name;
      this.el.docName.title = this.activeDoc.name;
    }

    if (this.el.docMetaSummary) {
      const pageLabel =
        items.length === totalOriginal
          ? `${items.length} pág.`
          : `${items.length} de ${totalOriginal} pág.`;
      this.el.docMetaSummary.textContent = `${formatBytes(this.activeDoc.size)} • ${pageLabel}`;
    }

    if (this.el.btnResetChanges) {
      this.el.btnResetChanges.disabled = !this.pagePlanState.hasStructuralChanges();
    }

    // Reordena nós existentes no grid e atualiza estados visuais
    items.forEach((item, idx) => {
      const card = this.cardElementsByPageId.get(item.id);
      if (!card) return;

      // Move o card para a posição correta se necessário
      const currentChild = this.el.pagesGrid.children[idx];
      if (currentChild !== card) {
        this.el.pagesGrid.insertBefore(card, currentChild || null);
      }

      card.classList.toggle('selected', Boolean(item.selected));

      const chk = card.querySelector('.page-select-chk');
      if (chk) chk.checked = Boolean(item.selected);

      const seqSpan = card.querySelector('.page-seq-number');
      if (seqSpan) seqSpan.textContent = `Pág. ${idx + 1}`;

      const origBadge = card.querySelector('.page-orig-badge');
      if (origBadge) {
        const dimLabel = item.orientation === 'landscape' ? 'Paisagem' : 'Retrato';
        origBadge.textContent =
          item.originalIndex !== idx ? `Orig #${item.originalPageNumber}` : dimLabel;
      }

      const rotBadge = card.querySelector('.page-rot-badge');
      if (rotBadge) {
        const delta = ((item.rotationDelta % 360) + 360) % 360;
        if (delta !== 0) {
          rotBadge.hidden = false;
          rotBadge.textContent = `+${delta}°`;
        } else {
          rotBadge.hidden = true;
        }
      }

      const canvasWrap = card.querySelector('.page-canvas-wrap');
      if (canvasWrap) {
        canvasWrap.style.transform = `rotate(${item.rotationDelta || 0}deg)`;
      }

      const btnPrev = card.querySelector('.btn-move-prev');
      if (btnPrev) btnPrev.disabled = idx === 0;

      const btnNext = card.querySelector('.btn-move-next');
      if (btnNext) btnNext.disabled = idx === items.length - 1;

      const btnDel = card.querySelector('.btn-page-del');
      if (btnDel) btnDel.disabled = items.length <= 1;
    });

    // Atualiza barra de seleção em lote
    const selectedCount = this.pagePlanState.getSelectedCount();
    if (this.el.selectionCounter) {
      this.el.selectionCounter.textContent =
        selectedCount > 0 ? `${selectedCount} selecionada(s)` : 'Nenhuma selecionada';
    }

    const hasSelection = selectedCount > 0;
    if (this.el.btnDeselectAll) this.el.btnDeselectAll.disabled = !hasSelection;
    if (this.el.btnBatchRotateLeft) this.el.btnBatchRotateLeft.disabled = !hasSelection;
    if (this.el.btnBatchRotateRight) this.el.btnBatchRotateRight.disabled = !hasSelection;
    if (this.el.btnBatchDelete) {
      this.el.btnBatchDelete.disabled = !hasSelection || selectedCount >= items.length;
    }

    this._updateCompressionAndFidelityUi();
  }

  /**
   * Atualiza o aviso de Alta Compactação e verifica se o Gate de Fidelidade requer confirmação
   */
  _updateCompressionAndFidelityUi() {
    if (!this.activeDoc) return;

    const mode = this.el.compressionModeSelect?.value || 'standard';
    const preset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.standard;

    if (this.el.presetHint) {
      this.el.presetHint.textContent = preset.hint;
    }

    if (this.el.highCompressionNotice) {
      this.el.highCompressionNotice.hidden = !preset.rasterize;
    }

    const exportPlan = this.pagePlanState.getExportPlan();
    const gate = evaluateExportFidelityGate(
      this.activeDoc.fidelityReport,
      mode,
      exportPlan
    );

    this.pendingFidelityConfirmation = gate.requiresConfirmation;

    if (this.el.fidelityGateBox && this.el.fidelityGateReasons) {
      if (gate.requiresConfirmation) {
        this.el.fidelityGateBox.hidden = false;
        this.el.fidelityGateReasons.innerHTML = '';
        for (const reason of gate.reasons) {
          const li = document.createElement('li');
          li.textContent = reason;
          this.el.fidelityGateReasons.appendChild(li);
        }
      } else {
        this.el.fidelityGateBox.hidden = true;
        if (this.el.chkConfirmFidelity) {
          this.el.chkConfirmFidelity.checked = false;
        }
      }
    }

    this._updateExportButtonState();
  }

  _updateExportButtonState() {
    if (!this.el.btnExportPdf) return;
    if (this.pendingFidelityConfirmation) {
      this.el.btnExportPdf.disabled = !this.el.chkConfirmFidelity?.checked;
    } else {
      this.el.btnExportPdf.disabled = false;
    }
  }

  _handleSingleDelete(pageId) {
    const { removed, blockedLastPage } = this.pagePlanState.deletePage(pageId);
    if (blockedLastPage) {
      this.showToast('O documento deve manter pelo menos 1 página ativa.');
      return;
    }
    if (removed) {
      const card = this.cardElementsByPageId.get(pageId);
      const canvas = card?.querySelector('canvas');
      this.thumbnailScheduler.evictPage(pageId, canvas);
      card?.remove();
      this.cardElementsByPageId.delete(pageId);
      this._syncGridDomOrderAndState();
    }
  }

  _handleBatchRotate(deltaDegrees) {
    const rotated = this.pagePlanState.rotateSelected(deltaDegrees);
    if (!rotated.length) {
      this.showToast('Selecione ao menos uma página para girar em lote.');
      return;
    }
    this._syncGridDomOrderAndState();
  }

  _handleBatchDelete() {
    const { removedItems, blockedAllPages } = this.pagePlanState.deleteSelected();
    if (blockedAllPages) {
      this.showToast('Não é permitido excluir todas as páginas do documento.');
      return;
    }
    if (!removedItems.length) return;

    for (const removed of removedItems) {
      const card = this.cardElementsByPageId.get(removed.id);
      const canvas = card?.querySelector('canvas');
      this.thumbnailScheduler.evictPage(removed.id, canvas);
      card?.remove();
      this.cardElementsByPageId.delete(removed.id);
    }

    this._syncGridDomOrderAndState();
    this.showToast(`${removedItems.length} página(s) removida(s) da mesa.`);
  }

  /**
   * Restaura todas as páginas excluídas, ordem original e rotações
   */
  resetPageModifications() {
    if (!this.activeDoc) return;
    this.pagePlanState.reset();
    this._buildAllPageCards();
    this._syncGridDomOrderAndState();
    this.showToast('Mesa restaurada para a configuração original do documento.');
  }

  /**
   * Executa a exportação/compactação do PDF preservando o original
   */
  async handleExportPdf() {
    if (!this.activeDoc) return;

    const mode = this.el.compressionModeSelect?.value || 'standard';
    const exportPlan = this.pagePlanState.getExportPlan();
    const allowFidelityLimitations = Boolean(this.el.chkConfirmFidelity?.checked);

    this.activeAbortController = new AbortController();
    const { signal } = this.activeAbortController;

    this._setViewState('processing');
    this._updateProcessingStatus(
      mode === 'high'
        ? 'Executando Alta Compactação (Rasterização Controlada)...'
        : 'Gerando documento PDF...',
      'Preparando páginas selecionadas localmente',
      10
    );

    try {
      let result;
      const hasMulti = this.pagePlanState.hasMultipleSourceDocs();

      if (hasMulti) {
        result = await this._exportMultiDocumentPdf({
          mode,
          exportPlan,
          allowFidelityLimitations,
          signal,
          onProgress: ({ percent, message }) => {
            this._updateProcessingStatus(
              'Mesclando e compactando PDF...',
              message,
              percent
            );
          }
        });
      } else {
        result = await processAndExportPdf(this.activeDoc.originalBytes, exportPlan, {
          mode,
          allowFidelityLimitations,
          fidelityReport: this.activeDoc.fidelityReport,
          signal,
          onProgress: ({ percent, message }) => {
            this._updateProcessingStatus(
              'Processando PDF...',
              message,
              percent
            );
          }
        });
      }

      this._setViewState('ready');

      // Gera nome de arquivo preservando o documento original intacto
      const baseName = this.activeDoc.name.replace(/\.pdf$/i, '');
      const suffix =
      mode === 'standard'
        ? '_otimizado'
          : mode === 'none'
        ? '_organizado'
        : `_${mode}`;
      const outputFilename = `${baseName}${suffix}.pdf`;

      triggerFileDownload(result.bytes, outputFilename, 'application/pdf');

      // Exibe comparativo transparente de tamanho
      if (this.el.exportResultBanner) {
        this.el.exportResultBanner.hidden = false;
        const origStr = formatBytes(result.originalSize);
        const outStr = formatBytes(result.outputSize);

        if (result.wasReduced) {
          this.el.exportResultBanner.textContent = `Exportado: "${outputFilename}" • Tamanho: ${origStr} → ${outStr} (-${result.reductionPercent}%) • ${result.pageCount} pág.`;
        } else {
          this.el.exportResultBanner.textContent = `Exportado: "${outputFilename}" • Tamanho final: ${outStr} (Original: ${origStr}) • ${result.pageCount} pág.`;
        }
      }

      this.showToast(`Novo PDF exportado com sucesso: ${outputFilename}`);
    } catch (err) {
      this._setViewState('ready');

      if (err?.name === 'AbortError' || signal.aborted) {
        this.showToast('Exportação cancelada pelo usuário.');
        return;
      }

      if (err instanceof PdfFidelityError) {
        this._updateCompressionAndFidelityUi();
        this.showToast('Confirme ciência das limitações de fidelidade antes de exportar.');
        return;
      }

      this.showToast(`Erro ao exportar PDF: ${err?.message || 'Falha inesperada'}`);
    } finally {
      this.activeAbortController = null;
    }
  }

  /**
   * Atualiza a barra de resumo de metadados do documento no topo da bancada
   */
  _updateDocSummaryBar() {
    if (!this.activeDoc) return;
    const items = this.pagePlanState.getItems();
    let totalBytes = 0;
    for (const doc of this.documents.values()) {
      totalBytes += doc.size || doc.originalBytes?.byteLength || 0;
    }

    if (this.el.docName) {
      if (this.documents.size > 1) {
        this.el.docName.textContent = `${this.activeDoc.name} (+${this.documents.size - 1} anexo(s))`;
      } else {
        this.el.docName.textContent = this.activeDoc.name;
      }
    }

    if (this.el.docMetaSummary) {
      this.el.docMetaSummary.textContent = `${formatBytes(totalBytes)} • ${items.length} pág.`;
    }
  }

  /**
   * Anexa novos arquivos PDF ou imagens diretamente à bancada ativa (Merge contínuo - PR09)
   * @param {Array<File>} files
   */
  async appendPdfOrImageFiles(files) {
    if (!files || files.length === 0 || !this.activeDoc) return;

    this.showToast('Lendo arquivos anexos localmente...');
    let addedCount = 0;

    for (let fIdx = 0; fIdx < files.length; fIdx++) {
      const file = files[fIdx];
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImg = file.type.startsWith('image/');

      if (isPdf) {
        try {
          const docId = `doc_append_${Date.now()}_${fIdx}`;
          const arrayBuffer = await readFileAsArrayBuffer(file);
          const bytes = new Uint8Array(arrayBuffer);
          const report = await inspectPdfFidelity(bytes);
          const { pdfDoc: pdfJsDoc } = await openPdfJsDocument(bytes);

          this.documents.set(docId, {
            id: docId,
            name: file.name,
            size: file.size,
            originalBytes: bytes,
            pdfJsDoc,
            fidelityReport: report
          });

          const pagesMeta = [];
          for (let p = 0; p < report.pageCount; p++) {
            const pageMeta = report.pagesMeta?.[p] || {};
            pagesMeta.push({
              originalIndex: p,
              pageNumber: p + 1,
              docId,
              docName: file.name,
              width: pageMeta.width || 595,
              height: pageMeta.height || 842,
              effectiveWidth: pageMeta.effectiveWidth || 595,
              effectiveHeight: pageMeta.effectiveHeight || 842,
              rotation: pageMeta.rotation || 0,
              aspectRatio: pageMeta.aspectRatio || 1 / 1.414,
              orientation: pageMeta.orientation || 'portrait'
            });
          }

          const newItems = this.pagePlanState.addPages(pagesMeta, docId, file.name);
          this.thumbnailScheduler.registerDocument(docId, pdfJsDoc, newItems.length);
          addedCount += newItems.length;
        } catch (err) {
          console.error('Falha ao anexar PDF:', err);
          this.showToast(`Erro ao ler anexo "${file.name}": ${err?.message || ''}`);
        }
      } else if (isImg) {
        try {
          const docId = `doc_img_${Date.now()}_${fIdx}`;
          const arrayBuffer = await readFileAsArrayBuffer(file);
          const imgBytes = new Uint8Array(arrayBuffer);

          const PDFLib = await getPdfLib();
          const imgPdfDoc = await PDFLib.PDFDocument.create();
          let embeddedImg;
          if (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
            embeddedImg = await imgPdfDoc.embedPng(imgBytes);
          } else {
            embeddedImg = await imgPdfDoc.embedJpg(imgBytes);
          }

          const { width, height } = embeddedImg.scale(1.0);
          const page = imgPdfDoc.addPage([width, height]);
          page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
          const generatedPdfBytes = new Uint8Array(await imgPdfDoc.save());

          const report = await inspectPdfFidelity(generatedPdfBytes);
          const { pdfDoc: pdfJsDoc } = await openPdfJsDocument(generatedPdfBytes);

          this.documents.set(docId, {
            id: docId,
            name: file.name,
            size: file.size,
            originalBytes: generatedPdfBytes,
            pdfJsDoc,
            fidelityReport: report
          });

          const pagesMeta = [
            {
              originalIndex: 0,
              pageNumber: 1,
              docId,
              docName: file.name,
              width,
              height,
              effectiveWidth: width,
              effectiveHeight: height,
              rotation: 0,
              aspectRatio: width / height,
              orientation: width > height ? 'landscape' : 'portrait'
            }
          ];

          const newItems = this.pagePlanState.addPages(pagesMeta, docId, file.name);
          this.thumbnailScheduler.registerDocument(docId, pdfJsDoc, 1);
          addedCount += 1;
        } catch (imgErr) {
          console.error('Falha ao anexar imagem:', imgErr);
          this.showToast(`Erro ao converter imagem "${file.name}".`);
        }
      }
    }

    if (addedCount > 0) {
      this._buildAllPageCards();
      this._updateDocSummaryBar();
      this._syncGridDomOrderAndState();
      this.showToast(`+${addedCount} página(s) anexada(s) à mesa de trabalho!`);
    }
  }

  /**
   * Abre o Modal de Quick Preview / Lupa de Página (PR09)
   * @param {Object} item
   */
  async _openPagePreview(item) {
    if (!item || !this.el.previewModal) return;
    this.currentPreviewItem = item;

    const items = this.pagePlanState.getItems();
    const currentPos = items.findIndex((p) => p.id === item.id);
    const total = items.length;

    this.el.previewModal.hidden = false;
    if (this.el.previewTitle) {
      this.el.previewTitle.textContent = `Página ${currentPos + 1}`;
    }
    if (this.el.previewSubmeta) {
      const docName = item.docName || this.activeDoc?.name || 'Documento';
      this.el.previewSubmeta.textContent = `${docName} • Original #${item.originalPageNumber}`;
    }
    if (this.el.previewPager) {
      this.el.previewPager.textContent = `${currentPos + 1} / ${total}`;
    }
    if (this.el.previewPrev) {
      this.el.previewPrev.disabled = currentPos <= 0;
    }
    if (this.el.previewNext) {
      this.el.previewNext.disabled = currentPos >= total - 1;
    }

    await this._renderPreviewCanvas(item);
  }

  /**
   * Renderiza a página em alta resolução no canvas do modal de preview
   * @param {Object} item
   */
  async _renderPreviewCanvas(item) {
    if (!item || !this.el.previewCanvas) return;

    if (this.previewRenderTask && typeof this.previewRenderTask.cancel === 'function') {
      try {
        this.previewRenderTask.cancel();
      } catch (_) { }
      this.previewRenderTask = null;
    }

    if (this.el.previewLoading) this.el.previewLoading.hidden = false;

    const docId = item.docId || 'main';
    const targetDoc = this.documents.get(docId)?.pdfJsDoc || this.activeDoc?.pdfJsDoc;
    if (!targetDoc) return;

    try {
      const page = await targetDoc.getPage(item.originalIndex + 1);
      const intrinsicRotation = page.rotate || 0;
      const totalRotation = (((intrinsicRotation + (item.rotationDelta || 0)) % 360) + 360) % 360;

      // Escala 1.6 para alta nitidez na visualização ampliada
      const viewport = page.getViewport({ scale: 1.6, rotation: totalRotation });
      const canvas = this.el.previewCanvas;
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      this.previewRenderTask = page.render({
        canvasContext: ctx,
        viewport
      });

      await this.previewRenderTask.promise;
      this.previewRenderTask = null;
    } catch (err) {
      const isCancelled =
        err?.name === 'RenderingCancelledException' ||
        /cancelled|canceled/i.test(String(err?.message || ''));
      if (!isCancelled) {
        console.error('Erro na visualização ampliada:', err);
      }
    } finally {
      if (this.el.previewLoading) this.el.previewLoading.hidden = true;
    }
  }

  /**
   * Gira a página ativa no modal de preview
   * @param {number} deltaDegrees
   */
  _rotatePreviewItem(deltaDegrees) {
    if (!this.currentPreviewItem) return;
    this.pagePlanState.rotatePage(this.currentPreviewItem.id, deltaDegrees);
    this._syncGridDomOrderAndState();
    this._renderPreviewCanvas(this.currentPreviewItem);
  }

  /**
   * Navega entre páginas anterior/próxima no modal de preview
   * @param {number} direction -1 ou +1
   */
  _navigatePreview(direction) {
    if (!this.currentPreviewItem) return;
    const items = this.pagePlanState.getItems();
    const currIdx = items.findIndex((p) => p.id === this.currentPreviewItem.id);
    const nextIdx = currIdx + direction;
    if (nextIdx >= 0 && nextIdx < items.length) {
      this._openPagePreview(items[nextIdx]);
    }
  }

  /**
   * Fecha o modal de preview e descarta os recursos gráficos associados
   */
  _closePagePreview() {
    if (this.previewRenderTask && typeof this.previewRenderTask.cancel === 'function') {
      try {
        this.previewRenderTask.cancel();
      } catch (_) { }
      this.previewRenderTask = null;
    }
    if (this.el.previewCanvas) {
      releaseCanvasMemory(this.el.previewCanvas);
    }
    if (this.el.previewModal) {
      this.el.previewModal.hidden = true;
    }
    this.currentPreviewItem = null;
  }

  /**
   * Executa exportação mesclando páginas de múltiplos documentos (Merge multidocumento)
   * @param {Object} options
   */
  async _exportMultiDocumentPdf(options) {
    const { mode, exportPlan, signal, onProgress } = options;
    const PDFLib = await getPdfLib();
    const { PDFDocument, degrees } = PDFLib;
    const outPdfDoc = await PDFDocument.create();

    const currentPreset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.standard;
    const isRaster = currentPreset.rasterize;
    const totalPages = exportPlan.length;

    let totalOriginalBytes = 0;
    for (const doc of this.documents.values()) {
      totalOriginalBytes += doc.originalBytes?.byteLength || 0;
    }

    if (isRaster) {
      const effectiveDpi = currentPreset.targetDpi || 144;
      const effectiveQuality = currentPreset.jpegQuality || 0.72;
      const baseScale = Math.max(1.0, Math.min(3.0, effectiveDpi / 72));
      const MAX_CANVAS_DIMENSION = 2200;

      for (let i = 0; i < totalPages; i++) {
        if (signal?.aborted) throw new Error('Operação cancelada pelo usuário.');

        const item = exportPlan[i];
        const doc = this.documents.get(item.docId) || this.activeDoc;
        const pageNum = item.originalIndex + 1;
        const rotationDelta = (((item.rotationDelta || 0) % 360) + 360) % 360;

        if (typeof onProgress === 'function') {
          onProgress({
            percent: Math.round(((i + 0.5) / totalPages) * 100),
            message: `Otimizando página ${i + 1} de ${totalPages} (${doc.name})...`
          });
        }

        const pdfJsPage = await doc.pdfJsDoc.getPage(pageNum);
        const intrinsicRotation = pdfJsPage.rotate || 0;
        const totalRotation = (((intrinsicRotation + rotationDelta) % 360) + 360) % 360;

        const ptViewport = pdfJsPage.getViewport({ scale: 1.0, rotation: totalRotation });
        const pageWidthPt = Number(ptViewport.width.toFixed(2));
        const pageHeightPt = Number(ptViewport.height.toFixed(2));

        const maxSide = Math.max(pageWidthPt * baseScale, pageHeightPt * baseScale);
        const scale =
          maxSide > MAX_CANVAS_DIMENSION
            ? MAX_CANVAS_DIMENSION / Math.max(pageWidthPt, pageHeightPt)
            : baseScale;
        const renderViewport = pdfJsPage.getViewport({ scale, rotation: totalRotation });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(renderViewport.width));
        canvas.height = Math.max(1, Math.ceil(renderViewport.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const renderTask = pdfJsPage.render({ canvasContext: ctx, viewport: renderViewport });
        await renderTask.promise;

        const jpegBytes = await new Promise((res, rej) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) return rej(new Error('Falha ao codificar JPEG'));
              blob
                .arrayBuffer()
                .then((buf) => res(new Uint8Array(buf)))
                .catch(rej);
            },
            'image/jpeg',
            effectiveQuality
          );
        });

        releaseCanvasMemory(canvas);
        try {
          pdfJsPage.cleanup();
        } catch (_) { }

        const embeddedJpeg = await outPdfDoc.embedJpg(jpegBytes);
        const newPage = outPdfDoc.addPage([pageWidthPt, pageHeightPt]);
        newPage.drawImage(embeddedJpeg, { x: 0, y: 0, width: pageWidthPt, height: pageHeightPt });
      }
    } else {
      const loadedPdfDocs = new Map();
      for (const [docId, doc] of this.documents.entries()) {
        const loaded = await PDFDocument.load(doc.originalBytes, { ignoreEncryption: true });
        loadedPdfDocs.set(docId, loaded);
      }

      for (let i = 0; i < totalPages; i++) {
        if (signal?.aborted) throw new Error('Operação cancelada pelo usuário.');

        const item = exportPlan[i];
        const srcDoc = loadedPdfDocs.get(item.docId) || loadedPdfDocs.get('main') || loadedPdfDocs.values().next().value;
        const [copiedPage] = await outPdfDoc.copyPages(srcDoc, [item.originalIndex]);

        const rotationDelta = (((item.rotationDelta || 0) % 360) + 360) % 360;
        if (rotationDelta % 360 !== 0) {
          const curAngle = copiedPage.getRotation().angle || 0;
          copiedPage.setRotation(degrees((curAngle + rotationDelta) % 360));
        }

        outPdfDoc.addPage(copiedPage);

        if (typeof onProgress === 'function') {
          onProgress({
            percent: Math.round(((i + 1) / totalPages) * 100),
            message: `Mesclando página ${i + 1} de ${totalPages}...`
          });
        }
      }
    }

    const savedBytes = await outPdfDoc.save({
      useObjectStreams: mode === 'standard' || isRaster,
      addDefaultPage: false
    });

    const outUint8 = new Uint8Array(savedBytes);
    const outputSize = outUint8.byteLength;
    const diffBytes = totalOriginalBytes - outputSize;

    return {
      bytes: outUint8,
      originalSize: totalOriginalBytes,
      outputSize,
      savedBytes: diffBytes,
      reductionPercent:
        totalOriginalBytes > 0
          ? Number(((diffBytes / totalOriginalBytes) * 100).toFixed(1))
          : 0,
      wasReduced: outputSize < totalOriginalBytes,
      mode,
      pageCount: outPdfDoc.getPageCount()
    };
  }

  /**
   * Cancela imediatamente uma operação de carregamento ou compactação em andamento
   */
  cancelActiveOperation() {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
    if (this.activeDoc) {
      this._setViewState('ready');
    } else {
      this._setViewState('empty');
    }
  }

  /**
   * Fecha o documento ativo e executa o descarte determinístico de Canvas, ArrayBuffers, Workers e Blob URLs
   * @param {Object} [options]
   * @param {boolean} [options.silent=false]
   */
  async closeActiveDocument(options = {}) {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }

    this._closePagePreview();

    const prevDocId = this.activeDoc?.id || null;

    await this.thumbnailScheduler.destroyDocumentSession(this.el.pagesGrid);
    this.cardElementsByPageId.clear();
    if (this.el.pagesGrid) {
      this.el.pagesGrid.innerHTML = '';
    }

    if (prevDocId) {
      revokeDocumentViewUrls(prevDocId);
    }

    for (const doc of this.documents.values()) {
      if (doc?.pdfJsDoc) {
        try {
          await doc.pdfJsDoc.cleanup();
        } catch (_) { }
        try {
          await doc.pdfJsDoc.destroy();
        } catch (_) { }
      }
      doc.originalBytes = null;
      doc.fidelityReport = null;
    }
    this.documents.clear();

    if (this.activeDoc) {
      this.activeDoc.originalBytes = null;
      this.activeDoc.fidelityReport = null;
      this.activeDoc = null;
    }

    this.pagePlanState.clear();

    if (!options.silent) {
      this._setViewState('empty');
    }
  }
}

