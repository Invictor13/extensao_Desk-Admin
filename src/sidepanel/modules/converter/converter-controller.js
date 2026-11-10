/**
 * Desk-Admin - Local File Converter Controller (MODO 2 - CODIUM & VISIO)
 * Conversão documental e estrutural 100% local:
 *  - Imagens (PNG/JPG/WebP) -> Documento PDF consolidado (via pdf-lib)
 *  - Imagem -> Outro formato de Imagem (PNG, JPEG, WebP via Canvas)
 *  - Dados Tabulares: CSV <-> JSON
 */

import { getPdfLib } from '../../../services/pdf/pdf-engine.js';
import {
  readFileAsText,
  readFileAsDataURL,
  triggerFileDownload,
  parseCSV,
  releaseCanvasMemory
} from '../../../utils/file-handlers.js';
import { formatBytes } from '../../../utils/formatters.js';

export class ConverterController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.files = [];
    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      dropzone: document.getElementById('conv-dropzone'),
      fileInput: document.getElementById('conv-file-input'),
      btnBrowse: document.getElementById('btn-conv-browse'),
      filesPanel: document.getElementById('conv-files-panel'),
      filesCount: document.getElementById('conv-files-count'),
      filesList: document.getElementById('conv-files-list'),
      btnClearFiles: document.getElementById('btn-conv-clear'),
      targetFormatSelect: document.getElementById('conv-target-format'),
      btnExecute: document.getElementById('btn-conv-execute'),
      statusBox: document.getElementById('conv-status-box')
    };
  }

  _bindEvents() {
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

    this.el.btnClearFiles?.addEventListener('click', () => this.clearFiles());
    this.el.btnExecute?.addEventListener('click', () => this.executeConversion());
  }

  addFiles(newFiles) {
    for (const file of newFiles) {
      const exists = this.files.some(
        (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
      );
      if (!exists) {
        this.files.push(file);
      }
    }
    this._syncTargetOptions();
    this._renderList();
  }

  clearFiles() {
    this.files = [];
    if (this.el.statusBox) {
      this.el.statusBox.hidden = true;
    }
    this._renderList();
  }

  _syncTargetOptions() {
    if (!this.el.targetFormatSelect || this.files.length === 0) return;
    const firstExt = (this.files[0].name.split('.').pop() || '').toLowerCase();

    if (['png', 'jpg', 'jpeg', 'webp'].includes(firstExt)) {
      this.el.targetFormatSelect.value = 'pdf';
    } else if (firstExt === 'csv') {
      this.el.targetFormatSelect.value = 'json';
    } else if (firstExt === 'json') {
      this.el.targetFormatSelect.value = 'csv';
    }
  }

  _renderList() {
    if (!this.el.filesPanel || !this.el.filesList) return;

    this.el.filesList.innerHTML = '';

    if (this.files.length === 0) {
      this.el.filesPanel.hidden = true;
      if (this.el.btnExecute) this.el.btnExecute.disabled = true;
      return;
    }

    this.el.filesPanel.hidden = false;
    if (this.el.btnExecute) this.el.btnExecute.disabled = false;
    if (this.el.filesCount) this.el.filesCount.textContent = String(this.files.length);

    this.files.forEach((file, idx) => {
      const li = document.createElement('li');
      li.className = 'compact-file-item';

      const info = document.createElement('div');
      info.className = 'compact-file-info';

      const name = document.createElement('span');
      name.className = 'compact-file-name';
      name.textContent = file.name;
      name.title = file.name;

      const meta = document.createElement('span');
      meta.className = 'compact-file-meta';
      meta.textContent = formatBytes(file.size);

      info.appendChild(name);
      info.appendChild(meta);

      const btnRem = document.createElement('button');
      btnRem.type = 'button';
      btnRem.className = 'btn-icon-sm';
      btnRem.textContent = '✕';
      btnRem.title = `Remover ${file.name}`;
      btnRem.addEventListener('click', () => {
        this.files.splice(idx, 1);
        this._renderList();
      });

      li.appendChild(info);
      li.appendChild(btnRem);
      this.el.filesList.appendChild(li);
    });
  }

  async executeConversion() {
    if (this.files.length === 0) return;

    const targetFormat = this.el.targetFormatSelect?.value || 'pdf';
    if (this.el.btnExecute) this.el.btnExecute.disabled = true;

    try {
      if (targetFormat === 'pdf') {
        await this._convertImagesToPdf();
      } else if (['png', 'jpeg', 'webp'].includes(targetFormat)) {
        await this._convertImagesFormat(targetFormat);
      } else if (targetFormat === 'json') {
        await this._convertCsvToJson();
      } else if (targetFormat === 'csv') {
        await this._convertJsonToCsv();
      }
    } catch (err) {
      this._showStatus(`Erro na conversão: ${err.message}`, true);
      this.showToast(`Falha na conversão: ${err.message}`);
    } finally {
      if (this.el.btnExecute) this.el.btnExecute.disabled = this.files.length === 0;
    }
  }

  async _convertImagesToPdf() {
    const PDFLib = await getPdfLib();
    const { PDFDocument } = PDFLib;
    const pdfDoc = await PDFDocument.create();
    let addedCount = 0;

    for (const file of this.files) {
      const dataUrl = await readFileAsDataURL(file);
      const { jpegBytes, width, height } = await this._rasterizeImageToJpeg(dataUrl);
      const img = await pdfDoc.embedJpg(jpegBytes);
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(img, { x: 0, y: 0, width, height });
      addedCount++;
    }

    if (addedCount === 0) {
      throw new Error('Nenhuma imagem compatível selecionada.');
    }

    const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
    const baseName = this.files[0].name.replace(/\.[^.]+$/, '');
    const outName = this.files.length > 1 ? `${baseName}_e_outros.pdf` : `${baseName}.pdf`;

    triggerFileDownload(new Uint8Array(pdfBytes), outName, 'application/pdf');
    this._showStatus(`PDF gerado com ${addedCount} página(s): "${outName}".`, false);
    this.showToast(`Convertido para PDF: ${outName}`);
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
          0.88
        );
      };
      img.onerror = () => reject(new Error('Arquivo não é uma imagem suportada pelo navegador.'));
      img.src = dataUrl;
    });
  }

  async _convertImagesFormat(targetFormat) {
    const mime = `image/${targetFormat}`;
    const ext = targetFormat === 'jpeg' ? 'jpg' : targetFormat;

    for (const file of this.files) {
      const dataUrl = await readFileAsDataURL(file);
      const blob = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (targetFormat === 'jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (b) => {
              releaseCanvasMemory(canvas);
              if (b) resolve(b);
              else reject(new Error('Falha ao converter formato de imagem.'));
            },
            mime,
            0.9
          );
        };
        img.onerror = () => reject(new Error(`Arquivo inválido para conversão de imagem: ${file.name}`));
        img.src = dataUrl;
      });

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.${ext}`;
      triggerFileDownload(blob, outName, mime);
    }

    this._showStatus(`${this.files.length} imagem(ns) convertida(s) para ${ext.toUpperCase()}.`, false);
    this.showToast('Conversão de imagem concluída.');
  }

  async _convertCsvToJson() {
    for (const file of this.files) {
      const text = await readFileAsText(file);
      const rows = parseCSV(text);
      if (rows.length < 1) {
        throw new Error(`O arquivo CSV "${file.name}" está vazio.`);
      }
      const headers = rows[0].map((h, i) => h || `col_${i + 1}`);
      const records = rows.slice(1).map((row) => {
        const obj = {};
        headers.forEach((h, i) => {
          obj[h] = row[i] !== undefined ? row[i] : '';
        });
        return obj;
      });

      const jsonStr = JSON.stringify(records, null, 2);
      const outName = `${file.name.replace(/\.[^.]+$/, '')}.json`;
      triggerFileDownload(jsonStr, outName, 'application/json;charset=utf-8');
    }
    this._showStatus('Conversão de CSV para JSON concluída.', false);
    this.showToast('CSV convertido para JSON.');
  }

  async _convertJsonToCsv() {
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
        if (str.includes(';') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const csvLines = [
        headers.map(escapeCsv).join(';'),
        ...arr.map((row) => headers.map((h) => escapeCsv(row[h])).join(';'))
      ];

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.csv`;
      triggerFileDownload(csvLines.join('\r\n'), outName, 'text/csv;charset=utf-8');
    }
    this._showStatus('Conversão de JSON para CSV concluída.', false);
    this.showToast('JSON convertido para CSV.');
  }

  _showStatus(msg, isError = false) {
    if (!this.el.statusBox) return;
    this.el.statusBox.hidden = false;
    this.el.statusBox.textContent = msg;
    this.el.statusBox.className = `status-notice ${isError ? 'notice-error' : 'notice-success'}`;
  }
}

