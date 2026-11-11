/**
 * Desk-Admin - LGPD Workbench Controller (PR13 — LEX, VISIO & CODIUM)
 * Gerencia a Nova Bancada de Higienização e Anonimização Avançada de Dados
 * no Chrome Side Panel e Tela Cheia.
 *
 * Princípios de UX (VISIO):
 *  - 4 Estados de tela (empty, active/editing, progress/sanitized, success).
 *  - Layout de Alta Densidade em 2 Colunas (Palco ao Vivo com abas Original vs Anonimizado + Estação de Controle).
 *  - Zero clichês de IA, cartões táteis, auditoria em tempo real e cópia/download em 1 clique.
 */

import {
  LGPD_PRESETS,
  MASK_STYLES,
  sanitizeLgpdText
} from '../../../services/lgpd/lgpd-service.js';
import { formatBytes, countTextStats } from '../../../utils/formatters.js';
import {
  readFileAsText,
  triggerFileDownload,
  copyToClipboard
} from '../../../utils/file-handlers.js';

export class LgpdWorkbenchController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.originalText = '';
    this.sanitizedText = '';
    this.docName = 'documento_higienizado.txt';
    this.selectedPreset = 'all';
    this.selectedStyle = 'labels';
    this.activeTab = 'sanitized'; // 'original' | 'sanitized'

    this.categories = {
      civil: true,
      contact: true,
      address: true,
      financial: true,
      credentials: true
    };

    this.lastStats = {};
    this.totalRedacted = 0;

    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      panel: document.querySelector('[data-mode-panel="text"]'),
      emptyState: document.getElementById('lgpd-empty-state'),
      activeContainer: document.getElementById('lgpd-active-container'),

      // Welcome Hub
      catEmail: document.getElementById('lgpd-cat-email'),
      catDoc: document.getElementById('lgpd-cat-doc'),
      catPaste: document.getElementById('lgpd-cat-paste'),
      dropzone: document.getElementById('lgpd-dropzone'),
      fileInput: document.getElementById('lgpd-file-input'),

      // Topbar do Documento
      docNameDisplay: document.getElementById('lgpd-doc-name-display'),
      docStatsSummary: document.getElementById('lgpd-doc-stats-summary'),
      btnCloseDoc: document.getElementById('btn-lgpd-close-doc'),

      // Palco (Coluna 1)
      btnTabOrig: document.getElementById('btn-lgpd-tab-orig'),
      btnTabSanit: document.getElementById('btn-lgpd-tab-sanit'),
      editorOrigWrap: document.getElementById('lgpd-orig-pane'),
      editorSanitWrap: document.getElementById('lgpd-sanit-pane'),
      editorOrig: document.getElementById('lgpd-editor-orig'),
      editorSanit: document.getElementById('lgpd-editor-sanit'),
      btnQuickCopy: document.getElementById('btn-lgpd-quick-copy'),

      // Estação de Controle (Coluna 2)
      presetBtns: document.querySelectorAll('[data-lgpd-preset]'),
      styleBtns: document.querySelectorAll('[data-lgpd-style]'),
      presetHint: document.getElementById('lgpd-preset-desc-hint'),

      chkCivil: document.getElementById('chk-lgpd-civil'),
      chkContact: document.getElementById('chk-lgpd-contact'),
      chkAddress: document.getElementById('chk-lgpd-address'),
      chkFinancial: document.getElementById('chk-lgpd-financial'),
      chkCredentials: document.getElementById('chk-lgpd-credentials'),

      diagTotalBadge: document.getElementById('lgpd-diag-total-badge'),
      diagBreakdownList: document.getElementById('lgpd-diag-breakdown-list'),

      btnExecute: document.getElementById('btn-lgpd-execute'),
      btnDownload: document.getElementById('btn-lgpd-download')
    };
  }

  _bindEvents() {
    // Welcome Hub & Dropzone
    this.el.catDoc?.addEventListener('click', () => {
      this.el.fileInput?.click();
    });

    this.el.catEmail?.addEventListener('click', () => {
      this.loadTextContent('', 'email_ou_chamado.txt');
      if (this.el.editorOrig) {
        this.el.editorOrig.placeholder = 'Cole aqui o corpo do e-mail, chamado ou mensagem a ser higienizada...';
        this.el.editorOrig.focus();
      }
    });

    this.el.catPaste?.addEventListener('click', async () => {
      try {
        if (navigator.clipboard?.readText) {
          const clipText = await navigator.clipboard.readText();
          if (clipText && clipText.trim()) {
            this.loadTextContent(clipText, 'clipboard_importado.txt');
            this.showToast('Texto colado da área de transferência com sucesso!');
            return;
          }
        }
      } catch (_) {}
      this.loadTextContent('', 'texto_manual.txt');
      this.el.editorOrig?.focus();
    });

    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', () => {
        this.el.fileInput?.click();
      });

      this.el.dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        this.el.dropzone.classList.add('dragover');
      });

      this.el.dropzone.addEventListener('dragleave', () => {
        this.el.dropzone.classList.remove('dragover');
      });

      this.el.dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        this.el.dropzone.classList.remove('dragover');
        if (e.dataTransfer?.files?.length) {
          await this.loadFile(e.dataTransfer.files[0]);
        }
      });
    }

    this.el.fileInput?.addEventListener('change', async (e) => {
      if (e.target.files?.length) {
        await this.loadFile(e.target.files[0]);
        this.el.fileInput.value = '';
      }
    });

    this.el.btnCloseDoc?.addEventListener('click', () => this.closeDocument());

    // Edição do texto original
    this.el.editorOrig?.addEventListener('input', () => {
      this.originalText = this.el.editorOrig.value;
      this._runSanitization(false); // atualiza sem toast invasivo
    });

    // Abas Original vs Anonimizado
    this.el.btnTabOrig?.addEventListener('click', () => this.switchTab('original'));
    this.el.btnTabSanit?.addEventListener('click', () => this.switchTab('sanitized'));

    // Presets Táteis
    this.el.presetBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.getAttribute('data-lgpd-preset');
        if (presetId) this.applyPreset(presetId);
      });
    });

    // Estilos de Máscara (Tags, Tarja Preta, Asteriscos)
    this.el.styleBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const styleId = btn.getAttribute('data-lgpd-style');
        if (styleId) this.setStyle(styleId);
      });
    });

    // Checkboxes de Categoria Individuais
    const categoryInputs = [
      { el: this.el.chkCivil, key: 'civil' },
      { el: this.el.chkContact, key: 'contact' },
      { el: this.el.chkAddress, key: 'address' },
      { el: this.el.chkFinancial, key: 'financial' },
      { el: this.el.chkCredentials, key: 'credentials' }
    ];

    categoryInputs.forEach(({ el, key }) => {
      el?.addEventListener('change', () => {
        this.categories[key] = Boolean(el.checked);
        this.selectedPreset = 'custom';
        this._updatePresetButtons();
        this._runSanitization(false);
      });
    });

    // Ações Finais
    this.el.btnQuickCopy?.addEventListener('click', () => this.copySanitized());
    this.el.btnExecute?.addEventListener('click', () => {
      this._runSanitization(true);
      this.copySanitized();
    });
    this.el.btnDownload?.addEventListener('click', () => this.downloadSanitized());
  }

  async loadFile(file) {
    if (!file) return;
    try {
      const content = await readFileAsText(file);
      this.loadTextContent(content, file.name);
      this.showToast(`Arquivo "${file.name}" carregado.`);
    } catch (err) {
      this.showToast(`Erro ao ler arquivo: ${err.message}`);
    }
  }

  loadTextContent(content, docName = 'documento.txt') {
    this.originalText = content || '';
    this.docName = docName;

    if (this.el.docNameDisplay) this.el.docNameDisplay.textContent = docName;
    if (this.el.editorOrig) this.el.editorOrig.value = this.originalText;

    if (this.el.emptyState) this.el.emptyState.hidden = true;
    if (this.el.activeContainer) this.el.activeContainer.hidden = false;

    // Executa anonimização reativa de imediato
    this._runSanitization(false);
    this.switchTab(this.originalText.trim() ? 'sanitized' : 'original');
  }

  switchTab(tab) {
    this.activeTab = tab;
    const isSanit = tab === 'sanitized';

    this.el.btnTabSanit?.classList.toggle('active', isSanit);
    this.el.btnTabOrig?.classList.toggle('active', !isSanit);

    if (this.el.editorSanitWrap) this.el.editorSanitWrap.hidden = !isSanit;
    if (this.el.editorOrigWrap) this.el.editorOrigWrap.hidden = isSanit;
  }

  applyPreset(presetId) {
    this.selectedPreset = presetId;
    const preset = LGPD_PRESETS[presetId];
    if (preset) {
      this.categories = { ...preset.categories };
      this._syncCategoryCheckboxes();
      if (this.el.presetHint) this.el.presetHint.textContent = preset.desc;
    }
    this._updatePresetButtons();
    this._runSanitization(false);
  }

  setStyle(styleId) {
    if (!MASK_STYLES[styleId]) return;
    this.selectedStyle = styleId;

    this.el.styleBtns?.forEach((btn) => {
      const isCur = btn.getAttribute('data-lgpd-style') === styleId;
      btn.classList.toggle('active', isCur);
      btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
    });

    this._runSanitization(false);
  }

  _updatePresetButtons() {
    this.el.presetBtns?.forEach((btn) => {
      const isCur = btn.getAttribute('data-lgpd-preset') === this.selectedPreset;
      btn.classList.toggle('active', isCur);
      btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
    });
  }

  _syncCategoryCheckboxes() {
    if (this.el.chkCivil) this.el.chkCivil.checked = this.categories.civil;
    if (this.el.chkContact) this.el.chkContact.checked = this.categories.contact;
    if (this.el.chkAddress) this.el.chkAddress.checked = this.categories.address;
    if (this.el.chkFinancial) this.el.chkFinancial.checked = this.categories.financial;
    if (this.el.chkCredentials) this.el.chkCredentials.checked = this.categories.credentials;
  }

  _runSanitization(showFeedbackToast = false) {
    const { sanitizedText, stats, totalRedacted } = sanitizeLgpdText(this.originalText, {
      categories: this.categories,
      style: this.selectedStyle
    });

    this.sanitizedText = sanitizedText;
    this.lastStats = stats;
    this.totalRedacted = totalRedacted;

    if (this.el.editorSanit) {
      this.el.editorSanit.value = sanitizedText;
    }

    this._updateMetadataAndAuditDisplay();

    if (showFeedbackToast) {
      this.showToast(
        totalRedacted > 0
          ? `LGPD: ${totalRedacted} dado(s) pessoal(is) higienizado(s)!`
          : 'Nenhum dado sensível detectado com as regras atuais.'
      );
    }
  }

  _updateMetadataAndAuditDisplay() {
    const textStats = countTextStats(this.originalText);
    const byteSize = new Blob([this.originalText]).size;

    if (this.el.docStatsSummary) {
      this.el.docStatsSummary.textContent =
        `${formatBytes(byteSize)} • ${textStats.lines} lin • ${this.totalRedacted} dado(s) omitido(s)`;
    }

    if (this.el.diagTotalBadge) {
      this.el.diagTotalBadge.textContent = `${this.totalRedacted} omitido(s)`;
      this.el.diagTotalBadge.classList.toggle('has-findings', this.totalRedacted > 0);
    }

    // Renderiza a lista de quebra por categoria no card de auditoria
    if (this.el.diagBreakdownList) {
      const entries = Object.entries(this.lastStats).filter(([, count]) => count > 0);
      if (entries.length === 0) {
        this.el.diagBreakdownList.innerHTML =
          '<span class="lgpd-diag-empty">Nenhum dado pessoal pendente de ocultação.</span>';
      } else {
        this.el.diagBreakdownList.innerHTML = entries
          .map(([label, count]) => `
            <div class="lgpd-diag-row">
              <span class="lgpd-diag-label">${label}:</span>
              <span class="lgpd-diag-count">${count}</span>
            </div>
          `)
          .join('');
      }
    }
  }

  async copySanitized() {
    if (!this.sanitizedText.trim()) {
      this.showToast('Nenhum texto para copiar.');
      return;
    }
    const ok = await copyToClipboard(this.sanitizedText);
    if (ok) {
      this.showToast('Texto higienizado copiado para a Área de Transferência!');
    } else {
      this.showToast('Falha ao copiar. Selecione o texto e use Ctrl+C.');
    }
  }

  downloadSanitized() {
    if (!this.sanitizedText.trim()) {
      this.showToast('Nenhum texto para download.');
      return;
    }

    const dotIdx = this.docName.lastIndexOf('.');
    const base = dotIdx > 0 ? this.docName.slice(0, dotIdx) : this.docName;
    const downloadName = `${base}_higienizado.txt`;

    const blob = new Blob([this.sanitizedText], { type: 'text/plain;charset=utf-8' });
    triggerFileDownload(blob, downloadName);
    this.showToast(`Arquivo baixado: ${downloadName}`);
  }

  closeDocument() {
    this.originalText = '';
    this.sanitizedText = '';
    this.lastStats = {};
    this.totalRedacted = 0;

    if (this.el.editorOrig) this.el.editorOrig.value = '';
    if (this.el.editorSanit) this.el.editorSanit.value = '';

    if (this.el.activeContainer) this.el.activeContainer.hidden = true;
    if (this.el.emptyState) this.el.emptyState.hidden = false;
  }
}

