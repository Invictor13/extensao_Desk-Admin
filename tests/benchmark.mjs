import { getPdfLib, openPdfJsDocument } from '../src/services/pdf/pdf-engine.js';
import { processAndExportPdf } from '../src/services/pdf/pdf-compressor.js';
import { compressImageFile, compressAudioFile, compressVideoFile } from '../src/services/media/media-compressor.js';
import { convertAudioToWav, convertAudioToMedia, encodeAudioBufferToWav } from '../src/services/audio/audio-converter.js';
import { captureVideoFrame, convertVideo } from '../src/services/video/video-converter.js';

const rows = [];
const report = document.querySelector('#report');
const { PDFDocument } = await getPdfLib();

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function measure(name, input, run, validate) {
  const start = performance.now();
  try {
    const output = await run();
    const ms = Math.round(performance.now() - start);
    const bytes = output.size ?? output.byteLength;
    check(bytes > 0, 'Saída vazia');
    await validate(output);
    rows.push({ name, ms, input, bytes, reduction: +(100 * (1 - bytes / input)).toFixed(2) });
  } catch (error) {
    rows.push({ name, error: String(error) });
  }
  report.textContent = JSON.stringify(rows, null, 2);
}

const canvas = document.createElement('canvas');
canvas.width = 2200;
canvas.height = 1600;
const ctx = canvas.getContext('2d');
let seed = 123456;
for (let y = 0; y < canvas.height; y += 8) {
  for (let x = 0; x < canvas.width; x += 8) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    ctx.fillStyle = '#' + (seed >>> 8).toString(16).padStart(6, '0');
    ctx.fillRect(x, y, 8, 8);
  }
}
const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .98));
const photo = new File([png], 'sintetica.png', { type: png.type });
async function imageOpens(blob) {
  const bitmap = await createImageBitmap(blob);
  check(bitmap.width > 0 && bitmap.height > 0, 'Imagem inválida');
  bitmap.close();
}

async function pdfText(bytes) {
  const { pdfDoc, loadingTask } = await openPdfJsDocument(bytes);
  try {
    const pages = [];
    for (let index = 1; index <= pdfDoc.numPages; index++) {
      const page = await pdfDoc.getPage(index);
      pages.push((await page.getTextContent()).items.map(item => item.str).join(' '));
    }
    return pages;
  } finally {
    await loadingTask?.destroy();
  }
}

for (const kind of ['texto', 'misto']) {
  const doc = await PDFDocument.create();
  const image = kind === 'misto' ? await doc.embedJpg(await jpeg.arrayBuffer()) : null;
  const count = image ? 12 : 100;
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([595, 842]);
    if (image) page.drawImage(image, { x: 0, y: 100, width: 595, height: 432 });
    page.drawText('Documento sintetico ' + (i + 1), { x: 40, y: 780 });
  }
  const source = await doc.save();
  const expectedText = JSON.stringify(await pdfText(source));
  const plan = Array.from({ length: count }, (_, originalIndex) => ({ originalIndex }));
  for (const mode of ['low', 'medium', 'high', 'max']) {
    await measure(`PDF ${kind} ${count}p / ${mode}`, source.length,
      async () => (await processAndExportPdf(source, plan, { mode, allowFidelityLimitations: true })).bytes,
      async output => check(JSON.stringify(await pdfText(output)) === expectedText, 'Páginas ou texto alterados'));
  }
}

