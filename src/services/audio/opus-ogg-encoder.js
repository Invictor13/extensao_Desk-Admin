/**
 * Desk-Admin - Client-Side Ogg/Opus Audio Encoder (WebCodecs)
 * Encodes an AudioBuffer into a spec-compliant Ogg Opus (.ogg) Blob 100% locally.
 */

const OGG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) {
      r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
    }
    table[i] = r >>> 0;
  }
  return table;
})();

function oggCrc32(bytes) {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  }
  return crc >>> 0;
}

function createOggPage({ packets, granulePos, serial, seqNo, headerType = 0 }) {
  const lacing = [];
  let payloadSize = 0;

  for (const pkt of packets) {
    payloadSize += pkt.byteLength;
    let remaining = pkt.byteLength;
    while (remaining >= 255) {
      lacing.push(255);
      remaining -= 255;
    }
    lacing.push(remaining);
  }

  const headerSize = 27 + lacing.length;
  const page = new Uint8Array(headerSize + payloadSize);
  const view = new DataView(page.buffer);

  // 'OggS'
  page[0] = 0x4f;
  page[1] = 0x67;
  page[2] = 0x67;
  page[3] = 0x53;
  page[4] = 0; // version
  page[5] = headerType;

  // 64-bit granule position (little-endian)
  const gLow = granulePos >>> 0;
  const gHigh = Math.floor(granulePos / 0x100000000) >>> 0;
  view.setUint32(6, gLow, true);
  view.setUint32(10, gHigh, true);

  view.setUint32(14, serial >>> 0, true);
  view.setUint32(18, seqNo >>> 0, true);
  view.setUint32(22, 0, true); // CRC placeholder
  page[26] = lacing.length;
  page.set(lacing, 27);

  let offset = headerSize;
  for (const pkt of packets) {
    page.set(pkt, offset);
    offset += pkt.byteLength;
  }

  view.setUint32(22, oggCrc32(page), true);
  return page;
}

function buildOpusHead(channels, preSkip = 312, inputSampleRate = 48000) {
  const head = new Uint8Array(19);
  const view = new DataView(head.buffer);
  const magic = [0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64]; // "OpusHead"
  head.set(magic, 0);
  head[8] = 1; // version
  head[9] = channels;
  view.setUint16(10, preSkip, true);
  view.setUint32(12, inputSampleRate, true);
  view.setInt16(16, 0, true); // output gain
  head[18] = 0; // channel mapping family
  return head;
}

function buildOpusTags(vendor = 'Desk-Admin') {
  const encoder = new TextEncoder();
  const vendorBytes = encoder.encode(vendor);
  const tags = new Uint8Array(8 + 4 + vendorBytes.length + 4);
  const view = new DataView(tags.buffer);
  const magic = [0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73]; // "OpusTags"
  tags.set(magic, 0);
  view.setUint32(8, vendorBytes.length, true);
  tags.set(vendorBytes, 12);
  view.setUint32(12 + vendorBytes.length, 0, true);
  return tags;
}

export async function isOpusWebCodecsSupported(channels = 2, bitrate = 96000) {
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return false;
  try {
    const support = await AudioEncoder.isConfigSupported({
      codec: 'opus',
      sampleRate: 48000,
      numberOfChannels: channels,
      bitrate
    });
    return Boolean(support?.supported);
  } catch (_) {
    return false;
  }
}

/**
 * Encodes a 48kHz AudioBuffer into an Ogg Opus (.ogg) Blob using WebCodecs AudioEncoder.
 * @param {AudioBuffer} audioBuffer 48kHz AudioBuffer
 * @param {Object} options { bitrate, channels, onProgress }
 * @returns {Promise<Blob>}
 */
export async function encodeAudioBufferToOggOpus(audioBuffer, options = {}) {
  const channels = Math.min(options.channels || audioBuffer.numberOfChannels, audioBuffer.numberOfChannels);
  const bitrate = options.bitrate || 96000;
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};

  const encodedChunks = [];
  let opusHeadFromEncoder = null;
  let encoderError = null;

  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      if (!opusHeadFromEncoder && metadata?.decoderConfig?.description) {
        const desc = new Uint8Array(metadata.decoderConfig.description);
        if (desc.length >= 19 && desc[0] === 0x4f && desc[1] === 0x70) {
          opusHeadFromEncoder = desc;
        }
      }
      const pkt = new Uint8Array(chunk.byteLength);
      chunk.copyTo(pkt);
      const samples = Math.max(1, Math.round(((chunk.duration || 20000) * 48000) / 1_000_000));
      encodedChunks.push({ pkt, samples });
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
  const chunkFrames = 48000; // 1 second per AudioData feed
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

    const timestampUs = Math.round((offset / sampleRate) * 1_000_000);
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frames,
      numberOfChannels: channels,
      timestamp: timestampUs,
      data: planar
    });

    encoder.encode(audioData);
    audioData.close();

    // Yield periodically to keep UI responsive and prevent queue backpressure
    if (encoder.encodeQueueSize > 8) {
      await encoder.flush();
    }
    onProgress(55 + Math.round((offset / totalFrames) * 35));
  }

  await encoder.flush();
  encoder.close();
  if (encoderError) throw encoderError;

  const serial = 0x4445534b; // "DESK"
  const pages = [];
  let seqNo = 0;

  const headPacket = opusHeadFromEncoder || buildOpusHead(channels, 312, 48000);
  const tagsPacket = buildOpusTags('Desk-Admin');

  pages.push(createOggPage({
    packets: [headPacket],
    granulePos: 0,
    serial,
    seqNo: seqNo++,
    headerType: 0x02 // BOS
  }));

  pages.push(createOggPage({
    packets: [tagsPacket],
    granulePos: 0,
    serial,
    seqNo: seqNo++,
    headerType: 0x00
  }));

  let granulePos = 0;
  let batchPackets = [];
  let batchSegments = 0;

  for (let i = 0; i < encodedChunks.length; i++) {
    const { pkt, samples } = encodedChunks[i];
    const segCount = Math.floor(pkt.byteLength / 255) + 1;

    if (batchSegments + segCount > 255 || batchPackets.length >= 40) {
      pages.push(createOggPage({
        packets: batchPackets,
        granulePos,
        serial,
        seqNo: seqNo++,
        headerType: 0x00
      }));
      batchPackets = [];
      batchSegments = 0;
    }

    batchPackets.push(pkt);
    batchSegments += segCount;
    granulePos += samples;
  }

  if (batchPackets.length > 0) {
    pages.push(createOggPage({
      packets: batchPackets,
      granulePos,
      serial,
      seqNo: seqNo++,
      headerType: 0x04 // EOS
    }));
  }

  return new Blob(pages, { type: 'audio/ogg' });
}
