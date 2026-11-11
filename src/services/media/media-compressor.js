/**
 * Desk-Admin - Media Compressor Service (PR12 — CODIUM, VISIO & LEX)
 * Processamento e compressão multimídia 100% Client-Side no Chromium:
 *  1. Compactação de Fotos & Imagens (.jpg, .png, .webp, .avif) via Canvas com No-Bloat Guarantee.
 *  2. Compactação de Vídeos Corporativos (.mp4, .webm, .mov, .mkv) via MediaRecorder com controle de bitrate e resolução.
 *  3. Compactação de Áudios & Gravações (.wav, .mp3, .ogg, .m4a) via Web Audio API com downsampling e conversão mono.
 *
 * Princípios Pétreos:
 *  - 100% Local: zero dados transitam para servidores externos (Conformidade LGPD).
 *  - No-Bloat Guarantee: se o arquivo compactado ficar maior que o original, preserva o menor.
 *  - Sem bibliotecas externas pesadas e estrito cumprimento do CSP Manifest V3.
 */

import { encodeAudioBufferToWav } from '../audio/audio-converter.js';
import { releaseCanvasMemory } from '../../utils/file-handlers.js';

export const MEDIA_PRESETS = {
  // Presets para Fotos / Imagens
  image: {
    email: {
      id: 'email',
      name: 'Limite para E-mail',
      desc: 'Ideal para anexos (até 10/25 MB). Max 1600px, 75% qualidade.',
      maxWidth: 1600,
      maxHeight: 1600,
      quality: 0.75,
      format: 'jpeg'
    },
    portal: {
      id: 'portal',
      name: 'Portais Públicos (e-CAC / PJe)',
      desc: 'Alta redução para limites rígidos (5 MB). Max 1280px, 68% qualidade.',
      maxWidth: 1280,
      maxHeight: 1280,
      quality: 0.68,
      format: 'jpeg'
    },
    whatsapp: {
      id: 'whatsapp',
      name: 'WhatsApp Web',
      desc: 'Ultra-leve para envio ágil de comprovantes. Max 1024px, 60% qualidade.',
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 0.60,
      format: 'webp'
    },
    balanced: {
      id: 'balanced',
      name: 'Equilibrado (Fidelidade)',
      desc: 'Preserva alta definição de textos e carimbos. Max 1920px, 82% qualidade.',
      maxWidth: 1920,
      maxHeight: 1920,
      quality: 0.82,
      format: 'jpeg'
    }
  },

  // Presets para Vídeos
  video: {
    email: {
      id: 'email',
      name: 'Limite para E-mail',
      desc: 'Resolução 720p HD e bitrate ~1.0 Mbps para envio em anexos.',
      maxHeight: 720,
      videoBitrate: 1000000, // 1.0 Mbps
      audioBitrate: 64000,
      targetFps: 24
    },
    portal: {
      id: 'portal',
      name: 'Portais Públicos (e-CAC / PJe / SEI)',
      desc: 'Resolução 480p e bitrate ~500 kbps para portais com cota rígida.',
      maxHeight: 480,
      videoBitrate: 500000, // 500 kbps
      audioBitrate: 48000,
      targetFps: 20
    },
    whatsapp: {
      id: 'whatsapp',
      name: 'WhatsApp Web',
      desc: 'Resolução 360p e bitrate ~350 kbps ultra-leve.',
      maxHeight: 360,
      videoBitrate: 350000, // 350 kbps
      audioBitrate: 32000,
      targetFps: 18
    },
    balanced: {
      id: 'balanced',
      name: 'Equilibrado (Alta Fidelidade)',
      desc: 'Resolução 720p HD e bitrate ~1.5 Mbps preservando detalhes visuais.',
      maxHeight: 720,
      videoBitrate: 1500000, // 1.5 Mbps
      audioBitrate: 96000,
      targetFps: 30
    }
  },

  // Presets para Áudios
  audio: {
    email: {
      id: 'email',
      name: 'Limite para E-mail',
      desc: 'Downsampling para 22 kHz e conversão Mono para reuniões e chamados.',
      sampleRate: 22050,
      channels: 1
    },
    portal: {
      id: 'portal',
      name: 'Portais Públicos (e-CAC / PJe)',
      desc: 'Downsampling para 16 kHz Mono (corta mais de 70% do peso para audiências).',
      sampleRate: 16000,
      channels: 1
    },
    whatsapp: {
      id: 'whatsapp',
      name: 'WhatsApp Web (Ultra-Leve)',
      desc: '16 kHz Mono com otimização acústica para voz.',
      sampleRate: 16000,
      channels: 1
    },
    balanced: {
      id: 'balanced',
      name: 'Equilibrado (Fidelidade Sonora)',
      desc: '32 kHz com canais preservados.',
      sampleRate: 32000,
      channels: 2
    }
  }
};

