export const SUPPORTED_AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.flac',
  '.webm',
  '.mpga',
  '.mp2',
  '.mpeg',
  '.mpg',
] as const;

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB (~26.7 MB base64, within 32 MB body limit)

/**
 * Broad accept string so both desktop browsers and Android DocumentsUI /
 * Samsung My Files / WhatsApp audio pickers display every supported format.
 */
export const AUDIO_ACCEPT_ATTR = [
  ...SUPPORTED_AUDIO_EXTENSIONS,
  'audio/mpeg',
  'audio/mp3',
  'audio/x-mp3',
  'audio/mpeg3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/mp4a-latm',
  'audio/aac',
  'audio/x-aac',
  'audio/aacp',
  'audio/ogg',
  'audio/opus',
  'application/ogg',
  'audio/flac',
  'audio/x-flac',
  'audio/webm',
  'audio/*',
].join(',');

export const CANONICAL_AUDIO_MIMES = [
  'audio/mpeg',
  'audio/wav',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/flac',
  'audio/webm',
] as const;

export type CanonicalAudioMime = (typeof CANONICAL_AUDIO_MIMES)[number];

const MIME_ALIAS_TO_CANONICAL: Record<string, CanonicalAudioMime> = {
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/x-mp3': 'audio/mpeg',
  'audio/x-mpeg': 'audio/mpeg',
  'audio/mpeg2': 'audio/mpeg',
  'audio/mpeg3': 'audio/mpeg',
  'audio/x-mpeg-3': 'audio/mpeg',
  'audio/mpga': 'audio/mpeg',
  'audio/mp2': 'audio/mpeg',
  'video/mpeg': 'audio/mpeg',
  'video/x-mpeg': 'audio/mpeg',
  'video/mp3': 'audio/mpeg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/mp4a': 'audio/mp4',
  'audio/mp4a-latm': 'audio/mp4',
  'audio/x-mp4': 'audio/mp4',
  'video/x-m4a': 'audio/mp4',
  'audio/aac': 'audio/aac',
  'audio/x-aac': 'audio/aac',
  'audio/aacp': 'audio/aac',
  'audio/ogg': 'audio/ogg',
  'audio/opus': 'audio/ogg',
  'application/ogg': 'audio/ogg',
  'audio/x-ogg': 'audio/ogg',
  'audio/flac': 'audio/flac',
  'audio/x-flac': 'audio/flac',
  'audio/webm': 'audio/webm',
};

const EXT_TO_CANONICAL: Record<string, CanonicalAudioMime> = {
  '.mp3': 'audio/mpeg',
  '.mpga': 'audio/mpeg',
  '.mp2': 'audio/mpeg',
  '.mpeg': 'audio/mpeg',
  '.mpg': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm',
};

