import React, { useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Languages,
  Link2,
  Loader2,
  Mic,
  Search,
  Trash2,
  Upload,
  Video,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { fileToBase64 } from '../lib/format.ts';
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
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [transcribeAudio, setTranscribeAudio] = useState(true);
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const tabs: Array<{ id: WorkbenchTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'text', label: copy.tabTextUrl, icon: FileText },
    { id: 'image', label: copy.tabImage, icon: ImageIcon },
    { id: 'video', label: copy.tabVideo, icon: Video },
    { id: 'audio', label: copy.tabAudio, icon: Mic },
    { id: 'telugu', label: copy.tabTelugu, icon: Languages },
  ];

  const resetMedia = () => {
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(null);
    setMediaPreviewUrl(null);
    setTranscriptPreview('');
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTabChange = (next: WorkbenchTab) => {
    setError(null);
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
        : '.mp3,.wav,.m4a,.ogg,.webm,audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/webm';

  const maxSizeMb = tab === 'video' ? 20 : tab === 'audio' ? 15 : 10;

  const validateAndSelectFile = (file: File | undefined | null) => {
    setError(null);
    if (!file) return;
    const validImage = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const validVideo = ['video/mp4', 'video/webm', 'video/quicktime'];
    const validAudio = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/m4a', 'audio/ogg', 'audio/webm'];

    const list = tab === 'image' ? validImage : tab === 'video' ? validVideo : validAudio;
    const extOk =
      (tab === 'image' && /\.(jpe?g|png|webp)$/i.test(file.name)) ||
      (tab === 'video' && /\.(mp4|webm|mov)$/i.test(file.name)) ||
      (tab === 'audio' && /\.(mp3|wav|m4a|ogg|webm)$/i.test(file.name));

    if (!list.includes(file.type.toLowerCase()) && !extOk) {
      setError(`Unsupported ${tab} format. Please choose a supported file.`);
      return;
    }

    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File is too large. Maximum allowed size for ${tab} is ${maxSizeMb} MB.`);
      return;
    }

    resetMedia();
    setMediaFile(file);
    setMediaPreviewUrl(URL.createObjectURL(file));

    // Smooth visual file-read progress indicator
    setUploadProgress(15);
    setTimeout(() => setUploadProgress(65), 140);
    setTimeout(() => setUploadProgress(100), 320);
  };

  const handleTranscribePreview = async () => {
    if (!mediaFile || tab !== 'audio') return;
    setError(null);
    setTranscribing(true);
    try {
      const base64 = await fileToBase64(mediaFile);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: base64,
          mediaMimeType: mediaFile.type || 'audio/mpeg',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not transcribe audio.');
      setTranscriptPreview(data.transcript || '');
      showToast('Audio transcribed successfully.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleClear = () => {
    setError(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let effectiveType: InputType = tab;
    let content = '';
    let url = '';
    let mediaBase64: string | undefined;
    let mediaMimeType: string | undefined;
    let mediaFileName: string | undefined;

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
      mediaBase64 = await fileToBase64(mediaFile);
      mediaMimeType =
        mediaFile.type ||
        (tab === 'image' ? 'image/jpeg' : tab === 'video' ? 'video/mp4' : 'audio/mpeg');
      mediaFileName = mediaFile.name;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/verify', {
        method: 'POST',
        body: JSON.stringify({
          inputType: effectiveType,
          content,
          url: url || undefined,
          explanationLanguage: language,
          mediaBase64,
          mediaMimeType,
          mediaFileName,
          transcribeAudio: tab === 'audio' ? transcribeAudio && !transcriptPreview.trim() : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Verification failed. Please try again.');
      }
      const report = data.report as VerificationReport;
      rememberReport(report);
      showToast(`Verification report ${report.verificationCode} ready.`, 'success');
      if (onComplete) {
        onComplete(report);
      } else {
        navigate(`/results/${report.verificationCode}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete verification.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitting) {
    return <AnalysisProgress inputType={tab === 'text' && urlInput && !textContent ? 'URL' : tab} />;
  }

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
              onClick={() => handleTabChange(item.id)}
              className={`relative flex items-center gap-2 whitespace-nowrap shrink-0 px-4 py-3 text-xs sm:text-sm font-medium transition-colors cursor-pointer rounded-t-lg ${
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
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                validateAndSelectFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-lg border border-dashed p-6 sm:p-8 text-center transition-colors ${
                dragActive
                  ? 'border-[#D9A441] bg-[#D9A441]/10'
                  : 'border-white/[0.16] bg-[#050912]/70 hover:border-[#D9A441]/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptForTab}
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
                    Drag and drop your {tab} file here, or{' '}
                    <label
                      htmlFor={`tg-upload-${tab}`}
                      className="text-[#F2CB79] underline decoration-[#D9A441]/50 underline-offset-4 cursor-pointer hover:text-[#D9A441]"
                    >
                      browse files
                    </label>
                  </p>
                  <p className="mt-1.5 text-xs text-[#929BAD]">
                    {tab === 'image' && 'Supported: JPG, JPEG, PNG, WEBP · Max 10 MB'}
                    {tab === 'video' && 'Supported: MP4, WEBM, MOV · Max 20 MB'}
                    {tab === 'audio' && 'Supported: MP3, WAV, M4A, OGG, WEBM · Max 15 MB'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#D9DEE7]">{mediaFile.name}</p>
                      <p className="text-xs text-[#929BAD] tabular-nums">
                        {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB · {mediaFile.type || tab}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetMedia}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-[#929BAD] hover:text-[#E45D65] hover:border-[#E45D65]/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  {/* Upload progress bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#268BFF] transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-[#929BAD] tabular-nums">
                      {uploadProgress === 100 ? (
                        <>
                          <CheckCircle2 className="h-3 w-3 text-[#20C997]" />
                          Ready for verification
                        </>
                      ) : (
                        <>Reading file… {uploadProgress}%</>
                      )}
                    </p>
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
                      <audio src={mediaPreviewUrl} controls className="w-full" />
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs text-[#D9DEE7] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={transcribeAudio}
                            onChange={(e) => setTranscribeAudio(e.target.checked)}
                            className="h-4 w-4 rounded border-white/20 accent-[#D9A441]"
                          />
                          Transcribe spoken content before claim verification
                        </label>
                        <button
                          type="button"
                          onClick={handleTranscribePreview}
                          disabled={transcribing}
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
                      {transcriptPreview && (
                        <div className="rounded-lg border border-white/[0.08] bg-[#101B2B] p-3">
                          <p className="text-[11px] font-medium text-[#F2CB79]">Observed Transcript</p>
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
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
                placeholder={`Optional: add the accompanying caption, headline, or question about this ${tab}…`}
                className="w-full rounded-lg border border-white/[0.1] bg-[#050912]/90 px-4 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-4 py-3 text-xs sm:text-sm text-[#E45D65]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-white/[0.07] pt-5">
          <p className="text-xs text-[#929BAD]">
            Output language:{' '}
            <span className="text-[#D9DEE7] font-medium">
              {language === 'te' ? 'తెలుగు (Telugu)' : language === 'hi' ? 'हिन्दी (Hindi)' : 'English'}
            </span>
            <span aria-hidden="true"> · </span>
            <span>Grounded via live evidence search</span>
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4" />
            <span>{copy.verifyNow}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
