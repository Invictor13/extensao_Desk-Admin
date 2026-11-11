/**
 * Desk-Admin - Local File Converter Controller (PR 11 — CODIUM, VISIO & LEX)
 * Conversão multiformato 100% Client-Side no navegador:
 *  1. ÁUDIO: Áudios de WhatsApp e gravações (.ogg, .opus, .m4a, .aac, .mp3) ➔ WAV Universal via Web Audio API.
 *  2. IMAGENS: PNG, JPG, WebP, AVIF ➔ PDF Consolidado (pdf-lib) ou conversão cruzada entre formatos (Canvas).
 *  3. DADOS: CSV ⇄ JSON com auto-detecção de delimitador brasileiro (;) e cópia direta para Excel/Sheets.
 *
 * Princípios Pétreos:
 *  - 100% Client-Side, zero requisições externas ou telemetria.
 *  - Ergonomia limpa, tipografia legível (13-14px), sem jargões de IA.
 *  - Descarte rigoroso de memória (Blob URLs, AudioContext e Canvas).
 */

import { getPdfLib } from '../../../services/pdf/pdf-engine.js';
import { convertAudioToWav, formatAudioDuration } from '../../../services/audio/audio-converter.js';
import {
  readFileAsText,
  readFileAsDataURL,
  triggerFileDownload,
  parseCSV,
  releaseCanvasMemory,
  copyToClipboard
} from '../../../utils/file-handlers.js';
import { formatBytes } from '../../../utils/formatters.js';

const AUDIO_EXTS = ['ogg', 'opus', 'm4a', 'aac', 'webm', 'mp3', 'wav'];
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp', 'gif', 'svg'];
const DATA_EXTS = ['csv', 'tsv', 'json'];

