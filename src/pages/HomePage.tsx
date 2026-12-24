import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  History,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  Link2,
  Loader2,
  Mic,
  Network,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { auth } from '../lib/firebase.ts';
import { formatDate } from '../lib/format.ts';
import { detectScriptLanguages, LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import {
  AUDIO_ACCEPT_ATTR,
  fileToBase64WithProgress,
  MAX_AUDIO_BYTES,
  normalizeAudioMime,
  uploadJsonWithProgress,
  validateAudioFileMeta,
} from '../lib/media.ts';
import { InlineResultCard } from '../components/InlineResultCard.tsx';
import { VerdictBadge } from '../components/VerdictBadge.tsx';
import type { VerificationReport } from '../types/verification.ts';

type MediaMode = 'video' | 'audio' | 'image';

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export const HomePage: React.FC = () => {
  const {
    language,
    copy,
    navigate,
    rememberReport,
    sessionReports,
    showToast,
    user,
  } = useApp();

  // Primary News Verification state (URL + Text visible immediately)
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [newsError, setNewsError] = useState<string | null>(null);

  // Direct Media Verification state (Video default, Audio & Image 1 tap away)
  const [mediaMode, setMediaMode] = useState<MediaMode>('video');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>('');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaNote, setMediaNote] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Shared upload / analysis lifecycle state
  const [submittingMode, setSubmittingMode] = useState<'news' | MediaMode | null>(null);
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'reading' | 'uploading' | 'processing'>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [lastFailed, setLastFailed] = useState<'news' | 'media' | null>(null);
  const [result, setResult] = useState<VerificationReport | null>(null);

  const mediaInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = mediaPreviewUrl;
  }, [mediaPreviewUrl]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const cancelActive = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    inFlightRef.current = false;
    setSubmittingMode(null);
    setUploadPhase('idle');
    setProgressPct(0);
    showToast('Verification cancelled.', 'info');
  };

  const clearMedia = () => {
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(null);
    setResolvedMime('');
    setMediaPreviewUrl(null);
    setMediaNote('');
    setMediaError(null);
    if (lastFailed === 'media') setLastFailed(null);
    if (mediaInputRef.current) mediaInputRef.current.value = '';
  };

  const handleMediaModeSwitch = (next: MediaMode) => {
    if (inFlightRef.current || next === mediaMode) return;
    clearMedia();
    setMediaMode(next);
  };

  const mediaAccept =
    mediaMode === 'video'
      ? '.mp4,.webm,.mov,video/mp4,video/webm,video/quicktime'
      : mediaMode === 'audio'
        ? AUDIO_ACCEPT_ATTR
        : '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

  const handleMediaPick = (file: File | undefined | null) => {
    setMediaError(null);
    if (lastFailed === 'media') setLastFailed(null);
    if (!file) return;

    if (mediaMode === 'audio') {
      const check = validateAudioFileMeta(file.name, file.type, file.size, MAX_AUDIO_BYTES);
      if (!check.ok) {
        setMediaError(check.error);
        if (mediaInputRef.current) mediaInputRef.current.value = '';
        return;
      }
      clearMedia();
      setMediaFile(file);
      setResolvedMime(check.canonicalMime);
      setMediaPreviewUrl(URL.createObjectURL(file));
      return;
    }

    if (mediaMode === 'video') {
      const validVideo = ['video/mp4', 'video/webm', 'video/quicktime', 'video/mov'];
      const extOk = /\.(mp4|webm|mov)$/i.test(file.name);
      if (!validVideo.includes(file.type.toLowerCase()) && !extOk) {
        setMediaError(copy.errVideoFormat);
        if (mediaInputRef.current) mediaInputRef.current.value = '';
        return;
      }
      if (file.size <= 0) {
        setMediaError('The selected video file appears to be empty.');
        if (mediaInputRef.current) mediaInputRef.current.value = '';
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        setMediaError(copy.errVideoSize);
        if (mediaInputRef.current) mediaInputRef.current.value = '';
        return;
      }
      clearMedia();
      setMediaFile(file);
      setResolvedMime(file.type.toLowerCase().split(';')[0].trim() || 'video/mp4');
      setMediaPreviewUrl(URL.createObjectURL(file));
      return;
    }

    // Image mode
    const validImage = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const imgExtOk = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!validImage.includes(file.type.toLowerCase()) && !imgExtOk) {
      setMediaError('Unsupported image format. Please choose a JPG, PNG, or WEBP image.');
      if (mediaInputRef.current) mediaInputRef.current.value = '';
      return;
    }
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      setMediaError(
        file.size <= 0
          ? 'The selected image file appears to be empty.'
          : 'Image exceeds the 10 MB upload limit.',
      );
      if (mediaInputRef.current) mediaInputRef.current.value = '';
      return;
    }
    clearMedia();
    setMediaFile(file);
    setResolvedMime(file.type.toLowerCase().split(';')[0].trim() || 'image/jpeg');
    setMediaPreviewUrl(URL.createObjectURL(file));
  };

  const scrollToResult = () => {
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const executeVerifyNews = async () => {
    if (inFlightRef.current) return;
    setNewsError(null);
    setLastFailed(null);
    const trimmedUrl = urlInput.trim();
    const trimmedText = textInput.trim();

    if (!trimmedUrl && !trimmedText) {
      setNewsError(copy.errEmptyInput);
      return;
    }
    if (trimmedUrl && !/^https?:\/\/.+/i.test(trimmedUrl)) {
      setNewsError(copy.errInvalidUrl);
      return;
    }

    const detectedScripts = detectScriptLanguages(trimmedText);
    const inputType = detectedScripts.includes('te')
      ? 'telugu'
      : !trimmedText && trimmedUrl
        ? 'url'
        : 'text';

    inFlightRef.current = true;
    setSubmittingMode('news');
    setUploadPhase('processing');
    setProgressPct(100);
    setResult(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await auth.authStateReady();
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

      const res = await uploadJsonWithProgress<{ report?: VerificationReport; error?: string }>(
        '/api/verify',
        {
          inputType,
          content: trimmedText,
          url: trimmedUrl || undefined,
          explanationLanguage: language,
        },
        { token, signal: controller.signal, timeoutMs: 90_000 },
      );

      if (!res.ok || !res.data?.report) {
        throw new Error(res.data?.error || 'Could not verify this news item. Please try again.');
      }

      const report = res.data.report;
      rememberReport(report);
      setResult(report);
      showToast(`Verification complete (${report.verificationCode}).`, 'success');
      scrollToResult();
    } catch (err) {
      if (isAbortError(err)) return;
      const msg = err instanceof Error ? err.message : 'Unable to process verification request.';
      setNewsError(msg);
      setLastFailed('news');
      showToast(msg, 'error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      inFlightRef.current = false;
      setSubmittingMode(null);
      setUploadPhase('idle');
    }
  };

  const handleVerifyNews = (e: React.FormEvent) => {
    e.preventDefault();
    executeVerifyNews();
  };

  const executeVerifyMedia = async () => {
    if (inFlightRef.current) return;
    setMediaError(null);
    setLastFailed(null);
    if (!mediaFile) {
      mediaInputRef.current?.click();
      return;
    }

    inFlightRef.current = true;
    setSubmittingMode(mediaMode);
    setUploadPhase('reading');
    setProgressPct(0);
    setResult(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const base64 = await fileToBase64WithProgress(
        mediaFile,
        (pct) => setProgressPct(pct),
        controller.signal,
      );

      await auth.authStateReady();
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const mimeToSend =
        resolvedMime ||
        (mediaMode === 'audio'
          ? normalizeAudioMime(mediaFile.type, mediaFile.name) || 'audio/mpeg'
          : mediaMode === 'video'
            ? mediaFile.type || 'video/mp4'
            : mediaFile.type || 'image/jpeg');

      setUploadPhase('uploading');
      setProgressPct(0);

      const res = await uploadJsonWithProgress<{ report?: VerificationReport; error?: string }>(
        '/api/verify',
        {
          inputType: mediaMode,
          content: mediaNote.trim(),
          explanationLanguage: language,
          mediaBase64: base64,
          mediaMimeType: mimeToSend,
          mediaFileName: mediaFile.name,
          transcribeAudio: mediaMode === 'audio',
        },
        {
          token,
          onUploadProgress: (pct) => setProgressPct(pct),
          onUploadComplete: () => setUploadPhase('processing'),
          signal: controller.signal,
          timeoutMs: 120_000,
        },
      );

      if (!res.ok || !res.data?.report) {
        throw new Error(res.data?.error || `Could not analyze this ${mediaMode}. Please try again.`);
      }

      const report = res.data.report;
      rememberReport(report);
      setResult(report);
      showToast(`${mediaMode.toUpperCase()} analysis complete (${report.verificationCode}).`, 'success');
      scrollToResult();
    } catch (err) {
      if (isAbortError(err)) return;
      const msg = err instanceof Error ? err.message : `Unable to analyze this ${mediaMode} file.`;
      setMediaError(msg);
      setLastFailed('media');
      showToast(msg, 'error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      inFlightRef.current = false;
      setSubmittingMode(null);
      setUploadPhase('idle');
    }
  };

  const handleVerifyAnother = () => {
    setResult(null);
    setNewsError(null);
    setMediaError(null);
    setLastFailed(null);
    setUrlInput('');
    setTextInput('');
    clearMedia();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isBusy = submittingMode !== null;

  const mediaTitle =
    mediaMode === 'video' ? copy.videoTitle : mediaMode === 'audio' ? copy.navAudioCheck : copy.navImageCheck;
  const mediaDesc =
    mediaMode === 'video'
      ? copy.videoDesc
      : mediaMode === 'audio'
        ? 'MP3, WAV, M4A, AAC, OGG, FLAC, or WEBM (up to 20 MB). Speech is transcribed and checked against public sources.'
        : 'JPG, PNG, or WEBP screenshot or photo (up to 10 MB). Extracts visible claims and verifies them.';
  const mediaUploadLabel =
    mediaMode === 'video' ? copy.uploadVideo : mediaMode === 'audio' ? 'Upload Audio' : 'Upload Image';
  const mediaActionLabel =
    mediaMode === 'video' ? copy.analyzeVideo : mediaMode === 'audio' ? 'Analyze Audio' : 'Analyze Image';
  const mediaChooseLabel =
    mediaMode === 'video' ? copy.chooseVideo : mediaMode === 'audio' ? 'Choose Audio' : 'Choose Image';
  const mediaIcon =
    mediaMode === 'video' ? Video : mediaMode === 'audio' ? Mic : ImageIcon;
  const ActiveMediaIcon = mediaIcon;

  const quickTools = [
    { label: copy.navNewsDna, desc: copy.toolDnaDesc, icon: GitBranch, path: '/news-dna' },
    { label: copy.navEvidenceMap, desc: copy.toolNetworkDesc, icon: Network, path: '/evidence-network' },
    { label: copy.navTeluguCheck, desc: copy.toolTeluguDesc, icon: Languages, path: '/verify/telugu' },
    { label: copy.navAudioCheck, desc: copy.toolAudioDesc, icon: Mic, path: '/verify/audio' },
    { label: copy.navImageCheck, desc: copy.toolImageDesc, icon: ImageIcon, path: '/verify/image' },
    {
      label: user ? copy.navDashboard : copy.navHistory,
      desc: user ? copy.toolDashboardDesc : copy.toolHistoryDesc,
      icon: user ? LayoutDashboard : History,
      path: user ? '/dashboard' : '/history',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-7">
      {/* Compact, instant-understanding heading */}
      <div className="mb-4 sm:mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[#D9DEE7] sm:text-3xl">
          {copy.homeHeadingPrefix}{' '}
          <span className="text-[#F2CB79]">{copy.homeHeadingAccent}</span>
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#929BAD] max-w-2xl leading-relaxed">
          {copy.homeSubtitle}
        </p>
      </div>

      {/* Main Above-the-Fold Verification Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5 items-start">
        {/* A. Primary News Verification Card (URL + Text simultaneously visible) */}
        <section
          aria-labelledby="verify-news-heading"
          className="lg:col-span-7 xl:col-span-8 rounded-xl border border-white/[0.1] bg-[#0E1726] p-4 sm:p-6 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 id="verify-news-heading" className="text-base font-semibold text-[#D9DEE7]">
              {copy.verifyNewsTitle}
            </h2>
            <span className="text-[11px] font-medium text-[#20C997]">{copy.noLoginRequired}</span>
          </div>

          <form onSubmit={handleVerifyNews} className="space-y-3">
            <div>
              <label htmlFor="home-news-url" className="block text-xs font-medium text-[#D9DEE7] mb-1.5">
                {copy.urlLabel}
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929BAD]" />
                <input
                  id="home-news-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (newsError) setNewsError(null);
                  }}
                  placeholder={copy.urlPlaceholder}
                  disabled={isBusy}
                  className="h-11 sm:h-12 w-full rounded-lg border border-white/[0.12] bg-[#050912] pl-10 pr-4 text-sm text-[#D9DEE7] placeholder-[#929BAD]/65 focus:border-[#D9A441] focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="home-news-text" className="text-xs font-medium text-[#D9DEE7]">
                  {copy.textLabel}
                </label>
                <span className="text-[11px] text-[#929BAD] tabular-nums shrink-0">
                  {textInput.length > 0
                    ? `${textInput.length.toLocaleString()} chars`
                    : `${LANGUAGE_OPTIONS.length} languages`}
                </span>
              </div>
              <textarea
                id="home-news-text"
                rows={3}
                value={textInput}
                onChange={(e) => {
                  setTextInput(e.target.value);
                  if (newsError) setNewsError(null);
                }}
                maxLength={15000}
                disabled={isBusy}
                placeholder={copy.textPlaceholder}
                className="w-full resize-y rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/65 focus:border-[#D9A441] focus:outline-none leading-relaxed disabled:opacity-60"
              />
            </div>

            {newsError && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-3.5 py-2.5 text-xs text-[#E45D65]"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{newsError}</span>
                </div>
                {lastFailed === 'news' && !isBusy && (
                  <button
                    type="button"
                    onClick={executeVerifyNews}
                    className="inline-flex items-center gap-1 self-end sm:self-center rounded border border-[#E45D65]/50 px-2.5 py-1 text-[11px] font-semibold text-[#D9DEE7] hover:bg-[#E45D65]/20 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-1">
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex h-11 sm:h-12 w-full sm:w-auto sm:min-w-[196px] items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-6 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] active:scale-[0.99] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submittingMode === 'news' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{copy.verifyingNewsBtn}</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>{copy.verifyNewsBtn}</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between sm:justify-end gap-4 text-xs text-[#929BAD]">
                {(urlInput || textInput) && !isBusy && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrlInput('');
                      setTextInput('');
                      setNewsError(null);
                    }}
                    className="hover:text-[#D9DEE7] cursor-pointer"
                  >
                    {copy.clearFields}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setTextInput(
                      'ISRO successfully launched the Aditya-L1 solar mission in September 2023 to study the Sun from Lagrange Point 1.',
                    )
                  }
                  className="text-[#D9DEE7]/80 underline decoration-white/20 underline-offset-4 hover:text-[#F2CB79] cursor-pointer"
                >
                  {copy.trySample}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* B. Direct Video / Audio / Image Upload Card (Video default & visible immediately) */}
        <section
          aria-labelledby="media-verify-heading"
          className="lg:col-span-5 xl:col-span-4 rounded-xl border border-white/[0.1] bg-[#0E1726] p-4 sm:p-6 shadow-lg"
        >
          {/* Compact 3-mode selector */}
          <div
            role="tablist"
            aria-label="Media verification type"
            className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-[#050912] p-1 mb-3.5"
          >
            {(['video', 'audio', 'image'] as const).map((m) => {
              const Icon = m === 'video' ? Video : m === 'audio' ? Mic : ImageIcon;
              const active = mediaMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={isBusy}
                  onClick={() => handleMediaModeSwitch(m)}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                    active
                      ? 'bg-[#152338] text-[#6DB3FF] border border-[#268BFF]/35'
                      : 'text-[#929BAD] hover:text-[#D9DEE7] border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="capitalize">{m}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h2 id="media-verify-heading" className="text-sm font-semibold text-[#D9DEE7]">
              {mediaTitle}
            </h2>
            <ActiveMediaIcon className="h-4 w-4 text-[#268BFF] shrink-0" />
          </div>
          <p className="text-xs leading-relaxed text-[#929BAD]">{mediaDesc}</p>

          <input
            ref={mediaInputRef}
            type="file"
            accept={mediaAccept}
            disabled={isBusy}
            onChange={(e) => handleMediaPick(e.target.files?.[0])}
            className="sr-only"
            id={`home-media-upload-${mediaMode}`}
          />

          {!mediaFile ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => mediaInputRef.current?.click()}
              className="mt-3.5 flex h-24 sm:h-28 w-full flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.18] bg-[#050912] px-4 text-center hover:border-[#268BFF]/60 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="h-5 w-5 text-[#268BFF]" />
              <span className="mt-1.5 text-sm font-medium text-[#D9DEE7]">{mediaUploadLabel}</span>
              <span className="mt-0.5 text-[11px] text-[#929BAD]">{copy.tapToChoose}</span>
            </button>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {mediaMode === 'video' && mediaPreviewUrl && (
                <video
                  src={mediaPreviewUrl}
                  controls
                  preload="metadata"
                  className="max-h-32 w-full rounded-lg border border-white/[0.1] bg-black"
                />
              )}
              {mediaMode === 'audio' && mediaPreviewUrl && (
                <audio src={mediaPreviewUrl} controls preload="metadata" className="w-full" />
              )}
              {mediaMode === 'image' && mediaPreviewUrl && (
                <img
                  src={mediaPreviewUrl}
                  alt="Selected preview"
                  className="max-h-32 w-auto mx-auto rounded-lg border border-white/[0.1] object-contain"
                />
              )}

              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#D9DEE7] flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#20C997]" />
                    <span className="truncate">{mediaFile.name}</span>
                  </p>
                  <p className="text-[11px] text-[#929BAD] tabular-nums">
                    {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB · {resolvedMime}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearMedia}
                  disabled={isBusy}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/[0.1] text-[#929BAD] hover:text-[#E45D65] cursor-pointer disabled:opacity-50"
                  aria-label={copy.removeVideo}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <input
                type="text"
                value={mediaNote}
                onChange={(e) => setMediaNote(e.target.value)}
                disabled={isBusy}
                placeholder={`Optional caption or claim in this ${mediaMode}…`}
                className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3 text-xs text-[#D9DEE7] placeholder-[#929BAD]/65 focus:border-[#268BFF] focus:outline-none disabled:opacity-60"
              />
            </div>
          )}

          {mediaError && (
            <div role="alert" className="mt-3 flex flex-col gap-2 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-3 py-2 text-xs text-[#E45D65]">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{mediaError}</span>
              </div>
              {lastFailed === 'media' && mediaFile && !isBusy && (
                <button
                  type="button"
                  onClick={executeVerifyMedia}
                  className="inline-flex items-center gap-1 self-end rounded border border-[#E45D65]/50 px-2.5 py-1 text-[11px] font-semibold text-[#D9DEE7] hover:bg-[#E45D65]/20 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={executeVerifyMedia}
            className="mt-3.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#268BFF]/45 bg-[#268BFF]/15 px-4 text-sm font-semibold text-[#D9DEE7] hover:bg-[#268BFF]/25 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submittingMode === mediaMode ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#6DB3FF]" />
                <span>
                  {uploadPhase === 'reading'
                    ? `Reading ${progressPct}%…`
                    : uploadPhase === 'uploading'
                      ? `Uploading ${progressPct}%…`
                      : `Analyzing ${mediaMode}…`}
                </span>
              </>
            ) : mediaFile ? (
              <>
                <Search className="h-4 w-4 text-[#6DB3FF]" />
                <span>{mediaActionLabel}</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 text-[#6DB3FF]" />
                <span>{mediaChooseLabel}</span>
              </>
            )}
          </button>
        </section>
      </div>

      {/* Live Progress Bar with Cancel + Inline Analysis Result */}
      <div ref={resultRef} className="scroll-mt-20">
        {submittingMode && (
          <div className="mt-4 rounded-xl border border-[#D9A441]/30 bg-[#0A1220] px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Loader2 className="h-5 w-5 animate-spin text-[#D9A441] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#D9DEE7]">
                    {uploadPhase === 'reading'
                      ? `Reading ${submittingMode} file on device… ${progressPct}%`
                      : uploadPhase === 'uploading'
                        ? `Uploading ${submittingMode} to server… ${progressPct}%`
                        : submittingMode === 'video'
                          ? copy.loadingVideo
                          : submittingMode === 'audio'
                            ? 'Transcribing speech and checking claims against sources…'
                            : copy.loadingNews}
                  </p>
                  <p className="text-xs text-[#929BAD]">{copy.loadingHint}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cancelActive}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.14] px-3 py-1.5 text-xs text-[#D9DEE7] hover:border-[#E45D65]/50 hover:text-[#E45D65] cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            </div>
            {submittingMode !== 'news' && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    uploadPhase === 'processing' ? 'bg-[#D9A441] animate-pulse' : 'bg-[#268BFF]'
                  }`}
                  style={{ width: `${uploadPhase === 'processing' ? 100 : progressPct}%` }}
                />
              </div>
            )}
          </div>
        )}

        {!submittingMode && result && (
          <div className="mt-5">
            <InlineResultCard
              report={result}
              onVerifyAnother={handleVerifyAnother}
              onReportUpdate={(updated) => setResult(updated)}
            />
          </div>
        )}
      </div>

      {/* Recent checks (session only) */}
      {sessionReports.length > 0 && !result && !submittingMode && (
        <section className="mt-6">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-semibold text-[#D9DEE7]">{copy.recentVerifications}</h2>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="text-xs font-medium text-[#F2CB79] hover:underline cursor-pointer"
            >
              {copy.viewAll}
            </button>
          </div>
          <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0E1726]">
            {sessionReports.slice(0, 3).map((r) => (
              <button
                key={r.verificationCode}
                type="button"
                onClick={() => setResult(r)}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-[#D9DEE7]">{r.submittedContent}</p>
                  <p className="mt-0.5 text-[11px] text-[#929BAD] tabular-nums">
                    {r.verificationCode} · {r.inputType.toUpperCase()} · {formatDate(r.createdAt)}
                  </p>
                </div>
                <VerdictBadge verdict={r.overallVerdict} size="sm" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Compact Tools Grid */}
      <section className="mt-7" aria-labelledby="more-tools-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="more-tools-heading" className="text-sm font-semibold text-[#D9DEE7]">
            {copy.moreTools}
          </h2>
          <button
            type="button"
            onClick={() => navigate('/how-it-works')}
            className="text-xs text-[#929BAD] hover:text-[#F2CB79] cursor-pointer"
          >
            {copy.howVerificationWorks}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.path}
                type="button"
                onClick={() => navigate(tool.path)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0A1220] px-4 py-3 text-left hover:border-[#D9A441]/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#101B2B]">
                    <Icon className="h-4 w-4 text-[#D9A441]" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#D9DEE7] group-hover:text-[#F2CB79] transition-colors">
                      {tool.label}
                    </p>
                    <p className="truncate text-xs text-[#929BAD]">{tool.desc}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#929BAD] group-hover:text-[#F2CB79] transition-colors" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