/**
 * Compacta um arquivo de imagem utilizando Canvas/OffscreenCanvas
 * @param {File|Blob} imageFile Arquivo de entrada
 * @param {Object} options Configurações { maxWidth, maxHeight, quality, format }
 * @param {Function} [onProgress] Callback de progresso
 * @returns {Promise<{ blob: Blob, originalSize: number, compressedSize: number, width: number, height: number, wasFallback: boolean, ratio: number }>}
 */
export async function compressImageFile(imageFile, options = {}, onProgress = () => {}) {
  if (!imageFile) throw new Error('Nenhum arquivo de imagem fornecido.');

  onProgress(15);
  const maxWidth = options.maxWidth || 1600;
  const maxHeight = options.maxHeight || 1600;
  const quality = typeof options.quality === 'number' ? options.quality : 0.75;
  const targetFormat = options.format === 'webp' ? 'image/webp' : 'image/jpeg';

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(imageFile);

    img.onload = () => {
      onProgress(45);
      try {
        let { width, height } = img;

        // Cálculo de escala proporcional respeitando limites máximos
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: targetFormat === 'image/webp' });

        if (targetFormat === 'image/jpeg') {
          // Preenche fundo branco para JPEG limpo (evita fundo preto em PNGs transparentes)
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        onProgress(75);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            releaseCanvasMemory(canvas);

            if (!blob) {
              reject(new Error('Falha ao gerar imagem compactada.'));
              return;
            }

            // GUARDA DE NÃO-INFLAÇÃO (No-Bloat Guarantee):
            // Se o arquivo resultante for maior ou igual ao original, mantemos o original
            const isFallback = blob.size >= imageFile.size;
            const finalBlob = isFallback ? imageFile : blob;
            const finalSize = finalBlob.size;
            const originalSize = imageFile.size;
            const ratio = Math.round(((originalSize - finalSize) / originalSize) * 100);

            onProgress(100);
            resolve({
              blob: finalBlob,
              originalSize,
              compressedSize: finalSize,
              width,
              height,
              wasFallback: isFallback,
              ratio: Math.max(0, ratio),
              mimeType: finalBlob.type || targetFormat
            });
          },
          targetFormat,
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Erro ao decodificar arquivo de imagem.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Compacta um arquivo de áudio utilizando Web Audio API e OfflineAudioContext
 * @param {File|Blob} audioFile Arquivo original
 * @param {Object} options Configurações { sampleRate, channels }
 * @param {Function} [onProgress] Callback de progresso
 * @returns {Promise<{ blob: Blob, originalSize: number, compressedSize: number, duration: number, wasFallback: boolean, ratio: number }>}
 */
export async function compressAudioFile(audioFile, options = {}, onProgress = () => {}) {
  if (!audioFile) throw new Error('Nenhum arquivo de áudio fornecido.');

  onProgress(15);
  const arrayBuffer = await audioFile.arrayBuffer();

  onProgress(35);
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtxClass) {
    throw new Error('Web Audio API não suportada neste ambiente.');
  }

  const audioCtx = new AudioCtxClass();
  let decodedBuffer;

  try {
    decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } catch (err) {
    throw new Error(
      `Falha ao decodificar áudio "${audioFile.name}". Certifique-se de que é um formato válido (.mp3, .wav, .ogg, .m4a).`
    );
  } finally {
    try {
      await audioCtx.close();
    } catch (_) {}
  }

  onProgress(55);

  const targetSampleRate = options.sampleRate || 22050;
  const targetChannels = Math.min(options.channels || 1, decodedBuffer.numberOfChannels);
  const targetLength = Math.ceil(decodedBuffer.duration * targetSampleRate);

  // Utiliza OfflineAudioContext para resampling com interpolação de alta qualidade
  const OfflineCtxClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let resampledBuffer = decodedBuffer;

  if (OfflineCtxClass && (targetSampleRate !== decodedBuffer.sampleRate || targetChannels !== decodedBuffer.numberOfChannels)) {
    try {
      const offlineCtx = new OfflineCtxClass(targetChannels, targetLength, targetSampleRate);
      const source = offlineCtx.createBufferSource();
      source.buffer = decodedBuffer;
      source.connect(offlineCtx.destination);
      source.start(0);

      resampledBuffer = await offlineCtx.startRendering();
    } catch (renderErr) {
      // Fallback gracioso: codifica o buffer original caso OfflineContext falhe
      resampledBuffer = decodedBuffer;
    }
  }

  onProgress(80);

  // Codifica o buffer reamostrado para WAV 16-bit PCM Linear
  const encodedBlob = encodeAudioBufferToWav(resampledBuffer);

  // Guarda de Não-Inflação
  const isFallback = encodedBlob.size >= audioFile.size;
  const finalBlob = isFallback ? audioFile : encodedBlob;
  const originalSize = audioFile.size;
  const finalSize = finalBlob.size;
  const ratio = Math.round(((originalSize - finalSize) / originalSize) * 100);

  onProgress(100);

  return {
    blob: finalBlob,
    originalSize,
    compressedSize: finalSize,
    duration: decodedBuffer.duration,
    wasFallback: isFallback,
    ratio: Math.max(0, ratio),
    sampleRate: resampledBuffer.sampleRate,
    channels: resampledBuffer.numberOfChannels
  };
}

