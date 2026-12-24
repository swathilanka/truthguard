import type { Request, Response, NextFunction } from 'express';

const ipHits = new Map<string, number[]>();

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key =
      (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    const recent = (ipHits.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait a moment before running another verification.',
      });
      return;
    }
    recent.push(now);
    ipHits.set(key, recent);
    next();
  };
}

export function isSafePublicHttpUrl(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  // Reject private IPv4 ranges
  const ipv4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return false;
    }
  }
  return true;
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function generateVerificationCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `TG-${year}-${suffix}`;
}

export const ALLOWED_MEDIA_MIMES: Record<string, string[]> = {
  image: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/mov'],
  audio: [
    'audio/mpeg',
    'audio/mp3',
    'audio/x-mp3',
    'audio/x-mpeg',
    'audio/mpeg2',
    'audio/mpeg3',
    'audio/x-mpeg-3',
    'audio/mpga',
    'audio/mp2',
    'video/mpeg',
    'video/x-mpeg',
    'video/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/vnd.wave',
    'audio/mp4',
    'audio/m4a',
    'audio/x-m4a',
    'audio/mp4a',
    'audio/mp4a-latm',
    'audio/x-mp4',
    'video/x-m4a',
    'audio/aac',
    'audio/x-aac',
    'audio/aacp',
    'audio/ogg',
    'audio/opus',
    'application/ogg',
    'audio/x-ogg',
    'audio/flac',
    'audio/x-flac',
    'audio/webm',
  ],
};

export const MAX_MEDIA_BYTES: Record<string, number> = {
  image: 10 * 1024 * 1024,
  video: 20 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
};

/**
 * Verifies the leading container/frame bytes of an uploaded base64 audio payload
 * so renamed executables, HTML, or unrelated files are rejected cleanly.
 */
export function hasValidAudioMagicBytes(base64Data: string, canonicalMime: string): boolean {
  try {
    const sample = base64Data.slice(0, 64);
    const bytes = Buffer.from(sample, 'base64');
    if (bytes.length < 4) return false;

    const ascii = (start: number, end: number) => bytes.subarray(start, end).toString('ascii');

    switch (canonicalMime) {
      case 'audio/wav':
        return ascii(0, 4) === 'RIFF' && bytes.length >= 12 && ascii(8, 12) === 'WAVE';
      case 'audio/flac':
        return ascii(0, 4) === 'fLaC';
      case 'audio/ogg':
        return ascii(0, 4) === 'OggS';
      case 'audio/webm':
        return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
      case 'audio/mp4':
        // ISO BMFF containers (M4A/MP4) contain 'ftyp' at byte offset 4
        return bytes.length >= 8 && ascii(4, 8) === 'ftyp';
      case 'audio/mpeg':
        // ID3 tag, MPEG Layer I/II/III sync word (0xFF 0xE0..FF), MPEG-PS (0x00 00 01 xx), or MPEG-TS (0x47)
        return (
          ascii(0, 3) === 'ID3' ||
          (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ||
          (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01) ||
          bytes[0] === 0x47
        );
      case 'audio/aac':
        // ADTS sync word (0xFF 0xF0..FF), ADIF tag, or ID3-wrapped AAC
        return (
          ascii(0, 4) === 'ADIF' ||
          ascii(0, 3) === 'ID3' ||
          (bytes[0] === 0xff && (bytes[1] & 0xf0) === 0xf0)
        );
      default:
        return true;
    }
  } catch {
    return false;
  }
}
