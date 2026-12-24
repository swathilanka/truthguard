import { GoogleGenAI } from '@google/genai';
import type {
  ClaimItem,
  EvidenceSourceItem,
  EvidenceStrength,
  InputType,
  LanguageCode,
  NewsDnaRecord,
  NewsDnaResult,
  Verdict,
  VerificationReport,
} from '../types/verification.ts';
import { getLanguageOption } from '../lib/i18n.ts';
import { normalizeAudioMime } from '../lib/media.ts';
import { retrievePublicWebEvidence, type RetrievedEvidenceItem } from './evidence.ts';
import { extractDomain, generateVerificationCode, isSafePublicHttpUrl } from './security.ts';

const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Fast-fail client for optional Google Search grounding so a 429 quota block
// immediately switches to live public web feeds instead of stalling on SDK retries.
const groundingAi = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
    timeout: 5000,
  },
  maxRetries: 0,
} as ConstructorParameters<typeof GoogleGenAI>[0]);

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const FAST_MODEL = 'gemini-3.5-flash-lite';

let groundingCooldownUntil = 0;
let lastKeyFingerprint = '';

function getKeyFingerprint(): string {
  const k = process.env['GEMINI_API_KEY'] ?? '';
  return `${k.length}:${k.slice(-4)}`;
}

function shouldAttemptGrounding(): boolean {
  const fp = getKeyFingerprint();
  if (fp !== lastKeyFingerprint) {
    lastKeyFingerprint = fp;
    groundingCooldownUntil = 0;
  }
  return Date.now() >= groundingCooldownUntil;
}

function markGroundingUnavailable(minutes = 30) {
  lastKeyFingerprint = getKeyFingerprint();
  groundingCooldownUntil = Date.now() + minutes * 60_000;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isQuotaError(error: unknown): boolean {
  const msg = String((error as { message?: string })?.message ?? error ?? '');
  const status = (error as { status?: number })?.status;
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota')
  );
}

/**
 * Bounded retry wrapper for transient per-minute quota spikes on standard Gemini calls.
 * Max 2 retries with short jittered backoff.
 */
async function callWithQuotaRetry<T>(fn: () => Promise<T>, label: string): Promise<T> {
  const delays = [1800, 3600];
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isQuotaError(err) || attempt === delays.length) {
        throw err;
      }
      const msg = String((err as { message?: string })?.message ?? '');
      // If server reports a daily/hard 0-quota block, don't stall waiting for retries
      if (msg.toLowerCase().includes('limit: 0') || msg.toLowerCase().includes('perday')) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 400);
      const waitMs = delays[attempt] + jitter;
      console.warn(`${label} hit transient 429; retrying in ${waitMs}ms (attempt ${attempt + 1}/${delays.length}).`);
      await sleep(waitMs);
    }
  }
  throw lastError;
}

interface GroundedCitation {
  url: string;
  title: string;
  sourceName?: string;
  publicationDate?: string | null;
  snippet?: string;
}

function getLanguagePromptLabel(code: LanguageCode): string {
  return getLanguageOption(code).promptLabel;
}

function extractCitations(interaction: { steps?: unknown[] }): GroundedCitation[] {
  const seen = new Set<string>();
  const citations: GroundedCitation[] = [];
  for (const rawStep of interaction.steps ?? []) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && isSafePublicHttpUrl(ann.url)) {
              const normalized = ann.url.trim();
              if (!seen.has(normalized)) {
                seen.add(normalized);
                citations.push({
                  url: normalized,
                  title: (ann.title || extractDomain(normalized) || 'Referenced source').trim(),
                  sourceName: extractDomain(normalized) || 'Web source',
                });
              }
            }
          }
        }
      }
    }
  }
  return citations;
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('AI returned an empty structured response. Please try again.');
  }
  return JSON.parse(cleaned) as T;
}

function ensureApiKeyConfigured() {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error(
      'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
    );
  }
}

export async function transcribeAudioMedia(base64Data: string, mimeType: string): Promise<string> {
  ensureApiKeyConfigured();
  const canonicalMime = normalizeAudioMime(mimeType) ?? mimeType;
  try {
    const interaction = await callWithQuotaRetry(
      () =>
        audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: base64Data,
              mime_type: canonicalMime,
            },
            {
              type: 'text',
              text: 'Transcribe this audio accurately in its original spoken language (preserve Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Spanish, French, English, or any other spoken language verbatim). Do not summarize or alter numbers, names, dates, or locations. If there is no intelligible speech, return an empty string.',
            },
          ],
          store: false,
        }),
      'Audio transcription',
    );
    return (interaction.output_text ?? '').trim();
  } catch (err) {
    console.warn('gemini-3.5-transcribe unavailable, falling back to flash-lite audio:', err instanceof Error ? err.message : err);
    const fallback = await callWithQuotaRetry(
      () =>
        ai.interactions.create({
          model: FAST_MODEL,
          input: [
            {
              type: 'audio',
              data: base64Data,
              mime_type: canonicalMime,
            },
            {
              type: 'text',
              text: 'Transcribe the spoken words accurately in their original language. If there is no intelligible speech, return an empty string.',
            },
          ],
          store: false,
        }),
      'Audio transcription fallback',
    );
    return (fallback.output_text ?? '').trim();
  }
}

