import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  deleteAllVerificationsForUid,
  deleteVerificationByCodeForUid,
  getDashboardStatsForUid,
  getOrCreateUser,
  getRecentDnaQueriesForUid,
  getUserProfileByUid,
  getVerificationByCodeForUid,
  listVerificationsForUid,
  saveNewsDnaEntries,
  saveVerificationReport,
  updateUserProfile,
} from './src/db/repository.ts';
import {
  runNewsDnaAnalysis,
  runVerificationPipeline,
  transcribeAudioMedia,
  translateReportExplanations,
} from './src/server/gemini.ts';
import {
  ALLOWED_MEDIA_MIMES,
  createRateLimiter,
  hasValidAudioMagicBytes,
  isSafePublicHttpUrl,
  MAX_MEDIA_BYTES,
} from './src/server/security.ts';
import { isLanguageCode } from './src/lib/i18n.ts';
import { normalizeAudioMime } from './src/lib/media.ts';
import type { InputType, LanguageCode, VerificationReport } from './src/types/verification.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '32mb' }));

// Return clean JSON errors when uploads exceed body limit or are truncated mid-transfer
app.use((err: { status?: number; type?: string }, _req: Request, res: Response, next: express.NextFunction) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    res.status(413).json({
      error: 'Uploaded file exceeds the server payload limit. Please upload an audio clip under 20 MB.',
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'The upload payload was incomplete or interrupted. Please check your connection and retry.',
    });
    return;
  }
  next(err);
});

// Security headers suitable for iframe preview & HTTPS deployment
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const verifyLimiter = createRateLimiter(30, 60_000);
const dnaLimiter = createRateLimiter(24, 60_000);

const VALID_INPUT_TYPES = new Set<InputType>(['text', 'url', 'image', 'video', 'audio', 'telugu']);

function parseLanguage(val: unknown): LanguageCode {
  if (isLanguageCode(val)) {
    return val;
  }
  return 'en';
}

