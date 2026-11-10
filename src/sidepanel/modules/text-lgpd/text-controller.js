/**
 * Desk-Admin - Text, CSV, JSON & LGPD Redaction Controller (MODO 3 - CODIUM, VISIO & LEX)
 * Absorve e preserva integralmente as funcionalidades existentes de:
 *  - Anonimização LGPD (CPF, CNPJ, E-mail, Telefone, RG)
 *  - Transformações de Caixa (MAIÚSCULAS, minúsculas, Título, Limpar Espaços)
 *  - Busca e Substituição (com suporte a Regex)
 *  - Visualização segura de CSV em Tabela e Formatação/Minificação de JSON
 *  - Importação de rascunho pendente vindo do Popup
 */

import { storage } from '../../../utils/storage.js';
import { formatBytes, countTextStats, getDocumentCategory } from '../../../utils/formatters.js';
import { redactSensitiveData, findAndReplace } from '../../../utils/redactor.js';
import {
  readFileAsText,
  triggerFileDownload,
  copyToClipboard,
  parseCSV
} from '../../../utils/file-handlers.js';

export class TextLgpdController {
  /**
   * @param {Object} options
   * @param {Function} options.showToast
   * @param {Function} [options.onRequestModeSwitch]
   */
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.onRequestModeSwitch = options.onRequestModeSwitch || null;

    this.activeDoc = {
      name: 'documento.txt',
      category: 'text',
      mimeType: 'text/plain;charset=utf-8',
      textContent: ''
    };
    this.csvMode = 'text'; // 'text' | 'table'

