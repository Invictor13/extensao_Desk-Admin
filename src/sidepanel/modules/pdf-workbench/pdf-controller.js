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
import {
  applyStampAndNumberingToPdf,
  PRESET_STAMPS
} from '../../../services/pdf/pdf-stamps.js';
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
import { soundFx } from '../../../utils/sound-fx.js';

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
    this.lastExportResult = null; // { bytes, filename }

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
      sigBadge: document.getElementById('pdf-sig-badge'),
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
      btnExtractSelection: document.getElementById('btn-pdf-extract-sel'),
      btnStampDialog: document.getElementById('btn-pdf-stamp-dialog'),

      // Grade de Miniaturas (Mesa de Páginas 3D)
      pagesGrid: document.getElementById('pdf-pages-grid'),

      // Rodapé de Compactação e Exportação
      compressionModeSelect: document.getElementById('pdf-compression-mode'),
      compressionEnabledToggle: document.getElementById('pdf-compress-enabled'),
      sizeEstimatePill: document.getElementById('pdf-size-estimate-pill'),
      estimateOrigSize: document.getElementById('pdf-estimate-orig-size'),
      estimateText: document.getElementById('pdf-estimate-text'),
      estimateBar: document.getElementById('pdf-estimate-bar'),
      estimateBarFill: document.getElementById('pdf-estimate-bar-fill'),
      presetHint: document.getElementById('pdf-preset-hint'),
      btnExportPdf: document.getElementById('btn-pdf-export'),

      // Modal de Compactação, Progresso e Download (PR 9.2)
      exportModal: document.getElementById('pdf-export-modal'),
      exportBackdrop: document.getElementById('pdf-export-backdrop'),
      exportPhaseConfirm: document.getElementById('export-phase-confirm'),
      exportPhaseProgress: document.getElementById('export-phase-progress'),
      exportPhaseSuccess: document.getElementById('export-phase-success'),

      // Fase 1: Confirmação
      exportConfirmPresetName: document.getElementById('export-confirm-preset-name'),
      exportConfirmEstimate: document.getElementById('export-confirm-estimate'),
      exportConfirmNote: document.getElementById('export-confirm-note'),
      btnExportCloseConfirm: document.getElementById('btn-export-close-confirm'),
      btnExportCancelConfirm: document.getElementById('btn-export-cancel-confirm'),
      btnExportProceed: document.getElementById('btn-export-proceed'),

      // Fase 2: Progresso
      exportProgressDocname: document.getElementById('export-progress-docname'),
      exportProgressMessage: document.getElementById('export-progress-message'),
      exportProgressFill: document.getElementById('export-progress-fill'),
      exportProgressPercent: document.getElementById('export-progress-percent'),
      btnExportCancelWork: document.getElementById('btn-export-cancel-work'),

      // Fase 3: Concluído / Download
      exportSuccessFilename: document.getElementById('export-success-filename'),
      exportCompOriginal: document.getElementById('export-comp-original'),
      exportCompFinal: document.getElementById('export-comp-final'),
      exportCompBadge: document.getElementById('export-comp-badge'),
      exportSuccessGuardMsg: document.getElementById('export-success-guard-msg'),
      btnExportDownloadFile: document.getElementById('btn-export-download-file'),
      btnExportCloseSuccess: document.getElementById('btn-export-close-success'),
      btnExportFinish: document.getElementById('btn-export-finish'),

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
      previewPager: document.getElementById('pdf-preview-pager'),

      // Modal de Carimbo Administrativo e Numeração (PR-10)
      stampModal: document.getElementById('pdf-stamp-modal'),
      stampBackdrop: document.getElementById('pdf-stamp-backdrop'),
      btnStampClose: document.getElementById('btn-stamp-close'),
      btnStampCancel: document.getElementById('btn-stamp-cancel'),
      btnStampApplyDownload: document.getElementById('btn-stamp-apply-download'),
      stampPresetSelect: document.getElementById('pdf-stamp-preset'),
      stampPositionSelect: document.getElementById('pdf-stamp-position'),
      stampCustomWrap: document.getElementById('pdf-stamp-custom-wrap'),
      stampCustomText: document.getElementById('pdf-stamp-custom-text'),
      numberingFormatSelect: document.getElementById('pdf-numbering-format'),
      numberingPositionSelect: document.getElementById('pdf-numbering-position'),
      stampScopeAllLabel: document.getElementById('stamp-scope-all-label'),
      stampScopeSelectedWrap: document.getElementById('stamp-scope-selected-wrap'),
      stampScopeSelectedLabel: document.getElementById('stamp-scope-selected-label')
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
    this.el.btnErrorRetry?.addEventListener('click', () => {
      soundFx.playClick();
      this.closeActiveDocument();
    });

    // Ações de Topo do Documento
    this.el.btnCloseDoc?.addEventListener('click', () => {
      soundFx.playTrash();
      this.closeActiveDocument();
    });
    this.el.btnResetChanges?.addEventListener('click', () => {
      soundFx.playClick();
      this.resetPageModifications();
    });

    // Seleção e Ações em Lote com Efeitos Sonoros Táteis
    this.el.btnSelectAll?.addEventListener('click', () => {
      soundFx.playClick();
      this.pagePlanState.selectAll();
      this._syncGridDomOrderAndState();
    });

    this.el.btnInvertSelection?.addEventListener('click', () => {
      soundFx.playClick();
      this.pagePlanState.invertSelection();
      this._syncGridDomOrderAndState();
    });

    this.el.btnDeselectAll?.addEventListener('click', () => {
      soundFx.playClick();
      this.pagePlanState.deselectAll();
      this._syncGridDomOrderAndState();
    });

    // Inverter Ordem Completa do Documento (PR09 - para digitalizações de trás para frente)
    this.el.btnReverseOrder?.addEventListener('click', () => {
      soundFx.playToggle();
      if (this.pagePlanState.reverseOrder()) {
        this._syncGridDomOrderAndState();
        this.showToast('Ordem do documento invertida com sucesso!');
      }
    });

    // Anexar Mais Páginas / Merge Contínuo (PR09)
    this.el.btnAddMore?.addEventListener('click', () => {
      soundFx.playClick();
      this.el.fileInputAdd?.click();
    });

    this.el.fileInputAdd?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) {
        await this.appendPdfOrImageFiles(files);
        this.el.fileInputAdd.value = '';
      }
    });

    this.el.btnBatchRotateLeft?.addEventListener('click', () => {
      soundFx.playToggle();
      this._handleBatchRotate(-90);
    });
    this.el.btnBatchRotateRight?.addEventListener('click', () => {
      soundFx.playToggle();
      this._handleBatchRotate(90);
    });
    this.el.btnBatchDelete?.addEventListener('click', () => {
      soundFx.playTrash();
      this._handleBatchDelete();
    });

    // Extração Seletiva de Páginas (PR-10)
    this.el.btnExtractSelection?.addEventListener('click', () => {
      soundFx.playScan();
      this.handleExtractSelectedPages();
    });

    // Carimbo Administrativo e Numeração (PR-10)
    this.el.btnStampDialog?.addEventListener('click', () => {
      soundFx.playClick();
      this._openStampModal();
    });
    this.el.btnStampClose?.addEventListener('click', () => this._closeStampModal());
    this.el.btnStampCancel?.addEventListener('click', () => this._closeStampModal());
    this.el.stampBackdrop?.addEventListener('click', () => this._closeStampModal());
    this.el.stampPresetSelect?.addEventListener('change', (e) => {
      soundFx.playToggle();
      if (this.el.stampCustomWrap) {
        this.el.stampCustomWrap.hidden = e.target.value !== 'custom';
      }
    });
    this.el.btnStampApplyDownload?.addEventListener('click', () => {
      soundFx.playScan();
      this._applyStampAndDownload();
    });

    // Seletor de Modo de Compactação / Presets
    this.el.compressionModeSelect?.addEventListener('change', () => {
      soundFx.playToggle();
      const mode = this.el.compressionModeSelect.value;
      if (mode !== 'none') this.lastCompressionMode = mode;
      if (this.el.compressionEnabledToggle) {
        this.el.compressionEnabledToggle.checked = mode !== 'none';
        this.el.compressionModeSelect.disabled = mode === 'none';
      }
      this._updateCompressionAndFidelityUi();
    });
    this.lastCompressionMode = this.el.compressionModeSelect?.value || 'medium';
    this.el.compressionEnabledToggle?.addEventListener('change', () => {
      const select = this.el.compressionModeSelect;
      if (!select) return;

      if (this.el.compressionEnabledToggle.checked) {
        select.value = this.lastCompressionMode || 'medium';
        select.disabled = false;
      } else {
        if (select.value !== 'none') this.lastCompressionMode = select.value;
        select.value = 'none';
        select.disabled = true;
      }

      soundFx.playToggle();
      this._updateCompressionAndFidelityUi();
    });

    // Controles do Modal de Quick Preview / Lupa de Página (PR09)
    this.el.previewClose?.addEventListener('click', () => this._closePagePreview());
    this.el.previewBackdrop?.addEventListener('click', () => this._closePagePreview());
    this.el.previewRotLeft?.addEventListener('click', () => this._rotatePreviewItem(-90));
    this.el.previewRotRight?.addEventListener('click', () => this._rotatePreviewItem(90));
    this.el.previewPrev?.addEventListener('click', () => this._navigatePreview(-1));
    this.el.previewNext?.addEventListener('click', () => this._navigatePreview(1));

    // Controles do Modal de Compactação, Progresso e Download (PR 9.2)
    this.el.btnExportCloseConfirm?.addEventListener('click', () => this._closeExportModal());
    this.el.btnExportCancelConfirm?.addEventListener('click', () => this._closeExportModal());
    this.el.btnExportProceed?.addEventListener('click', () => {
      soundFx.playScan();
      this._startCompressionExecution();
    });
    this.el.btnExportCancelWork?.addEventListener('click', () => this.cancelActiveOperation());
    this.el.btnExportCloseSuccess?.addEventListener('click', () => this._closeExportModal());
    this.el.btnExportFinish?.addEventListener('click', () => this._closeExportModal());
    this.el.exportBackdrop?.addEventListener('click', () => {
      // Impede fechar clicando no fundo se estiver no meio do progresso
      if (this.el.exportPhaseProgress && !this.el.exportPhaseProgress.hidden) return;
      this._closeExportModal();
    });
    this.el.btnExportDownloadFile?.addEventListener('click', () => {
      if (this.lastExportResult) {
        soundFx.playSuccess();
        triggerFileDownload(
          this.lastExportResult.bytes,
          this.lastExportResult.filename,
          'application/pdf'
        );
        this.showToast('Download do PDF iniciado!');
      }
    });

    // Tecla ESC para fechar modais
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.el.previewModal && !this.el.previewModal.hidden) {
          this._closePagePreview();
        } else if (this.el.exportModal && !this.el.exportModal.hidden) {
          if (!this.el.exportPhaseProgress || this.el.exportPhaseProgress.hidden) {
            this._closeExportModal();
          }
        }
      }
    });

    // Disparo da Compactação e Exportação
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

    // Oculta a barra de retorno redundante no estado pronto (substituída pelo cabeçalho unificado PR 9.4)
    const standaloneReturnBar = document.querySelector('[data-mode-panel="pdf"] > .mode-return-bar');
    if (standaloneReturnBar) {
      standaloneReturnBar.hidden = (viewState === 'ready');
    }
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
      // Quando todas as miniaturas estão prontas, oculta para não poluir com texto redundante (PR 9.4)
      this.el.thumbStatusBadge.hidden = true;
      this.el.thumbStatusBadge.textContent = '';
      this.el.thumbStatusBadge.classList.remove('status-rendering');
    } else {
      this.el.thumbStatusBadge.hidden = false;
      this.el.thumbStatusBadge.textContent = `Carregando miniaturas: ${renderedCount}/${totalCount}...`;
      this.el.thumbStatusBadge.classList.add('status-rendering');
    }
  }

  /**
   * Monta a Mesa Ativa de PDF (Estado Ready) com placeholders progressivos
   */
  _renderWorkbenchReadyState() {
    if (!this.activeDoc) return;

    this._updateDocSummaryBar();
    this._renderWarningsBanner();
    this._buildAllPageCards();
    this._syncGridDomOrderAndState();
  }

  /**
   * Atualiza status de integridade e assinaturas digitais de forma sóbria e não intrusiva (PR 9.1)
   */
  _renderWarningsBanner() {
    if (!this.activeDoc) return;
    const report = this.activeDoc.fidelityReport;
    if (this.el.sigBadge) {
      this.el.sigBadge.hidden = !report?.hasSignatures;
    }
    // Se o elemento legado de warnings existir, limpa para evitar poluição visual
    if (this.el.warningsList) {
      this.el.warningsList.innerHTML = '';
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
   * Constrói o elemento DOM de um cartão de página individual (Redesenho Limpo PR 9.1)
   */
  _createPageCardElement(item, currentPositionIndex) {
    const card = document.createElement('article');
    card.className = `pdf-page-card thumb-loading ${item.orientation === 'landscape' ? 'card-landscape' : 'card-portrait'}`;
    card.draggable = true;
    card.dataset.pageId = item.id;

    // Topo do cartão: número da página e orientação
    const header = document.createElement('div');
    header.className = 'page-card-header';

    const pageHeading = document.createElement('span');
    pageHeading.className = 'page-select-wrap';
    const pageNumSpan = document.createElement('span');
    pageNumSpan.className = 'page-seq-number';
    pageNumSpan.textContent = `Pág. ${currentPositionIndex + 1}`;
    pageHeading.appendChild(pageNumSpan);

    const badgesGroup = document.createElement('div');
    badgesGroup.className = 'page-badges-group';

    const origBadge = document.createElement('span');
    origBadge.className = 'page-orig-badge';
    const dimLabel = item.orientation === 'landscape' ? 'Paisagem' : 'Retrato';
    origBadge.textContent = dimLabel;

    const rotBadge = document.createElement('span');
    rotBadge.className = 'page-rot-badge';
    rotBadge.hidden = true;

    badgesGroup.appendChild(origBadge);
    badgesGroup.appendChild(rotBadge);

    header.appendChild(pageHeading);
    header.appendChild(badgesGroup);

    // Palco da Miniatura com proporção preservada (clique duplo abre Lupa/Quick Preview)
    const stage = document.createElement('div');
    stage.className = 'page-thumb-stage';
    stage.tabIndex = 0;
    stage.setAttribute('role', 'button');
    stage.setAttribute('aria-label', `Ampliar página ${currentPositionIndex + 1}`);
    stage.title = 'Clique para ampliar a página';
    stage.addEventListener('click', (e) => {
      if (e.target.closest('.page-card-overlay')) return;
      this._openPagePreview(item);
    });
    stage.addEventListener('keydown', (e) => {
      if (e.target.closest('.page-card-overlay')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this._openPagePreview(item);
      }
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

    // Ações Rápidas Flutuantes no Hover (Girar, Lupa, Excluir)
    const overlay = document.createElement('div');
    overlay.className = 'page-card-overlay';

    const btnRot = document.createElement('button');
    btnRot.type = 'button';
    btnRot.className = 'btn-card-overlay btn-card-rot';
    btnRot.title = 'Girar 90° à direita';
    btnRot.textContent = '↻';
    btnRot.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pagePlanState.rotatePage(item.id, 90);
      this._syncGridDomOrderAndState();
    });

    const btnPreview = document.createElement('button');
    btnPreview.type = 'button';
    btnPreview.className = 'btn-card-overlay btn-card-preview';
    btnPreview.title = 'Visualização ampliada da página (Quick Preview / Lupa)';
    btnPreview.textContent = '🔍';
    btnPreview.addEventListener('click', (e) => {
      e.stopPropagation();
      this._openPagePreview(item);
    });

    const btnDownload = document.createElement('button');
    btnDownload.type = 'button';
    btnDownload.className = 'btn-card-overlay btn-card-download';
    btnDownload.title = 'Baixar esta página em um PDF separado';
    btnDownload.setAttribute('aria-label', `Baixar página ${currentPositionIndex + 1}`);
    btnDownload.innerHTML = '<svg class="pdf-card-download-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v3h14v-3"></path></svg>';
    btnDownload.addEventListener('click', (e) => {
      e.stopPropagation();
      this._downloadSinglePage(item, btnDownload);
    });

    const btnDelete = document.createElement('button');
    btnDelete.type = 'button';
    btnDelete.className = 'btn-card-overlay btn-card-del';
    btnDelete.title = 'Excluir esta página';
    btnDelete.textContent = '✕';
    btnDelete.addEventListener('click', (e) => {
      e.stopPropagation();
      this._handleSingleDelete(item.id);
    });

    overlay.appendChild(btnRot);
    overlay.appendChild(btnPreview);
    overlay.appendChild(btnDownload);
    overlay.appendChild(btnDelete);
    stage.appendChild(overlay);

    card.appendChild(header);
    card.appendChild(stage);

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
      const displayName = this.activeDoc.name.replace(/\.pdf$/i, '');
      if (this.documents.size > 1) {
        this.el.docName.textContent = `${displayName} (+${this.documents.size - 1} anexo(s))`;
      } else {
        this.el.docName.textContent = displayName;
      }
      this.el.docName.title = this.activeDoc.name;
    }

    if (this.el.docMetaSummary) {
      let totalBytes = 0;
      for (const doc of this.documents.values()) {
        totalBytes += doc.size || doc.originalBytes?.byteLength || 0;
      }
      let totalOriginalPages = 0;
      for (const doc of this.documents.values()) {
        totalOriginalPages += doc.fidelityReport?.pageCount || 0;
      }
      if (totalOriginalPages === 0) totalOriginalPages = items.length;

      const pageLabel =
        items.length === totalOriginalPages
          ? `${items.length} pág.`
          : `${items.length} de ${totalOriginalPages} pág.`;
      this.el.docMetaSummary.textContent = `${formatBytes(totalBytes)} • ${pageLabel}`;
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

      const btnDel = card.querySelector('.btn-card-del');
      if (btnDel) btnDel.disabled = items.length <= 1;
      const btnDownload = card.querySelector('.btn-card-download');
      if (btnDownload) btnDownload.setAttribute('aria-label', `Baixar página ${idx + 1}`);
    });

    // Atualiza barra de seleção em lote
    const selectedCount = this.pagePlanState.getSelectedCount();
    if (this.el.selectionCounter) {
      this.el.selectionCounter.textContent =
        selectedCount > 0 ? `${selectedCount} selecionada(s)` : '0 sel.';
    }

    const hasSelection = selectedCount > 0;
    if (this.el.btnDeselectAll) this.el.btnDeselectAll.disabled = !hasSelection;
    if (this.el.btnBatchRotateLeft) this.el.btnBatchRotateLeft.disabled = !hasSelection;
    if (this.el.btnBatchRotateRight) this.el.btnBatchRotateRight.disabled = !hasSelection;
    if (this.el.btnBatchDelete) {
      this.el.btnBatchDelete.disabled = !hasSelection || selectedCount >= items.length;
    }
    if (this.el.btnExtractSelection) {
      this.el.btnExtractSelection.disabled = !hasSelection;
    }
    if (this.el.stampScopeSelectedWrap) {
      this.el.stampScopeSelectedWrap.hidden = !hasSelection;
    }
    if (this.el.stampScopeSelectedLabel) {
      this.el.stampScopeSelectedLabel.textContent =
        selectedCount === 1
          ? 'Apenas na selecionada (1)'
          : `Apenas selecionadas (${selectedCount})`;
    }
    if (this.el.stampScopeAllLabel) {
      this.el.stampScopeAllLabel.textContent = `Todas as páginas (${items.length})`;
    }

    this._updateCompressionAndFidelityUi();
  }

  /**
   * Atualiza o aviso de Alta Compactação, estimativas reais de tamanho e Gate de Fidelidade (PR 9.1)
   */
  _updateCompressionAndFidelityUi() {
    if (!this.activeDoc) return;

    const mode = this.el.compressionModeSelect?.value || 'medium';
    const preset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.medium;

    if (this.el.presetHint) {
      this.el.presetHint.textContent = preset.hint;
    }

    this._updateOutputSize();

    // Mantém o dropdown limpo apenas com o nome do tipo, sem poluir com estimativas redundantes (PR 9.4 - Sugestão Victor)
    if (this.el.compressionModeSelect) {
      const select = this.el.compressionModeSelect;
      for (let i = 0; i < select.options.length; i++) {
        const opt = select.options[i];
        const optMode = opt.value;
        const optPreset = COMPRESSION_PRESETS[optMode];
        if (optPreset) {
          opt.textContent = optPreset.name;
        }
      }
    }

    const exportPlan = this.pagePlanState.getExportPlan();
    const gate = evaluateExportFidelityGate(
      this.activeDoc.fidelityReport,
      mode,
      exportPlan
    );

    this.pendingFidelityConfirmation = gate.requiresConfirmation;
    this._updateExportButtonState();
  }

  _updateExportButtonState() {
    if (this.el.btnExportPdf) {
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

  async _downloadSinglePage(item, button) {
    if (!this.activeDoc || !item) return;
    if (button) button.disabled = true;

    try {
      const exportPlan = [{
        id: item.id,
        docId: item.docId || 'main',
        docName: item.docName || this.activeDoc.name,
        originalIndex: item.originalIndex,
        originalPageNumber: item.originalPageNumber,
        rotationDelta: (((item.rotationDelta || 0) % 360) + 360) % 360
      }];
      const { bytes } = await this._exportMultiDocumentPdf({
        mode: 'low',
        exportPlan,
        signal: null,
        onProgress: null
      });
      const sourceDoc = this.documents.get(item.docId) || this.activeDoc;
      const baseName = (sourceDoc.name || this.activeDoc.name).replace(/\.pdf$/i, '');
      const currentIndex = this.pagePlanState.getItems().findIndex((page) => page.id === item.id);
      const pageNumber = currentIndex >= 0 ? currentIndex + 1 : (item.originalPageNumber || (item.originalIndex + 1));
      const filename = `${baseName}_pagina_${pageNumber}.pdf`;
      triggerFileDownload(bytes, filename, 'application/pdf');
      this.showToast(`Página ${pageNumber} baixada.`);
    } catch (err) {
      console.error('Falha ao baixar página individual:', err);
      this.showToast(`Erro ao baixar página: ${err?.message || 'Falha inesperada'}`);
    } finally {
      if (button?.isConnected) button.disabled = false;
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
    this.thumbnailScheduler.invalidateRenderedPages();
    this._buildAllPageCards();
    this._syncGridDomOrderAndState();
    this.showToast('Mesa restaurada para a configuração original do documento.');
  }

  /**
   * Abre o Modal de Exportação (PR 9.2) gerenciando as 3 fases do ciclo de vida:
   *  1. Confirmação (apenas se rasterização ou fidelidade documental)
   *  2. Progresso com animação
   *  3. Concluído com botão de download destacado
   */
  handleExportPdf() {
    if (!this.activeDoc) return;

    const mode = this.el.compressionModeSelect?.value || 'medium';
    const preset = COMPRESSION_PRESETS[mode] || COMPRESSION_PRESETS.medium;
    const exportPlan = this.pagePlanState.getExportPlan();
    const gate = evaluateExportFidelityGate(
      this.activeDoc.fidelityReport,
      mode,
      exportPlan
    );

    // Se houver limitações ou o modo rasterizar, abre fase de confirmação limpa
    if (gate.requiresConfirmation || preset.rasterize) {
      this._openExportModal('confirm', { gate, mode, preset });
    } else {
      // Modo puramente estrutural: dispara diretamente no modal de progresso
      this._startCompressionExecution();
    }
  }

  _openExportModal(phase, data = {}) {
    if (!this.el.exportModal) return;
    this.el.exportModal.hidden = false;

    if (phase === 'confirm') {
      if (this.el.exportPhaseConfirm) this.el.exportPhaseConfirm.hidden = false;
      if (this.el.exportPhaseProgress) this.el.exportPhaseProgress.hidden = true;
      if (this.el.exportPhaseSuccess) this.el.exportPhaseSuccess.hidden = true;

      const { gate, preset } = data;
      if (this.el.exportConfirmPresetName) {
        this.el.exportConfirmPresetName.textContent = preset?.name || 'Média';
      }

      if (this.el.exportConfirmNote) {
        if (preset?.rasterize) {
          let note = 'A compactação pode transformar as páginas em imagens. A redução depende do documento.';
          if (gate?.reasons?.some((r) => /formulário|anotação/i.test(r))) {
            note += ' Formulários e anotações serão fixados no documento.';
          }
          this.el.exportConfirmNote.textContent = note;
          this.el.exportConfirmNote.hidden = false;
        } else {
          this.el.exportConfirmNote.hidden = true;
          this.el.exportConfirmNote.textContent = '';
        }
      }
    } else if (phase === 'progress') {
      if (this.el.exportPhaseConfirm) this.el.exportPhaseConfirm.hidden = true;
      if (this.el.exportPhaseProgress) this.el.exportPhaseProgress.hidden = false;
      if (this.el.exportPhaseSuccess) this.el.exportPhaseSuccess.hidden = true;
    } else if (phase === 'success') {
      if (this.el.exportPhaseConfirm) this.el.exportPhaseConfirm.hidden = true;
      if (this.el.exportPhaseProgress) this.el.exportPhaseProgress.hidden = true;
      if (this.el.exportPhaseSuccess) this.el.exportPhaseSuccess.hidden = false;
    }
  }

  _closeExportModal() {
    if (!this.el.exportModal) return;
    this.el.exportModal.hidden = true;
    if (this.el.exportPhaseConfirm) this.el.exportPhaseConfirm.hidden = true;
    if (this.el.exportPhaseProgress) this.el.exportPhaseProgress.hidden = true;
    if (this.el.exportPhaseSuccess) this.el.exportPhaseSuccess.hidden = true;
  }

  async _startCompressionExecution() {
    if (!this.activeDoc) return;

    const mode = this.el.compressionModeSelect?.value || 'medium';
    const exportPlan = this.pagePlanState.getExportPlan();

    this.activeAbortController = new AbortController();
    const { signal } = this.activeAbortController;

    this._openExportModal('progress');
    if (this.el.exportProgressDocname) {
      this.el.exportProgressDocname.textContent = this.activeDoc.name;
    }
    this._updateModalProgress('Iniciando processamento do documento...', 5);

    try {
      let result;
      const hasMulti = this.pagePlanState.hasMultipleSourceDocs();

      if (hasMulti) {
        result = await this._exportMultiDocumentPdf({
          mode,
          exportPlan,
          allowFidelityLimitations: true,
          signal,
          onProgress: ({ percent, message }) => {
            this._updateModalProgress(message, percent);
          }
        });
      } else {
        result = await processAndExportPdf(this.activeDoc.originalBytes, exportPlan, {
          mode,
          allowFidelityLimitations: true,
          fidelityReport: this.activeDoc.fidelityReport,
          signal,
          onProgress: ({ percent, message }) => {
            this._updateModalProgress(message, percent);
          }
        });
      }

      this._updateOutputSize(result.bytes.byteLength, result.originalSize);
      const baseName = this.activeDoc.name.replace(/\.pdf$/i, '');
      const suffix = mode === 'none' ? '_organizado' : `_${mode}`;
      const outputFilename = `${baseName}${suffix}.pdf`;

      this.lastExportResult = {
        bytes: result.bytes,
        filename: outputFilename
      };

      if (this.el.exportSuccessFilename) {
        this.el.exportSuccessFilename.textContent = outputFilename;
      }
      if (this.el.exportCompOriginal) {
        this.el.exportCompOriginal.textContent = formatBytes(result.originalSize);
      }
      if (this.el.exportCompFinal) {
        this.el.exportCompFinal.textContent = formatBytes(result.outputSize);
      }
      if (this.el.exportCompBadge) {
        if (result.wasReduced) {
          this.el.exportCompBadge.textContent = `-${result.reductionPercent}%`;
          this.el.exportCompBadge.style.backgroundColor = '#dcfce7';
          this.el.exportCompBadge.style.color = '#15803d';
          this.el.exportCompBadge.hidden = false;
        } else {
          this.el.exportCompBadge.textContent = result.outputSize > result.originalSize
            ? '+' + (((result.outputSize - result.originalSize) / result.originalSize) * 100).toFixed(1) + '%'
            : 'Mesmo tamanho';
          this.el.exportCompBadge.style.backgroundColor = '#e0f2fe';
          this.el.exportCompBadge.style.color = '#0369a1';
          this.el.exportCompBadge.hidden = false;
        }
      }

      if (this.el.exportSuccessGuardMsg) {
        if (result.noBloatGuarded) {
          this.el.exportSuccessGuardMsg.hidden = false;
          this.el.exportSuccessGuardMsg.textContent =
            'Foi usada a versão menor entre as geradas para preservar a qualidade do texto sempre que possível.';
        } else {
          this.el.exportSuccessGuardMsg.hidden = true;
          this.el.exportSuccessGuardMsg.textContent = '';
        }
      }

      this._openExportModal('success');
      this.showToast(`Documento pronto: ${outputFilename}`);
    } catch (err) {
      this._closeExportModal();

      if (err?.name === 'AbortError' || signal.aborted) {
        this.showToast('Compactação cancelada pelo usuário.');
        return;
      }

      this.showToast(`Erro ao exportar PDF: ${err?.message || 'Falha inesperada'}`);
    } finally {
      this.activeAbortController = null;
    }
  }

  _updateOutputSize(outputBytes, originalBytes) {
    const original = originalBytes ?? [...this.documents.values()].reduce(
      (total, doc) => total + (doc.size || doc.originalBytes?.byteLength || 0), 0
    );
    const measured = Number.isFinite(outputBytes);
    const ratio = measured && original > 0 ? Math.min(100, 100 * outputBytes / original) : 0;
    if (this.el.estimateOrigSize) this.el.estimateOrigSize.textContent = formatBytes(original);
    if (this.el.estimateText) {
      this.el.estimateText.textContent = measured ? formatBytes(outputBytes) : 'Após exportar';
    }
    if (this.el.estimateBar) {
      this.el.estimateBar.hidden = !measured;
      this.el.estimateBar.setAttribute('aria-valuenow', String(ratio));
      this.el.estimateBar.dataset.reduced = String(outputBytes < original);
      this.el.estimateBar.title = measured ? formatBytes(outputBytes) : '';
    }
    if (this.el.estimateBarFill) this.el.estimateBarFill.style.width = ratio + '%';
  }

  _updateModalProgress(message, percent = 0) {
    if (this.el.exportProgressMessage) this.el.exportProgressMessage.textContent = message;
    if (this.el.exportProgressFill) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      this.el.exportProgressFill.style.width = `${clamped}%`;
    }
    if (this.el.exportProgressPercent) {
      this.el.exportProgressPercent.textContent = `${Math.round(percent)}%`;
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
      const displayName = this.activeDoc.name.replace(/\.pdf$/i, '');
      if (this.documents.size > 1) {
        this.el.docName.textContent = `${displayName} (+${this.documents.size - 1} anexo(s))`;
      } else {
        this.el.docName.textContent = displayName;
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
    const allNewItems = [];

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
          allNewItems.push(...newItems);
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
          allNewItems.push(...newItems);
          this.thumbnailScheduler.registerDocument(docId, pdfJsDoc, 1);
          addedCount += 1;
        } catch (imgErr) {
          console.error('Falha ao anexar imagem:', imgErr);
          this.showToast(`Erro ao converter imagem "${file.name}".`);
        }
      }
    }

    if (addedCount > 0) {
      this._appendPageCards(allNewItems);
      this._updateDocSummaryBar();
      this._syncGridDomOrderAndState();
      this.showToast(`+${addedCount} página(s) anexada(s) à mesa de trabalho!`);
    }
  }

  /**
   * Adiciona novos cartões de páginas anexadas ao final da grade DOM sem destruir as existentes
   * @param {Array<Object>} newItems
   */
  _appendPageCards(newItems = []) {
    if (!this.el.pagesGrid || !newItems.length) return;
    const currentTotal = this.pagePlanState.getItems().length;
    const startIndex = currentTotal - newItems.length;

    newItems.forEach((item, relIdx) => {
      const posIdx = startIndex + relIdx;
      const card = this._createPageCardElement(item, posIdx);
      this.cardElementsByPageId.set(item.id, card);
      this.el.pagesGrid.appendChild(card);

      const canvas = card.querySelector('.page-thumb-canvas');
      this.thumbnailScheduler.registerPageCard(
        card,
        canvas,
        item.id,
        item.originalIndex,
        true,
        item.docId || 'main'
      );
    });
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

      // Fit-to-screen proporcional: 100% da folha visível sem corte e sem scrollbars (PR 9.4)
      const unscaledViewport = page.getViewport({ scale: 1.0, rotation: totalRotation });
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

      // Mede o container real do modal de preview para ajuste milimétrico sem cortes
      const viewportBox = this.el.previewModal.querySelector('.preview-viewport-box') || this.el.previewModal.querySelector('.modal-body');
      const boxRect = viewportBox ? viewportBox.getBoundingClientRect() : null;

      const availableW = (boxRect && boxRect.width > 100)
        ? boxRect.width - 20
        : (typeof window !== 'undefined' ? Math.min(window.innerWidth * 0.85, 920) : 600);
      const availableH = (boxRect && boxRect.height > 100)
        ? boxRect.height - 20
        : (typeof window !== 'undefined' ? Math.min(window.innerHeight * 0.72, 700) : 480);

      const scaleW = availableW / Math.max(1, unscaledViewport.width);
      const scaleH = availableH / Math.max(1, unscaledViewport.height);
      const fitScale = Math.min(scaleW, scaleH);

      const renderScale = Math.max(0.6, Math.min(3.0, fitScale * dpr));
      const viewport = page.getViewport({ scale: renderScale, rotation: totalRotation });

      const canvas = this.el.previewCanvas;
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      canvas.style.width = 'auto';
      canvas.style.height = 'auto';
      canvas.style.maxWidth = '100%';
      canvas.style.maxHeight = '100%';
      canvas.style.objectFit = 'contain';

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
    let outputSize = outUint8.byteLength;
    let finalBytes = outUint8;
    let noBloatGuarded = false;

    // Guarda de Não-Inflação para múltiplos documentos
    if (isRaster && outputSize >= totalOriginalBytes) {
      try {
        const fallbackDoc = await PDFDocument.create();
        const loadedPdfDocs = new Map();
        for (const [docId, doc] of this.documents.entries()) {
          const loaded = await PDFDocument.load(doc.originalBytes, { ignoreEncryption: true });
          loadedPdfDocs.set(docId, loaded);
        }

        for (let i = 0; i < totalPages; i++) {
          const item = exportPlan[i];
          const srcDoc =
            loadedPdfDocs.get(item.docId) ||
            loadedPdfDocs.get('main') ||
            loadedPdfDocs.values().next().value;
          const [copiedPage] = await fallbackDoc.copyPages(srcDoc, [item.originalIndex]);

          const rotationDelta = (((item.rotationDelta || 0) % 360) + 360) % 360;
          if (rotationDelta % 360 !== 0) {
            const curAngle = copiedPage.getRotation().angle || 0;
            copiedPage.setRotation(degrees((curAngle + rotationDelta) % 360));
          }
          fallbackDoc.addPage(copiedPage);
        }

        const fallbackSaved = await fallbackDoc.save({
          useObjectStreams: true,
          addDefaultPage: false
        });

        if (fallbackSaved.byteLength < outputSize) {
          finalBytes = new Uint8Array(fallbackSaved);
          outputSize = finalBytes.byteLength;
          noBloatGuarded = true;
        }
      } catch (_) { }
    }

    const diffBytes = totalOriginalBytes - outputSize;

    return {
      bytes: finalBytes,
      originalSize: totalOriginalBytes,
      outputSize,
      savedBytes: Math.max(0, diffBytes),
      reductionPercent:
        totalOriginalBytes > 0
          ? Number(((diffBytes / totalOriginalBytes) * 100).toFixed(1))
          : 0,
      wasReduced: outputSize < totalOriginalBytes,
      noBloatGuarded,
      mode,
      pageCount: outPdfDoc.getPageCount()
    };
  }

  /**
   * Exporta e baixa imediatamente apenas as páginas selecionadas pelo usuário (PR-10)
   */
  async handleExtractSelectedPages() {
    if (!this.activeDoc) return;

    const selectedPlan = this.pagePlanState.getSelectedExportPlan();
    if (!selectedPlan.length) {
      this.showToast('Selecione ao menos 1 página para extrair.');
      return;
    }

    this.showToast(`Extraindo ${selectedPlan.length} página(s) selecionada(s)...`);

    try {
      let resultBytes;
      const hasMulti = this.pagePlanState.hasMultipleSourceDocs();

      if (hasMulti) {
        const result = await this._exportMultiDocumentPdf({
          mode: 'standard',
          exportPlan: selectedPlan,
          signal: null,
          onProgress: null
        });
        resultBytes = result.bytes;
      } else {
        const result = await exportStructuralPdf(this.activeDoc.originalBytes, selectedPlan, {
          useObjectStreams: true,
          allowFidelityLimitations: true,
          fidelityReport: this.activeDoc.fidelityReport
        });
        resultBytes = result.bytes;
      }

      const baseName = this.activeDoc.name.replace(/\.pdf$/i, '');
      const pageNumbers = selectedPlan.map((p) => p.originalPageNumber || (p.originalIndex + 1));
      let pageSuffix = `pags_${pageNumbers.join('-')}`;
      if (pageSuffix.length > 25) {
        pageSuffix = `pags_${pageNumbers[0]}_a_${pageNumbers[pageNumbers.length - 1]}`;
      }
      const filename = `${baseName}_extracao_${pageSuffix}.pdf`;

      triggerFileDownload(resultBytes, filename, 'application/pdf');
      this.showToast(`+${selectedPlan.length} página(s) extraída(s): ${filename}`);
    } catch (err) {
      console.error('Falha ao extrair páginas selecionadas:', err);
      this.showToast(`Erro ao extrair páginas: ${err?.message || 'Falha inesperada'}`);
    }
  }

  /**
   * Abre o Modal de Carimbo Administrativo e Numeração de Páginas (PR-10)
   */
  _openStampModal() {
    if (!this.activeDoc || !this.el.stampModal) return;
    const selectedCount = this.pagePlanState.getSelectedCount();
    const totalCount = this.pagePlanState.getItems().length;
    if (this.el.stampScopeSelectedWrap) {
      this.el.stampScopeSelectedWrap.hidden = selectedCount === 0;
    }
    if (this.el.stampScopeSelectedLabel) {
      this.el.stampScopeSelectedLabel.textContent =
        selectedCount === 1
          ? 'Apenas na selecionada (1)'
          : `Apenas selecionadas (${selectedCount})`;
    }
    if (this.el.stampScopeAllLabel) {
      this.el.stampScopeAllLabel.textContent = `Todas as páginas (${totalCount})`;
    }
    this.el.stampModal.hidden = false;
  }

  /**
   * Fecha o Modal de Carimbo Administrativo
   */
  _closeStampModal() {
    if (this.el.stampModal) {
      this.el.stampModal.hidden = true;
    }
  }

  /**
   * Aplica carimbos ou numeração de páginas configurados e faz o download instantâneo (PR-10)
   */
  async _applyStampAndDownload() {
    if (!this.activeDoc) return;

    const presetId = this.el.stampPresetSelect?.value || 'none';
    const position = this.el.stampPositionSelect?.value || 'top-right';
    const customText = this.el.stampCustomText?.value?.trim() || '';

    let stampConfig = null;
    if (presetId === 'custom' && customText) {
      stampConfig = {
        text: customText,
        position,
        presetId: null,
        color: { r: 0.15, g: 0.45, b: 0.85 }
      };
    } else if (presetId !== 'none' && PRESET_STAMPS[presetId]) {
      stampConfig = {
        text: PRESET_STAMPS[presetId].text,
        position,
        presetId
      };
    }

    const numberingFormat = this.el.numberingFormatSelect?.value || 'none';
    const numberingPosition = this.el.numberingPositionSelect?.value || 'bottom-center';
    let numberingConfig = null;
    if (numberingFormat !== 'none') {
      numberingConfig = {
        enabled: true,
        format: numberingFormat,
        position: numberingPosition
      };
    }

    if (!stampConfig && !numberingConfig) {
      this.showToast('Selecione ao menos um carimbo ou formato de numeração.');
      return;
    }

    const scope = document.querySelector('input[name="stamp-target-scope"]:checked')?.value || 'all';
    const items = this.pagePlanState.getItems();
    let targetPageIndices = 'all';

    if (scope === 'selected') {
      const selectedIndices = [];
      items.forEach((item, idx) => {
        if (item.selected) selectedIndices.push(idx);
      });
      targetPageIndices = selectedIndices.length > 0 ? selectedIndices : 'all';
    }

    this._closeStampModal();
    this.showToast('Aplicando carimbo e gerando documento...');

    try {
      const exportPlan = this.pagePlanState.getExportPlan();
      let intermediateBytes;

      const hasMulti = this.pagePlanState.hasMultipleSourceDocs();
      if (hasMulti) {
        const merged = await this._exportMultiDocumentPdf({
          mode: 'standard',
          exportPlan,
          signal: null,
          onProgress: null
        });
        intermediateBytes = merged.bytes;
      } else {
        const structural = await exportStructuralPdf(this.activeDoc.originalBytes, exportPlan, {
          useObjectStreams: true,
          allowFidelityLimitations: true,
          fidelityReport: this.activeDoc.fidelityReport
        });
        intermediateBytes = structural.bytes;
      }

      const PDFLib = await getPdfLib();
      const workingDoc = await PDFLib.PDFDocument.load(intermediateBytes, { ignoreEncryption: true });

      await applyStampAndNumberingToPdf(workingDoc, {
        stamp: stampConfig,
        numbering: numberingConfig,
        targetPageIndices
      });

      const finalSavedBytes = await workingDoc.save({ useObjectStreams: true, addDefaultPage: false });
      const baseName = this.activeDoc.name.replace(/\.pdf$/i, '');
      const outFilename = `${baseName}_assinado.pdf`;

      triggerFileDownload(new Uint8Array(finalSavedBytes), outFilename, 'application/pdf');
      this.showToast(`Documento com carimbo gerado: ${outFilename}`);
    } catch (err) {
      console.error('Erro ao aplicar carimbo:', err);
      this.showToast(`Erro ao aplicar carimbo: ${err?.message || 'Falha inesperada'}`);
    }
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