const rasterInputDoc = await PDFDocument.create();
rasterInputDoc.addPage([250, 400]).drawText('Texto da primeira página', { x: 15, y: 80, size: 18 });
rasterInputDoc.addPage([300, 500]).drawText('Texto da segunda página', { x: 15, y: 80, size: 18 });
const rasterInput = await rasterInputDoc.save();
const rasterPlan = [{ originalIndex: 1, rotationDelta: 90 }, { originalIndex: 0 }];
await measure('PDF / páginas como imagens', rasterInput.length, async () => {
  await processAndExportPdf(rasterInput, rasterPlan, { mode: 'raster' }).then(
    () => { throw new Error('Rasterização sem confirmação'); },
    error => check(error.name === 'PdfFidelityError', String(error))
  );
  return (await processAndExportPdf(rasterInput, rasterPlan, {
    mode: 'raster', allowFidelityLimitations: true
  })).bytes;
}, async output => {
  check(JSON.stringify(await pdfText(output)) === '["",""]', 'O PDF de imagens contém texto extraível');
  const doc = await PDFDocument.load(output);
  const [first, second] = doc.getPages();
  check(first.getWidth() === 500 && first.getHeight() === 300 && second.getWidth() === 250,
    'A ordem ou a rotação das páginas foi alterada');
  const { pdfDoc, loadingTask } = await openPdfJsDocument(output.slice());
  try {
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const imageCanvas = new OffscreenCanvas(viewport.width, viewport.height);
    const context = imageCanvas.getContext('2d');
    await page.render({ canvas: imageCanvas, canvasContext: context, viewport }).promise;
    check(context.getImageData(0, 0, viewport.width, viewport.height).data.some(
      (value, index) => index % 4 === 0 && value < 180
    ), 'O conteúdo visível desapareceu na rasterização');
  } finally {
    await loadingTask.destroy();
  }
});

await measure('Imagem 3,52 MP / compactar WebP', photo.size,
  async () => (await compressImageFile(photo, { format: 'webp', quality: .65 })).blob, imageOpens);

const audioContext = new AudioContext();
const signal = audioContext.createBuffer(2, 48000 * 30, 48000);
for (let channel = 0; channel < 2; channel++) {
  const samples = signal.getChannelData(channel);
  for (let i = 0; i < samples.length; i++) samples[i] = .3 * Math.sin(i * .057);
}
const wav = new File([encodeAudioBufferToWav(signal)], 'sintetico.wav', { type: 'audio/wav' });
await audioContext.decodeAudioData(await wav.arrayBuffer());
const audioOpens = async blob => {
  const output = await audioContext.decodeAudioData(await blob.arrayBuffer());
  check(Math.abs(output.duration - 30) < .25, 'Duração alterada');
};
await measure('Áudio 30 s / compactar', wav.size, async () => (await compressAudioFile(wav)).blob, audioOpens);
await measure('Áudio 30 s / WAV', wav.size, async () => (await convertAudioToWav(wav)).blob, audioOpens);
for (const type of ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2']) {
  if (!MediaRecorder.isTypeSupported(type)) {
    rows.push({ name: type, skipped: 'Codec indisponível' });
    continue;
  }
  await measure(type, wav.size, async () => (await convertAudioToMedia(wav, type)).blob, audioOpens);
}
await audioContext.close();

const videoCanvas = document.createElement('canvas');
videoCanvas.width = 1280;
videoCanvas.height = 720;
const videoContext = videoCanvas.getContext('2d');
const stream = videoCanvas.captureStream(30);
const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
const chunks = [];
recorder.ondataavailable = event => chunks.push(event.data);
const stopped = new Promise(resolve => recorder.onstop = resolve);
recorder.start();
let frame = 0;
const timer = setInterval(() => {
  videoContext.drawImage(canvas, (frame++ % 120) * 4, 0, 1200, 675, 0, 0, 1280, 720);
}, 33);
await new Promise(resolve => setTimeout(resolve, 2500));
clearInterval(timer);
recorder.stop();
await stopped;
stream.getTracks().forEach(track => track.stop());
const webm = new File(chunks, 'sintetico.webm', { type: 'video/webm' });
async function videoOpens(blob) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(new Error('Vídeo não decodificou'));
      video.src = url;
    });
    check(video.videoWidth > 0, 'Vídeo sem imagem');
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
await measure('Vídeo 720p / compactar', webm.size, async () => (await compressVideoFile(webm)).blob, videoOpens);
for (const target of ['webm-vp8', 'webm-vp9', 'mp4']) {
  await measure('Vídeo 720p / ' + target, webm.size, async () => {
    const result = await convertVideo(webm, target);
    return result.blob ?? result;
  }, videoOpens);
}
for (const format of ['png', 'jpeg']) {
  await measure('Quadro de vídeo / ' + format, webm.size, async () => {
    const result = await captureVideoFrame(webm, .5, format);
    return result.blob ?? result;
  }, imageOpens);
}
report.textContent = JSON.stringify(rows, null, 2);
document.documentElement.dataset.done = 'true';