export interface VerifyContentInput {
  inputType: InputType;
  content: string;
  url?: string;
  explanationLanguage: LanguageCode;
  mediaBase64?: string;
  mediaMimeType?: string;
  mediaFileName?: string;
  transcribeAudio?: boolean;
}

interface StructuredReportPayload {
  detectedLanguage: string;
  overallVerdict: Verdict;
  evidenceStrength: EvidenceStrength;
  verdictSummary: string;
  whatConfirmed: string[];
  whatDisputed: string[];
  whatUnknown: string[];
  verdictRationale: string;
  additionalEvidenceNeeded: string[];
  humanReviewFlag: boolean;
  humanReviewReason: string;
  isOpinionOrSatire: boolean;
  claims: Array<{
    claimText: string;
    statementType: 'FACTUAL' | 'OPINION' | 'PREDICTION' | 'RHETORICAL';
    verdict: Verdict;
    explanation: string;
    supportingEvidence: string[];
    contradictingEvidence: string[];
    namedEntities: {
      people: string[];
      organizations: string[];
      locations: string[];
      dates: string[];
      numbers: string[];
      events: string[];
    };
    sourceReliabilitySummary: string;
  }>;
  sources: Array<{
    sourceName: string;
    headline: string;
    publicationDate: string;
    url: string;
    sourceType:
      | 'OFFICIAL_GOVERNMENT'
      | 'FACT_CHECKER'
      | 'CREDIBLE_NEWS'
      | 'INSTITUTIONAL_RECORD'
      | 'RESEARCH_PUBLICATION'
      | 'OTHER';
    evidenceSummary: string;
    relationship: 'SUPPORTS' | 'CONTRADICTS' | 'QUOTES' | 'DERIVES_FROM' | 'RELATED_TO';
    isPrimarySource: boolean;
    derivedFromSourceName: string;
  }>;
}

const REPORT_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: { type: 'string' },
    overallVerdict: {
      type: 'string',
      enum: ['VERIFIED_TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'],
    },
    evidenceStrength: {
      type: 'string',
      enum: ['STRONG', 'MODERATE', 'LIMITED', 'INSUFFICIENT'],
    },
    verdictSummary: { type: 'string' },
    whatConfirmed: { type: 'array', items: { type: 'string' } },
    whatDisputed: { type: 'array', items: { type: 'string' } },
    whatUnknown: { type: 'array', items: { type: 'string' } },
    verdictRationale: { type: 'string' },
    additionalEvidenceNeeded: { type: 'array', items: { type: 'string' } },
    humanReviewFlag: { type: 'boolean' },
    humanReviewReason: { type: 'string' },
    isOpinionOrSatire: { type: 'boolean' },
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claimText: { type: 'string' },
          statementType: {
            type: 'string',
            enum: ['FACTUAL', 'OPINION', 'PREDICTION', 'RHETORICAL'],
          },
          verdict: {
            type: 'string',
            enum: ['VERIFIED_TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'],
          },
          explanation: { type: 'string' },
          supportingEvidence: { type: 'array', items: { type: 'string' } },
          contradictingEvidence: { type: 'array', items: { type: 'string' } },
          namedEntities: {
            type: 'object',
            properties: {
              people: { type: 'array', items: { type: 'string' } },
              organizations: { type: 'array', items: { type: 'string' } },
              locations: { type: 'array', items: { type: 'string' } },
              dates: { type: 'array', items: { type: 'string' } },
              numbers: { type: 'array', items: { type: 'string' } },
              events: { type: 'array', items: { type: 'string' } },
            },
            required: ['people', 'organizations', 'locations', 'dates', 'numbers', 'events'],
          },
          sourceReliabilitySummary: { type: 'string' },
        },
        required: [
          'claimText',
          'statementType',
          'verdict',
          'explanation',
          'supportingEvidence',
          'contradictingEvidence',
          'namedEntities',
          'sourceReliabilitySummary',
        ],
      },
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceName: { type: 'string' },
          headline: { type: 'string' },
          publicationDate: { type: 'string' },
          url: { type: 'string' },
          sourceType: {
            type: 'string',
            enum: [
              'OFFICIAL_GOVERNMENT',
              'FACT_CHECKER',
              'CREDIBLE_NEWS',
              'INSTITUTIONAL_RECORD',
              'RESEARCH_PUBLICATION',
              'OTHER',
            ],
          },
          evidenceSummary: { type: 'string' },
          relationship: {
            type: 'string',
            enum: ['SUPPORTS', 'CONTRADICTS', 'QUOTES', 'DERIVES_FROM', 'RELATED_TO'],
          },
          isPrimarySource: { type: 'boolean' },
          derivedFromSourceName: { type: 'string' },
        },
        required: [
          'sourceName',
          'headline',
          'publicationDate',
          'url',
          'sourceType',
          'evidenceSummary',
          'relationship',
          'isPrimarySource',
          'derivedFromSourceName',
        ],
      },
    },
  },
  required: [
    'detectedLanguage',
    'overallVerdict',
    'evidenceStrength',
    'verdictSummary',
    'whatConfirmed',
    'whatDisputed',
    'whatUnknown',
    'verdictRationale',
    'additionalEvidenceNeeded',
    'humanReviewFlag',
    'humanReviewReason',
    'isOpinionOrSatire',
    'claims',
    'sources',
  ],
};

