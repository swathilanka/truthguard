import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Languages,
  Link2,
  Loader2,
  Mic,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Video,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { auth } from '../lib/firebase.ts';
import { getLanguageOption } from '../lib/i18n.ts';
import {
  AUDIO_ACCEPT_ATTR,
  fileToBase64WithProgress,
  MAX_AUDIO_BYTES,
  normalizeAudioMime,
  uploadJsonWithProgress,
  validateAudioFileMeta,
} from '../lib/media.ts';
import type { InputType, VerificationReport } from '../types/verification.ts';
import { AnalysisProgress } from './AnalysisProgress.tsx';

export type WorkbenchTab = 'text' | 'image' | 'video' | 'audio' | 'telugu';

interface VerificationWorkbenchProps {
  initialTab?: WorkbenchTab;
  compact?: boolean;
  onComplete?: (report: VerificationReport) => void;
}

const SAMPLE_CLAIMS: Record<'text' | 'telugu', string[]> = {
  text: [
    'ISRO successfully launched the Aditya-L1 solar mission in September 2023 to study the Sun from Lagrange Point 1.',
    'UNESCO declared the Indian national anthem the best national anthem in the world.',
  ],
  telugu: [
    'భారత ప్రభుత్వం 2025 నుండి అన్ని రాష్ట్రాలలో 100 శాతం ఉచిత విద్యుత్ ఇస్తుందని ప్రకటించింది.',
    'ISRO chandrayaan-3 south pole meeda landing ayyina modati desham India.',
  ],
};

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export const VerificationWorkbench: React.FC<VerificationWorkbenchProps> = ({
  initialTab = 'text',
  compact = false,
  onComplete,
}) => {
  const { copy, language, navigate, rememberReport, showToast } = useApp();
  const [tab, setTab] = useState<WorkbenchTab>(initialTab);
  const [textContent, setTextContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [teluguContent, setTeluguContent] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>('');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [transcribeAudio, setTranscribeAudio] = useState(true);
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const [transcriptWarning, setTranscriptWarning] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [readProgress, setReadProgress] = useState<number>(0);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'reading' | 'uploading' | 'processing'>('idle');
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<'transcribe' | 'verify' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = mediaPreviewUrl;
  }, [mediaPreviewUrl]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const tabs: Array<{ id: WorkbenchTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'text', label: copy.tabTextUrl, icon: FileText },
    { id: 'image', label: copy.tabImage, icon: ImageIcon },
    { id: 'video', label: copy.tabVideo, icon: Video },
    { id: 'audio', label: copy.tabAudio, icon: Mic },
    { id: 'telugu', label: copy.tabTelugu, icon: Languages },
  ];

  const cancelActiveRequest = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    inFlightRef.current = false;
    setTranscribing(false);
    setSubmitting(false);
    setUploadPhase('idle');
    setUploadPercent(0);
    showToast('Upload cancelled.', 'info');
  };

  const resetMedia = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    inFlightRef.current = false;
    setMediaFile(null);
    setResolvedMime('');
    setMediaPreviewUrl(null);
    setTranscriptPreview('');
    setTranscriptWarning(null);
    setReadProgress(0);
    setUploadPercent(0);
    setUploadPhase('idle');
    setTranscribing(false);
    setLastFailedAction(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTabChange = (next: WorkbenchTab) => {
    if (inFlightRef.current) return;
    setError(null);
    setLastFailedAction(null);
    if (next !== tab && (next === 'image' || next === 'video' || next === 'audio')) {
      resetMedia();
    }
    setTab(next);
  };

  const acceptForTab =
    tab === 'image'
      ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
      : tab === 'video'
        ? '.mp4,.webm,.mov,video/mp4,video/webm,video/quicktime'
        : AUDIO_ACCEPT_ATTR;

  const maxSizeMb = tab === 'audio' ? MAX_AUDIO_BYTES / (1024 * 1024) : tab === 'video' ? 20 : 10;

  const validateAndSelectFile = (file: File | undefined | null) => {
    setError(null);
    setTranscriptWarning(null);
    setLastFailedAction(null);
    if (!file) return;

    if (tab === 'audio') {
      const check = validateAudioFileMeta(file.name, file.type, file.size, MAX_AUDIO_BYTES);
      if (!check.ok) {
        setError(check.error);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      resetMedia();
      setMediaFile(file);
      setResolvedMime(check.canonicalMime);
      setMediaPreviewUrl(URL.createObjectURL(file));
      setReadProgress(100);
      return;
    }

    const validImage = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const validVideo = ['video/mp4', 'video/webm', 'video/quicktime'];
    const list = tab === 'image' ? validImage : validVideo;
    const extOk =
      (tab === 'image' && /\.(jpe?g|png|webp)$/i.test(file.name)) ||
      (tab === 'video' && /\.(mp4|webm|mov)$/i.test(file.name));

    if (!list.includes(file.type.toLowerCase()) && !extOk) {
      setError(`Unsupported ${tab} format. Please choose a supported file.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size <= 0) {
      setError('The selected file appears to be empty.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File is too large. Maximum allowed size for ${tab} is ${maxSizeMb} MB.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    resetMedia();
    setMediaFile(file);
    setResolvedMime(
      file.type.toLowerCase().split(';')[0].trim() || (tab === 'image' ? 'image/jpeg' : 'video/mp4'),
    );
    setMediaPreviewUrl(URL.createObjectURL(file));
    setReadProgress(100);
  };

  const handleTranscribePreview = async () => {
    if (!mediaFile || tab !== 'audio' || inFlightRef.current) return;
    setError(null);
    setTranscriptWarning(null);
    setLastFailedAction(null);
    inFlightRef.current = true;
    setTranscribing(true);
    setUploadPhase('reading');
    setUploadPercent(0);
    setReadProgress(0);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const canonicalMime = resolvedMime || normalizeAudioMime(mediaFile.type, mediaFile.name) || 'audio/mpeg';
      const base64 = await fileToBase64WithProgress(
        mediaFile,
        (pct) => setReadProgress(pct),
        controller.signal,
      );

      setUploadPhase('uploading');
      const result = await uploadJsonWithProgress<{
        transcript?: string;
        emptySpeech?: boolean;
        warning?: string;
        error?: string;
      }>(
        '/api/transcribe',
        {
          mediaBase64: base64,
          mediaMimeType: canonicalMime,
          mediaFileName: mediaFile.name,
        },
        {
          onUploadProgress: (pct) => setUploadPercent(pct),
          onUploadComplete: () => setUploadPhase('processing'),
          signal: controller.signal,
          timeoutMs: 90_000,
        },
      );

      if (!result.ok) {
        throw new Error(result.data?.error || 'Could not transcribe this audio file. Please retry.');
      }

      const text = (result.data?.transcript ?? '').trim();
      setTranscriptPreview(text);
      if (result.data?.emptySpeech || !text) {
        setTranscriptWarning(
          result.data?.warning ||
            'No clear spoken speech was detected in this audio clip. You can type the claim below or upload a clearer clip.',
        );
        showToast('No intelligible speech detected in this audio.', 'info');
      } else {
        showToast('Audio uploaded and transcribed successfully.', 'success');
      }
    } catch (err) {
      if (isAbortError(err)) return;
      const msg = err instanceof Error ? err.message : 'Transcription failed. Please retry.';
      setError(msg);
      setLastFailedAction('transcribe');
      showToast(msg, 'error');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      inFlightRef.current = false;
      setTranscribing(false);
      setUploadPhase('idle');
    }
  };

  const handleClear = () => {
    setError(null);
    setLastFailedAction(null);
    if (tab === 'text') {
      setTextContent('');
      setUrlInput('');
    } else if (tab === 'telugu') {
      setTeluguContent('');
    } else {
      resetMedia();
      setMediaCaption('');
    }
  };

  const runVerification = async () => {
    if (inFlightRef.current) return;
    setError(null);
    setLastFailedAction(null);

    let effectiveType: InputType = tab;
    let content = '';
    let url = '';
    let mediaFileName: string | undefined;
    let mediaMimeType: string | undefined;
    let skipAudioUpload = false;

    if (tab === 'text') {
      content = textContent.trim();
      url = urlInput.trim();
      if (!content && !url) {
        setError('Please enter a news claim or paste a valid URL to verify.');
        return;
      }
      if (url && !/^https?:\/\/.+/i.test(url)) {
        setError('URL must start with http:// or https://');
        return;
      }
      if (!content && url) effectiveType = 'url';
    } else if (tab === 'telugu') {
      content = teluguContent.trim();
      if (!content) {
        setError('Please enter Telugu text, transliterated Telugu, or Telugu-English mixed content.');
        return;
      }
    } else {
      if (!mediaFile) {
        setError(`Please upload a ${tab} file before verifying.`);
        return;
      }
      content = mediaCaption.trim() || transcriptPreview.trim();
      skipAudioUpload = tab === 'audio' && Boolean(transcriptPreview.trim());
      mediaFileName = mediaFile.name;
      mediaMimeType =
        resolvedMime ||
        (tab === 'audio'
          ? normalizeAudioMime(mediaFile.type, mediaFile.name) || 'audio/mpeg'
          : tab === 'image'
            ? mediaFile.type || 'image/jpeg'
            : mediaFile.type || 'video/mp4');
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setUploadPhase(tab === 'audio' && !skipAudioUpload ? 'reading' : 'processing');
    setUploadPercent(0);
    setReadProgress(0);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let mediaBase64: string | undefined;
      if (mediaFile && !skipAudioUpload) {
        mediaBase64 = await fileToBase64WithProgress(
          mediaFile,
          (pct) => setReadProgress(pct),
          controller.signal,
        );
      }

      await auth.authStateReady();
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

      setUploadPhase(!skipAudioUpload && mediaFile ? 'uploading' : 'processing');
      const result = await uploadJsonWithProgress<{ report?: VerificationReport; error?: string }>(
        '/api/verify',
        {
          inputType: effectiveType,
          content,
          url: url || undefined,
          explanationLanguage: language,
          mediaBase64,
          mediaMimeType,
          mediaFileName,
          transcribeAudio: tab === 'audio' ? transcribeAudio && !transcriptPreview.trim() : false,
        },
        {
          token,
          onUploadProgress: (pct) => setUploadPercent(pct),
          onUploadComplete: () => setUploadPhase('processing'),
          signal: controller.signal,
          timeoutMs: 120_000,
        },
      );

      if (!result.ok || !result.data?.report) {
        throw new Error(result.data?.error || 'Verification failed. Please try again.');
      }

      const report = result.data.report;
      rememberReport(report);
      showToast(`Verification report ${report.verificationCode} ready.`, 'success');
      if (onComplete) {
        onComplete(report);
      } else {
        navigate(`/results/${report.verificationCode}`);
      }
    } catch (err) {
      if (isAbortError(err)) return;
      const msg = err instanceof Error ? err.message : 'Unable to complete verification.';
      setError(msg);
      setLastFailedAction('verify');
      showToast(msg, 'error');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      inFlightRef.current = false;
      setSubmitting(false);
      setUploadPhase('idle');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification();
  };

  // Show rich progress + cancel button during active media upload/analysis
  if (submitting && tab !== 'audio') {
    return <AnalysisProgress inputType={tab === 'text' && urlInput && !textContent ? 'URL' : tab} />;
  }

  const isBusy = submitting || transcribing;

  return (
    <div className="rounded-xl border border-white/[0.1] bg-[#0A1220]/90 shadow-2xl backdrop-blur-xl overflow-hidden">
      {/* Segmented input tabs */}
      <div
        role="tablist"
        aria-label="Verification input method"
        className="flex items-center overflow-x-auto border-b border-white/[0.08] bg-[#070D18]/80 px-2 pt-2 gap-1"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={isBusy}
              onClick={() => handleTabChange(item.id)}
              className={`relative flex items-center gap-2 whitespace-nowrap shrink-0 px-4 py-3 text-xs sm:text-sm font-medium transition-colors cursor-pointer rounded-t-lg disabled:opacity-50 ${
                active
                  ? 'text-[#F2CB79] bg-[#0A1220]'
                  : 'text-[#929BAD] hover:text-[#D9DEE7] hover:bg-white/[0.03]'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#D9A441]' : 'text-[#929BAD]'}`} />
              <span>{item.label}</span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D9A441]" />
              )}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className={compact ? 'p-4 sm:p-6' : 'p-5 sm:p-8'}>
        {/* TEXT / URL TAB */}
        {tab === 'text' && (
          <div className="space-y-4">
            <div className="relative">
              <label htmlFor="tg-text-claim" className="sr-only">
                Paste news article or factual claim
              </label>
              <textarea
                id="tg-text-claim"
                rows={compact ? 4 : 5}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                maxLength={15000}
                placeholder={copy.textPlaceholder}
                className="w-full resize-y rounded-lg border border-white/[0.1] bg-[#050912]/90 px-4 py-3.5 text-sm sm:text-base text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none transition-colors leading-relaxed"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#929BAD]">
                <span className="tabular-nums">{textContent.length.toLocaleString()} / 15,000 characters</span>
                {(textContent || urlInput) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 text-[#929BAD] hover:text-[#D9DEE7] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {copy.clear}
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929BAD]" />
              <label htmlFor="tg-url-input" className="sr-only">
                News article URL
              </label>
              <input
                id="tg-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={copy.urlPlaceholder}
                className="w-full rounded-lg border border-white/[0.1] bg-[#050912]/90 pl-10 pr-4 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#268BFF]/60 focus:outline-none transition-colors"
              />
            </div>

            {!compact && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[#929BAD]">
                <span>Try an example:</span>
                {SAMPLE_CLAIMS.text.map((sample, i) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTextContent(sample)}
                    className="text-left text-[#D9DEE7]/80 underline decoration-white/20 underline-offset-4 hover:text-[#F2CB79] hover:decoration-[#D9A441] transition-colors cursor-pointer"
                  >
                    Example {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TELUGU TAB */}
        {tab === 'telugu' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#929BAD]">
              <span>Supports Telugu script (తెలుగు), transliterated Tanglish, and Telugu-English mixed claims.</span>
              {teluguContent && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 hover:text-[#D9DEE7] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {copy.clear}
                </button>
              )}
            </div>
            <label htmlFor="tg-telugu-claim" className="sr-only">
              Telugu claim input
            </label>
            <textarea
              id="tg-telugu-claim"
              rows={compact ? 4 : 5}
              value={teluguContent}
              onChange={(e) => setTeluguContent(e.target.value)}
              maxLength={15000}
              placeholder={copy.teluguPlaceholder}
              className="w-full resize-y rounded-lg border border-white/[0.1] bg-[#050912]/90 px-4 py-3.5 text-sm sm:text-base text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#929BAD]">
              <span className="tabular-nums">{teluguContent.length.toLocaleString()} / 15,000 characters</span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {SAMPLE_CLAIMS.telugu.map((sample, i) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTeluguContent(sample)}
                    className="text-[#D9DEE7]/80 underline decoration-white/20 underline-offset-4 hover:text-[#F2CB79] cursor-pointer"
                  >
                    {i === 0 ? 'తెలుగు ఉదాహరణ' : 'Transliterated example'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* IMAGE / VIDEO / AUDIO TAB */}
        {(tab === 'image' || tab === 'video' || tab === 'audio') && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isBusy) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (!isBusy) validateAndSelectFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-lg border border-dashed p-5 sm:p-8 text-center transition-colors ${
                dragActive
                  ? 'border-[#D9A441] bg-[#D9A441]/10'
                  : 'border-white/[0.16] bg-[#050912]/70 hover:border-[#D9A441]/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptForTab}
                disabled={isBusy}
                onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                className="sr-only"
                id={`tg-upload-${tab}`}
              />
              {!mediaFile ? (
                <div className="flex flex-col items-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#101B2B]">
                    <Upload className="h-5 w-5 text-[#D9A441]" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-[#D9DEE7]">
                    {tab === 'audio' ? 'Select an audio file or voice note' : `Drag and drop your ${tab} file here`}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#D9A441]/45 bg-[#D9A441]/12 px-4 py-2 text-xs font-semibold text-[#F2CB79] hover:bg-[#D9A441]/20 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{tab === 'audio' ? 'Upload Audio' : `Choose ${tab}`}</span>
                  </button>
                  <p className="mt-2.5 text-xs text-[#929BAD]">
                    {tab === 'image' && 'Supported: JPG, JPEG, PNG, WEBP · Max 10 MB'}
                    {tab === 'video' && 'Supported: MP4, WEBM, MOV · Max 20 MB'}
                    {tab === 'audio' && 'Supported: MP3, WAV, M4A, AAC, OGG, FLAC, WEBM · Max 20 MB'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#D9DEE7]">{mediaFile.name}</p>
                      <p className="text-xs text-[#929BAD] tabular-nums">
                        {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB · {resolvedMime || mediaFile.type || tab}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={resetMedia}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-[#929BAD] hover:text-[#E45D65] hover:border-[#E45D65]/40 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  {/* Real Upload / Reading / Processing Progress */}
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          uploadPhase === 'processing'
                            ? 'bg-[#D9A441] animate-pulse'
                            : 'bg-[#268BFF]'
                        }`}
                        style={{
                          width: `${
                            uploadPhase === 'reading'
                              ? readProgress
                              : uploadPhase === 'uploading'
                                ? uploadPercent
                                : uploadPhase === 'processing'
                                  ? 100
                                  : 100
                          }%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#929BAD] tabular-nums">
                      <span className="flex items-center gap-1.5">
                        {uploadPhase === 'idle' && (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-[#20C997]" />
                            File selected · ready to upload &amp; verify
                          </>
                        )}
                        {uploadPhase === 'reading' && (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin text-[#6DB3FF]" />
                            Reading audio from device… {readProgress}%
                          </>
                        )}
                        {uploadPhase === 'uploading' && (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin text-[#6DB3FF]" />
                            Uploading audio to server… {uploadPercent}%
                          </>
                        )}
                        {uploadPhase === 'processing' && (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin text-[#D9A441]" />
                            {transcribing
                              ? 'Transcribing spoken content…'
                              : 'Transcribing speech, checking claims & retrieving sources…'}
                          </>
                        )}
                      </span>
                      {isBusy && (
                        <button
                          type="button"
                          onClick={cancelActiveRequest}
                          className="inline-flex items-center gap-1 text-[#E45D65] hover:underline cursor-pointer shrink-0"
                        >
                          <X className="h-3 w-3" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Media preview */}
                  {tab === 'image' && mediaPreviewUrl && (
                    <img
                      src={mediaPreviewUrl}
                      alt="Uploaded media preview"
                      className="max-h-64 w-auto mx-auto rounded-lg border border-white/[0.1] object-contain"
                    />
                  )}
                  {tab === 'video' && mediaPreviewUrl && (
                    <video
                      src={mediaPreviewUrl}
                      controls
                      className="max-h-64 w-full rounded-lg border border-white/[0.1] bg-black"
                    />
                  )}
                  {tab === 'audio' && mediaPreviewUrl && (
                    <div className="space-y-3">
                      <audio src={mediaPreviewUrl} controls preload="metadata" className="w-full" />
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs text-[#D9DEE7] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isBusy}
                            checked={transcribeAudio}
                            onChange={(e) => setTranscribeAudio(e.target.checked)}
                            className="h-4 w-4 rounded border-white/20 accent-[#D9A441]"
                          />
                          Transcribe spoken content before claim verification
                        </label>
                        <button
                          type="button"
                          onClick={handleTranscribePreview}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#268BFF]/40 bg-[#268BFF]/10 px-3 py-1.5 text-xs font-medium text-[#6DB3FF] hover:bg-[#268BFF]/20 disabled:opacity-50 cursor-pointer"
                        >
                          {transcribing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" />
                          )}
                          {transcribing ? 'Transcribing…' : 'Preview Transcript'}
                        </button>
                      </div>
                      {transcriptWarning && (
                        <div className="flex items-start gap-2 rounded-lg border border-[#E9A83B]/40 bg-[#E9A83B]/10 p-3 text-xs text-[#F2CB79]">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E9A83B]" />
                          <span>{transcriptWarning}</span>
                        </div>
                      )}
                      {transcriptPreview && (
                        <div className="rounded-lg border border-white/[0.08] bg-[#101B2B] p-3">
                          <p className="text-[11px] font-medium text-[#F2CB79]">Extracted Transcript</p>
                          <p className="mt-1 text-xs leading-relaxed text-[#D9DEE7] whitespace-pre-wrap">
                            {transcriptPreview}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor={`tg-caption-${tab}`} className="sr-only">
                Optional claim or context
              </label>
              <input
                id={`tg-caption-${tab}`}
                type="text"
                disabled={isBusy}
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
                placeholder={`Optional: add the accompanying caption, headline, or question about this ${tab}…`}
                className="w-full rounded-lg border border-white/[0.1] bg-[#050912]/90 px-4 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-4 py-3 text-xs sm:text-sm text-[#E45D65]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {lastFailedAction && mediaFile && !isBusy && (
              <button
                type="button"
                onClick={() =>
                  lastFailedAction === 'transcribe' ? handleTranscribePreview() : runVerification()
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E45D65]/50 bg-[#E45D65]/15 px-3 py-1.5 text-xs font-semibold text-[#D9DEE7] hover:bg-[#E45D65]/25 shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-white/[0.07] pt-5">
          <p className="text-xs text-[#929BAD]">
            Output language:{' '}
            <span className="text-[#D9DEE7] font-medium">
              {(() => {
                const opt = getLanguageOption(language);
                return opt.code === 'en' ? opt.label : `${opt.native} (${opt.label})`;
              })()}
            </span>
            <span aria-hidden="true"> · </span>
            <span>Grounded via live evidence search</span>
          </p>
          <div className="flex items-center gap-2">
            {isBusy && tab === 'audio' && (
              <button
                type="button"
                onClick={cancelActiveRequest}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.16] px-4 py-3 text-xs font-medium text-[#D9DEE7] hover:border-[#E45D65]/50 hover:text-[#E45D65] cursor-pointer whitespace-nowrap"
              >
                <X className="h-4 w-4" />
                <span>Cancel</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{uploadPhase === 'uploading' ? `Uploading ${uploadPercent}%…` : 'Analyzing…'}</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>{copy.verifyNow}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
