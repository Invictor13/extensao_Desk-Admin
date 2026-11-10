/**
 * Desk-Admin - Image Manipulation Controller (MODO 4 - CODIUM & VISIO)
 * Absorve e preserva as ferramentas existentes de manipulação de imagens:
 *  - Rotação 90° esquerda / direita
 *  - Filtro de digitalização Preto & Branco (Escala de Cinza) e Inversão
 *  - Reset para o original e exportação preservando o arquivo de entrada
 */

import {
  readFileAsDataURL,
  processImageCanvas,
  triggerFileDownload,
  revokeDocumentViewUrls
} from '../../../utils/file-handlers.js';
import { formatBytes } from '../../../utils/formatters.js';

export class ImageToolsController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.activeImage = null; // { id, name, originalSize, currentSize, originalDataUrl, currentDataUrl, processedBlob, rotation, filters }
    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      emptyState: document.getElementById('img-empty-state'),
      activeContainer: document.getElementById('img-active-container'),
      dropzone: document.getElementById('img-dropzone'),
      fileInput: document.getElementById('img-file-input'),
      btnBrowse: document.getElementById('btn-img-browse'),

      imgName: document.getElementById('img-doc-name'),
      imgStats: document.getElementById('img-doc-stats'),
      btnClose: document.getElementById('btn-img-close'),

      btnRotateLeft: document.getElementById('btn-rotate-left'),
      btnRotateRight: document.getElementById('btn-rotate-right'),
      btnFilterGrayscale: document.getElementById('btn-filter-grayscale'),
      btnFilterInvert: document.getElementById('btn-filter-invert'),
      btnResetImage: document.getElementById('btn-reset-image'),

      imagePreview: document.getElementById('image-preview'),
      btnDownload: document.getElementById('btn-img-download')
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
          this.loadImageFile(e.dataTransfer.files[0]);
        }
      });
    }

    this.el.fileInput?.addEventListener('change', (e) => {
      if (e.target.files?.length) {
        this.loadImageFile(e.target.files[0]);
        this.el.fileInput.value = '';
      }
    });

    this.el.btnClose?.addEventListener('click', () => this.closeImage());
    this.el.btnRotateLeft?.addEventListener('click', () => this.rotate(-90));
    this.el.btnRotateRight?.addEventListener('click', () => this.rotate(90));
    this.el.btnFilterGrayscale?.addEventListener('click', () => this.toggleFilter('grayscale'));
    this.el.btnFilterInvert?.addEventListener('click', () => this.toggleFilter('invert'));
    this.el.btnResetImage?.addEventListener('click', () => this.resetImage());
    this.el.btnDownload?.addEventListener('click', () => this.downloadImage());
  }

  async loadImageFile(file) {
    if (!file) return;
    this.closeImage();

    try {
      const dataUrl = await readFileAsDataURL(file);
      this.activeImage = {
        id: `img_${Date.now()}`,
        name: file.name,
        originalSize: file.size,
        currentSize: file.size,
        originalDataUrl: dataUrl,
        currentDataUrl: dataUrl,
        processedBlob: file,
        rotation: 0,
        filters: { grayscale: false, invert: false }
      };

      if (this.el.emptyState) this.el.emptyState.hidden = true;
      if (this.el.activeContainer) this.el.activeContainer.hidden = false;
      this._renderState();
    } catch (err) {
      this.showToast(`Erro ao carregar imagem: ${err.message}`);
    }
  }

  _renderState() {
    if (!this.activeImage) return;

    if (this.el.imgName) {
      this.el.imgName.textContent = this.activeImage.name;
      this.el.imgName.title = this.activeImage.name;
    }

    if (this.el.imgStats) {
      this.el.imgStats.textContent = `${formatBytes(this.activeImage.currentSize)} • Rot: ${this.activeImage.rotation}°`;
    }

    if (this.el.imagePreview) {
      this.el.imagePreview.src = this.activeImage.currentDataUrl;
    }

    this.el.btnFilterGrayscale?.classList.toggle('active', this.activeImage.filters.grayscale);
    this.el.btnFilterInvert?.classList.toggle('active', this.activeImage.filters.invert);
  }

  async rotate(delta) {
    if (!this.activeImage) return;
    this.activeImage.rotation = ((this.activeImage.rotation + delta) % 360 + 360) % 360;
    await this._applyTransforms();
  }

  async toggleFilter(filterKey) {
    if (!this.activeImage) return;
    this.activeImage.filters[filterKey] = !this.activeImage.filters[filterKey];
    await this._applyTransforms();
  }

  async resetImage() {
    if (!this.activeImage) return;
    this.activeImage.rotation = 0;
    this.activeImage.filters = { grayscale: false, invert: false };
    this.activeImage.currentDataUrl = this.activeImage.originalDataUrl;
    this.activeImage.currentSize = this.activeImage.originalSize;
    this.activeImage.processedBlob = null;
    this._renderState();
    this.showToast('Imagem restaurada para o original.');
  }

  async _applyTransforms() {
    if (!this.activeImage) return;
    try {
      const res = await processImageCanvas(
        this.activeImage.originalDataUrl,
        this.activeImage.rotation,
        this.activeImage.filters
      );
      this.activeImage.currentDataUrl = res.dataUrl;
      this.activeImage.processedBlob = res.blob;
      this.activeImage.currentSize = res.blob.size;
      this._renderState();
    } catch (err) {
      this.showToast(`Erro ao processar imagem: ${err.message}`);
    }
  }

  downloadImage() {
    if (!this.activeImage) return;
    const baseName = this.activeImage.name.replace(/\.[^.]+$/, '');
    const outName = `${baseName}_editada.png`;

    if (this.activeImage.processedBlob) {
      triggerFileDownload(this.activeImage.processedBlob, outName, 'image/png');
    } else {
      const parts = (this.activeImage.originalDataUrl || '').split(',');
      const mimeMatch = (parts[0] || '').match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/png';
      const binStr = atob(parts[1] || '');
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      triggerFileDownload(bytes, this.activeImage.name, mime);
    }
    this.showToast(`Download iniciado: ${outName}`);
  }

  closeImage() {
    if (this.activeImage) {
      revokeDocumentViewUrls(this.activeImage.id);
      this.activeImage.originalDataUrl = null;
      this.activeImage.currentDataUrl = null;
      this.activeImage.processedBlob = null;
      this.activeImage = null;
    }
    if (this.el.imagePreview) {
      this.el.imagePreview.removeAttribute('src');
    }
    if (this.el.activeContainer) this.el.activeContainer.hidden = true;
    if (this.el.emptyState) this.el.emptyState.hidden = false;
  }
}
