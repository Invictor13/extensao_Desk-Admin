/**
 * Desk-Admin - Media Compressor Controller (PR 22 — OS-02 Studio Master & Media Lab)
 * Gerencia a Bancada Studio do Compactador Multimídia (Fotos, Vídeos e Áudios)
 * no Chrome Side Panel e Tela Cheia.
 *
 * Princípios de UX (VISIO, CODIUM & LEX):
 *  - Palco Cinema 16:9 contido (360px máx) com moldura escura, sombras e tags HD/resolução.
 *  - Ferramentas Rápidas de Palco (Snapshot HD em PNG e Extração Direta de Áudio WAV).
 *  - Medidor Gráfico Comparativo de Peso (Weight Loss Bar: Original ➔ Novo -XX%).
 *  - Presets corporativos táteis em 2 colunas com No-Bloat Guarantee.
 *  - Zero clichês de IA, 100% offline via Chromium Nativo (Canvas/MediaRecorder/WebAudio).
 */

import {
  MEDIA_PRESETS,
  compressImageFile,
  compressVideoFile,
  compressAudioFile
} from '../../../services/media/media-compressor.js';
import { formatBytes } from '../../../utils/formatters.js';
import { triggerFileDownload } from '../../../utils/file-handlers.js';
import { soundFx } from '../../../utils/sound-fx.js';