function formatEvidenceList(items: RetrievedEvidenceItem[]): string {
  if (items.length === 0) return 'No external web articles retrieved.';
  return items
    .map(
      (item, idx) =>
        `${idx + 1}. [${item.sourceName}] ${item.title}${item.publicationDate ? ` (${item.publicationDate})` : ''}\n   URL: ${item.url}\n   Snippet: ${item.snippet}`,
    )
    .join('\n\n');
}

/**
 * Single-pass media inspection: inspects image/video/audio ONCE so we never
 * burn multimodal token quota across multiple downstream Gemini calls.
 */
async function inspectMediaOnce(
  input: VerifyContentInput,
): Promise<{ observation: string; searchQuery: string }> {
  if (!input.mediaBase64 || !input.mediaMimeType) {
    return { observation: '', searchQuery: '' };
  }

  const mediaBlock =
    input.inputType === 'image'
      ? { type: 'image' as const, mime_type: input.mediaMimeType, data: input.mediaBase64 }
      : input.inputType === 'video'
        ? { type: 'video' as const, mime_type: input.mediaMimeType, data: input.mediaBase64 }
        : {
            type: 'audio' as const,
            mime_type: normalizeAudioMime(input.mediaMimeType, input.mediaFileName) ?? input.mediaMimeType,
            data: input.mediaBase64,
          };

  const schema = {
    type: 'object',
    properties: {
      observation: {
        type: 'string',
        description:
          'Objective description of visible text, headlines, logos, overlays, speakers, or spoken claims inside the media.',
      },
      searchQuery: {
        type: 'string',
        description:
          'Concise 4 to 10 word English search query capturing the main verifiable claim or event.',
      },
    },
    required: ['observation', 'searchQuery'],
  };

  const res = await callWithQuotaRetry(
    () =>
      ai.interactions.create({
        model: FAST_MODEL,
        input: [
          mediaBlock,
          {
            type: 'text',
            text: `Inspect this ${input.inputType} carefully.${
              input.content.trim() ? ` User accompanying caption/context: "${input.content.trim()}"` : ''
            }\nExtract all observable factual claims, visible text, headlines, dates, locations, organizations, or spoken statements. Do not claim cryptographic manipulation forensics.`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
    `Media inspection (${input.inputType})`,
  );

  const parsed = parseJsonResponse<{ observation: string; searchQuery: string }>(res.output_text);
  return {
    observation: (parsed.observation ?? '').trim(),
    searchQuery: (parsed.searchQuery ?? '').trim().slice(0, 120),
  };
}

export async function runVerificationPipeline(
  input: VerifyContentInput,
): Promise<VerificationReport> {
  ensureApiKeyConfigured();

  const pipelineNotes: string[] = [];
  let transcript: string | null = null;
  let effectiveContent = input.content.trim();
  let mediaObservation = '';
  let extractedSearchQuery = '';
  const safeUrl = input.url && isSafePublicHttpUrl(input.url) ? input.url.trim() : null;

  // Stage 1: Single-pass format inspection / transcription (never sends binary media twice!)
  if (input.inputType === 'audio' && input.mediaBase64 && input.mediaMimeType) {
    if (input.transcribeAudio !== false) {
      transcript = await transcribeAudioMedia(input.mediaBase64, input.mediaMimeType);
      if (transcript) {
        pipelineNotes.push('Transcribed audio speech for claim analysis.');
        effectiveContent = effectiveContent
          ? `${effectiveContent}\n\n[Audio Transcript]\n${transcript}`
          : transcript;
        mediaObservation = `Audio transcript: ${transcript}`;
      } else if (!effectiveContent) {
        throw new Error(
          'NO_SPEECH_DETECTED: No intelligible speech could be transcribed from this audio file. Please upload a clearer recording or add a brief description of the claim to check.',
        );
      } else {
        pipelineNotes.push('No spoken words detected in audio; analyzed accompanying caption.');
      }
    } else {
      const inspected = await inspectMediaOnce(input);
      mediaObservation = inspected.observation;
      extractedSearchQuery = inspected.searchQuery;
      if (!mediaObservation && !effectiveContent) {
        throw new Error(
          'NO_SPEECH_DETECTED: No verifiable speech or factual claims were detected in this audio file.',
        );
      }
      pipelineNotes.push('Inspected uploaded audio content directly.');
    }
  } else if ((input.inputType === 'image' || input.inputType === 'video') && input.mediaBase64 && input.mediaMimeType) {
    const inspected = await inspectMediaOnce(input);
    mediaObservation = inspected.observation;
    extractedSearchQuery = inspected.searchQuery;
    pipelineNotes.push(`Inspected uploaded ${input.inputType} content once for claim extraction.`);
  } else if (safeUrl) {
    pipelineNotes.push('Included submitted public URL context during evidence retrieval.');
  } else if (input.inputType === 'telugu') {
    pipelineNotes.push('Applied Telugu and Telugu-English mixed-script analysis.');
  } else {
    pipelineNotes.push('Performed claim decomposition and evidence retrieval.');
  }

  const combinedContext = [effectiveContent, mediaObservation].filter(Boolean).join('\n\n');

  // Stage 2: Evidence Retrieval
  // Try fast Google Search grounding only when not in cooldown; otherwise retrieve immediately from Google News RSS + Wikipedia EN/TE/HI + submitted URL
  let groundedDossier = '';
  let realCitations: GroundedCitation[] = [];

  if (shouldAttemptGrounding()) {
    try {
      const tools: Array<{ type: 'google_search' } | { type: 'url_context' }> = [
        { type: 'google_search' },
      ];
      if (safeUrl) tools.push({ type: 'url_context' });

      const groundingInteraction = await withTimeout(
        groundingAi.interactions.create({
          model: FAST_MODEL,
          input: `Today is ${new Date().toISOString().slice(0, 10)}. Research this submission using live search and cite exact publication dates and source URLs:\n${safeUrl ? `URL: ${safeUrl}\n` : ''}${combinedContext.slice(0, 2000)}`,
          tools,
          system_instruction:
            'You are TRUTHGUARD Research Analyst. Report only verified facts from retrieved search results. Never fabricate URLs, dates, or quotes.',
          store: false,
        }),
        5000,
        'Google Search grounding',
      );

      groundedDossier = (groundingInteraction.output_text ?? '').trim();
      realCitations = extractCitations(groundingInteraction);
      pipelineNotes.push(
        `Retrieved ${realCitations.length} live citation${realCitations.length === 1 ? '' : 's'} via Google Search grounding.`,
      );
    } catch (groundErr) {
      const errMsg = groundErr instanceof Error ? groundErr.message : '';
      if (isQuotaError(groundErr) || errMsg.includes('timed out')) {
        markGroundingUnavailable(30);
        console.info('Google Search grounding unavailable/throttled; switching to live Google News RSS + Wikipedia feeds.');
      } else {
        console.warn('Google Search grounding error, falling back to public feeds:', errMsg);
      }
    }
  }

  if (!groundedDossier) {
    let searchQuery = extractedSearchQuery || effectiveContent.trim().slice(0, 140);
    let publicEvidence = await retrievePublicWebEvidence(
      searchQuery,
      input.explanationLanguage,
      safeUrl,
    );

    if (publicEvidence.length === 0 && (effectiveContent.trim() || mediaObservation)) {
      try {
        const kwInteraction = await callWithQuotaRetry(
          () =>
            ai.interactions.create({
              model: FAST_MODEL,
              input: `Convert this claim (may be in Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Spanish, French, or transliterated text) into 4 to 7 concise English news search keywords only (no punctuation, no explanation):\n"""${combinedContext.slice(0, 400)}"""`,
              store: false,
            }),
          'Keyword refinement',
        );
        const refined = (kwInteraction.output_text ?? '').trim().slice(0, 120);
        if (refined && refined.toLowerCase() !== searchQuery.toLowerCase()) {
          searchQuery = refined;
          publicEvidence = await retrievePublicWebEvidence(
            searchQuery,
            input.explanationLanguage,
            safeUrl,
          );
        }
      } catch {
        // Proceed gracefully with zero external matches (report will mark Unverified)
      }
    }

    realCitations = publicEvidence.map((item) => ({
      url: item.url,
      title: item.title,
      sourceName: item.sourceName,
      publicationDate: item.publicationDate,
      snippet: item.snippet,
    }));

    groundedDossier =
      publicEvidence.length > 0
        ? `Retrieved ${publicEvidence.length} live public records directly from Google News, Wikipedia, and submitted URL context:\n\n${formatEvidenceList(publicEvidence)}`
        : 'No public news or Wikipedia records matched the query. Mark claims lacking corroboration as UNVERIFIED unless universally established facts apply, and explicitly note the missing web coverage.';

    const newsCount = publicEvidence.filter((e) => e.origin === 'google_news').length;
    const wikiCount = publicEvidence.filter((e) => e.origin === 'wikipedia').length;
    const urlCount = publicEvidence.filter((e) => e.origin === 'submitted_url').length;
    const breakdown = [
      newsCount ? `${newsCount} Google News` : '',
      wikiCount ? `${wikiCount} Wikipedia` : '',
      urlCount ? `${urlCount} submitted page` : '',
    ]
      .filter(Boolean)
      .join(', ');

    pipelineNotes.push(
      `Retrieved ${realCitations.length} verified public source${realCitations.length === 1 ? '' : 's'}${breakdown ? ` (${breakdown})` : ''}.`,
    );
  }

  // Stage 3: Single structured JSON synthesis call (text-only! zero re-sent media bytes)
  const allowedUrlsText =
    realCitations.length > 0
      ? realCitations
          .map(
            (c, idx) =>
              `${idx + 1}. ${c.sourceName ? `[${c.sourceName}] ` : ''}${c.title}${c.publicationDate ? ` (${c.publicationDate})` : ''} — ${c.url}`,
          )
          .join('\n')
      : 'NO VERIFIED WEB URLS WERE RETURNED. Leave "sources" empty [] and use UNVERIFIED when independent corroboration is lacking.';

  const targetLanguageLabel = getLanguagePromptLabel(input.explanationLanguage);

  const synthesisPrompt = `Convert the research dossier into a strict TRUTHGUARD structured JSON verification report.

Output Explanation Language: ${targetLanguageLabel}
(Write explanatory prose in ${targetLanguageLabel}. Keep proper nouns, organizations, locations, dates, numbers, and exact URLs unchanged! Preserve original claimText.)

Submission:
- Input Type: ${input.inputType}
- Content / Media Observation: ${combinedContext || input.mediaFileName || 'Uploaded media submission'}

Retrieved Evidence Dossier:
"""
${groundedDossier}
"""

STRICT ALLOWED SOURCE URLs (ONLY use exact URLs from this list — NEVER invent or modify URLs):
${allowedUrlsText}

Verdict Rules:
- VERIFIED_TRUE: Reliable retrieved evidence supports the claim as stated.
- FALSE: Reliable retrieved evidence directly contradicts the claim.
- MISLEADING: Contains genuine elements but distorts timing, context, scale, or meaning.
- UNVERIFIED: Evidence is insufficient, conflicting, or too weak. Absence of evidence is NEVER proof of falsity.
- Never fabricate URLs, publication dates (use "" if unknown), quotes, or percentage probabilities.
- Flag humanReviewFlag=true for high-impact ambiguous medical/legal/safety/election claims or conflicting reporting.
- Separate FACTUAL claims from OPINION, PREDICTION, or RHETORICAL statements.
- Set isPrimarySource=false and fill derivedFromSourceName when coverage repeats another outlet rather than independently confirming it.`;

  const synthesisInteraction = await callWithQuotaRetry(
    () =>
      ai.interactions.create({
        model: FAST_MODEL,
        input: synthesisPrompt,
        system_instruction:
          'You are TRUTHGUARD Verdict Engine. Return strictly valid JSON matching the schema. Never invent URLs, dates, or percentages.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: REPORT_SCHEMA,
        },
        store: false,
      }),
    'Verdict synthesis',
  );

  const payload = parseJsonResponse<StructuredReportPayload>(synthesisInteraction.output_text);

  // Strict provenance enforcement: keep ONLY exact URLs from real retrieved citations
  const citationMap = new Map(realCitations.map((c) => [c.url, c]));
  const verifiedSources: EvidenceSourceItem[] = [];
  const usedUrls = new Set<string>();

  for (const s of payload.sources ?? []) {
    const cleanUrl = (s.url ?? '').trim();
    if (!cleanUrl || !isSafePublicHttpUrl(cleanUrl)) continue;
    const matched = citationMap.get(cleanUrl);
    if (!matched || usedUrls.has(cleanUrl)) continue;
    usedUrls.add(cleanUrl);
    verifiedSources.push({
      sourceName: (s.sourceName || matched.sourceName || extractDomain(cleanUrl) || 'Verified source').trim(),
      headline: (s.headline || matched.title || 'Source report').trim(),
      publicationDate: s.publicationDate?.trim() || matched.publicationDate || null,
      url: cleanUrl,
      domain: extractDomain(cleanUrl),
      sourceType: s.sourceType || 'CREDIBLE_NEWS',
      evidenceSummary: (s.evidenceSummary ?? matched.snippet ?? '').trim(),
      relationship: s.relationship || 'RELATED_TO',
      isPrimarySource: s.isPrimarySource ?? true,
      derivedFromSourceName: s.derivedFromSourceName?.trim() || null,
    });
  }

  for (const c of realCitations) {
    if (!usedUrls.has(c.url)) {
      usedUrls.add(c.url);
      verifiedSources.push({
        sourceName: c.sourceName || extractDomain(c.url) || 'Web source',
        headline: c.title,
        publicationDate: c.publicationDate ?? null,
        url: c.url,
        domain: extractDomain(c.url),
        sourceType: c.sourceName?.includes('Wikipedia') ? 'INSTITUTIONAL_RECORD' : 'CREDIBLE_NEWS',
        evidenceSummary: c.snippet || 'Retrieved during public evidence search for this claim.',
        relationship: 'RELATED_TO',
        isPrimarySource: true,
        derivedFromSourceName: null,
      });
    }
  }

  const normalizedClaims: ClaimItem[] = (payload.claims ?? []).map((c) => ({
    claimText: c.claimText,
    statementType: c.statementType || 'FACTUAL',
    verdict: c.verdict || 'UNVERIFIED',
    explanation: c.explanation || '',
    supportingEvidence: c.supportingEvidence ?? [],
    contradictingEvidence: c.contradictingEvidence ?? [],
    namedEntities: {
      people: c.namedEntities?.people ?? [],
      organizations: c.namedEntities?.organizations ?? [],
      locations: c.namedEntities?.locations ?? [],
      dates: c.namedEntities?.dates ?? [],
      numbers: c.namedEntities?.numbers ?? [],
      events: c.namedEntities?.events ?? [],
    },
    sourceReliabilitySummary: c.sourceReliabilitySummary || '',
  }));

  if (normalizedClaims.length === 0) {
    normalizedClaims.push({
      claimText: combinedContext.slice(0, 280) || input.mediaFileName || 'Submitted item',
      statementType: 'FACTUAL',
      verdict: payload.overallVerdict || 'UNVERIFIED',
      explanation: payload.verdictSummary || 'No separate sub-claims could be extracted.',
      supportingEvidence: payload.whatConfirmed ?? [],
      contradictingEvidence: payload.whatDisputed ?? [],
      namedEntities: { people: [], organizations: [], locations: [], dates: [], numbers: [], events: [] },
      sourceReliabilitySummary: '',
    });
  }

  return {
    verificationCode: generateVerificationCode(),
    inputType: input.inputType,
    submittedContent:
      effectiveContent || mediaObservation.slice(0, 400) || input.mediaFileName || 'Media verification request',
    submittedUrl: safeUrl,
    mediaFileName: input.mediaFileName ?? null,
    mediaMimeType: input.mediaMimeType ?? null,
    transcript,
    detectedLanguage: payload.detectedLanguage || (input.inputType === 'telugu' ? 'Telugu' : 'English'),
    explanationLanguage: input.explanationLanguage,
    overallVerdict: payload.overallVerdict || 'UNVERIFIED',
    evidenceStrength: payload.evidenceStrength || (verifiedSources.length === 0 ? 'INSUFFICIENT' : 'LIMITED'),
    verdictSummary: payload.verdictSummary || 'Verification completed based on available evidence.',
    whatConfirmed: payload.whatConfirmed ?? [],
    whatDisputed: payload.whatDisputed ?? [],
    whatUnknown: payload.whatUnknown ?? [],
    verdictRationale: payload.verdictRationale || '',
    additionalEvidenceNeeded: payload.additionalEvidenceNeeded ?? [],
    humanReviewFlag: Boolean(payload.humanReviewFlag),
    humanReviewReason: payload.humanReviewReason?.trim() || null,
    isOpinionOrSatire: Boolean(payload.isOpinionOrSatire),
    pipelineNotes,
    claims: normalizedClaims,
    sources: verifiedSources,
    createdAt: new Date().toISOString(),
  };
}

export async function translateReportExplanations(
  report: VerificationReport,
  targetLanguage: LanguageCode,
): Promise<VerificationReport> {
  ensureApiKeyConfigured();
  const targetLabel = getLanguagePromptLabel(targetLanguage);

  const schema = {
    type: 'object',
    properties: {
      verdictSummary: { type: 'string' },
      whatConfirmed: { type: 'array', items: { type: 'string' } },
      whatDisputed: { type: 'array', items: { type: 'string' } },
      whatUnknown: { type: 'array', items: { type: 'string' } },
      verdictRationale: { type: 'string' },
      additionalEvidenceNeeded: { type: 'array', items: { type: 'string' } },
      humanReviewReason: { type: 'string' },
      claimExplanations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            explanation: { type: 'string' },
            supportingEvidence: { type: 'array', items: { type: 'string' } },
            contradictingEvidence: { type: 'array', items: { type: 'string' } },
            sourceReliabilitySummary: { type: 'string' },
          },
          required: ['explanation', 'supportingEvidence', 'contradictingEvidence', 'sourceReliabilitySummary'],
        },
      },
      sourceSummaries: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: [
      'verdictSummary',
      'whatConfirmed',
      'whatDisputed',
      'whatUnknown',
      'verdictRationale',
      'additionalEvidenceNeeded',
      'humanReviewReason',
      'claimExplanations',
      'sourceSummaries',
    ],
  };

  const interaction = await callWithQuotaRetry(
    () =>
      ai.interactions.create({
        model: FAST_MODEL,
        system_instruction:
          'You are TRUTHGUARD Multilingual Translator. Translate ONLY explanatory prose into the target language. NEVER alter verdicts, facts, names, dates, numbers, locations, organizations, or URLs.',
        input: JSON.stringify({
          targetLanguage: targetLabel,
          verdictSummary: report.verdictSummary,
          whatConfirmed: report.whatConfirmed,
          whatDisputed: report.whatDisputed,
          whatUnknown: report.whatUnknown,
          verdictRationale: report.verdictRationale,
          additionalEvidenceNeeded: report.additionalEvidenceNeeded,
          humanReviewReason: report.humanReviewReason ?? '',
          claimExplanations: report.claims.map((c) => ({
            explanation: c.explanation,
            supportingEvidence: c.supportingEvidence,
            contradictingEvidence: c.contradictingEvidence,
            sourceReliabilitySummary: c.sourceReliabilitySummary,
          })),
          sourceSummaries: report.sources.map((s) => s.evidenceSummary),
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
    'Report translation',
  );

  const translated = parseJsonResponse<{
    verdictSummary: string;
    whatConfirmed: string[];
    whatDisputed: string[];
    whatUnknown: string[];
    verdictRationale: string;
    additionalEvidenceNeeded: string[];
    humanReviewReason: string;
    claimExplanations: Array<{
      explanation: string;
      supportingEvidence: string[];
      contradictingEvidence: string[];
      sourceReliabilitySummary: string;
    }>;
    sourceSummaries: string[];
  }>(interaction.output_text);

  return {
    ...report,
    explanationLanguage: targetLanguage,
    verdictSummary: translated.verdictSummary || report.verdictSummary,
    whatConfirmed: translated.whatConfirmed ?? report.whatConfirmed,
    whatDisputed: translated.whatDisputed ?? report.whatDisputed,
    whatUnknown: translated.whatUnknown ?? report.whatUnknown,
    verdictRationale: translated.verdictRationale || report.verdictRationale,
    additionalEvidenceNeeded: translated.additionalEvidenceNeeded ?? report.additionalEvidenceNeeded,
    humanReviewReason: translated.humanReviewReason?.trim() || report.humanReviewReason,
    claims: report.claims.map((c, idx) => {
      const tx = translated.claimExplanations?.[idx];
      if (!tx) return c;
      return {
        ...c,
        explanation: tx.explanation || c.explanation,
        supportingEvidence: tx.supportingEvidence ?? c.supportingEvidence,
        contradictingEvidence: tx.contradictingEvidence ?? c.contradictingEvidence,
        sourceReliabilitySummary: tx.sourceReliabilitySummary || c.sourceReliabilitySummary,
      };
    }),
    sources: report.sources.map((s, idx) => ({
      ...s,
      evidenceSummary: translated.sourceSummaries?.[idx] || s.evidenceSummary,
    })),
  };
}

export async function runNewsDnaAnalysis(
  claimQuery: string,
  explanationLanguage: LanguageCode,
): Promise<NewsDnaResult> {
  ensureApiKeyConfigured();

  let findingsText = '';
  let citations: GroundedCitation[] = [];

  if (shouldAttemptGrounding()) {
    try {
      const research = await withTimeout(
        groundingAi.interactions.create({
          model: FAST_MODEL,
          tools: [{ type: 'google_search' }],
          system_instruction:
            'You are TRUTHGUARD News DNA Historian. Trace ONLY real, observable published versions and updates of a news claim. Never invent missing historical versions, dates, headlines, or URLs.',
          input: `Search for real published reporting, updates, corrections, headlines, and fact-checks related to:\n"""\n${claimQuery}\n"""\nInclude exact publication dates whenever stated and note historical gaps clearly.`,
          store: false,
        }),
        5000,
        'Google Search grounding',
      );
      findingsText = (research.output_text ?? '').trim();
      citations = extractCitations(research);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : '';
      if (isQuotaError(err) || errMsg.includes('timed out')) {
        markGroundingUnavailable(30);
      } else {
        console.warn('News DNA grounding error, using public feeds:', errMsg);
      }
    }
  }

  if (!findingsText) {
    const publicEvidence = await retrievePublicWebEvidence(claimQuery, explanationLanguage, null);
    publicEvidence.sort((a, b) => (a.publicationDate ?? '9999').localeCompare(b.publicationDate ?? '9999'));
    citations = publicEvidence.map((item) => ({
      url: item.url,
      title: item.title,
      sourceName: item.sourceName,
      publicationDate: item.publicationDate,
      snippet: item.snippet,
    }));
    findingsText = `Observed public news & reference records sorted chronologically:\n\n${formatEvidenceList(publicEvidence)}`;
  }

  const allowedList =
    citations.length > 0
      ? citations
          .map(
            (c, i) =>
              `${i + 1}. ${c.sourceName ? `[${c.sourceName}] ` : ''}${c.title}${c.publicationDate ? ` (${c.publicationDate})` : ''} — ${c.url}`,
          )
          .join('\n')
      : 'NO WEB SOURCES FOUND. Return an empty versions array [] and explain the limitation clearly.';

  const schema = {
    type: 'object',
    properties: {
      overallEvolutionSummary: { type: 'string' },
      earliestObservedDate: { type: 'string' },
      latestObservedDate: { type: 'string' },
      limitationsNote: { type: 'string' },
      versions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            versionOrder: { type: 'integer' },
            versionLabel: { type: 'string' },
            headline: { type: 'string' },
            sourceName: { type: 'string' },
            sourceUrl: { type: 'string' },
            publicationDate: { type: 'string' },
            changeType: {
              type: 'string',
              enum: [
                'ORIGINAL',
                'IMPORTANT_CHANGE',
                'CONTEXTUAL_DIFFERENCE',
                'CONTRADICTION',
                'CLARIFICATION',
              ],
            },
            changedNumbers: { type: 'array', items: { type: 'string' } },
            changedLocations: { type: 'array', items: { type: 'string' } },
            changedNames: { type: 'array', items: { type: 'string' } },
            changedContext: { type: 'string' },
            summary: { type: 'string' },
          },
          required: [
            'versionOrder',
            'versionLabel',
            'headline',
            'sourceName',
            'sourceUrl',
            'publicationDate',
            'changeType',
            'changedNumbers',
            'changedLocations',
            'changedNames',
            'changedContext',
            'summary',
          ],
        },
      },
    },
    required: [
      'overallEvolutionSummary',
      'earliestObservedDate',
      'latestObservedDate',
      'limitationsNote',
      'versions',
    ],
  };

  const structured = await callWithQuotaRetry(
    () =>
      ai.interactions.create({
        model: FAST_MODEL,
        system_instruction:
          'Return strictly valid JSON representing ONLY observed traceable historical records. Never fabricate missing versions or URLs.',
        input: `Build a chronological News DNA timeline in ${getLanguagePromptLabel(explanationLanguage)} strictly from the retrieved findings below.

Claim Query: ${claimQuery}

Retrieved Findings:
"""
${findingsText}
"""

STRICT ALLOWED SOURCE URLs (ONLY use exact URLs from this list):
${allowedList}

For changeType:
- ORIGINAL: Earliest observed report
- IMPORTANT_CHANGE: Material change in headline figures, dates, names, or facts
- CONTEXTUAL_DIFFERENCE: Reframing or shifted context across outlets
- CONTRADICTION: Later report or fact-check directly contradicts earlier claim
- CLARIFICATION: Official clarification or correction

Leave publicationDate as "" if not explicitly observed. Never invent historical entries.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
    'News DNA timeline synthesis',
  );

  const parsed = parseJsonResponse<{
    overallEvolutionSummary: string;
    earliestObservedDate: string;
    latestObservedDate: string;
    limitationsNote: string;
    versions: NewsDnaRecord[];
  }>(structured.output_text);

  const validUrlMap = new Map(citations.map((c) => [c.url, c]));
  const verifiedVersions: NewsDnaRecord[] = (parsed.versions ?? [])
    .filter((v) => !v.sourceUrl || validUrlMap.has(v.sourceUrl.trim()))
    .map((v, idx) => {
      const matched = v.sourceUrl ? validUrlMap.get(v.sourceUrl.trim()) : undefined;
      return {
        versionOrder: idx + 1,
        versionLabel: v.versionLabel || `Version ${idx + 1}`,
        headline: v.headline,
        sourceName: v.sourceName || matched?.sourceName || (v.sourceUrl ? extractDomain(v.sourceUrl) : 'Observed record'),
        sourceUrl: v.sourceUrl?.trim() || null,
        publicationDate: v.publicationDate?.trim() || matched?.publicationDate || null,
        changeType: v.changeType || (idx === 0 ? 'ORIGINAL' : 'CONTEXTUAL_DIFFERENCE'),
        changedNumbers: v.changedNumbers ?? [],
        changedLocations: v.changedLocations ?? [],
        changedNames: v.changedNames ?? [],
        changedContext: v.changedContext ?? '',
        summary: v.summary ?? '',
      };
    });

  return {
    claimQuery,
    overallEvolutionSummary: parsed.overallEvolutionSummary || '',
    observedSourceCount: citations.length,
    earliestObservedDate: parsed.earliestObservedDate?.trim() || null,
    latestObservedDate: parsed.latestObservedDate?.trim() || null,
    versions: verifiedVersions,
    limitationsNote:
      parsed.limitationsNote ||
      'Only observed, publicly indexed reports returned by live retrieval are shown. Earlier unindexed versions may exist.',
  };
}
