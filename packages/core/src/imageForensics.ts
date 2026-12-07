import type { ImageForensicsResult, ImageInput } from './types.js';

const AI_SIGNATURE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Midjourney', regex: /midjourney/i },
  { label: 'Stable Diffusion', regex: /stable[\s_-]*diffusion/i },
  { label: 'ComfyUI workflow', regex: /comfyui|"class_type"\s*:\s*"KSampler"/i },
  { label: 'Automatic1111 WebUI', regex: /Negative prompt:|Steps:\s*\d+,\s*Sampler:/i },
  { label: 'DALL-E / OpenAI', regex: /dall[\s-]*e|openai.*c2pa|trainedAlgorithmicMedia/i },
  { label: 'C2PA Content Credentials', regex: /c2pa|jumb|c2pa\.actions|digitalSourceType/i },
  { label: 'Adobe Firefly / GenFill', regex: /firefly|generative\s*fill/i },
  { label: 'Flux / Black Forest Labs', regex: /flux\.1|black\s*forest\s*labs/i },
  { label: 'NovelAI', regex: /novelai/i },
  { label: 'InvokeAI', regex: /invokeai/i },
  { label: 'Ideogram', regex: /ideogram/i },
  { label: 'Leonardo.ai', regex: /leonardo\.ai/i },
  { label: 'AI-Generated Tag', regex: /ai[\s_-]*generated|synthetic[\s_-]*image/i },
];

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeBytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function resolveImageBytes(input: ImageInput): Uint8Array | null {
  if (input.bytes && input.bytes.length > 0) return input.bytes;
  if (input.dataUrl && input.dataUrl.includes('base64,')) {
    return decodeBase64ToBytes(input.dataUrl);
  }
  return null;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  let out = '';
  for (let i = start; i < end; i++) {
    const c = bytes[i];
    out += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
  }
  return out;
}

function detectFormat(bytes: Uint8Array): ImageForensicsResult['format'] {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'PNG';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  ) {
    return 'WEBP';
  }
  return 'UNKNOWN';
}

function computeShannonEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const sampleLen = Math.min(bytes.length, 65536);
  const freq = new Uint32Array(256);
  for (let i = 0; i < sampleLen; i++) {
    freq[bytes[i]]++;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (freq[i] === 0) continue;
    const p = freq[i] / sampleLen;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(3));
}

function parsePngChunks(bytes: Uint8Array): {
  width?: number;
  height?: number;
  textChunks: string[];
  hasExif: boolean;
} {
  let width: number | undefined;
  let height: number | undefined;
  const textChunks: string[] = [];
  let hasExif = false;

  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = readAscii(bytes, offset + 4, 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > bytes.length) break;

    if (type === 'IHDR' && length >= 8) {
      width = readUint32BE(bytes, dataStart);
      height = readUint32BE(bytes, dataStart + 4);
    } else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const snippet = readAscii(bytes, dataStart, Math.min(length, 512))
        .replace(/\s+/g, ' ')
        .trim();
      if (snippet) textChunks.push(`${type}: ${snippet}`);
    } else if (type === 'eXIf') {
      hasExif = true;
    }

    offset = dataEnd + 4; // skip CRC
    if (type === 'IEND') break;
  }

  return { width, height, textChunks, hasExif };
}

function parseJpegSegments(bytes: Uint8Array): {
  width?: number;
  height?: number;
  textChunks: string[];
  hasExif: boolean;
} {
  let width: number | undefined;
  let height: number | undefined;
  const textChunks: string[] = [];
  let hasExif = false;

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    const segLen = (bytes[offset + 2] << 8) + bytes[offset + 3];
    if (segLen < 2 || offset + 2 + segLen > bytes.length) break;

    const payloadStart = offset + 4;
    const payloadLen = segLen - 2;

    // SOF0 / SOF2 frame dimensions
    if ((marker === 0xc0 || marker === 0xc2) && payloadLen >= 5) {
      height = (bytes[payloadStart + 1] << 8) + bytes[payloadStart + 2];
      width = (bytes[payloadStart + 3] << 8) + bytes[payloadStart + 4];
    }

    // APP1 (EXIF/XMP), APP11 (JUMBF/C2PA), COM
    if (marker === 0xe1 || marker === 0xeb || marker === 0xfe) {
      const ascii = readAscii(bytes, payloadStart, Math.min(payloadLen, 1024));
      if (ascii.includes('Exif')) hasExif = true;
      const cleaned = ascii.replace(/\s+/g, ' ').trim();
      if (cleaned.length > 4) {
        textChunks.push(cleaned.slice(0, 240));
      }
    }

    offset += 2 + segLen;
  }

  return { width, height, textChunks, hasExif };
}

