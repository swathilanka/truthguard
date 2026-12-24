import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Globe,
  HelpCircle,
  Loader2,
  Network,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  formatDateTime,
  getStrengthBars,
  getVerdictStyle,
  safeExternalUrl,
} from '../lib/format.ts';
import { getLanguageOption, LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import type { LanguageCode, VerificationReport } from '../types/verification.ts';

interface InlineResultCardProps {
  report: VerificationReport;
  onVerifyAnother: () => void;
  onReportUpdate?: (updated: VerificationReport) => void;
}

export const InlineResultCard: React.FC<InlineResultCardProps> = ({
  report,
  onVerifyAnother,
  onReportUpdate,
}) => {
  const { navigate, copy, rememberReport, showToast } = useApp();
  const [translating, setTranslating] = useState(false);

  const style = getVerdictStyle(report.overallVerdict);
  const strengthBars = getStrengthBars(report.evidenceStrength);

  const Icon =
    report.overallVerdict === 'VERIFIED_TRUE'
      ? CheckCircle2
      : report.overallVerdict === 'FALSE'
        ? XCircle
        : report.overallVerdict === 'MISLEADING'
          ? AlertTriangle
          : HelpCircle;

  const handleTranslate = async (target: LanguageCode) => {
    if (target === report.explanationLanguage || translating) return;
    setTranslating(true);
    try {
      const res = await fetch('/api/translate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report, targetLanguage: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not translate report.');
      const updated = data.report as VerificationReport;
      rememberReport(updated);
      onReportUpdate?.(updated);
      showToast(`Translated to ${getLanguageOption(target).native}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Translation failed.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <section
      aria-live="polite"
      className="rounded-xl border border-white/[0.1] bg-[#0E1726] p-5 sm:p-7 shadow-xl"
    >
      {/* Top verdict row */}
      <div className={`rounded-lg border p-4 sm:p-5 ${style.bg} ${style.border}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#929BAD]">
              <span className="font-mono text-[#D9DEE7] tabular-nums">{report.verificationCode}</span>
              <span aria-hidden="true">·</span>
              <span>{report.inputType.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span>{report.detectedLanguage}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateTime(report.createdAt)}</span>
            </div>

            <div className={`mt-2.5 flex items-center gap-2.5 ${style.text}`}>
              <Icon className="h-6 w-6 shrink-0" />
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                {copy.friendlyVerdicts[report.overallVerdict] || report.overallVerdict}
              </h2>
            </div>

            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#D9DEE7]">
              {report.verdictSummary}
            </p>
          </div>

          <div className="w-full sm:w-48 shrink-0 border-t sm:border-t-0 sm:border-l border-white/[0.1] pt-3 sm:pt-0 sm:pl-4">
            <p className="text-[11px] font-medium text-[#929BAD]">{copy.evidenceStrengthLabel}</p>
            <p className="mt-0.5 text-sm font-semibold text-[#D9DEE7]">
              {copy.strengths[report.evidenceStrength] || report.evidenceStrength}
            </p>
            <div className="mt-2 flex items-center gap-1" aria-label={`${copy.evidenceStrengthLabel} ${strengthBars} of 4`}>
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className={`h-1.5 flex-1 rounded-sm ${
                    level <= strengthBars ? 'bg-[#D9A441]' : 'bg-white/[0.14]'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-[#929BAD] leading-snug">
              {copy.evidenceBasisNote}
            </p>
          </div>
        </div>
      </div>

      {/* Inline instant result translation bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#080F1C] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[#929BAD]">
          {translating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D9A441]" />
          ) : (
            <Globe className="h-3.5 w-3.5 text-[#D9A441]" />
          )}
          <span>{translating ? copy.translating : copy.translateResult}</span>
        </div>
        <select
          value={report.explanationLanguage}
          disabled={translating}
          onChange={(e) => handleTranslate(e.target.value as LanguageCode)}
          aria-label={copy.translateResult}
          className="rounded-md border border-white/[0.12] bg-[#0E1726] px-2.5 py-1.5 text-xs text-[#D9DEE7] focus:border-[#D9A441] focus:outline-none disabled:opacity-60 cursor-pointer"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.native} ({opt.label})
            </option>
          ))}
        </select>
      </div>

      {report.humanReviewFlag && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#E9A83B]/35 bg-[#E9A83B]/10 px-4 py-3 text-xs text-[#F2CB79]">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#E9A83B]" />
          <span>
            {report.humanReviewReason ||
              'This topic carries high impact or conflicting coverage. Cross-check linked sources carefully.'}
          </span>
        </div>
      )}

      {/* Video / Audio Transcript when available */}
      {report.transcript && (
        <div className="mt-4 rounded-lg border border-white/[0.08] bg-[#080F1C] p-4">
          <p className="text-xs font-semibold text-[#F2CB79]">{copy.extractedTranscript}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#D9DEE7] whitespace-pre-wrap">
            {report.transcript}
          </p>
        </div>
      )}

      {/* Simple explanation */}
      {report.verdictRationale && (
        <div className="mt-5">
          <h3 className="text-xs font-semibold text-[#D9DEE7]">{copy.whyResultGenerated}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#929BAD]">
            {report.verdictRationale}
          </p>
        </div>
      )}

      {/* Key facts summary */}
      {(report.whatConfirmed.length > 0 || report.whatDisputed.length > 0) && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-white/[0.07] pt-4">
          {report.whatConfirmed.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#20C997]">{copy.confirmedPoints}</p>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#D9DEE7]/90">
                {report.whatConfirmed.slice(0, 3).map((item, i) => (
                  <li key={i}>· {item}</li>
                ))}
              </ul>
            </div>
          )}
          {report.whatDisputed.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#E45D65]">{copy.disputedPoints}</p>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#D9DEE7]/90">
                {report.whatDisputed.slice(0, 3).map((item, i) => (
                  <li key={i}>· {item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Supporting Sources */}
      <div className="mt-5 border-t border-white/[0.07] pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#D9DEE7]">
            {copy.sourcesAndEvidence} ({report.sources.length})
          </h3>
          {report.pipelineNotes && report.pipelineNotes.length > 0 && (
            <span className="hidden sm:inline text-[11px] text-[#929BAD]">
              {report.pipelineNotes[report.pipelineNotes.length - 1]}
            </span>
          )}
        </div>

        {report.sources.length === 0 ? (
          <p className="mt-2 text-xs text-[#929BAD]">{copy.noMatchingSources}</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#080F1C]">
            {report.sources.slice(0, 5).map((src, idx) => {
              const href = safeExternalUrl(src.url);
              return (
                <li key={`${src.url}-${idx}`} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#D9DEE7]">{src.headline}</p>
                    <p className="mt-0.5 text-[11px] text-[#929BAD]">
                      {src.sourceName}
                      {src.publicationDate ? ` · ${src.publicationDate}` : ''}
                      {` · ${src.relationship.replace('_', ' ')}`}
                    </p>
                  </div>
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#6DB3FF] hover:underline py-0.5"
                    >
                      <span>{copy.openSource}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Clear action bar */}
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-white/[0.07] pt-5">
        <button
          type="button"
          onClick={onVerifyAnother}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{copy.verifyAnotherArticle}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(`/results/${report.verificationCode}`)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#080F1C] px-4 py-2.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{copy.fullReportPdf}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/evidence-network')}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-[#268BFF]/35 bg-[#268BFF]/10 px-4 py-2.5 text-xs font-medium text-[#6DB3FF] hover:bg-[#268BFF]/20 cursor-pointer whitespace-nowrap"
          >
            <Network className="h-3.5 w-3.5" />
            <span>{copy.navEvidenceMap}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
