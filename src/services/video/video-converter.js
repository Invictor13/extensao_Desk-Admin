/**
 * Desk-Admin - Video Converter & Frame Extractor Service (PR 11.1 — CODIUM & LEX)
 * Processamento e conversão de vídeo 100% Client-Side no Chromium:
 *  1. Extração de Áudio de Vídeos (.mp4, .webm, .mov, .mkv, .avi) ➔ WAV 16-bit PCM via Web Audio API.
 *  2. Captura de Quadros em Alta Resolução (Snapshot PNG / JPG do momento exato do vídeo).
 *  3. Transcodificação e Conversão de Vídeo (WebM / MP4) via Canvas & MediaRecorder API.
 *
 * Princípios Pétreos:
 *  - 100% Local, zero chamadas de rede ou APIs de terceiros.
 *  - Respeito irrestrito ao CSP do Manifest V3 (sem eval, sem WebAssembly remoto).
 *  - Descarte rigoroso de memória (Blob URLs, elementos de vídeo e streams).
 */

import { encodeAudioBufferToWav } from '../audio/audio-converter.js';
import { releaseCanvasMemory } from '../../utils/file-handlers.js';

/**
 * Extrai a trilha de áudio de um arquivo de vídeo e converte diretamente para WAV 16-bit PCM.
 * O Chromium decodifica nativamente o contêiner e o codec de áudio (AAC, Opus, Vorbis, etc.)
 * @param {File|Blob} videoFile Arquivo de vídeo
 * @param {Function} [onProgress] Callback de progresso (0-100)
 * @returns {Promise<{ blob: Blob, duration: number, sampleRate: number, channels: number, originalSize: number, convertedSize: number }>}
 */
export async function extractAudioFromVideo(videoFile, onProgress = () => {}) {
  if (!videoFile) throw new Error('Nenhum arquivo de vídeo fornecido.');

  onProgress(15);
  const arrayBuffer = await videoFile.arrayBuffer();

  onProgress(40);
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtxClass) {
    throw new Error('Web Audio API não suportada neste navegador.');
  }

  const audioCtx = new AudioCtxClass();
  let audioBuffer;

  try {
    audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } catch (err) {
    throw new Error(
      `Não foi possível extrair o áudio do vídeo "${videoFile.name}". ` +
      'O contêiner de vídeo pode não possuir trilha de áudio ou utilizar um codec não suportado nativamente.'
    );
  } finally {
    try {
      await audioCtx.close();
    } catch (_) {}
  }

  onProgress(75);
  const wavBlob = encodeAudioBufferToWav(audioBuffer);
  onProgress(100);

  return {
    blob: wavBlob,
    duration: audioBuffer.duration,
    sampleRate: audioBuffer.sampleRate,
    channels: audioBuffer.numberOfChannels,
    originalSize: videoFile.size,
    convertedSize: wavBlob.size
  };
}

/**
 * Captura um quadro (snapshot) do vídeo em um segundo específico ou no frame atual.
 * @param {File|Blob} videoFile Arquivo de vídeo
 * @param {number} [timeInSeconds=0] Posição em segundos (0 = primeiro frame)
 * @param {'png'|'jpeg'} [format='png'] Formato da imagem exportada
 * @param {number} [quality=0.92] Qualidade se JPEG
 * @returns {Promise<{ blob: Blob, dataUrl: string, width: number, height: number }>}
 */
export function captureVideoFrame(videoFile, timeInSeconds = 0, format = 'png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    if (!videoFile) {
      reject(new Error('Nenhum arquivo de vídeo fornecido.'));
      return;
    }

    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(videoFile);
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const seekTime = Math.min(Math.max(0, timeInSeconds), video.duration || 0);
      video.currentTime = seekTime;
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');

        if (format === 'jpeg') {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const mime = `image/${format}`;
        canvas.toBlob(
          (blob) => {
            try {
              if (!blob) throw new Error('Falha ao gerar imagem do quadro de vídeo.');
              const dataUrl = canvas.toDataURL(mime, quality);
              resolve({
                blob,
                dataUrl,
                width: canvas.width,
                height: canvas.height
              });
            } catch (err) {
              reject(err);
            } finally {
              releaseCanvasMemory(canvas);
              cleanup();
            }
          },
          mime,
          quality
        );
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      cleanup();
      reject(new Error(`Erro ao ler arquivo de vídeo: ${videoFile.name}`));
    };

    video.src = objectUrl;
  });
}

/**
 * Transcodifica / converte vídeo para WebM ou MP4 utilizando o MediaRecorder do navegador.
 * @param {File|Blob} videoFile
 * @param {'webm'|'webm-vp8'|'webm-vp9'|'mp4'} targetFormat Formato alvo
 * @param {Function} [onProgress]
 * @returns {Promise<{ blob: Blob, mimeType: string, duration: number }>}
 */
export function convertVideo(videoFile, targetFormat = 'webm', onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(videoFile);
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    const supported = (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type);
    const candidates = targetFormat === 'mp4'
      ? ['video/mp4;codecs=avc1,mp4a', 'video/mp4']
      : targetFormat === 'webm-vp8'
        ? ['video/webm;codecs=vp8,opus']
        : targetFormat === 'webm-vp9'
          ? ['video/webm;codecs=vp9,opus']
          : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mimeType = candidates.find(supported);
    if (!mimeType) {
      cleanup();
      reject(new Error(`O navegador não oferece suporte à codificação de vídeo ${targetFormat.toUpperCase()}.`));
      return;
    }

    video.onloadedmetadata = () => {
      const duration = video.duration || 1;
      onProgress(10);

      try {
        const stream = video.captureStream ? video.captureStream(30) : video.mozCaptureStream(30);
        const mediaRecorder = new MediaRecorder(stream, { mimeType });
        const chunks = [];

        mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.push(e.data);
          }
        };

        mediaRecorder.onstop = () => {
          const finalBlob = new Blob(chunks, { type: mimeType });
          cleanup();
          onProgress(100);
          resolve({
            blob: finalBlob,
            mimeType,
            duration
          });
        };

        video.ontimeupdate = () => {
          const pct = Math.min(95, 10 + Math.round((video.currentTime / duration) * 80));
          onProgress(pct);
        };

        video.onended = () => {
          mediaRecorder.stop();
        };

        mediaRecorder.start(250);
        video.play().catch((err) => {
          cleanup();
          reject(new Error(`Falha ao iniciar reprodução para transcodificação: ${err.message}`));
        });
      } catch (err) {
        cleanup();
        reject(new Error(`Falha ao transcodificar vídeo: ${err.message}`));
      }
    };

    video.onerror = () => {
      cleanup();
      reject(new Error(`Formato de vídeo incompatível ou arquivo corrompido: ${videoFile.name}`));
    };

    video.src = objectUrl;
  });
}

/**
 * Formata duração de vídeo em mm:ss ou hh:mm:ss
 * @param {number} seconds
 * @returns {string}
 */
export function formatVideoDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  if (seconds === 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