export function analyzeImageForensics(input: ImageInput): ImageForensicsResult {
  const bytes = resolveImageBytes(input);
  if (!bytes || bytes.length === 0) {
    return {
      format: 'UNKNOWN',
      byteLength: 0,
      aiMarkersFound: [],
      metadataSnippets: [],
      hasExif: false,
      hasC2pa: false,
      shannonEntropy: 0,
      suspicionScore: 0,
      verdict: 'NO_AI_MARKERS_DETECTED',
    };
  }

  const format = detectFormat(bytes);
  let width: number | undefined;
  let height: number | undefined;
  let metadataSnippets: string[] = [];
  let hasExif = false;

  if (format === 'PNG') {
    const parsed = parsePngChunks(bytes);
    width = parsed.width;
    height = parsed.height;
    metadataSnippets = parsed.textChunks;
    hasExif = parsed.hasExif;
  } else if (format === 'JPEG') {
    const parsed = parseJpegSegments(bytes);
    width = parsed.width;
    height = parsed.height;
    metadataSnippets = parsed.textChunks;
    hasExif = parsed.hasExif;
  }

  // Scan up to first 64KB + trailing 16KB for ASCII metadata/XMP/C2PA markers
  const headText = readAscii(bytes, 0, Math.min(bytes.length, 65536));
  const tailText =
    bytes.length > 65536
      ? readAscii(bytes, Math.max(65536, bytes.length - 16384), 16384)
      : '';
  const combinedText = `${metadataSnippets.join('\n')}\n${headText}\n${tailText}`;

  const aiMarkersFound: string[] = [];
  for (const sig of AI_SIGNATURE_PATTERNS) {
    if (sig.regex.test(combinedText)) {
      aiMarkersFound.push(sig.label);
    }
  }

  const hasC2pa = /c2pa|jumb|digitalSourceType/i.test(combinedText);
  const shannonEntropy = computeShannonEntropy(bytes);

  let suspicionScore = 0;
  if (aiMarkersFound.length > 0) {
    suspicionScore = Math.min(96, 62 + aiMarkersFound.length * 14);
  } else if (format === 'PNG' && !hasExif && metadataSnippets.length === 0) {
    // Stripped PNG screenshots are common on social media: mild informational signal only
    suspicionScore = 18;
  } else if (format === 'JPEG' && !hasExif) {
    suspicionScore = 22;
  }

  let verdict: ImageForensicsResult['verdict'] = 'NO_AI_MARKERS_DETECTED';
  if (aiMarkersFound.length > 0) {
    verdict = 'LIKELY_AI_GENERATED';
  } else if (suspicionScore >= 20) {
    verdict = 'SUSPICIOUS_METADATA';
  }

  return {
    format,
    byteLength: bytes.length,
    width,
    height,
    aiMarkersFound,
    metadataSnippets: metadataSnippets.slice(0, 6),
    hasExif,
    hasC2pa,
    shannonEntropy,
    suspicionScore,
    verdict,
  };
}

// ---------- Standards-compliant PNG builder for Demo Case 3 ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

function encodeAscii(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function adler32(data: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

/** Uncompressed valid zlib stream for small demo PNG */
function zlibStore(raw: Uint8Array): Uint8Array {
  const len = raw.length;
  const out = new Uint8Array(2 + 5 + len + 4);
  out[0] = 0x78; // CMF
  out[1] = 0x01; // FLG
  out[2] = 0x01; // final stored block
  out[3] = len & 0xff;
  out[4] = (len >>> 8) & 0xff;
  const nlen = ~len & 0xffff;
  out[5] = nlen & 0xff;
  out[6] = (nlen >>> 8) & 0xff;
  out.set(raw, 7);
  const adler = adler32(raw);
  const view = new DataView(out.buffer);
  view.setUint32(7 + len, adler, false);
  return out;
}

/**
 * Generates a valid, browser-renderable 64x36 PNG badge containing authentic
 * PNG tEXt chunks (`Software: ComfyUI / Flux.1-dev`, `Comment: AI-generated synthetic KOL screenshot`)
 * for transparent, reproducible SN34 / local image forensic demonstration.
 */
export function createSyntheticAiDemoImage(): ImageInput {
  const width = 64;
  const height = 36;
  const raw = new Uint8Array(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      const isBorder = x < 2 || x >= width - 2 || y < 2 || y >= height - 2;
      const isChartLine = Math.abs(height - 8 - Math.floor((x / width) * 22) - y) <= 1;
      if (isBorder) {
        raw[px] = 239;
        raw[px + 1] = 68;
        raw[px + 2] = 68;
      } else if (isChartLine) {
        raw[px] = 16;
        raw[px + 1] = 185;
        raw[px + 2] = 129;
      } else {
        raw[px] = 15 + Math.floor((x / width) * 14);
        raw[px + 1] = 23 + Math.floor((y / height) * 18);
        raw[px + 2] = 42;
      }
    }
  }

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array(13);
  const ihdrView = new DataView(ihdrData.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // RGB
  const ihdr = makePngChunk('IHDR', ihdrData);

  const text1 = makePngChunk(
    'tEXt',
    encodeAscii('Software\0ComfyUI v0.3 / Flux.1-dev (AI-Generated)'),
  );
  const text2 = makePngChunk(
    'tEXt',
    encodeAscii(
      'Comment\0Synthetic KOL profit card - Steps: 28, Sampler: Euler, Negative prompt: blurry, c2pa.actions=trainedAlgorithmicMedia',
    ),
  );
  const idat = makePngChunk('IDAT', zlibStore(raw));
  const iend = makePngChunk('IEND', new Uint8Array(0));

  const totalLen =
    signature.length + ihdr.length + text1.length + text2.length + idat.length + iend.length;
  const png = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of [signature, ihdr, text1, text2, idat, iend]) {
    png.set(part, pos);
    pos += part.length;
  }

  return {
    bytes: png,
    dataUrl: `data:image/png;base64,${encodeBytesToBase64(png)}`,
    fileName: 'forged-kol-pnl-screenshot.png',
    mimeType: 'image/png',
  };
}