export function getFileExtension(fileName?: string | null): string {
  if (!fileName) return '';
  const clean = fileName.trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

/**
 * Normalizes browser/Android MIME aliases (e.g. audio/x-m4a, audio/aacp,
 * audio/x-flac, application/octet-stream, or empty MIME) to canonical IANA
 * audio MIME types expected by server validation and the Gemini API.
 */
export function normalizeAudioMime(
  rawMime?: string | null,
  fileName?: string | null,
): CanonicalAudioMime | null {
  // Prefer extension mapping first when a browser mislabels the container MIME
  // (e.g. Android/Windows reporting .mp3 as video/mpeg or .m4a as video/mp4).
  const ext = getFileExtension(fileName);
  const cleanedMime = (rawMime ?? '').toLowerCase().split(';')[0].trim();

  if (ext && EXT_TO_CANONICAL[ext]) {
    if (
      !cleanedMime ||
      cleanedMime === 'application/octet-stream' ||
      cleanedMime.startsWith('audio/') ||
      cleanedMime === 'video/mpeg' ||
      cleanedMime === 'video/x-mpeg' ||
      cleanedMime === 'video/mp3' ||
      cleanedMime === 'video/mp4' ||
      cleanedMime === 'video/x-m4a' ||
      cleanedMime === 'video/webm'
    ) {
      return EXT_TO_CANONICAL[ext];
    }
  }
  if (cleanedMime && MIME_ALIAS_TO_CANONICAL[cleanedMime]) {
    return MIME_ALIAS_TO_CANONICAL[cleanedMime];
  }
  return null;
}

export function validateAudioFileMeta(
  fileName: string | undefined | null,
  rawMime: string | undefined | null,
  sizeBytes: number,
  maxBytes: number = MAX_AUDIO_BYTES,
):
  | { ok: true; canonicalMime: CanonicalAudioMime; ext: string }
  | { ok: false; error: string } {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'The selected audio file appears to be empty (0 bytes).' };
  }
  const canonicalMime = normalizeAudioMime(rawMime, fileName);
  if (!canonicalMime) {
    const label = rawMime?.trim() || getFileExtension(fileName) || 'unknown format';
    return {
      ok: false,
      error: `Unsupported audio format (${label}). Please upload an MP3, WAV, M4A, AAC, OGG, FLAC, or WEBM file.`,
    };
  }
  if (sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    const fileMb = (sizeBytes / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `Audio file (${fileMb} MB) exceeds the ${maxMb} MB upload limit. Please select a shorter or compressed clip.`,
    };
  }
  return {
    ok: true,
    canonicalMime,
    ext: getFileExtension(fileName) || `.${canonicalMime.split('/')[1]}`,
  };
}

export function fileToBase64WithProgress(
  file: File,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    const onAbort = () => {
      try {
        reader.abort();
      } catch {
        // ignore
      }
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload cancelled.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    reader.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    reader.onload = () => {
      cleanup();
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      if (!base64) {
        reject(new Error('Could not read audio data from the selected file.'));
        return;
      }
      onProgress?.(100);
      resolve(base64);
    };

    reader.onerror = () => {
      cleanup();
      reject(new Error('Failed to read the selected file on this device. Please try again.'));
    };

    reader.onabort = () => {
      cleanup();
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };

    reader.readAsDataURL(file);
  });
}

export interface UploadProgressOptions {
  token?: string | null;
  onUploadProgress?: (percent: number) => void;
  onUploadComplete?: () => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface UploadJsonResult<T> {
  ok: boolean;
  status: number;
  data: T;
}

/**
 * Real XMLHttpRequest uploader that reports actual byte-level upload progress,
 * supports immediate cancellation via AbortSignal, and gracefully handles
 * non-JSON error responses (e.g. proxy 413 / network drops / timeouts).
 */
export function uploadJsonWithProgress<T = unknown>(
  url: string,
  payload: Record<string, unknown>,
  options: UploadProgressOptions = {},
): Promise<UploadJsonResult<T>> {
  const { token, onUploadProgress, onUploadComplete, signal, timeoutMs = 120_000 } = options;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    const onAbort = () => {
      xhr.abort();
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload cancelled.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onUploadProgress) {
        const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
        onUploadProgress(pct);
      }
    };

    xhr.upload.onload = () => {
      onUploadProgress?.(100);
      onUploadComplete?.();
    };

    xhr.onload = () => {
      cleanup();
      let parsed: unknown = null;
      const text = xhr.responseText ?? '';
      try {
        parsed = text ? JSON.parse(text) : {};
      } catch {
        if (xhr.status === 413) {
          parsed = {
            error: 'The uploaded audio file is too large for the server. Please select a shorter or compressed clip.',
          };
        } else {
          parsed = {
            error: `Server returned an unexpected response (HTTP ${xhr.status}). Please retry.`,
          };
        }
      }
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        data: parsed as T,
      });
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error while uploading audio. Check your connection and retry.'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Audio upload or analysis timed out. Try a shorter clip or retry.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };

    try {
      xhr.send(JSON.stringify(payload));
    } catch {
      cleanup();
      reject(new Error('Failed to send audio file payload.'));
    }
  });
}