export class ConverterController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.files = [];
    this.activeCategory = 'empty'; // 'audio' | 'images' | 'data' | 'mixed'
    this.previewAudioUrls = new Map(); // fileId -> blobUrl

    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      // Containers de Estado
      emptyState: document.getElementById('conv-empty-state'),
      activeState: document.getElementById('conv-active-state'),
      dropzone: document.getElementById('conv-dropzone'),
      fileInput: document.getElementById('conv-file-input'),
      btnBrowse: document.getElementById('btn-conv-browse'),

      // Topo do painel ativo
      categoryBadge: document.getElementById('conv-category-badge'),
      summaryText: document.getElementById('conv-summary-text'),
      btnClearAll: document.getElementById('btn-conv-clear-all'),

      // Lista de arquivos
      filesList: document.getElementById('conv-files-list'),

      // Prévia Tabular (Dados)
      dataPreviewBox: document.getElementById('conv-data-preview-box'),
      dataPreviewTable: document.getElementById('conv-data-preview-table'),
      btnCopyExcel: document.getElementById('btn-conv-copy-excel'),

      // Painel de Configurações & Ação
      targetFormatSelect: document.getElementById('conv-target-format'),
      formatHint: document.getElementById('conv-format-hint'),
      btnExecute: document.getElementById('btn-conv-execute'),

      // Barra de Progresso
      progressBox: document.getElementById('conv-progress-box'),
      progressFill: document.getElementById('conv-progress-fill'),
      progressMsg: document.getElementById('conv-progress-msg'),
      progressPercent: document.getElementById('conv-progress-percent'),

      // Card de Resultado
      resultCard: document.getElementById('conv-result-card'),
      resultTitle: document.getElementById('conv-result-title'),
      resultStats: document.getElementById('conv-result-stats'),
      btnResultDismiss: document.getElementById('btn-conv-result-dismiss')
    };
  }

  _bindEvents() {
    // Abertura do seletor de arquivos
    this.el.btnBrowse?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.el.fileInput?.click();
    });

    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', (e) => {
        if (e.target !== this.el.btnBrowse) {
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
        if (e.dataTransfer?.files?.length) {
          this.addFiles(Array.from(e.dataTransfer.files));
        }
      });
    }

    this.el.fileInput?.addEventListener('change', (e) => {
      if (e.target.files?.length) {
        this.addFiles(Array.from(e.target.files));
        this.el.fileInput.value = '';
      }
    });

    this.el.btnClearAll?.addEventListener('click', () => this.clearFiles());
    this.el.btnExecute?.addEventListener('click', () => this.executeConversion());
    this.el.btnCopyExcel?.addEventListener('click', () => this.copyDataToClipboard());
    this.el.btnResultDismiss?.addEventListener('click', () => this._hideResultCard());

    // Atualiza dica ao mudar o formato alvo
    this.el.targetFormatSelect?.addEventListener('change', () => {
      this._updateFormatHint();
    });
  }

  /**
   * Adiciona novos arquivos à esteira do conversor
   * @param {File[]} newFiles
   */
  addFiles(newFiles) {
    if (!newFiles || newFiles.length === 0) return;

    for (const file of newFiles) {
      const exists = this.files.some(
        (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
      );
      if (!exists) {
        this.files.push(file);
      }
    }

    this._detectCategory();
    this._syncTargetOptions();
    this._renderUI();
  }

  /**
   * Limpa a esteira e descarta recursos de memória
   */
  clearFiles() {
    this._cleanupAudioPreviewUrls();
    this.files = [];
    this.activeCategory = 'empty';
    this._hideResultCard();
    this._hideProgress();
    this._renderUI();
  }

  /**
   * Detecta a categoria dominante dos arquivos selecionados
   */
  _detectCategory() {
    if (this.files.length === 0) {
      this.activeCategory = 'empty';
      return;
    }

    const exts = this.files.map((f) => (f.name.split('.').pop() || '').toLowerCase());
    const hasAudio = exts.some((e) => AUDIO_EXTS.includes(e));
    const hasImage = exts.some((e) => IMAGE_EXTS.includes(e));
    const hasData = exts.some((e) => DATA_EXTS.includes(e));

    const trueCount = (hasAudio ? 1 : 0) + (hasImage ? 1 : 0) + (hasData ? 1 : 0);
    if (trueCount > 1) {
      this.activeCategory = 'mixed';
    } else if (hasAudio) {
      this.activeCategory = 'audio';
    } else if (hasImage) {
      this.activeCategory = 'images';
    } else if (hasData) {
      this.activeCategory = 'data';
    } else {
      this.activeCategory = 'mixed';
    }
  }

  /**
   * Atualiza as opções do dropdown com base na categoria detectada
   */
  _syncTargetOptions() {
    if (!this.el.targetFormatSelect) return;
    const select = this.el.targetFormatSelect;
    select.innerHTML = '';

    if (this.activeCategory === 'audio') {
      this._addOption(select, 'wav', 'WAV Universal (Compatível com WhatsApp e qualquer player Windows)', true);
    } else if (this.activeCategory === 'images') {
      this._addOption(select, 'pdf', 'Documento PDF Consolidado (Juntar em 1 PDF)', true);
      this._addOption(select, 'png', 'Imagem PNG (Sem perda de nitidez)');
      this._addOption(select, 'jpeg', 'Imagem JPG (Fundo branco para formulários)');
      this._addOption(select, 'webp', 'Imagem WebP (Compacta e moderna)');
      this._addOption(select, 'avif', 'Imagem AVIF (Alta eficiência)');
    } else if (this.activeCategory === 'data') {
      const firstExt = (this.files[0]?.name.split('.').pop() || '').toLowerCase();
      if (firstExt === 'json') {
        this._addOption(select, 'csv_br', 'Planilha CSV (Padrão Brasil - Ponto e Vírgula ";")', true);
        this._addOption(select, 'csv_intl', 'Planilha CSV (Padrão Internacional - Vírgula ",")');
      } else {
        this._addOption(select, 'json', 'Dados JSON Formatados', true);
        this._addOption(select, 'csv_br', 'Padronizar CSV (Padrão Brasil ";")');
      }
    } else {
      // Misto ou genérico
      this._addOption(select, 'pdf', 'Documento PDF Consolidado', true);
      this._addOption(select, 'png', 'Imagem PNG');
      this._addOption(select, 'jpeg', 'Imagem JPG');
      this._addOption(select, 'wav', 'Áudio WAV Universal');
      this._addOption(select, 'json', 'Dados JSON');
    }

    this._updateFormatHint();
  }

  _addOption(select, val, text, selected = false) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = text;
    opt.selected = selected;
    select.appendChild(opt);
  }

  _updateFormatHint() {
    if (!this.el.formatHint || !this.el.targetFormatSelect) return;
    const val = this.el.targetFormatSelect.value;
    const hints = {
      wav: 'Áudio sem perda 16-bit PCM: reproduz nativamente no WhatsApp, PJe, e-CAC e sistemas corporativos.',
      pdf: 'Consolida todas as imagens em páginas proporcionais dentro de um único PDF limpo.',
      png: 'Preserva transparências e qualidade máxima de gráficos e impressões.',
      jpeg: 'Ideal para upload em portais web. Aplica fundo branco sólido onde havia transparência.',
      webp: 'Redução significativa de tamanho mantendo alta fidelidade visual.',
      avif: 'Compressão de última geração com alta preservação de cores.',
      json: 'Estrutura de dados organizada em array de objetos com recuo de 2 espaços.',
      csv_br: 'Compatível diretamente com o Excel em português sem quebrar colunas (separador ";").',
      csv_intl: 'Padrão internacional com separador vírgula (",") para bancos de dados.'
    };
    this.el.formatHint.textContent = hints[val] || 'Conversão processada 100% no seu computador.';
  }

  /**
   * Renderiza a interface do conversor conforme o estado dos arquivos
   */
  async _renderUI() {
    const hasFiles = this.files.length > 0;

    if (this.el.emptyState) this.el.emptyState.hidden = hasFiles;
    if (this.el.activeState) this.el.activeState.hidden = !hasFiles;

    if (!hasFiles) {
      if (this.el.dataPreviewBox) this.el.dataPreviewBox.hidden = true;
      return;
    }

    // Atualiza cabeçalho com a categoria
    if (this.el.categoryBadge) {
      const badges = {
        audio: '🎵 Áudios WhatsApp',
        images: '🖼️ Imagens',
        data: '📊 Planilhas & Dados',
        mixed: '📁 Arquivos Mistos'
      };
      this.el.categoryBadge.textContent = badges[this.activeCategory] || 'Arquivos';
    }

    if (this.el.summaryText) {
      const count = this.files.length;
      const totalBytes = this.files.reduce((acc, f) => acc + f.size, 0);
      this.el.summaryText.textContent = `${count} ${count === 1 ? 'arquivo selecionado' : 'arquivos selecionados'} • ${formatBytes(totalBytes)}`;
    }

    // Renderiza lista de cartões de arquivos
    this._renderFilesList();

    // Se for dado tabular (CSV), tenta montar mini-preview
    if (this.activeCategory === 'data') {
      await this._renderDataPreview();
    } else if (this.el.dataPreviewBox) {
      this.el.dataPreviewBox.hidden = true;
    }
  }

  _renderFilesList() {
    if (!this.el.filesList) return;
    this.el.filesList.innerHTML = '';

    this.files.forEach((file, idx) => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const isAudio = AUDIO_EXTS.includes(ext);

      const li = document.createElement('li');
      li.className = 'conv-file-card';

      // Ícone do tipo
      const iconWrap = document.createElement('div');
      iconWrap.className = 'conv-file-icon';
      if (isAudio) iconWrap.textContent = '🎵';
      else if (IMAGE_EXTS.includes(ext)) iconWrap.textContent = '🖼️';
      else if (DATA_EXTS.includes(ext)) iconWrap.textContent = '📊';
      else iconWrap.textContent = '📄';

      // Dados do arquivo
      const metaWrap = document.createElement('div');
      metaWrap.className = 'conv-file-meta-wrap';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'conv-file-name';
      nameSpan.textContent = file.name;
      nameSpan.title = file.name;

      const sizeSpan = document.createElement('span');
      sizeSpan.className = 'conv-file-size';
      sizeSpan.textContent = `${formatBytes(file.size)} • ${ext.toUpperCase()}`;

      metaWrap.appendChild(nameSpan);
      metaWrap.appendChild(sizeSpan);

      // Se for áudio, adiciona mini player HTML5 nativo
      if (isAudio) {
        let blobUrl = this.previewAudioUrls.get(file);
        if (!blobUrl) {
          blobUrl = URL.createObjectURL(file);
          this.previewAudioUrls.set(file, blobUrl);
        }
        const audioEl = document.createElement('audio');
        audioEl.controls = true;
        audioEl.preload = 'metadata';
        audioEl.src = blobUrl;
        audioEl.className = 'conv-audio-mini-player';
        metaWrap.appendChild(audioEl);
      }

      // Botão de remoção
      const btnRemove = document.createElement('button');
      btnRemove.type = 'button';
      btnRemove.className = 'btn-icon-remove';
      btnRemove.textContent = '✕';
      btnRemove.title = `Remover ${file.name}`;
      btnRemove.addEventListener('click', () => {
        this._removeFileAt(idx);
      });

      li.appendChild(iconWrap);
      li.appendChild(metaWrap);
      li.appendChild(btnRemove);

      this.el.filesList.appendChild(li);
    });
  }

  _removeFileAt(idx) {
    const removed = this.files.splice(idx, 1)[0];
    if (removed && this.previewAudioUrls.has(removed)) {
      URL.revokeObjectURL(this.previewAudioUrls.get(removed));
      this.previewAudioUrls.delete(removed);
    }
    this._detectCategory();
    this._syncTargetOptions();
    this._renderUI();
  }

  _cleanupAudioPreviewUrls() {
    for (const url of this.previewAudioUrls.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    this.previewAudioUrls.clear();
  }

  /**
   * Renderiza a prévia das primeiras linhas de CSV/JSON
   */
  async _renderDataPreview() {
    if (!this.el.dataPreviewBox || !this.el.dataPreviewTable || this.files.length === 0) return;

    try {
      const file = this.files[0];
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const text = await readFileAsText(file);

      let rows = [];
      if (ext === 'json') {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        if (arr.length && typeof arr[0] === 'object' && arr[0] !== null) {
          const headers = Object.keys(arr[0]);
          rows = [headers, ...arr.slice(0, 5).map((obj) => headers.map((h) => obj[h]))];
        }
      } else {
        rows = parseCSV(text).slice(0, 6);
      }

      if (rows.length < 1) {
        this.el.dataPreviewBox.hidden = true;
        return;
      }

      this.el.dataPreviewTable.innerHTML = '';
      const [headerRow, ...bodyRows] = rows;

      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');
      headerRow.forEach((h) => {
        const th = document.createElement('th');
        th.textContent = String(h || '');
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);
      this.el.dataPreviewTable.appendChild(thead);

      const tbody = document.createElement('tbody');
      bodyRows.forEach((row) => {
        const tr = document.createElement('tr');
        row.forEach((cell) => {
          const td = document.createElement('td');
          td.textContent = cell !== undefined && cell !== null ? String(cell) : '';
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      this.el.dataPreviewTable.appendChild(tbody);

      this.el.dataPreviewBox.hidden = false;
    } catch (_) {
      this.el.dataPreviewBox.hidden = true;
    }
  }

  /**
   * Copia dados tabulares diretamente formatados para colar no Excel/Sheets
   */
  async _copyDataToClipboard() {
    if (this.files.length === 0) return;
    try {
      const file = this.files[0];
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const text = await readFileAsText(file);

      let tabSeparated = '';
      if (ext === 'json') {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        if (!arr.length) throw new Error('JSON vazio.');
        const headers = Object.keys(arr[0]);
        tabSeparated = [
          headers.join('\t'),
          ...arr.map((item) => headers.map((h) => String(item[h] ?? '')).join('\t'))
        ].join('\r\n');
      } else {
        const rows = parseCSV(text);
        tabSeparated = rows.map((r) => r.join('\t')).join('\r\n');
      }

      const success = await copyToClipboard(tabSeparated);
      if (success) {
        this.showToast('📋 Copiado! Cole diretamente em uma célula do Excel ou Google Sheets.');
      } else {
        throw new Error('Permissão da área de transferência negada.');
      }
    } catch (err) {
      this.showToast(`Erro ao copiar: ${err.message}`);
    }
  }

  // ==========================================================================
  // PIPELINE DE EXECUÇÃO DE CONVERSÃO
  // ==========================================================================

  async executeConversion() {
    if (this.files.length === 0) return;
    const targetFormat = this.el.targetFormatSelect?.value || 'wav';

    this._hideResultCard();
    this._showProgress('Iniciando conversão...', 10);
    if (this.el.btnExecute) this.el.btnExecute.disabled = true;

    try {
      if (targetFormat === 'wav') {
        await this._processAudioConversion();
      } else if (targetFormat === 'pdf') {
        await this._processImagesToPdf();
      } else if (['png', 'jpeg', 'webp', 'avif'].includes(targetFormat)) {
        await this._processImagesCrossFormat(targetFormat);
      } else if (targetFormat === 'json') {
        await this._processCsvToJson();
      } else if (targetFormat === 'csv_br' || targetFormat === 'csv_intl') {
        const delim = targetFormat === 'csv_br' ? ';' : ',';
        await this._processJsonToCsv(delim);
      }
    } catch (err) {
      this._hideProgress();
      this._showResultCard('Erro na Conversão', err.message, true);
      this.showToast(`Falha: ${err.message}`);
    } finally {
      if (this.el.btnExecute) this.el.btnExecute.disabled = this.files.length === 0;
    }
  }

  /**
   * Converte arquivos de áudio para WAV 16-bit PCM
   */
  async _processAudioConversion() {
    let convertedCount = 0;
    let totalOrigBytes = 0;
    let totalConvBytes = 0;
    let lastDuration = 0;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = Math.round(((i + 1) / this.files.length) * 80);
      this._showProgress(`Convertendo áudio ${i + 1} de ${this.files.length}: "${file.name}"...`, pct);

      const result = await convertAudioToWav(file, (subPct) => {
        this._showProgress(`Processando "${file.name}"...`, Math.max(pct, subPct));
      });

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outName = `${baseName}.wav`;

      triggerFileDownload(result.blob, outName, 'audio/wav');
      convertedCount++;
      totalOrigBytes += result.originalSize;
      totalConvBytes += result.convertedSize;
      lastDuration = result.duration;
    }

    this._hideProgress();
    const statsText =
      convertedCount === 1
        ? `Duração: ${formatAudioDuration(lastDuration)} • Tamanho: ${formatBytes(totalConvBytes)}`
        : `${convertedCount} áudios convertidos com sucesso para WAV.`;

    this._showResultCard('Áudio Convertido com Sucesso!', statsText, false);
    this.showToast(`Áudio exportado em formato WAV universal.`);
  }

  /**
   * Converte múltiplas imagens para 1 PDF consolidado
   */
  async _processImagesToPdf() {
    this._showProgress('Carregando motor PDF...', 20);
    const PDFLib = await getPdfLib();
    const { PDFDocument } = PDFLib;
    const pdfDoc = await PDFDocument.create();
    let addedCount = 0;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = 20 + Math.round(((i + 1) / this.files.length) * 60);
      this._showProgress(`Inserindo imagem ${i + 1} de ${this.files.length}...`, pct);

      const dataUrl = await readFileAsDataURL(file);
      const { jpegBytes, width, height } = await this._rasterizeImageToJpeg(dataUrl);
      const embeddedImg = await pdfDoc.embedJpg(jpegBytes);

      // Cria página com as dimensões proporcionais da imagem
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
      addedCount++;
    }

    if (addedCount === 0) {
      throw new Error('Nenhuma imagem válida para consolidação em PDF.');
    }

    this._showProgress('Finalizando documento PDF...', 90);
    const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
    const baseName = this.files[0].name.replace(/\.[^.]+$/, '');
    const outName = this.files.length > 1 ? `${baseName}_consolidado.pdf` : `${baseName}.pdf`;

    triggerFileDownload(new Uint8Array(pdfBytes), outName, 'application/pdf');
    this._hideProgress();

    this._showResultCard(
      'PDF Gerado com Sucesso!',
      `${addedCount} página(s) consolidada(s) em "${outName}" (${formatBytes(pdfBytes.byteLength)}).`,
      false
    );
    this.showToast(`PDF criado: ${outName}`);
  }

  _rasterizeImageToJpeg(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 800;
        canvas.height = img.height || 600;
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          async (blob) => {
            try {
              if (!blob) throw new Error('Falha ao codificar imagem no Canvas.');
              const buf = await blob.arrayBuffer();
              resolve({
                jpegBytes: new Uint8Array(buf),
                width: img.width,
                height: img.height
              });
            } catch (e) {
              reject(e);
            } finally {
              releaseCanvasMemory(canvas);
            }
          },
          'image/jpeg',
          0.9
        );
      };
      img.onerror = () => reject(new Error('Imagem inválida ou corrompida.'));
      img.src = dataUrl;
    });
  }

  /**
   * Converte imagens para outro formato (PNG, JPEG, WebP, AVIF)
   */
  async _processImagesCrossFormat(targetFormat) {
    const mime = `image/${targetFormat}`;
    const ext = targetFormat === 'jpeg' ? 'jpg' : targetFormat;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = Math.round(((i + 1) / this.files.length) * 85);
      this._showProgress(`Convertendo imagem ${i + 1} de ${this.files.length}: "${file.name}"...`, pct);

      const dataUrl = await readFileAsDataURL(file);
      const blob = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');

          // Fundo branco se for JPEG para não ficar preto em transparências
          if (targetFormat === 'jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0);

          canvas.toBlob(
            (b) => {
              releaseCanvasMemory(canvas);
              if (b) resolve(b);
              else reject(new Error(`O formato "${ext.toUpperCase()}" não é suportado pelo seu navegador.`));
            },
            mime,
            0.9
          );
        };
        img.onerror = () => reject(new Error(`Arquivo de imagem inválido: ${file.name}`));
        img.src = dataUrl;
      });

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outName = `${baseName}.${ext}`;
      triggerFileDownload(blob, outName, mime);
    }

    this._hideProgress();
    this._showResultCard(
      'Conversão de Imagem Concluída!',
      `${this.files.length} arquivo(s) convertido(s) para ${ext.toUpperCase()}.`,
      false
    );
    this.showToast(`Imagens convertidas para ${ext.toUpperCase()}.`);
  }

  /**
   * Converte CSV para JSON
   */
  async _processCsvToJson() {
    for (const file of this.files) {
      const text = await readFileAsText(file);
      const rows = parseCSV(text);
      if (rows.length < 1) throw new Error(`O arquivo CSV "${file.name}" está vazio.`);

      const headers = rows[0].map((h, i) => h || `coluna_${i + 1}`);
      const records = rows.slice(1).map((row) => {
        const obj = {};
        headers.forEach((h, i) => {
          obj[h] = row[i] !== undefined ? row[i] : '';
        });
        return obj;
      });

      const jsonStr = JSON.stringify(records, null, 2);
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outName = `${baseName}.json`;

      triggerFileDownload(jsonStr, outName, 'application/json;charset=utf-8');
    }

    this._hideProgress();
    this._showResultCard('CSV Convertido para JSON!', `${this.files.length} arquivo(s) exportado(s).`, false);
    this.showToast('CSV convertido para JSON.');
  }

  /**
   * Converte JSON para CSV com delimitador configurável
   */
  async _processJsonToCsv(delimiter = ';') {
    for (const file of this.files) {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      if (!arr.length || typeof arr[0] !== 'object' || arr[0] === null) {
        throw new Error(`Estrutura JSON em "${file.name}" não é tabular.`);
      }

      const headers = Array.from(
        arr.reduce((set, item) => {
          Object.keys(item || {}).forEach((k) => set.add(k));
          return set;
        }, new Set())
      );

      const escapeCsv = (val) => {
        const str = val === null || val === undefined ? '' : String(val);
        if (str.includes(delimiter) || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const csvLines = [
        headers.map(escapeCsv).join(delimiter),
        ...arr.map((row) => headers.map((h) => escapeCsv(row[h])).join(delimiter))
      ];

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const outName = `${baseName}.csv`;

      triggerFileDownload(csvLines.join('\r\n'), outName, 'text/csv;charset=utf-8');
    }

    this._hideProgress();
    this._showResultCard(
      'JSON Convertido para CSV!',
      `Separador utilizado: "${delimiter}". Compatível com Excel.`,
      false
    );
    this.showToast('JSON convertido para CSV.');
  }

  // ==========================================================================
  // HELPERS DE PROGRESSO E STATUS
  // ==========================================================================

  _showProgress(msg, percent = 50) {
    if (!this.el.progressBox) return;
    this.el.progressBox.hidden = false;
    if (this.el.progressMsg) this.el.progressMsg.textContent = msg;
    if (this.el.progressFill) this.el.progressFill.style.width = `${percent}%`;
    if (this.el.progressPercent) this.el.progressPercent.textContent = `${percent}%`;
  }

  _hideProgress() {
    if (this.el.progressBox) this.el.progressBox.hidden = true;
  }

  _showResultCard(title, stats, isError = false) {
    if (!this.el.resultCard) return;
    this.el.resultCard.hidden = false;
    this.el.resultCard.className = `conv-result-card ${isError ? 'is-error' : 'is-success'}`;
    if (this.el.resultTitle) this.el.resultTitle.textContent = title;
    if (this.el.resultStats) this.el.resultStats.textContent = stats;
  }

  _hideResultCard() {
    if (this.el.resultCard) this.el.resultCard.hidden = true;
  }
}