export class MediaCompressorController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.currentFile = null;
    this.mediaType = null; // 'image' | 'video' | 'audio'
    this.selectedPreset = 'email';
    this.activeBlobUrl = null;
    this.isProcessing = false;

    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      panel: document.querySelector('[data-mode-panel="compressor"]'),
      emptyState: document.getElementById('comp-empty-state'),
      activeContainer: document.getElementById('comp-active-container'),
      dropzone: document.getElementById('comp-dropzone'),
      fileInput: document.getElementById('comp-file-input'),

      // Cartões de Categoria no Welcome Hub
      catImages: document.getElementById('comp-cat-images'),
      catVideos: document.getElementById('comp-cat-videos'),
      catAudios: document.getElementById('comp-cat-audios'),

      // Palco Cinema (Coluna 1)
      stageImageWrap: document.getElementById('comp-stage-image-wrap'),
      imagePreview: document.getElementById('comp-image-preview'),
      stageVideoWrap: document.getElementById('comp-stage-video-wrap'),
      videoPreview: document.getElementById('comp-video-preview'),
      stageAudioWrap: document.getElementById('comp-stage-audio-wrap'),
      audioPreview: document.getElementById('comp-audio-preview'),

      stageFileName: document.getElementById('comp-file-name'),
      stageFileStats: document.getElementById('comp-file-stats'),
      btnCloseFile: document.getElementById('btn-comp-close-file'),

      tagRes: document.getElementById('comp-media-tag-res'),
      tagFmt: document.getElementById('comp-media-tag-fmt'),
      quickTools: document.getElementById('comp-stage-quick-tools'),
      btnSnapshot: document.getElementById('btn-comp-snapshot'),
      btnExtractAudio: document.getElementById('btn-comp-extract-audio'),

      // Estação de Controle & Medidor Gráfico (Coluna 2)
      weightOrig: document.getElementById('comp-weight-orig'),
      weightEst: document.getElementById('comp-weight-est'),
      weightFill: document.getElementById('comp-weight-fill'),
      weightSavings: document.getElementById('comp-weight-savings-badge'),

      presetBtns: document.querySelectorAll('[data-comp-preset]'),
      diagOriginalSize: document.getElementById('comp-diag-orig-size'),
      diagTargetEstimate: document.getElementById('comp-diag-target-est'),
      diagSavingsBadge: document.getElementById('comp-diag-savings-badge'),
      presetDescHint: document.getElementById('comp-preset-desc-hint'),

      // Progresso e Resultado
      progressBox: document.getElementById('comp-progress-box'),
      progressMsg: document.getElementById('comp-progress-msg'),
      progressPercent: document.getElementById('comp-progress-percent'),
      progressFill: document.getElementById('comp-progress-fill'),

      resultCard: document.getElementById('comp-result-card'),
      resultTitle: document.getElementById('comp-result-title'),
      resultStats: document.getElementById('comp-result-stats'),
      btnResultDismiss: document.getElementById('btn-comp-result-dismiss'),

      btnExecute: document.getElementById('btn-comp-execute'),

      // Console Cinema Pro (PR 27)
      snapshotFlash: document.getElementById('comp-snapshot-flash'),
      sliderTargetMb: document.getElementById('comp-slider-target-mb'),
      sliderValMb: document.getElementById('comp-slider-val-mb')
    };
  }

  _bindEvents() {
    // Dropzone e Navegação de Arquivos
    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', () => {
        soundFx.playClick();
        this._openFileDialog('*/*');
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
          this.loadFile(e.dataTransfer.files[0]);
        }
      });
    }

    // Clique direto nos 3 cartões de categoria com Som Tátil
    this.el.catImages?.addEventListener('click', () => {
      soundFx.playClick();
      this._openFileDialog('image/*,.jpg,.jpeg,.png,.webp,.avif');
    });

    this.el.catVideos?.addEventListener('click', () => {
      soundFx.playClick();
      this._openFileDialog('video/*,.mp4,.webm,.mov,.mkv');
    });

    this.el.catAudios?.addEventListener('click', () => {
      soundFx.playClick();
      this._openFileDialog('audio/*,.wav,.mp3,.ogg,.m4a,.aac');
    });

    this.el.fileInput?.addEventListener('change', (e) => {
      if (e.target.files?.length) {
        this.loadFile(e.target.files[0]);
        this.el.fileInput.value = '';
      }
    });

    this.el.btnCloseFile?.addEventListener('click', () => {
      soundFx.playTrash();
      this.closeFile();
    });

    // Ferramentas Rápidas de Palco (Snapshot e Extração de Áudio)
    this.el.btnSnapshot?.addEventListener('click', () => {
      this._takeSnapshot();
    });

    this.el.btnExtractAudio?.addEventListener('click', () => {
      this._extractAudio();
    });

    // Slider Manual de Alvo MB (PR 27)
    this.el.sliderTargetMb?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (this.el.sliderValMb) {
        this.el.sliderValMb.textContent = `Alvo: ${val} MB`;
      }
      this.manualTargetMb = val;
      soundFx.playHover();
      this._updateEstimate();
    });

    // Detecta resolução real de vídeo assim que carregar metadados
    this.el.videoPreview?.addEventListener('loadedmetadata', () => {
      if (this.el.videoPreview && this.el.tagRes) {
        const w = this.el.videoPreview.videoWidth;
        const h = this.el.videoPreview.videoHeight;
        if (w >= 1920 || h >= 1080) {
          this.el.tagRes.textContent = `${w}x${h} (1080p FHD)`;
        } else if (w >= 1280 || h >= 720) {
          this.el.tagRes.textContent = `${w}x${h} (720p HD)`;
        } else {
          this.el.tagRes.textContent = `${w}x${h}`;
        }
      }
    });

    // Seleção de Presets Táteis
    this.el.presetBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFx.playToggle();
        const presetId = btn.getAttribute('data-comp-preset');
        if (presetId) {
          this.setPreset(presetId);
        }
      });
    });

    // Execução da Compactação
    this.el.btnExecute?.addEventListener('click', () => {
      this.executeCompression();
    });

    this.el.btnResultDismiss?.addEventListener('click', () => {
      if (this.el.resultCard) this.el.resultCard.hidden = true;
    });
  }

  _openFileDialog(acceptFilter) {
    if (this.el.fileInput) {
      this.el.fileInput.accept = acceptFilter;
      this.el.fileInput.click();
    }
  }

  async loadFile(file) {
    if (!file) return;

    const mime = file.type || '';
    const name = file.name.toLowerCase();

    // Determina o tipo de mídia
    if (mime.startsWith('image/') || /\.(jpe?g|png|webp|avif|bmp)$/.test(name)) {
      this.mediaType = 'image';
    } else if (mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/.test(name)) {
      this.mediaType = 'video';
    } else if (mime.startsWith('audio/') || /\.(wav|mp3|ogg|m4a|aac|opus)$/.test(name)) {
      this.mediaType = 'audio';
    } else {
      this.showToast('Formato não suportado. Selecione uma imagem, vídeo ou áudio.');
      return;
    }

    this.currentFile = file;

    // Atualiza metadados no palco
    if (this.el.stageFileName) this.el.stageFileName.textContent = file.name;
    if (this.el.stageFileStats) {
      const typeLabel = this.mediaType === 'image' ? 'Foto/Imagem' : this.mediaType === 'video' ? 'Vídeo Corporativo' : 'Áudio/Gravação';
      this.el.stageFileStats.textContent = `${typeLabel} • ${formatBytes(file.size)}`;
    }

    // Prepara palco de acordo com a mídia
    this._renderStagePreview(file);

    // Atualiza diagnósticos e estimativas
    this._updateEstimate();

    // Alterna visualização para a Bancada de Alta Densidade
    if (this.el.emptyState) this.el.emptyState.hidden = true;
    if (this.el.activeContainer) this.el.activeContainer.hidden = false;
    if (this.el.resultCard) this.el.resultCard.hidden = true;
    if (this.el.progressBox) this.el.progressBox.hidden = true;
  }

  _renderStagePreview(file) {
    this._cleanupMediaUrls();
    this.activeBlobUrl = URL.createObjectURL(file);

    // Atualiza tags de cabeçalho do palco
    const ext = file.name.split('.').pop().toUpperCase();
    if (this.el.tagFmt) this.el.tagFmt.textContent = ext;
    if (this.el.tagRes) {
      this.el.tagRes.textContent = this.mediaType === 'image' ? 'Imagem HD' : this.mediaType === 'audio' ? 'Áudio' : 'Carregando...';
    }

    // Oculta palcos anteriores
    if (this.el.stageImageWrap) this.el.stageImageWrap.hidden = true;
    if (this.el.stageVideoWrap) this.el.stageVideoWrap.hidden = true;
    if (this.el.stageAudioWrap) this.el.stageAudioWrap.hidden = true;

    if (this.mediaType === 'image' && this.el.stageImageWrap && this.el.imagePreview) {
      this.el.imagePreview.src = this.activeBlobUrl;
      this.el.stageImageWrap.hidden = false;
      if (this.el.quickTools) this.el.quickTools.hidden = true;
    } else if (this.mediaType === 'video' && this.el.stageVideoWrap && this.el.videoPreview) {
      this.el.videoPreview.src = this.activeBlobUrl;
      this.el.stageVideoWrap.hidden = false;
      if (this.el.quickTools) this.el.quickTools.hidden = false;
    } else if (this.mediaType === 'audio' && this.el.stageAudioWrap && this.el.audioPreview) {
      this.el.audioPreview.src = this.activeBlobUrl;
      this.el.stageAudioWrap.hidden = false;
      if (this.el.quickTools) this.el.quickTools.hidden = true;
    }
  }

  _takeSnapshot() {
    if (!this.el.videoPreview || this.mediaType !== 'video') return;
    const v = this.el.videoPreview;
    if (!v.videoWidth || !v.videoHeight) {
      this.showToast('Aguarde o vídeo carregar para capturar o quadro.');
      return;
    }

    // Efeito Sonoro Mecânico e Flash Visual de Snapshot
    soundFx.playSnapshot();
    if (this.el.snapshotFlash) {
      this.el.snapshotFlash.hidden = false;
      this.el.snapshotFlash.classList.remove('is-flashing');
      void this.el.snapshotFlash.offsetWidth;
      this.el.snapshotFlash.classList.add('is-flashing');
      setTimeout(() => {
        if (this.el.snapshotFlash) {
          this.el.snapshotFlash.hidden = true;
          this.el.snapshotFlash.classList.remove('is-flashing');
        }
      }, 350);
    }

    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) {
        const dotIdx = this.currentFile.name.lastIndexOf('.');
        const baseName = dotIdx > 0 ? this.currentFile.name.slice(0, dotIdx) : this.currentFile.name;
        const timeSec = Math.floor(v.currentTime || 0);
        const downloadName = `${baseName}_quadro_${timeSec}s.png`;
        triggerFileDownload(blob, downloadName);
        this.showToast(`Snapshot HD capturado e baixado: ${downloadName}`);
      }
    }, 'image/png');
  }

  async _extractAudio() {
    if (!this.currentFile) return;
    soundFx.playClick();
    try {
      this.showToast('Extraindo trilha de áudio em WAV...');
      const result = await compressAudioFile(this.currentFile, { sampleRate: 44100, channels: 2 });
      const dotIdx = this.currentFile.name.lastIndexOf('.');
      const baseName = dotIdx > 0 ? this.currentFile.name.slice(0, dotIdx) : this.currentFile.name;
      const downloadName = `${baseName}_audio_extraido.wav`;
      triggerFileDownload(result.blob, downloadName);
      soundFx.playSuccess();
      this.showToast(`Áudio extraído com sucesso: ${downloadName}`);
    } catch (err) {
      this.showToast(`Erro ao extrair áudio: ${err.message}`);
    }
  }

  setPreset(presetId) {
    this.selectedPreset = presetId;

    this.el.presetBtns?.forEach((btn) => {
      const isCurrent = btn.getAttribute('data-comp-preset') === presetId;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    });

    this._updateEstimate();
  }

  _updateEstimate() {
    if (!this.currentFile) return;

    const originalSize = this.currentFile.size;
    if (this.el.diagOriginalSize) {
      this.el.diagOriginalSize.textContent = formatBytes(originalSize);
    }

    // Cálculo realista de estimativa baseado no tipo de mídia e no preset
    let ratio = 0.5; // padrão 50%
    if (this.selectedPreset === 'email') {
      ratio = this.mediaType === 'image' ? 0.40 : this.mediaType === 'video' ? 0.35 : 0.45;
    } else if (this.selectedPreset === 'portal') {
      ratio = this.mediaType === 'image' ? 0.25 : this.mediaType === 'video' ? 0.20 : 0.28;
    } else if (this.selectedPreset === 'whatsapp') {
      ratio = this.mediaType === 'image' ? 0.18 : this.mediaType === 'video' ? 0.15 : 0.22;
    } else if (this.selectedPreset === 'balanced') {
      ratio = this.mediaType === 'image' ? 0.65 : this.mediaType === 'video' ? 0.55 : 0.60;
    }

    const estimatedBytes = Math.round(originalSize * ratio);
    const savingsPercent = Math.round((1 - ratio) * 100);

    if (this.el.diagTargetEstimate) {
      this.el.diagTargetEstimate.textContent = `~${formatBytes(estimatedBytes)}`;
    }

    if (this.el.diagSavingsBadge) {
      this.el.diagSavingsBadge.textContent = `-${savingsPercent}% est.`;
    }

    // Atualiza o Medidor Gráfico Comparativo de Peso
    if (this.el.weightOrig) this.el.weightOrig.textContent = `Original: ${formatBytes(originalSize)}`;
    if (this.el.weightEst) this.el.weightEst.textContent = `Novo: ~${formatBytes(estimatedBytes)}`;
    if (this.el.weightSavings) this.el.weightSavings.textContent = `-${savingsPercent}%`;
    if (this.el.weightFill) {
      this.el.weightFill.style.width = `${Math.min(100, Math.max(10, savingsPercent))}%`;
    }

    // Descrição textual do preset ativo
    const presetsGroup = MEDIA_PRESETS[this.mediaType || 'image'];
    const presetData = presetsGroup?.[this.selectedPreset];
    if (this.el.presetDescHint && presetData) {
      this.el.presetDescHint.textContent = presetData.desc;
    }
  }

  async executeCompression() {
    if (!this.currentFile || this.isProcessing) return;

    this.isProcessing = true;
    this._setButtonState(true);
    soundFx.playScan();

    if (this.el.progressBox) this.el.progressBox.hidden = false;
    if (this.el.resultCard) this.el.resultCard.hidden = true;
    this._updateProgress(5, 'Iniciando compactação local...');

    const presetsGroup = MEDIA_PRESETS[this.mediaType];
    const options = presetsGroup?.[this.selectedPreset] || {};

    try {
      let result;

      if (this.mediaType === 'image') {
        result = await compressImageFile(this.currentFile, options, (p) => {
          this._updateProgress(p, `Processando imagem (${p}%)...`);
        });
      } else if (this.mediaType === 'video') {
        result = await compressVideoFile(this.currentFile, options, (p) => {
          this._updateProgress(p, `Compactando quadros de vídeo (${p}%)...`);
        });
      } else if (this.mediaType === 'audio') {
        result = await compressAudioFile(this.currentFile, options, (p) => {
          this._updateProgress(p, `Reamostrando e compactando áudio (${p}%)...`);
        });
      }

      this._updateProgress(100, 'Compactação concluída com sucesso!');

      // Gera download imediato do arquivo otimizado
      const originalName = this.currentFile.name;
      const dotIdx = originalName.lastIndexOf('.');
      const baseName = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
      const extension = this.mediaType === 'image' && options.format === 'webp'
        ? '.webp'
        : this.mediaType === 'video'
        ? '.webm'
        : this.mediaType === 'audio'
        ? '.wav'
        : (dotIdx > 0 ? originalName.slice(dotIdx) : '.bin');

      const downloadName = `${baseName}_compactado${extension}`;
      triggerFileDownload(result.blob, downloadName);
      soundFx.playSuccess();

      // Exibe card de resultado com diagnóstico detalhado
      if (this.el.resultCard) {
        this.el.resultCard.hidden = false;
        if (this.el.resultTitle) {
          this.el.resultTitle.textContent = result.wasFallback
            ? 'Arquivo Original Mantido (No-Bloat)'
            : 'Compactação Concluída com Sucesso!';
        }
        if (this.el.resultStats) {
          if (result.wasFallback) {
            this.el.resultStats.textContent =
              `O arquivo original (${formatBytes(result.originalSize)}) já estava com densidade máxima ideal. Nenhuma compressão prejudicial foi forçada.`;
          } else {
            this.el.resultStats.textContent =
              `${formatBytes(result.originalSize)} ➔ ${formatBytes(result.compressedSize)} (Redução real de ${result.ratio}%).`;
          }
        }
      }

      this.showToast(`Arquivo compactado e baixado: ${downloadName}`);
    } catch (err) {
      this.showToast(`Erro na compactação: ${err.message}`);
    } finally {
      this.isProcessing = false;
      this._setButtonState(false);
      setTimeout(() => {
        if (this.el.progressBox) this.el.progressBox.hidden = true;
      }, 1500);
    }
  }

  _updateProgress(percent, msg) {
    if (this.el.progressPercent) this.el.progressPercent.textContent = `${percent}%`;
    if (this.el.progressFill) this.el.progressFill.style.width = `${percent}%`;
    if (this.el.progressMsg) this.el.progressMsg.textContent = msg;
  }

  _setButtonState(disabled) {
    if (this.el.btnExecute) {
      this.el.btnExecute.disabled = disabled;
      this.el.btnExecute.textContent = disabled ? '⏳ Compactando Mídia...' : '⚡ Compactar Mídia e Baixar';
    }
  }

  closeFile() {
    this._cleanupMediaUrls();
    this.currentFile = null;
    this.mediaType = null;

    if (this.el.imagePreview) this.el.imagePreview.src = '';
    if (this.el.videoPreview) {
      this.el.videoPreview.pause();
      this.el.videoPreview.removeAttribute('src');
      this.el.videoPreview.load();
    }
    if (this.el.audioPreview) {
      this.el.audioPreview.pause();
      this.el.audioPreview.removeAttribute('src');
      this.el.audioPreview.load();
    }

    if (this.el.quickTools) this.el.quickTools.hidden = true;
    if (this.el.activeContainer) this.el.activeContainer.hidden = true;
    if (this.el.emptyState) this.el.emptyState.hidden = false;
    if (this.el.resultCard) this.el.resultCard.hidden = true;
    if (this.el.progressBox) this.el.progressBox.hidden = true;
  }

  _cleanupMediaUrls() {
    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }
  }
}
