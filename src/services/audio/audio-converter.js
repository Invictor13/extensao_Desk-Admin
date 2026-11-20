/**
 * Desk-Admin - Audio Converter Service (CODIUM & LEX)
 * Conversão de áudios de WhatsApp e gravações (.ogg, .opus, .m4a, .aac, .webm, .mp3)
 * para formato WAV Universal (16-bit PCM Linear RIFF) 100% Client-Side via Web Audio API.
 *
 * Princípios Pétreos:
 * 1. Zero requisições externas ou telemetria (100% local no Chromium).
 * 2. Sem uso de bibliotecas pesadas de terceiros ou eval (respeito estrito ao CSP do Manifest V3).
 * 3. Descarte determinístico de memória: liberação imediata de AudioContext e buffers.
 */

/**
 * Converte um arquivo ou Blob de áudio em um arquivo WAV PCM 16-bit estéreo/mono universal.
 * @param {Blob|File} audioFile Arquivo original (ogg, opus, m4a, aac, mp3, webm, wav)
 * @param {Function} [onProgress] Callback opcional de progresso (0 a 100)
 * @returns {Promise<{ blob: Blob, duration: number, sampleRate: number, channels: number, originalSize: number, convertedSize: number }>}
 */
export async function convertAudioToWav(audioFile, onProgress = () => {}) {
  if (!audioFile) {
    throw new Error('Nenhum arquivo de áudio fornecido para conversão.');
  }

  onProgress(10);
  const arrayBuffer = await audioFile.arrayBuffer();

  onProgress(30);
  // Utiliza AudioContext temporário para decodificação nativa do Chromium
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtxClass) {
    throw new Error('Web Audio API não suportada neste ambiente de navegação.');
  }

  const audioCtx = new AudioCtxClass();
  let audioBuffer;

  try {
    // decodeAudioData decodifica nativamente OGG, OPUS, M4A (AAC), MP3 e WAV
    audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } catch (decodeErr) {
    throw new Error(
      `Não foi possível decodificar o arquivo "${audioFile.name}". ` +
      'Certifique-se de que é um formato de áudio válido suportado pelo navegador (.ogg, .opus, .m4a, .mp3, .wav).'
    );
  } finally {
    // Libera imediatamente o dispositivo de áudio do sistema
    try {
      await audioCtx.close();
    } catch (_) {
      // Ignora falha de fechamento de contexto já finalizado
    }
  }

  onProgress(60);

  // Codifica o AudioBuffer para RIFF WAV de 16 bits
  const wavBlob = encodeAudioBufferToWav(audioBuffer);
  onProgress(100);

  return {
    blob: wavBlob,
    duration: audioBuffer.duration,
    sampleRate: audioBuffer.sampleRate,
    channels: audioBuffer.numberOfChannels,
    originalSize: audioFile.size,
    convertedSize: wavBlob.size
  };
}

/**
 * Re-encodes audio into a MediaRecorder format supported by the current browser.
 * @param {Blob|File} audioFile
 * @param {string} mimeType
 * @param {Function} [onProgress]
 * @returns {Promise<{ blob: Blob, duration: number, mimeType: string }>}
 */
export async function convertAudioToMedia(audioFile, mimeType, onProgress = () => {}) {
  if (!audioFile) throw new Error('Nenhum arquivo de áudio fornecido para conversão.');
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported(mimeType)) {
    throw new Error(`O navegador não oferece suporte à codificação ${mimeType}.`);
  }

  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtxClass) throw new Error('Web Audio API não suportada neste navegador.');

  onProgress(10);
  const audioContext = new AudioCtxClass();
  let source;
  let destination;

  try {
    const audioBuffer = await audioContext.decodeAudioData(await audioFile.arrayBuffer());
    destination = audioContext.createMediaStreamDestination();
    source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(destination);
    if (audioContext.state === 'suspended') await audioContext.resume();

    onProgress(30);
    const blob = await new Promise((resolve, reject) => {
      const recorder = new MediaRecorder(destination.stream, { mimeType });
      const chunks = [];
      let settled = false;
      const finish = (error, result) => {
        if (settled) return;
        settled = true;
        if (error) reject(error);
        else resolve(result);
      };

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunks.push(event.data);
      };
      recorder.onerror = () => finish(new Error('Falha ao codificar o áudio neste formato.'));
      recorder.onstop = () => {
        const output = new Blob(chunks, { type: mimeType });
        if (!output.size) finish(new Error('O navegador não gerou dados de áudio.'));
        else finish(null, output);
      };
      source.onended = () => {
        onProgress(95);
        if (recorder.state === 'recording') recorder.stop();
      };

      try {
        recorder.start(250);
        source.start(0);
        const startedAt = performance.now();
        const timer = window.setInterval(() => {
          if (recorder.state !== 'recording') {
            window.clearInterval(timer);
            return;
          }
          const ratio = Math.min(1, (performance.now() - startedAt) / (audioBuffer.duration * 1000));
          onProgress(30 + Math.round(ratio * 60));
        }, 250);
        recorder.addEventListener('stop', () => window.clearInterval(timer), { once: true });
      } catch (error) {
        finish(new Error(`Não foi possível iniciar a codificação: ${error.message}`));
      }
    });

    onProgress(100);
    return { blob, duration: audioBuffer.duration, mimeType };
  } catch (error) {
    throw new Error(`Não foi possível converter "${audioFile.name || 'o áudio'}": ${error.message}`);
  } finally {
    try {
      source?.stop();
    } catch (_) {}
    destination?.stream.getTracks().forEach((track) => track.stop());
    try {
      await audioContext.close();
    } catch (_) {}
  }
}

/**
 * Codifica um AudioBuffer para um Blob WAV (RIFF/WAVE 16-bit PCM)
 * @param {AudioBuffer} audioBuffer
 * @returns {Blob}
 */
export function encodeAudioBufferToWav(audioBuffer) {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const format = 1; // 1 = Linear PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const numSamples = audioBuffer.length;
  const dataByteLength = numSamples * blockAlign;
  const headerByteLength = 44;
  const totalLength = headerByteLength + dataByteLength;

  const buffer = new ArrayBuffer(totalLength);
  const view = new DataView(buffer);

  // Escreve sequência ASCII no buffer
  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // 1. RIFF Chunk Descriptor
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true); // Little-endian tamanho total menos 8 bytes
  writeString(8, 'WAVE');

  // 2. fmt Sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size = 16 para PCM
  view.setUint16(20, format, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true); // NumChannels
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate = SampleRate * BlockAlign
  view.setUint16(32, blockAlign, true); // BlockAlign
  view.setUint16(34, bitDepth, true); // BitsPerSample = 16

  // 3. data Sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataByteLength, true); // Subchunk2Size

  // Extrai canais float32 e intercala em inteiros de 16-bit (-32768 a 32767)
  const channels = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = headerByteLength;
  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      let sample = channels[c][i];
      // Clamping rigoroso para evitar overflow sonoro (estalos/distorções)
      sample = Math.max(-1, Math.min(1, sample));
      const intSample = sample < 0 ? sample * 32768 : sample * 32767;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Formata duração em segundos para mm:ss
 * @param {number} seconds
 * @returns {string}
 */
export function formatAudioDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  if (seconds === 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

