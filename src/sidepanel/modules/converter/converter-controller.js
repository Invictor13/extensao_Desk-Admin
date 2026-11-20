/**
 * Desk-Admin - Local File Converter Controller (PR 11.1 — CODIUM, VISIO & LEX)
 * Conversão multiformato 100% Client-Side no Chromium:
 *  1. VÍDEO: Extração de áudio (.wav), captura de quadro HD (.png/.jpg) e conversão WebM.
 *  2. ÁUDIO: Áudios de WhatsApp e gravações (.ogg, .opus, .m4a) ➔ WAV 16-bit PCM Universal.
 *  3. IMAGENS: PNG, JPG, WebP, AVIF ➔ PDF Consolidado (pdf-lib) ou conversão cruzada com fundo branco para JPEG.
 *  4. DADOS: CSV ⇄ JSON com auto-detecção de delimitador brasileiro (;) e cópia direta para Excel/Sheets.
 *
 * Princípios Pétreos:
 *  - 100% Local, zero chamadas de rede ou telemetria.
 *  - Design System rico, layout 2 colunas de alta densidade no desktop e responsivo no sidepanel.
 *  - Descarte rigoroso de memória (Blob URLs de vídeo e áudio, Canvas e AudioContext).
 */

import { getPdfLib } from '../../../services/pdf/pdf-engine.js';
import { convertAudioToWav, convertAudioToMedia, formatAudioDuration } from '../../../services/audio/audio-converter.js';
import {
  extractAudioFromVideo,
  captureVideoFrame,
  convertVideo,
  formatVideoDuration
} from '../../../services/video/video-converter.js';
import {
  readFileAsText,
  readFileAsDataURL,
  triggerFileDownload,
  parseCSV,
  releaseCanvasMemory,
  copyToClipboard
} from '../../../utils/file-handlers.js';
import { formatBytes } from '../../../utils/formatters.js';
import { soundFx } from '../../../utils/sound-fx.js';

const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v', 'ogv'];
const AUDIO_EXTS = ['ogg', 'opus', 'm4a', 'aac', 'mp3', 'wav'];
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp', 'gif', 'svg'];
const DATA_EXTS = ['csv', 'tsv', 'json'];

const recorderSupports = (mimeType) =>
  typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mimeType);

function canvasSupportsMime(mimeType) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL(mimeType).startsWith(`data:${mimeType}`);
  } catch (_) {
    return false;
  }
}