    this._cacheElements();
    this._bindEvents();
    this._updateStatsAndControls();
  }

  _cacheElements() {
    this.el = {
      fileInput: document.getElementById('text-file-input'),
      btnImportFile: document.getElementById('btn-text-import'),
      btnNewBlank: document.getElementById('btn-text-clear'),
      docNameInput: document.getElementById('text-doc-name'),
      statSummary: document.getElementById('text-stat-summary'),

      // LGPD
      btnAnonymizeLgpd: document.getElementById('btn-anonymize-lgpd'),
      chkCpf: document.getElementById('chk-cpf'),
      chkCnpj: document.getElementById('chk-cnpj'),
      chkEmail: document.getElementById('chk-email'),
      chkPhone: document.getElementById('chk-phone'),
      chkRg: document.getElementById('chk-rg'),

      // Transformações
      btnCaseUpper: document.getElementById('btn-case-upper'),
      btnCaseLower: document.getElementById('btn-case-lower'),
      btnCaseTitle: document.getElementById('btn-case-title'),
      btnCleanSpaces: document.getElementById('btn-clean-spaces'),

      // Busca e Substituição
      findInput: document.getElementById('find-input'),
      replaceInput: document.getElementById('replace-input'),
      chkRegex: document.getElementById('chk-regex'),
      btnReplaceAll: document.getElementById('btn-replace-all'),

      // Controles contextuais CSV e JSON
      csvControls: document.getElementById('csv-controls'),
      btnToggleCsvView: document.getElementById('btn-toggle-csv-view'),
      jsonControls: document.getElementById('json-controls'),
      btnFormatJson: document.getElementById('btn-format-json'),
      btnMinifyJson: document.getElementById('btn-minify-json'),

      // Editor e Visualizador CSV
      textEditorWrap: document.getElementById('viewer-text-container'),
      textEditor: document.getElementById('text-editor'),
      csvViewerWrap: document.getElementById('viewer-csv-container'),
      csvTableTarget: document.getElementById('csv-table-target'),

      // Ações finais
      btnCopyContent: document.getElementById('btn-text-copy'),
      btnDownloadDoc: document.getElementById('btn-text-download')
    };
  }

  _bindEvents() {
    this.el.btnImportFile?.addEventListener('click', () => this.el.fileInput?.click());

    this.el.fileInput?.addEventListener('change', async (e) => {
      if (e.target.files?.length) {
        await this.loadTextFile(e.target.files[0]);
        this.el.fileInput.value = '';
      }
    });

    this.el.btnNewBlank?.addEventListener('click', () => {
      this.setDocument('documento.txt', '', 'text');
      this.showToast('Editor de texto limpo.');
    });

    this.el.docNameInput?.addEventListener('change', () => {
      const val = this.el.docNameInput.value.trim();
      if (val) {
        this.activeDoc.name = val;
        this.activeDoc.category = getDocumentCategory(val, '');
        this._updateStatsAndControls();
      }
    });

    this.el.textEditor?.addEventListener('input', () => {
      this.activeDoc.textContent = this.el.textEditor.value;
      this._updateStatsAndControls();
    });

    // LGPD e Transformações
    this.el.btnAnonymizeLgpd?.addEventListener('click', () => this.handleAnonymizeLgpd());
    this.el.btnCaseUpper?.addEventListener('click', () => this._transformText((t) => t.toUpperCase()));
    this.el.btnCaseLower?.addEventListener('click', () => this._transformText((t) => t.toLowerCase()));
    this.el.btnCaseTitle?.addEventListener('click', () => this._transformText((t) => this._toTitleCase(t)));
    this.el.btnCleanSpaces?.addEventListener('click', () => this.handleCleanSpaces());
    this.el.btnReplaceAll?.addEventListener('click', () => this.handleFindAndReplace());

    // CSV e JSON
    this.el.btnToggleCsvView?.addEventListener('click', () => this.toggleCsvMode());
    this.el.btnFormatJson?.addEventListener('click', () => this.handleFormatJson());
    this.el.btnMinifyJson?.addEventListener('click', () => this.handleMinifyJson());

    // Cópia e Download
    this.el.btnCopyContent?.addEventListener('click', () => this.handleCopyContent());
    this.el.btnDownloadDoc?.addEventListener('click', () => this.handleDownloadDoc());
  }

  /**
   * Verifica se há conteúdo enviado pelo rascunho do Popup
   */
  async checkPendingImports() {
    try {
      const data = await storage.get(['sidepanel_pending_import']);
      if (data.sidepanel_pending_import && data.sidepanel_pending_import.text) {
        const pendingText = data.sidepanel_pending_import.text;
        await storage.remove(['sidepanel_pending_import']);
        this.setDocument('rascunho_importado.txt', pendingText, 'text');
        if (typeof this.onRequestModeSwitch === 'function') {
          this.onRequestModeSwitch('text');
        }
        this.showToast('Rascunho importado para a aba Texto & LGPD.');
      }
    } catch (_) {}
  }

  async loadTextFile(file) {
    if (!file) return;
    try {
      const content = await readFileAsText(file);
      const category = getDocumentCategory(file.name, file.type);
      this.setDocument(file.name, content, category, file.type);
      this.showToast(`Arquivo "${file.name}" carregado.`);
    } catch (err) {
      this.showToast(`Erro ao ler arquivo: ${err.message}`);
    }
  }

  setDocument(name, content, category = 'text', mimeType = 'text/plain;charset=utf-8') {
    this.activeDoc = {
      name: name || 'documento.txt',
      category: ['text', 'csv', 'json'].includes(category) ? category : 'text',
      mimeType: mimeType || 'text/plain;charset=utf-8',
      textContent: content || ''
    };
    this.csvMode = 'text';

    if (this.el.docNameInput) this.el.docNameInput.value = this.activeDoc.name;
    if (this.el.textEditor) this.el.textEditor.value = this.activeDoc.textContent;
    if (this.el.textEditorWrap) this.el.textEditorWrap.hidden = false;
    if (this.el.csvViewerWrap) this.el.csvViewerWrap.hidden = true;
    if (this.el.btnToggleCsvView) {
      this.el.btnToggleCsvView.textContent = 'Visualizar Tabela CSV';
    }

    this._updateStatsAndControls();
  }

  _updateStatsAndControls() {
    const content = this.activeDoc.textContent || '';
    const byteSize = new Blob([content]).size;
    const stats = countTextStats(content);

    if (this.el.statSummary) {
      this.el.statSummary.textContent = `${formatBytes(byteSize)} • ${stats.lines} lin • ${stats.words} pal`;
    }

    if (this.el.csvControls) {
      this.el.csvControls.hidden = this.activeDoc.category !== 'csv';
    }
    if (this.el.jsonControls) {
      this.el.jsonControls.hidden = this.activeDoc.category !== 'json';
    }
  }

  handleAnonymizeLgpd() {
    const text = this.activeDoc.textContent || '';
    if (!text.trim()) {
      this.showToast('Insira ou carregue um texto para anonimizar.');
      return;
    }

    const options = {
      cpf: Boolean(this.el.chkCpf?.checked),
      cnpj: Boolean(this.el.chkCnpj?.checked),
      email: Boolean(this.el.chkEmail?.checked),
      phone: Boolean(this.el.chkPhone?.checked),
      rg: this.el.chkRg ? Boolean(this.el.chkRg.checked) : true
    };

    const { sanitizedText, stats, totalRedacted } = redactSensitiveData(text, options);
    if (totalRedacted === 0) {
      this.showToast('Nenhum dado sensível localizado com os filtros atuais.');
      return;
    }

    this.activeDoc.textContent = sanitizedText;
    if (this.el.textEditor) this.el.textEditor.value = sanitizedText;
    if (this.csvMode === 'table') {
      this._renderCsvTable(sanitizedText);
    }
    this._updateStatsAndControls();

    const summary = Object.entries(stats)
      .filter(([, count]) => count > 0)
      .map(([label, count]) => `${count} ${label}`)
      .join(', ');

    this.showToast(`LGPD: ${totalRedacted} item(ns) omitido(s) (${summary}).`);
  }

  _transformText(fn) {
    if (!this.activeDoc.textContent) return;
    this.activeDoc.textContent = fn(this.activeDoc.textContent);
    if (this.el.textEditor) this.el.textEditor.value = this.activeDoc.textContent;
    this._updateStatsAndControls();
  }

  _toTitleCase(str) {
    return str.toLowerCase().replace(/(?:^|\s)\S/g, (m) => m.toUpperCase());
  }

  handleCleanSpaces() {
    this._transformText((text) =>
      text
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trimEnd())
        .filter((line, i, arr) => line !== '' || (i > 0 && arr[i - 1] !== ''))
        .join('\n')
    );
    this.showToast('Espaços e linhas vazias excedentes removidos.');
  }

  handleFindAndReplace() {
    const text = this.activeDoc.textContent || '';
    if (!text) return;

    const findStr = this.el.findInput?.value || '';
    const replaceStr = this.el.replaceInput?.value || '';
    const useRegex = Boolean(this.el.chkRegex?.checked);

    if (!findStr) {
      this.showToast('Informe o termo a localizar.');
      return;
    }

    const { resultText, replacementsCount, error } = findAndReplace(
      text,
      findStr,
      replaceStr,
      false,
      useRegex
    );

    if (error) {
      this.showToast(`Expressão regular inválida: ${error}`);
      return;
    }

    this.activeDoc.textContent = resultText;
    if (this.el.textEditor) this.el.textEditor.value = resultText;
    this._updateStatsAndControls();
    this.showToast(`${replacementsCount} substituição(ões) realizada(s).`);
  }

  toggleCsvMode() {
    if (this.activeDoc.category !== 'csv') return;
    this.csvMode = this.csvMode === 'text' ? 'table' : 'text';

    if (this.csvMode === 'table') {
      if (this.el.btnToggleCsvView) this.el.btnToggleCsvView.textContent = 'Voltar ao Editor';
      if (this.el.textEditorWrap) this.el.textEditorWrap.hidden = true;
      if (this.el.csvViewerWrap) this.el.csvViewerWrap.hidden = false;
      this._renderCsvTable(this.activeDoc.textContent || '');
    } else {
      if (this.el.btnToggleCsvView) this.el.btnToggleCsvView.textContent = 'Visualizar Tabela CSV';
      if (this.el.csvViewerWrap) this.el.csvViewerWrap.hidden = true;
      if (this.el.textEditorWrap) this.el.textEditorWrap.hidden = false;
      if (this.el.textEditor) this.el.textEditor.value = this.activeDoc.textContent || '';
    }
  }

  _renderCsvTable(csvText) {
    if (!this.el.csvTableTarget) return;
    this.el.csvTableTarget.innerHTML = '';
    const rows = parseCSV(csvText);

    if (!rows.length) {
      this.el.csvTableTarget.textContent = 'CSV vazio.';
      return;
    }

    const table = document.createElement('table');
    table.className = 'csv-table';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    rows[0].forEach((col) => {
      const th = document.createElement('th');
      th.textContent = col;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let i = 1; i < rows.length; i++) {
      const tr = document.createElement('tr');
      rows[i].forEach((cell) => {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    this.el.csvTableTarget.appendChild(table);
  }

  handleFormatJson() {
    try {
      const parsed = JSON.parse(this.activeDoc.textContent || '');
      this.activeDoc.textContent = JSON.stringify(parsed, null, 2);
      if (this.el.textEditor) this.el.textEditor.value = this.activeDoc.textContent;
      this._updateStatsAndControls();
      this.showToast('JSON formatado.');
    } catch (e) {
      this.showToast(`Erro de sintaxe JSON: ${e.message}`);
    }
  }

  handleMinifyJson() {
    try {
      const parsed = JSON.parse(this.activeDoc.textContent || '');
      this.activeDoc.textContent = JSON.stringify(parsed);
      if (this.el.textEditor) this.el.textEditor.value = this.activeDoc.textContent;
      this._updateStatsAndControls();
      this.showToast('JSON minificado.');
    } catch (e) {
      this.showToast(`Erro de sintaxe JSON: ${e.message}`);
    }
  }

  async handleCopyContent() {
    const ok = await copyToClipboard(this.activeDoc.textContent || '');
    if (ok) {
      this.showToast('Texto copiado para a área de transferência.');
    }
  }

  handleDownloadDoc() {
    const name = this.el.docNameInput?.value.trim() || this.activeDoc.name || 'documento.txt';
    triggerFileDownload(this.activeDoc.textContent || '', name, this.activeDoc.mimeType);
    this.showToast(`Download iniciado: ${name}`);
  }
}

