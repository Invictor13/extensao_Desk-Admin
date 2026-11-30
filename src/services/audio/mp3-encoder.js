/**
 * Desk-Admin - Client-Side MP3 Encoder (lamejs)
 * Encodes an AudioBuffer into an MP3 (audio/mpeg) Blob 100% locally.
 */

function floatToInt16(floatArr) {
  const out = new Int16Array(floatArr.length);
  for (let i = 0; i < floatArr.length; i++) {
    const s = Math.max(-1, Math.min(1, floatArr[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function isMp3EncoderAvailable() {
  return typeof window !== 'undefined' && typeof window.lamejs?.Mp3Encoder === 'function';
}

/**
 * Encodes an AudioBuffer to MP3 Blob.
 * @param {AudioBuffer} audioBuffer
 * @param {Object} options { bitrate, channels, onProgress }
 * @returns {Promise<Blob>}
 */
export async function encodeAudioBufferToMp3(audioBuffer, options = {}) {
  if (!isMp3EncoderAvailable()) {
    throw new Error('Codificador MP3 local não disponível.');
  }

  const channels = Math.min(options.channels || audioBuffer.numberOfChannels, audioBuffer.numberOfChannels);
  const kbps = Math.max(32, Math.min(320, Math.round((options.bitrate || 96000) / 1000)));
  const sampleRate = audioBuffer.sampleRate || 44100;
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};

  const encoder = new window.lamejs.Mp3Encoder(channels, sampleRate, kbps);
  const left = floatToInt16(audioBuffer.getChannelData(0));
  const right = channels > 1 ? floatToInt16(audioBuffer.getChannelData(1)) : null;

  const mp3Chunks = [];
  const blockSize = 1152;
  const totalSamples = left.length;
  let blockCount = 0;

  for (let i = 0; i < totalSamples; i += blockSize) {
    const leftChunk = left.subarray(i, i + blockSize);
    const mp3buf = channels > 1
      ? encoder.encodeBuffer(leftChunk, right.subarray(i, i + blockSize))
      : encoder.encodeBuffer(leftChunk);

    if (mp3buf && mp3buf.length > 0) {
      mp3Chunks.push(new Uint8Array(mp3buf));
    }

    blockCount++;
    if (blockCount % 80 === 0) {
      onProgress(55 + Math.round((i / totalSamples) * 38));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const endBuf = encoder.flush();
  if (endBuf && endBuf.length > 0) {
    mp3Chunks.push(new Uint8Array(endBuf));
  }

  onProgress(95);
  return new Blob(mp3Chunks, { type: 'audio/mpeg' });
}