export class ConverterController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.files = [];
    this.activeFilterTab = 'all'; // 'all' | 'video' | 'audio' | 'images' | 'data'
    this.detectedCategory = 'empty'; // 'video' | 'audio' | 'images' | 'data' | 'mixed'
    this.selectedTargetFormat = '';
    this.activeMediaUrls = new Map(); // File -> BlobURL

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

      // Cards do Hub Sóbrio
      quickCards: document.querySelectorAll('[data-conv-quick]'),

      // Cabeçalho e Ações
      btnClearAll: document.getElementById('btn-conv-clear-all'),
      btnAddMore: document.getElementById('btn-conv-add-more'),

      // Coluna Esquerda: Palco de Arquivos
      filesList: document.getElementById('conv-files-list'),
      filesCountHeader: document.getElementById('conv-files-count-header'),

      // Prévia Tabular (Dados)
      dataPreviewBox: document.getElementById('conv-data-preview-box'),
      dataPreviewTable: document.getElementById('conv-data-preview-table'),
      dataDelimiterBadge: document.getElementById('conv-data-delimiter-badge'),
      btnCopyExcel: document.getElementById('btn-conv-copy-excel'),

      // Coluna Direita: Mesa de Controle
      presetPillsContainer: document.getElementById('conv-preset-pills'),
      targetFormatSelect: document.getElementById('conv-target-format'),
      formatHint: document.getElementById('conv-format-hint'),
      diagInputInfo: document.getElementById('conv-diag-input-info'),
      diagTargetInfo: document.getElementById('conv-diag-target-info'),
      btnExecute: document.getElementById('btn-conv-execute'),

      // Barra de Progresso Animada
      progressBox: document.getElementById('conv-progress-box'),
      progressFill: document.getElementById('conv-progress-fill'),
      progressMsg: document.getElementById('conv-progress-msg'),
      progressPercent: document.getElementById('conv-progress-percent'),

      // Card de Resultado / Sucesso Integrado
      resultCard: document.getElementById('conv-result-card'),
      resultTitle: document.getElementById('conv-result-title'),
      resultStats: document.getElementById('conv-result-stats'),
      btnResultDismiss: document.getElementById('btn-conv-result-dismiss')
    };
  }

  _bindEvents() {
    // Abertura do seletor de arquivos
    const openFileInput = (filterMime = null) => {
      if (this.el.fileInput) {
        if (filterMime) {
          this.el.fileInput.accept = filterMime;
        } else {
          this.el.fileInput.accept =
            '.mp4,.webm,.mov,.avi,.mkv,.m4v,.png,.jpg,.jpeg,.webp,.avif,.bmp,.gif,.svg,.ogg,.opus,.m4a,.aac,.mp3,.wav,.csv,.tsv,.json';
        }
        this.el.fileInput.click();
      }
    };

    this.el.btnAddMore?.addEventListener('click', () => openFileInput());

    // Clique e acessibilidade nos 4 Cartões do Hub
    this.el.quickCards?.forEach((card) => {
      const handleQuickAction = () => {
        soundFx.playClick();
        const type = card.getAttribute('data-conv-quick');
        if (type === 'video') openFileInput('video/*,.mp4,.webm,.mov,.avi,.mkv');
        else if (type === 'audio') openFileInput('audio/*,.ogg,.opus,.m4a,.aac,.mp3,.wav');
        else if (type === 'images') openFileInput('image/*,.png,.jpg,.jpeg,.webp,.avif,.bmp,.gif');
        else if (type === 'data') openFileInput('.csv,.tsv,.json,text/csv,application/json');
      };

      card.addEventListener('click', handleQuickAction);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleQuickAction();
        }
      });
    });

    // Dropzone Central
    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', () => {
        soundFx.playClick();
        openFileInput();
      });

      this.el.dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundFx.playClick();
          openFileInput();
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

    this.el.btnClearAll?.addEventListener('click', () => {
      soundFx.playTrash();
      this.clearFiles();
    });
    this.el.btnExecute?.addEventListener('click', () => {
      soundFx.playScan();
      this.executeConversion();
    });
    this.el.btnCopyExcel?.addEventListener('click', () => {
      soundFx.playSuccess();
      this._copyDataToClipboard();
    });
    this.el.btnResultDismiss?.addEventListener('click', () => this._hideResultCard());

    // Sincroniza seletor nativo de formato
    this.el.targetFormatSelect?.addEventListener('change', (e) => {
      this.setTargetFormat(e.target.value);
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
   * Limpa todos os arquivos e descarta memória de blobs
   */
  clearFiles() {
    this._cleanupMediaUrls();
    this.files = [];
    this.detectedCategory = 'empty';
    this.selectedTargetFormat = '';
    this._hideResultCard();
    this._hideProgress();
    this._renderUI();
  }

  _cleanupMediaUrls() {
    for (const url of this.activeMediaUrls.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    this.activeMediaUrls.clear();
  }

  /**
   * Identifica a categoria dominante dos arquivos
   */
  _detectCategory() {
    if (this.files.length === 0) {
      this.detectedCategory = 'empty';
      return;
    }

    const exts = this.files.map((f) => (f.name.split('.').pop() || '').toLowerCase());
    const hasVideo = exts.some((e) => VIDEO_EXTS.includes(e));
    const hasAudio = exts.some((e) => AUDIO_EXTS.includes(e));
    const hasImage = exts.some((e) => IMAGE_EXTS.includes(e));
    const hasData = exts.some((e) => DATA_EXTS.includes(e));

    const totalTypes = (hasVideo ? 1 : 0) + (hasAudio ? 1 : 0) + (hasImage ? 1 : 0) + (hasData ? 1 : 0);

    if (totalTypes > 1) {
      this.detectedCategory = 'mixed';
    } else if (hasVideo) {
      this.detectedCategory = 'video';
    } else if (hasAudio) {
      this.detectedCategory = 'audio';
    } else if (hasImage) {
      this.detectedCategory = 'images';
    } else if (hasData) {
      this.detectedCategory = 'data';
    } else {
      this.detectedCategory = 'mixed';
    }
  }

  /**
   * Constrói os presets rápidos clicáveis e sincroniza o seletor
   */
  _syncTargetOptions() {
    if (!this.el.presetPillsContainer || !this.el.targetFormatSelect) return;

    this.el.presetPillsContainer.innerHTML = '';
    this.el.targetFormatSelect.innerHTML = '';

    let presets = [];

    if (this.detectedCategory === 'video') {
      presets = [
        {
          id: 'video_audio_wav',
          title: 'Extrair Áudio (WAV Universal)',
          desc: 'Gera arquivo de áudio sem perda 16-bit PCM compatível com qualquer player.',
          icon: '🎵',
          isDefault: true
        },
        {
          id: 'video_snap_png',
          title: 'Foto do Quadro Atual (PNG HD)',
          desc: 'Captura o momento exato em imagem nítida com resolução máxima do vídeo.',
          icon: '📸'
        },
        {
          id: 'video_snap_jpg',
          title: 'Foto do Quadro Atual (JPG)',
          desc: 'Foto compacta do momento pausado do vídeo para anexos rápidos.',
          icon: '🖼️'
        },
        {
          id: 'video_webm_vp9',
          title: 'Vídeo WebM · VP9',
          desc: 'Boa compressão e ótima qualidade.',
          icon: '🎬'
        }
      ];
      const supportsVp9 = recorderSupports('video/webm;codecs=vp9,opus');
      const supportsVp8 = recorderSupports('video/webm;codecs=vp8,opus');
      presets[0].isDefault = false;
      presets[3].isDefault = supportsVp9;
      if (!supportsVp9) presets.splice(3, 1);
      if (supportsVp8) {
        presets.push({ id: 'video_webm_vp8', title: 'Vídeo WebM · VP8', desc: 'Ampla compatibilidade com navegadores.', icon: '🎞️', isDefault: !supportsVp9 });
      }
      if (!supportsVp9 && !supportsVp8 && recorderSupports('video/webm')) {
        presets.push({ id: 'video_webm', title: 'Vídeo WebM', desc: 'Formato compatível com o navegador.', icon: '🎬', isDefault: true });
      }
      if (recorderSupports('video/mp4;codecs=avc1,mp4a')) {
        presets.push({ id: 'video_mp4', title: 'Vídeo MP4 · H.264', desc: 'Compatível com a maioria dos dispositivos.', icon: '📹' });
      } else if (recorderSupports('video/mp4')) {
        presets.push({ id: 'video_mp4', title: 'Vídeo MP4', desc: 'Compatível com a maioria dos dispositivos.', icon: '📹' });
      }
    } else if (this.detectedCategory === 'audio') {
      presets = [
        {
          id: 'wav',
          title: 'Áudio WAV Universal (16-bit PCM)',
          desc: 'Compatível com WhatsApp Web, Windows, PJe e sistemas corporativos antigos.',
          icon: '🎵',
          isDefault: true
        }
      ];
      if (recorderSupports('audio/webm;codecs=opus')) {
        presets.push({ id: 'audio_webm_opus', title: 'Áudio WebM · Opus', desc: 'Arquivo leve para uso na web.', icon: '🌐', mimeType: 'audio/webm;codecs=opus', extension: 'webm' });
      }
      if (recorderSupports('audio/ogg;codecs=opus')) {
        presets.push({ id: 'audio_ogg_opus', title: 'Áudio OGG · Opus', desc: 'Formato aberto com boa compressão.', icon: '🎧', mimeType: 'audio/ogg;codecs=opus', extension: 'ogg' });
      }
      if (recorderSupports('audio/mp4;codecs=mp4a.40.2')) {
        presets.push({ id: 'audio_mp4_aac', title: 'Áudio M4A · AAC', desc: 'Compatível com celulares e players.', icon: '📱', mimeType: 'audio/mp4;codecs=mp4a.40.2', extension: 'm4a' });
      }
    } else if (this.detectedCategory === 'images') {
      presets = [
        {
          id: 'pdf',
          title: 'Documento PDF Consolidado',
          desc: 'Junta todas as imagens em páginas limpas proporcionais em 1 único arquivo PDF.',
          icon: '📄',
          isDefault: true
        },
        {
          id: 'png',
          title: 'Imagem PNG (Sem Perda)',
          desc: 'Preserva nitidez máxima e transparências originais.',
          icon: '🖼️'
        },
        {
          id: 'jpeg',
          title: 'Imagem JPG (Fundo Branco)',
          desc: 'Aplica fundo branco sólido onde havia transparência, ideal para cadastros.',
          icon: '🖼️'
        },
        {
          id: 'bmp',
          title: 'Imagem BMP',
          desc: 'Bitmap sem compressão para editores e sistemas antigos.',
          icon: '🧩'
        }
      ];
      if (canvasSupportsMime('image/webp')) {
        presets.push({ id: 'webp', title: 'Imagem WebP', desc: 'Boa qualidade em arquivo compacto.', icon: '🌐' });
      }
      if (canvasSupportsMime('image/avif')) {
        presets.push({ id: 'avif', title: 'Imagem AVIF', desc: 'Alta eficiência para a web.', icon: '⚡' });
      }
    } else if (this.detectedCategory === 'data') {
      const firstExt = (this.files[0]?.name.split('.').pop() || '').toLowerCase();
      if (firstExt === 'json') {
        presets = [
          {
            id: 'csv_br',
            title: 'Planilha CSV Brasil (Separador ";")',
            desc: 'Abre no Excel sem quebrar acentuação ou colunas com números decimais.',
            icon: '📊',
            isDefault: true
          },
          {
            id: 'csv_intl',
            title: 'Planilha CSV Internacional (Vírgula ",")',
            desc: 'Padrão com separador vírgula para bancos de dados e sistemas globais.',
            icon: '🌐'
          }
        ];
      } else {
        presets = [
          {
            id: 'json',
            title: 'Dados JSON Formatados',
            desc: 'Converte a tabela em array de objetos com recuo de 2 espaços.',
            icon: '💻',
            isDefault: true
          },
          {
            id: 'csv_br',
            title: 'Padronizar CSV (Padrão Brasil ";")',
            desc: 'Garante compatibilidade total com Excel e LibreOffice em português.',
            icon: '📊'
          }
        ];
      }
    } else {
      // Misto
      presets = [
        { id: 'pdf', title: 'Documento PDF Consolidado', desc: 'Junta imagens e docs em 1 PDF.', icon: '📄', isDefault: true },
        { id: 'video_audio_wav', title: 'Extrair Áudio de Vídeo', desc: 'Converte trilha sonora para WAV.', icon: '🎵' },
        { id: 'png', title: 'Converter para PNG', desc: 'Exporta imagens em PNG.', icon: '🖼️' }
      ];
    }

    const defaultPreset = presets.find((p) => p.isDefault) || presets[0];
    this.selectedTargetFormat = defaultPreset ? defaultPreset.id : '';

    presets.forEach((preset) => {
      // Adiciona ao select nativo
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = `${preset.title}`;
      if (preset.id === this.selectedTargetFormat) opt.selected = true;
      this.el.targetFormatSelect.appendChild(opt);

      // Adiciona como cartão tátil (Preset Pill)
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `conv-preset-card ${preset.id === this.selectedTargetFormat ? 'is-selected' : ''}`;
      card.setAttribute('data-preset-id', preset.id);
      card.setAttribute('aria-pressed', String(preset.id === this.selectedTargetFormat));

      card.innerHTML = `
        <div class="conv-preset-icon">${preset.icon}</div>
        <div class="conv-preset-info">
          <span class="conv-preset-title">${preset.title}</span>
          <span class="conv-preset-desc">${preset.desc}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        this.setTargetFormat(preset.id);
      });

      this.el.presetPillsContainer.appendChild(card);
    });

    this._updateDiagnosticPanel();
  }

  /**
   * Define o formato alvo e atualiza a UI
   * @param {string} formatId
   */
  setTargetFormat(formatId) {
    soundFx.playToggle();
    this.selectedTargetFormat = formatId;
    if (this.el.targetFormatSelect) this.el.targetFormatSelect.value = formatId;

    // Atualiza classes ativas dos pills
    const pills = this.el.presetPillsContainer?.querySelectorAll('.conv-preset-card');
    pills?.forEach((pill) => {
      const selected = pill.getAttribute('data-preset-id') === formatId;
      pill.classList.toggle('is-selected', selected);
      pill.setAttribute('aria-pressed', String(selected));
    });

    this._updateDiagnosticPanel();
  }

  _updateDiagnosticPanel() {
    if (this.files.length === 0) return;

    const first = this.files[0];
    const ext = (first.name.split('.').pop() || '').toUpperCase();
    const count = this.files.length;

    if (this.el.diagInputInfo) {
      this.el.diagInputInfo.textContent =
        count === 1 ? `${first.name} (${formatBytes(first.size)} • ${ext})` : `${count} arquivos carregados (${ext})`;
    }

    if (this.el.diagTargetInfo) {
      const selectedPill = this.el.presetPillsContainer?.querySelector('.conv-preset-card.is-selected .conv-preset-title');
      this.el.diagTargetInfo.textContent = selectedPill?.textContent || this.selectedTargetFormat.toUpperCase();
    }

    if (this.el.formatHint) {
      const hints = {
        video_audio_wav: 'Extrai a trilha de som completa em arquivo WAV de alta fidelidade sem perda.',
        video_snap_png: 'Salva uma foto em alta definição do segundo exato onde o player de vídeo estiver pausado.',
        video_snap_jpg: 'Salva uma foto compacta em JPG do frame atual do vídeo.',
        video_webm_vp9: 'Transcodifica para WebM com codec de vídeo VP9.',
        video_webm_vp8: 'Transcodifica para WebM com codec de vídeo VP8.',
        video_webm: 'Transcodifica para WebM usando os codecs disponíveis no navegador.',
        video_mp4: 'Transcodifica para MP4/H.264 quando o navegador oferece suporte nativo.',
        wav: 'Áudio universal 16-bit PCM compatível com WhatsApp Web e qualquer computador.',
        audio_webm_opus: 'Reencoda para áudio Opus em contêiner WebM.',
        audio_ogg_opus: 'Reencoda para áudio Opus em contêiner OGG.',
        audio_mp4_aac: 'Reencoda para áudio AAC em contêiner M4A.',
        pdf: 'Consolida todas as imagens em páginas proporcionais em um único PDF.',
        png: 'Exporta imagem em PNG mantendo resolução original e transparência.',
        jpeg: 'Exporta imagem em JPG com fundo branco limpo para upload corporativo.',
        webp: 'Redução significativa de megabytes mantendo alta fidelidade visual.',
        avif: 'Compressão moderna de última geração com alta eficiência de dados.',
        bmp: 'Bitmap sem compressão; o arquivo pode ficar maior que o original.',
        json: 'Array de objetos JSON estruturado com indentação legível de 2 espaços.',
        csv_br: 'Compatível diretamente com o Excel em português sem quebrar colunas (separador ";").',
        csv_intl: 'Padrão com separador vírgula (",") para importação em bancos de dados.'
      };
      this.el.formatHint.textContent = hints[this.selectedTargetFormat] || 'Processamento 100% no seu dispositivo.';
    }
  }

  /**
   * Renderiza a interface principal
   */
  async _renderUI() {
    const hasFiles = this.files.length > 0;

    if (this.el.emptyState) this.el.emptyState.hidden = hasFiles;
    if (this.el.activeState) this.el.activeState.hidden = !hasFiles;
    if (this.el.btnClearAll) this.el.btnClearAll.hidden = !hasFiles;

    if (!hasFiles) {
      if (this.el.dataPreviewBox) this.el.dataPreviewBox.hidden = true;
      return;
    }

    if (this.el.filesCountHeader) {
      const isData = this.detectedCategory === 'data';
      const noun = isData
        ? (this.files.length === 1 ? 'Planilha carregada' : 'Planilhas carregadas')
        : (this.files.length === 1 ? 'Mídia carregada' : 'Mídias carregadas');
      this.el.filesCountHeader.textContent = this.files.length === 1
        ? noun
        : `${noun} (${this.files.length})`;
    }

    this._renderFilesList();

    // A tela de conversão mantém foco no arquivo e no formato de saída.
    // A tabela de dados não faz parte do fluxo visual desta bancada.
    if (this.el.dataPreviewBox) this.el.dataPreviewBox.hidden = true;
  }

  /**
   * Renderiza os cards ricos de arquivos com players ao vivo
   */
  _renderFilesList() {
    if (!this.el.filesList) return;
    this.el.filesList.innerHTML = '';

    this.files.forEach((file, idx) => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const isVideo = VIDEO_EXTS.includes(ext);
      const isAudio = AUDIO_EXTS.includes(ext);
      const isImage = IMAGE_EXTS.includes(ext);

      let mediaUrl = this.activeMediaUrls.get(file);
      if (!mediaUrl && (isVideo || isAudio)) {
        mediaUrl = URL.createObjectURL(file);
        this.activeMediaUrls.set(file, mediaUrl);
      }

      const li = document.createElement('li');
      li.className = `conv-rich-card ${isVideo ? 'card-video' : isAudio ? 'card-audio' : ''}`;

      // Card Header
      const cardHeader = document.createElement('div');
      cardHeader.className = 'conv-card-top-row';

      const fileInfoGroup = document.createElement('div');
      fileInfoGroup.className = 'conv-card-file-info';

      const icon = document.createElement('span');
      icon.className = 'conv-card-type-icon';
      if (isVideo) icon.textContent = '🎬';
      else if (isAudio) icon.textContent = '🎵';
      else if (isImage) icon.textContent = '🖼️';
      else icon.textContent = '📊';

      const textCol = document.createElement('div');
      textCol.className = 'conv-card-text-col';

      const name = document.createElement('span');
      name.className = 'conv-card-filename';
      name.textContent = file.name;
      name.title = file.name;

      const submeta = document.createElement('span');
      submeta.className = 'conv-card-submeta';
      submeta.textContent = `${formatBytes(file.size)} • ${ext.toUpperCase()}`;

      textCol.appendChild(name);
      textCol.appendChild(submeta);
      fileInfoGroup.appendChild(icon);
      fileInfoGroup.appendChild(textCol);

      const btnRemove = document.createElement('button');
      btnRemove.type = 'button';
      btnRemove.className = 'btn-icon-remove';
      btnRemove.innerHTML = '✕';
      btnRemove.title = `Remover ${file.name}`;
      btnRemove.addEventListener('click', () => this._removeFileAt(idx));

      cardHeader.appendChild(fileInfoGroup);
      cardHeader.appendChild(btnRemove);
      li.appendChild(cardHeader);

      // Corpo Rico de Mídia
      if (isVideo && mediaUrl) {
        const videoWrapper = document.createElement('div');
        videoWrapper.className = 'conv-video-wrapper';

        const videoEl = document.createElement('video');
        videoEl.src = mediaUrl;
        videoEl.controls = true;
        videoEl.playsInline = true;
        videoEl.className = 'conv-video-player';

        const videoToolbar = document.createElement('div');
        videoToolbar.className = 'conv-video-toolbar';

        const videoMetaBadge = document.createElement('span');
        videoMetaBadge.className = 'conv-video-meta-badge';
        videoMetaBadge.textContent = 'Vídeo Pronto';

        videoEl.onloadedmetadata = () => {
          const dur = formatVideoDuration(videoEl.duration);
          const res = videoEl.videoWidth ? `${videoEl.videoWidth}x${videoEl.videoHeight}` : 'Vídeo';
          videoMetaBadge.textContent = `${dur} • ${res}`;
        };

        const speedGroup = document.createElement('div');
        speedGroup.className = 'conv-speed-group';
        [1, 1.25, 1.5, 2].forEach((spd) => {
          const spdBtn = document.createElement('button');
          spdBtn.type = 'button';
          spdBtn.className = `btn-speed-pill ${spd === 1 ? 'active' : ''}`;
          spdBtn.textContent = `${spd}x`;
          spdBtn.title = `Velocidade ${spd}x`;
          spdBtn.addEventListener('click', () => {
            videoEl.playbackRate = spd;
            speedGroup.querySelectorAll('.btn-speed-pill').forEach((b) => b.classList.remove('active'));
            spdBtn.classList.add('active');
          });
          speedGroup.appendChild(spdBtn);
        });

        const btnSnapCurrent = document.createElement('button');
        btnSnapCurrent.type = 'button';
        btnSnapCurrent.className = 'btn-secondary btn-xs';
        btnSnapCurrent.innerHTML = '📸 Capturar Quadro Pausado';
        btnSnapCurrent.title = 'Salva a foto do exato segundo onde o vídeo está pausado';
        btnSnapCurrent.addEventListener('click', async () => {
          soundFx.playSnapshot();
          try {
            const time = videoEl.currentTime || 0;
            const snap = await captureVideoFrame(file, time, 'png');
            const snapName = `${file.name.replace(/\.[^.]+$/, '')}_frame_${Math.round(time)}s.png`;
            triggerFileDownload(snap.blob, snapName, 'image/png');
            soundFx.playSuccess();
            this.showToast(`📸 Foto do quadro salva: ${snapName}`);
          } catch (err) {
            this.showToast(`Erro na captura: ${err.message}`);
          }
        });

        videoToolbar.appendChild(videoMetaBadge);
        videoToolbar.appendChild(speedGroup);
        videoToolbar.appendChild(btnSnapCurrent);

        videoWrapper.appendChild(videoEl);
        videoWrapper.appendChild(videoToolbar);
        li.appendChild(videoWrapper);
      } else if (isAudio && mediaUrl) {
        const audioWrapper = document.createElement('div');
        audioWrapper.className = 'conv-audio-wrapper';

        const audioEl = document.createElement('audio');
        audioEl.src = mediaUrl;
        audioEl.controls = true;
        audioEl.preload = 'metadata';
        audioEl.className = 'conv-audio-player';

        const audioHeader = document.createElement('div');
        audioHeader.className = 'conv-audio-header';

        const audioBadge = document.createElement('span');
        audioBadge.className = 'conv-audio-meta-badge';
        audioBadge.textContent = 'Áudio WhatsApp • Pronto para reprodução';

        audioEl.onloadedmetadata = () => {
          audioBadge.textContent = `Duração: ${formatAudioDuration(audioEl.duration)} • Áudio Original`;
        };

        const audioSpeedGroup = document.createElement('div');
        audioSpeedGroup.className = 'conv-speed-group';
        [1, 1.25, 1.5, 2].forEach((spd) => {
          const spdBtn = document.createElement('button');
          spdBtn.type = 'button';
          spdBtn.className = `btn-speed-pill ${spd === 1 ? 'active' : ''}`;
          spdBtn.textContent = `${spd}x`;
          spdBtn.title = `Velocidade ${spd}x`;
          spdBtn.addEventListener('click', () => {
            audioEl.playbackRate = spd;
            audioSpeedGroup.querySelectorAll('.btn-speed-pill').forEach((b) => b.classList.remove('active'));
            spdBtn.classList.add('active');
          });
          audioSpeedGroup.appendChild(spdBtn);
        });

        audioHeader.appendChild(audioBadge);
        audioHeader.appendChild(audioSpeedGroup);

        audioWrapper.appendChild(audioHeader);
        audioWrapper.appendChild(audioEl);
        li.appendChild(audioWrapper);
      } else if (isImage) {
        const imgThumbWrap = document.createElement('div');
        imgThumbWrap.className = 'conv-img-thumb-wrap';

        const imgEl = document.createElement('img');
        imgEl.className = 'conv-img-thumb-preview';
        imgEl.alt = file.name;
        readFileAsDataURL(file).then((dataUrl) => {
          imgEl.src = dataUrl;
        });

        imgThumbWrap.appendChild(imgEl);
        li.appendChild(imgThumbWrap);
      }

      this.el.filesList.appendChild(li);
    });
  }

  _removeFileAt(idx) {
    const removed = this.files.splice(idx, 1)[0];
    if (removed && this.activeMediaUrls.has(removed)) {
      URL.revokeObjectURL(this.activeMediaUrls.get(removed));
      this.activeMediaUrls.delete(removed);
    }
    this._detectCategory();
    this._syncTargetOptions();
    this._renderUI();
  }

  /**
   * Prévia tabular para CSV/JSON
   */
  async _renderDataPreview() {
    if (!this.el.dataPreviewBox || !this.el.dataPreviewTable || this.files.length === 0) return;

    try {
      const file = this.files[0];
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const text = await readFileAsText(file);

      let rows = [];
      let detectedDelim = ';';

      if (ext === 'json') {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        if (arr.length && typeof arr[0] === 'object' && arr[0] !== null) {
          const headers = Object.keys(arr[0]);
          rows = [headers, ...arr.slice(0, 6).map((obj) => headers.map((h) => obj[h]))];
        }
        detectedDelim = 'JSON';
      } else {
        const firstLine = text.split('\n')[0] || '';
        detectedDelim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
        rows = parseCSV(text).slice(0, 7);
      }

      if (rows.length < 1) {
        this.el.dataPreviewBox.hidden = true;
        return;
      }

      if (this.el.dataDelimiterBadge) {
        this.el.dataDelimiterBadge.textContent =
          detectedDelim === ';'
            ? 'Separador Detectado: Ponto e Vírgula (;) — Padrão Brasil / Excel'
            : detectedDelim === ','
            ? 'Separador Detectado: Vírgula (,)'
            : 'Estrutura JSON Tabular';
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
    const targetFormat = this.selectedTargetFormat || 'wav';

    this._hideResultCard();
    this._showProgress('Iniciando processamento...', 10);
    if (this.el.btnExecute) this.el.btnExecute.disabled = true;

    try {
      // 1. VÍDEO
      if (targetFormat === 'video_audio_wav') {
        await this._processVideoToAudio();
      } else if (targetFormat === 'video_snap_png' || targetFormat === 'video_snap_jpg') {
        const fmt = targetFormat === 'video_snap_png' ? 'png' : 'jpeg';
        await this._processVideoSnapshot(fmt);
      } else if (targetFormat.startsWith('video_webm_')) {
        await this._processVideoTranscode(targetFormat.replace('video_', '').replace('_', '-'));
      } else if (targetFormat === 'video_webm') {
        await this._processVideoTranscode('webm');
      } else if (targetFormat === 'video_mp4') {
        await this._processVideoTranscode('mp4');
      }
      // 2. ÁUDIO
      else if (targetFormat === 'wav') {
        await this._processAudioConversion();
      } else if (targetFormat.startsWith('audio_')) {
        await this._processAudioToMedia(targetFormat);
      }
      // 3. IMAGENS
      else if (targetFormat === 'pdf') {
        await this._processImagesToPdf();
      } else if (['png', 'jpeg', 'webp', 'avif', 'bmp'].includes(targetFormat)) {
        await this._processImagesCrossFormat(targetFormat);
      }
      // 4. DADOS
      else if (targetFormat === 'json') {
        await this._processCsvToJson();
      } else if (targetFormat === 'csv_br' || targetFormat === 'csv_intl') {
        const delim = targetFormat === 'csv_br' ? ';' : ',';
        await this._processJsonToCsv(delim);
      }
    } catch (err) {
      this._hideProgress();
      this._showResultCard('Falha na Conversão', err.message, true);
      this.showToast(`Erro: ${err.message}`);
    } finally {
      if (this.el.btnExecute) this.el.btnExecute.disabled = this.files.length === 0;
    }
  }

  /**
   * Extrai áudio de vídeo para WAV
   */
  async _processVideoToAudio() {
    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = Math.round(((i + 1) / this.files.length) * 80);
      this._showProgress(`Extraindo áudio do vídeo ${i + 1} de ${this.files.length}: "${file.name}"...`, pct);

      const result = await extractAudioFromVideo(file, (subPct) => {
        this._showProgress(`Processando áudio de "${file.name}"...`, Math.max(pct, subPct));
      });

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.wav`;
      triggerFileDownload(result.blob, outName, 'audio/wav');
    }

    this._hideProgress();
    this._showResultCard(
      'Áudio Extraído com Sucesso!',
      `${this.files.length} arquivo(s) de vídeo tiveram seu áudio exportado em formato WAV 16-bit universal.`,
      false
    );
    this.showToast('Áudio do vídeo extraído com sucesso.');
  }

  /**
   * Captura snapshot do vídeo
   */
  async _processVideoSnapshot(format = 'png') {
    const previewPlayers = this.el.filesList?.querySelectorAll('.conv-video-player') || [];
    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      this._showProgress(`Capturando quadro de "${file.name}"...`, 60);
      const snap = await captureVideoFrame(file, previewPlayers[i]?.currentTime || 0, format);
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      const outName = `${file.name.replace(/\.[^.]+$/, '')}_quadro.${ext}`;
      triggerFileDownload(snap.blob, outName, `image/${format}`);
    }

    this._hideProgress();
    this._showResultCard('Quadro Capturado!', `Imagem salva com resolução nativa do vídeo.`, false);
    this.showToast('Quadro do vídeo capturado.');
  }

  /**
   * Transcodifica vídeo para WebM
   */
  async _processVideoTranscode(format = 'webm-vp9') {
    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      this._showProgress(`Transcodificando vídeo "${file.name}"...`, 20);

      const res = await convertVideo(file, format, (pct) => {
        this._showProgress(`Transcodificando "${file.name}"...`, pct);
      });

      const extension = res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
      const outName = `${file.name.replace(/\.[^.]+$/, '')}.${extension}`;
      triggerFileDownload(res.blob, outName, res.mimeType);
    }

    this._hideProgress();
    const formatLabel = format.toUpperCase().replace('-', ' ');
    this._showResultCard('Vídeo Transcodificado!', `Arquivo exportado localmente no formato ${formatLabel}.`, false);
    this.showToast(`Vídeo convertido para ${formatLabel}.`);
  }

  /**
   * Converte áudio para WAV
   */
  async _processAudioConversion() {
    let lastDuration = 0;
    let totalConvBytes = 0;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = Math.round(((i + 1) / this.files.length) * 80);
      this._showProgress(`Convertendo áudio ${i + 1} de ${this.files.length}...`, pct);

      const result = await convertAudioToWav(file, (subPct) => {
        this._showProgress(`Processando "${file.name}"...`, Math.max(pct, subPct));
      });

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.wav`;
      triggerFileDownload(result.blob, outName, 'audio/wav');
      lastDuration = result.duration;
      totalConvBytes += result.convertedSize;
    }

    this._hideProgress();
    this._showResultCard(
      'Áudio Convertido com Sucesso!',
      `${this.files.length} arquivo(s) exportado(s) em WAV 16-bit PCM • Duração: ${formatAudioDuration(lastDuration)}.`,
      false
    );
    this.showToast('Áudio exportado em formato WAV universal.');
  }

  async _processAudioToMedia(formatId) {
    const formats = {
      audio_webm_opus: { mimeType: 'audio/webm;codecs=opus', extension: 'webm', label: 'WebM Opus' },
      audio_ogg_opus: { mimeType: 'audio/ogg;codecs=opus', extension: 'ogg', label: 'OGG Opus' },
      audio_mp4_aac: { mimeType: 'audio/mp4;codecs=mp4a.40.2', extension: 'm4a', label: 'M4A AAC' }
    };
    const format = formats[formatId];
    if (!format || !recorderSupports(format.mimeType)) {
      throw new Error('Este formato de áudio não está disponível neste navegador.');
    }

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const basePercent = Math.round((i / this.files.length) * 80);
      this._showProgress(`Convertendo áudio ${i + 1} de ${this.files.length}...`, basePercent);
      const result = await convertAudioToMedia(file, format.mimeType, (subPercent) => {
        const progress = basePercent + Math.round((subPercent / this.files.length) * 0.8);
        this._showProgress(`Codificando ${file.name}...`, progress);
      });
      const outName = `${file.name.replace(/\.[^.]+$/, '')}.${format.extension}`;
      triggerFileDownload(result.blob, outName, format.mimeType);
    }

    this._hideProgress();
    this._showResultCard('Áudio convertido!', `${this.files.length} arquivo(s) exportado(s) em ${format.label}.`, false);
    this.showToast(`Áudio convertido para ${format.label}.`);
  }

  /**
   * Converte imagens para PDF
   */
  async _processImagesToPdf() {
    this._showProgress('Inicializando motor PDF...', 20);
    const PDFLib = await getPdfLib();
    const { PDFDocument } = PDFLib;
    const pdfDoc = await PDFDocument.create();
    let addedCount = 0;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = 20 + Math.round(((i + 1) / this.files.length) * 60);
      this._showProgress(`Inserindo página ${i + 1} de ${this.files.length}...`, pct);

      const dataUrl = await readFileAsDataURL(file);
      const { jpegBytes, width, height } = await this._rasterizeImageToJpeg(dataUrl);
      const embeddedImg = await pdfDoc.embedJpg(jpegBytes);

      const page = pdfDoc.addPage([width, height]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
      addedCount++;
    }

    this._showProgress('Finalizando documento...', 90);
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
   * Converte imagens para outro formato
   */
  async _processImagesCrossFormat(targetFormat) {
    const mime = targetFormat === 'bmp' ? 'image/bmp' : `image/${targetFormat}`;
    const ext = targetFormat === 'jpeg' ? 'jpg' : targetFormat;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = Math.round(((i + 1) / this.files.length) * 85);
      this._showProgress(`Convertendo imagem ${i + 1} de ${this.files.length}...`, pct);

      const dataUrl = await readFileAsDataURL(file);
      const blob = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');

          if (targetFormat === 'jpeg' || targetFormat === 'bmp') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0);

          if (targetFormat === 'bmp') {
            try {
              const bmpBlob = this._encodeCanvasAsBmp(canvas);
              releaseCanvasMemory(canvas);
              resolve(bmpBlob);
            } catch (err) {
              releaseCanvasMemory(canvas);
              reject(err);
            }
            return;
          }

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

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.${ext}`;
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

  _encodeCanvasAsBmp(canvas) {
    const width = canvas.width;
    const height = canvas.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Não foi possível ler os pixels da imagem.');
    const image = context.getImageData(0, 0, width, height);
    const rowSize = Math.ceil((width * 3) / 4) * 4;
    const pixelBytes = rowSize * height;
    const buffer = new ArrayBuffer(54 + pixelBytes);
    const view = new DataView(buffer);

    view.setUint16(0, 0x4d42, true);
    view.setUint32(2, buffer.byteLength, true);
    view.setUint32(10, 54, true);
    view.setUint32(14, 40, true);
    view.setInt32(18, width, true);
    view.setInt32(22, height, true);
    view.setUint16(26, 1, true);
    view.setUint16(28, 24, true);
    view.setUint32(34, pixelBytes, true);

    let offset = 54;
    for (let y = height - 1; y >= 0; y--) {
      for (let x = 0; x < width; x++) {
        const source = (y * width + x) * 4;
        view.setUint8(offset++, image.data[source + 2]);
        view.setUint8(offset++, image.data[source + 1]);
        view.setUint8(offset++, image.data[source]);
      }
      offset += rowSize - width * 3;
    }

    return new Blob([buffer], { type: 'image/bmp' });
  }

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
      const outName = `${file.name.replace(/\.[^.]+$/, '')}.json`;
      triggerFileDownload(jsonStr, outName, 'application/json;charset=utf-8');
    }

    this._hideProgress();
    this._showResultCard('CSV Convertido para JSON!', `${this.files.length} arquivo(s) exportado(s).`, false);
    this.showToast('CSV convertido para JSON.');
  }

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

      const outName = `${file.name.replace(/\.[^.]+$/, '')}.csv`;
      triggerFileDownload(csvLines.join('\r\n'), outName, 'text/csv;charset=utf-8');
    }

    this._hideProgress();
    this._showResultCard(
      'JSON Convertido para CSV!',
      `Separador utilizado: "${delimiter}". Pronto para o Excel.`,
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
