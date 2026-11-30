/**
 * Desk-Admin - Client-Side WebM/Opus Audio Encoder (WebCodecs)
 * Encodes an AudioBuffer into a spec-compliant WebM Opus (.webm) Blob 100% locally.
 */

function encodeVint(value) {
  let len = 1;
  while (len < 8 && value >= (Math.pow(2, 7 * len) - 1)) len++;
  const out = new Uint8Array(len);
  let v = value;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  out[0] |= 1 << (8 - len);
  return out;
}

function encodeUint(value) {
  if (value === 0) return new Uint8Array([0]);
  const bytes = [];
  let v = value;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return new Uint8Array(bytes);
}

function encodeFloat64(value) {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, value, false);
  return new Uint8Array(buf);
}

function encodeFloat32(value) {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, value, false);
  return new Uint8Array(buf);
}

function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function ebmlElement(idBytes, payload) {
  const id = new Uint8Array(idBytes);
  const size = encodeVint(payload.byteLength);
  return concatBytes([id, size, payload]);
}

function ebmlString(idBytes, str) {
  return ebmlElement(idBytes, new TextEncoder().encode(str));
}

function ebmlUint(idBytes, val) {
  return ebmlElement(idBytes, encodeUint(val));
}

function buildOpusHead(channels, preSkip = 312, inputSampleRate = 48000) {
  const head = new Uint8Array(19);
  const view = new DataView(head.buffer);
  head.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64], 0);
  head[8] = 1;
  head[9] = channels;
  view.setUint16(10, preSkip, true);
  view.setUint32(12, inputSampleRate, true);
  view.setInt16(16, 0, true);
  head[18] = 0;
  return head;
}

/**
 * Encodes a 48kHz AudioBuffer into a WebM Opus (.webm) Blob using WebCodecs AudioEncoder.
 * @param {AudioBuffer} audioBuffer
 * @param {Object} options { bitrate, channels, onProgress }
 * @returns {Promise<Blob>}
 */
export async function encodeAudioBufferToWebmOpus(audioBuffer, options = {}) {
  const channels = Math.min(options.channels || audioBuffer.numberOfChannels, audioBuffer.numberOfChannels);
  const bitrate = options.bitrate || 96000;
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};

  const chunks = [];
  let opusHead = null;
  let encoderError = null;

  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      if (!opusHead && metadata?.decoderConfig?.description) {
        const desc = new Uint8Array(metadata.decoderConfig.description);
        if (desc.length >= 19 && desc[0] === 0x4f && desc[1] === 0x70) {
          opusHead = desc;
        }
      }
      const pkt = new Uint8Array(chunk.byteLength);
      chunk.copyTo(pkt);
      const timeMs = Math.round((chunk.timestamp || 0) / 1000);
      chunks.push({ pkt, timeMs });
    },
    error: (err) => {
      encoderError = err;
    }
  });

  encoder.configure({
    codec: 'opus',
    sampleRate: 48000,
    numberOfChannels: channels,
    bitrate
  });

  const totalFrames = audioBuffer.length;
  const sampleRate = audioBuffer.sampleRate;
  const chunkFrames = 48000;
  const channelArrays = [];
  for (let c = 0; c < channels; c++) {
    channelArrays.push(audioBuffer.getChannelData(c));
  }

  for (let offset = 0; offset < totalFrames; offset += chunkFrames) {
    if (encoderError) throw encoderError;
    const frames = Math.min(chunkFrames, totalFrames - offset);
    const planar = new Float32Array(frames * channels);
    for (let c = 0; c < channels; c++) {
      planar.set(channelArrays[c].subarray(offset, offset + frames), c * frames);
    }

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frames,
      numberOfChannels: channels,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planar
    });

    encoder.encode(audioData);
    audioData.close();

    if (encoder.encodeQueueSize > 8) {
      await encoder.flush();
    }
    onProgress(55 + Math.round((offset / totalFrames) * 35));
  }

  await encoder.flush();
  encoder.close();
  if (encoderError) throw encoderError;

  const ebmlHeader = ebmlElement([0x1a, 0x45, 0xdf, 0xa3], concatBytes([
    ebmlUint([0x42, 0x86], 1),
    ebmlUint([0x42, 0xf7], 1),
    ebmlUint([0x42, 0xf2], 4),
    ebmlUint([0x42, 0xf3], 8),
    ebmlString([0x42, 0x82], 'webm'),
    ebmlUint([0x42, 0x87], 4),
    ebmlUint([0x42, 0x85], 2)
  ]));

  const durationMs = audioBuffer.duration * 1000;
  const info = ebmlElement([0x15, 0x49, 0xa9, 0x66], concatBytes([
    ebmlUint([0x2a, 0xd7, 0xb1], 1000000), // TimecodeScale = 1ms
    ebmlElement([0x44, 0x89], encodeFloat64(durationMs)),
    ebmlString([0x4d, 0x80], 'Desk-Admin'),
    ebmlString([0x57, 0x41], 'Desk-Admin')
  ]));

  const codecPrivate = opusHead || buildOpusHead(channels, 312, 48000);
  const audioSettings = ebmlElement([0xe1], concatBytes([
    ebmlElement([0xb5], encodeFloat32(48000)),
    ebmlUint([0x9f], channels)
  ]));

  const trackEntry = ebmlElement([0xae], concatBytes([
    ebmlUint([0xd7], 1), // TrackNumber
    ebmlUint([0x73, 0xc5], 1), // TrackUID
    ebmlUint([0x83], 2), // TrackType = audio
    ebmlString([0x86], 'A_OPUS'),
    ebmlElement([0x63, 0xa2], codecPrivate),
    ebmlUint([0x56, 0xaa], 6500000), // CodecDelay 6.5ms
    ebmlUint([0x56, 0xbb], 80000000), // SeekPreRoll 80ms
    audioSettings
  ]));

  const tracks = ebmlElement([0x16, 0x54, 0xae, 0x6b], trackEntry);

  // Build Clusters (~2s per cluster)
  const clusters = [];
  let clusterStartMs = 0;
  let blockParts = [];

  const flushCluster = () => {
    if (!blockParts.length) return;
    clusters.push(ebmlElement([0x1f, 0x43, 0xb6, 0x75], concatBytes([
      ebmlUint([0xe7], clusterStartMs),
      ...blockParts
    ])));
    blockParts = [];
  };

  for (const { pkt, timeMs } of chunks) {
    if (blockParts.length === 0) clusterStartMs = timeMs;
    let relMs = timeMs - clusterStartMs;
    if (relMs > 30000 || relMs < 0) {
      flushCluster();
      clusterStartMs = timeMs;
      relMs = 0;
    }

    const header = new Uint8Array(4);
    header[0] = 0x81; // track 1 VINT
    header[1] = (relMs >> 8) & 0xff;
    header[2] = relMs & 0xff;
    header[3] = 0x80; // keyframe flag
    blockParts.push(ebmlElement([0xa3], concatBytes([header, pkt])));
  }
  flushCluster();

  const segment = ebmlElement([0x18, 0x53, 0x80, 0x67], concatBytes([info, tracks, ...clusters]));
  onProgress(95);
  return new Blob([ebmlHeader, segment], { type: 'audio/webm;codecs=opus' });
}