function validateMedia(
  inputType: InputType,
  mediaBase64: unknown,
  mediaMimeType: unknown,
  mediaFileName?: string,
): { ok: true; base64?: string; mime?: string } | { ok: false; error: string } {
  if (!mediaBase64) return { ok: true };
  if (typeof mediaBase64 !== 'string') {
    return { ok: false, error: 'Invalid media upload payload.' };
  }
  const cleanedBase64 = mediaBase64.replace(/^data:[^;]+;base64,/i, '').trim();
  if (!cleanedBase64) {
    return { ok: false, error: 'The uploaded file appears to be empty.' };
  }

  const approxBytes = Math.ceil((cleanedBase64.length * 3) / 4);
  const maxBytes = MAX_MEDIA_BYTES[inputType] ?? 10 * 1024 * 1024;
  if (approxBytes > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit for ${inputType} uploads.`,
    };
  }

  const rawMime = typeof mediaMimeType === 'string' ? mediaMimeType.toLowerCase().split(';')[0].trim() : '';

  if (inputType === 'audio') {
    const canonicalMime = normalizeAudioMime(rawMime, mediaFileName);
    if (!canonicalMime) {
      return {
        ok: false,
        error: `Unsupported audio format${rawMime ? ` (${rawMime})` : ''}. Supported formats: MP3, WAV, M4A, AAC, OGG, FLAC, WEBM.`,
      };
    }
    if (!hasValidAudioMagicBytes(cleanedBase64, canonicalMime)) {
      return {
        ok: false,
        error: `The uploaded file does not appear to be a valid ${canonicalMime.replace('audio/', '').toUpperCase()} audio file. Please export or choose a valid audio clip.`,
      };
    }
    return { ok: true, base64: cleanedBase64, mime: canonicalMime };
  }

  if (!rawMime) {
    return { ok: false, error: 'Invalid media upload payload: missing file type.' };
  }
  const allowed = ALLOWED_MEDIA_MIMES[inputType];
  if (allowed && !allowed.includes(rawMime)) {
    return {
      ok: false,
      error: `Unsupported ${inputType} format (${rawMime}). Supported formats: ${allowed.join(', ')}.`,
    };
  }
  return { ok: true, base64: cleanedBase64, mime: rawMime };
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : 'Verification request failed.';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('not configured')) {
    return {
      status: 503,
      message: 'Please verify your Gemini API key configuration in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota')) {
    return {
      status: 429,
      message: 'The Gemini API rate limit was reached for this minute. Please wait 15–30 seconds and retry, or select a billing-enabled key in Settings > Secrets.',
    };
  }
  if (msg.startsWith('NO_SPEECH_DETECTED:')) {
    return {
      status: 422,
      message: msg.replace('NO_SPEECH_DETECTED:', '').trim(),
    };
  }
  if (msg.toLowerCase().includes('too large') || msg.toLowerCase().includes('token count') || msg.toLowerCase().includes('payload')) {
    return {
      status: 413,
      message: 'This media file is too large for inline analysis. Try a shorter clip or add a short headline describing it.',
    };
  }
  return { status: 500, message: msg };
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'truthguard' });
});

// Core Evidence-First Verification Route
app.post('/api/verify', verifyLimiter, optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rawType = String(req.body?.inputType ?? 'text').toLowerCase();
    const inputType: InputType = VALID_INPUT_TYPES.has(rawType as InputType)
      ? (rawType as InputType)
      : 'text';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const explanationLanguage = parseLanguage(req.body?.explanationLanguage);
    const mediaFileName =
      typeof req.body?.mediaFileName === 'string' ? req.body.mediaFileName.slice(0, 180) : undefined;
    const transcribeAudio = req.body?.transcribeAudio !== false;

    if (url && !isSafePublicHttpUrl(url)) {
      res.status(400).json({ error: 'Please provide a valid public http:// or https:// URL.' });
      return;
    }

    const mediaCheck = validateMedia(
      inputType,
      req.body?.mediaBase64,
      req.body?.mediaMimeType,
      mediaFileName,
    );
    if (!mediaCheck.ok) {
      res.status(400).json({ error: mediaCheck.error });
      return;
    }

    if (!content && !url && !mediaCheck.base64) {
      res.status(400).json({ error: 'Please enter a claim, paste a news URL, or upload media to verify.' });
      return;
    }

    if (content.length > 15000) {
      res.status(400).json({ error: 'Submitted text exceeds the 15,000-character limit.' });
      return;
    }

    const report = await runVerificationPipeline({
      inputType,
      content,
      url: url || undefined,
      explanationLanguage,
      mediaBase64: mediaCheck.base64,
      mediaMimeType: mediaCheck.mime,
      mediaFileName,
      transcribeAudio,
    });

    let userId: number | null = null;
    if (req.user) {
      const userRow = await getOrCreateUser(
        req.user.uid,
        req.user.email ?? '',
        req.user.name as string | undefined,
      );
      userId = userRow.id;
    }

    // Persist in PostgreSQL when database env is available; gracefully preserve live report if signed out
    let savedReport = report;
    try {
      savedReport = await saveVerificationReport(report, userId);
    } catch (dbErr) {
      console.error('Non-fatal persistence error:', dbErr);
      savedReport = { ...report, savedToAccount: false };
    }

    res.json({ report: savedReport });
  } catch (error) {
    console.error('Verification error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Dedicated audio transcription preview route
app.post('/api/transcribe', verifyLimiter, async (req: Request, res: Response) => {
  try {
    const mediaFileName =
      typeof req.body?.mediaFileName === 'string' ? req.body.mediaFileName.slice(0, 180) : undefined;
    const mediaCheck = validateMedia(
      'audio',
      req.body?.mediaBase64,
      req.body?.mediaMimeType,
      mediaFileName,
    );
    if (!mediaCheck.ok || !mediaCheck.base64 || !mediaCheck.mime) {
      res.status(400).json({ error: mediaCheck.ok ? 'Please attach a valid audio file.' : mediaCheck.error });
      return;
    }
    const transcript = await transcribeAudioMedia(mediaCheck.base64, mediaCheck.mime);
    if (!transcript) {
      res.json({
        transcript: '',
        emptySpeech: true,
        warning:
          'No clear spoken speech was detected in this audio clip. You can type a brief claim description below or try a clearer recording.',
      });
      return;
    }
    res.json({ transcript, emptySpeech: false });
  } catch (error) {
    console.error('Transcription error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Switch report explanation language without changing underlying claim or verdict
app.post('/api/translate-report', verifyLimiter, async (req: Request, res: Response) => {
  try {
    const report = req.body?.report as VerificationReport | undefined;
    const targetLanguage = parseLanguage(req.body?.targetLanguage);
    if (!report || !Array.isArray(report.claims) || !Array.isArray(report.sources)) {
      res.status(400).json({ error: 'Valid verification report is required.' });
      return;
    }
    const translated = await translateReportExplanations(report, targetLanguage);
    res.json({ report: translated });
  } catch (error) {
    console.error('Translation error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// News DNA Tracker route
app.post('/api/dna/analyze', dnaLimiter, optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const claimQuery = typeof req.body?.claimQuery === 'string' ? req.body.claimQuery.trim() : '';
    const explanationLanguage = parseLanguage(req.body?.explanationLanguage);
    if (!claimQuery || claimQuery.length < 4) {
      res.status(400).json({ error: 'Please enter a claim or headline (at least 4 characters).' });
      return;
    }
    if (claimQuery.length > 600) {
      res.status(400).json({ error: 'Claim query must be 600 characters or fewer.' });
      return;
    }

    const result = await runNewsDnaAnalysis(claimQuery, explanationLanguage);

    if (req.user) {
      try {
        const userRow = await getOrCreateUser(
          req.user.uid,
          req.user.email ?? '',
          req.user.name as string | undefined,
        );
        await saveNewsDnaEntries(claimQuery, result.versions, userRow.id);
        result.savedToAccount = true;
      } catch (dbErr) {
        console.error('News DNA save skipped:', dbErr);
      }
    }

    res.json({ result });
  } catch (error) {
    console.error('News DNA analysis error:', error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/dna/recent', requireAuth, async (req: AuthRequest, res: Response) => {
  const queries = await getRecentDnaQueriesForUid(req.user!.uid);
  res.json({ queries });
});

// Protected User History & Reports
app.get('/api/verifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined,
    );
    const search = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
    const verdict = typeof req.query['verdict'] === 'string' ? req.query['verdict'] : undefined;
    const items = await listVerificationsForUid(req.user!.uid, search, verdict);
    res.json({ items });
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({ error: 'Unable to retrieve verification history.' });
  }
});

app.get('/api/verifications/:code', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params['code'] ?? '').trim();
    if (!code) {
      res.status(400).json({ error: 'Verification code is required.' });
      return;
    }
    const report = await getVerificationByCodeForUid(code, req.user!.uid);
    if (!report) {
      res.status(404).json({ error: 'Verification report not found for your account.' });
      return;
    }
    res.json({ report });
  } catch (error) {
    console.error('Report fetch error:', error);
    res.status(500).json({ error: 'Unable to load verification report.' });
  }
});

app.delete('/api/verifications/:code', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params['code'] ?? '').trim();
    const deleted = await deleteVerificationByCodeForUid(code, req.user!.uid);
    if (!deleted) {
      res.status(404).json({ error: 'Verification record not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Report delete error:', error);
    res.status(500).json({ error: 'Unable to delete verification record.' });
  }
});

// Protected Dashboard Analytics
app.get('/api/dashboard/stats', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined,
    );
    const stats = await getDashboardStatsForUid(req.user!.uid);
    res.json({ stats });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

// Protected User Profile & Settings
app.get('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userRow = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined,
    );
    res.json({
      profile: {
        uid: userRow.uid,
        email: userRow.email,
        displayName: userRow.displayName ?? '',
        role: userRow.role,
        preferredLanguage: userRow.preferredLanguage,
        retentionDays: userRow.retentionDays,
        createdAt: userRow.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Profile load error:', error);
    res.status(500).json({ error: 'Unable to load user profile.' });
  }
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined,
    );
    const displayName =
      typeof req.body?.displayName === 'string'
        ? req.body.displayName.trim().slice(0, 80)
        : undefined;
    const preferredLanguage =
      req.body?.preferredLanguage !== undefined ? parseLanguage(req.body.preferredLanguage) : undefined;
    const retentionRaw = req.body?.retentionDays;
    const retentionDays =
      retentionRaw !== undefined && [30, 90, 365].includes(Number(retentionRaw))
        ? Number(retentionRaw)
        : undefined;

    const updated = await updateUserProfile(req.user!.uid, {
      displayName,
      preferredLanguage,
      retentionDays,
    });
    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({
      profile: {
        uid: updated.uid,
        email: updated.email,
        displayName: updated.displayName ?? '',
        role: updated.role,
        preferredLanguage: updated.preferredLanguage,
        retentionDays: updated.retentionDays,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.delete('/api/profile/data', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const count = await deleteAllVerificationsForUid(req.user!.uid);
    res.json({ clearedCount: count });
  } catch (error) {
    console.error('Clear data error:', error);
    res.status(500).json({ error: 'Unable to delete your verification history.' });
  }
});

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRUTHGUARD server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