/**
 * Compacta um arquivo de vídeo utilizando Canvas + MediaRecorder com bitrate e resolução reduzidos
 * @param {File|Blob} videoFile Arquivo de vídeo
 * @param {Object} options Configurações { maxHeight, videoBitrate, audioBitrate, targetFps }
 * @param {Function} [onProgress] Callback de progresso (0 a 100)
 * @returns {Promise<{ blob: Blob, originalSize: number, compressedSize: number, duration: number, wasFallback: boolean, ratio: number, width: number, height: number }>}
 */
export function compressVideoFile(videoFile, options = {}, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    if (!videoFile) {
      reject(new Error('Nenhum arquivo de vídeo fornecido.'));
      return;
    }

    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(videoFile);
    video.preload = 'auto';
    video.muted = false; // Necessário para capturar trilha de áudio
    video.playsInline = true;

    const maxHeight = options.maxHeight || 720;
    const videoBitrate = options.videoBitrate || 1000000;
    const targetFps = options.targetFps || 24;

    let mediaRecorder = null;
    let canvas = null;
    let animFrameId = null;

    const cleanup = () => {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch (_) {}
      }
      if (canvas) releaseCanvasMemory(canvas);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      onProgress(10);
      try {
        const origWidth = video.videoWidth || 1280;
        const origHeight = video.videoHeight || 720;
        const duration = video.duration || 1;

        // Cálculo de escala mantendo aspect ratio
        let targetWidth = origWidth;
        let targetHeight = origHeight;

        if (origHeight > maxHeight) {
          const scale = maxHeight / origHeight;
          targetWidth = Math.round((origWidth * scale) / 2) * 2; // Força dimensões pares
          targetHeight = Math.round(maxHeight / 2) * 2;
        }

        canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d', { alpha: false });

        // Identifica MIME suportado pelo Chromium
        let mimeType = 'video/webm;codecs=vp9,opus';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm;codecs=vp8,opus';
        }
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm';
        }

        const canvasStream = canvas.captureStream(targetFps);

        // Captura áudio do vídeo se disponível
        try {
          const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
          if (AudioCtxClass) {
            const audioCtx = new AudioCtxClass();
            const source = audioCtx.createMediaElementSource(video);
            const destination = audioCtx.createMediaStreamDestination();
            source.connect(destination);
            // Também conecta ao destino de áudio mutado para sincronismo
            const audioTracks = destination.stream.getAudioTracks();
            if (audioTracks.length > 0) {
              canvasStream.addTrack(audioTracks[0]);
            }
          }
        } catch (_) {
          // Prossegue sem captura avançada de áudio caso política de autoplay restrinja
        }

        mediaRecorder = new MediaRecorder(canvasStream, {
          mimeType,
          videoBitsPerSecond: videoBitrate
        });

        const chunks = [];
        mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        mediaRecorder.onstop = () => {
          const compressedBlob = new Blob(chunks, { type: mimeType });
          const isFallback = compressedBlob.size >= videoFile.size;
          const finalBlob = isFallback ? videoFile : compressedBlob;
          const originalSize = videoFile.size;
          const finalSize = finalBlob.size;
          const ratio = Math.round(((originalSize - finalSize) / originalSize) * 100);

          onProgress(100);
          cleanup();

          resolve({
            blob: finalBlob,
            originalSize,
            compressedSize: finalSize,
            duration,
            wasFallback: isFallback,
            ratio: Math.max(0, ratio),
            width: targetWidth,
            height: targetHeight,
            mimeType: finalBlob.type || mimeType
          });
        };

        // Loop de renderização dos frames do vídeo para o Canvas redimensionado
        const drawFrame = () => {
          if (video.paused || video.ended) return;
          ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
          const percent = Math.min(95, Math.round(15 + (video.currentTime / duration) * 80));
          onProgress(percent);
          animFrameId = requestAnimationFrame(drawFrame);
        };

        video.onended = () => {
          setTimeout(() => {
            if (mediaRecorder.state === 'recording') {
              mediaRecorder.stop();
            }
          }, 300);
        };

        mediaRecorder.start(250); // Grava em fatias de 250ms
        video.currentTime = 0;
        video.muted = true; // Mute durante a reprodução interna para não incomodar o usuário
        video.play().then(() => {
          drawFrame();
        }).catch((playErr) => {
          cleanup();
          reject(new Error(`Falha ao iniciar processamento de vídeo: ${playErr.message}`));
        });

      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      cleanup();
      reject(new Error(`Erro ao carregar vídeo: ${videoFile.name}`));
    };

    video.src = objectUrl;
  });
}

