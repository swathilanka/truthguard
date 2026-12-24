import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Globe,
  HelpCircle,
  Loader2,
  Network,
  Printer,
  Share2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import {
  formatDateTime,
  getStrengthBars,
  getVerdictStyle,
  reportToMarkdown,
  safeExternalUrl,
  triggerFileDownload,
} from '../lib/format.ts';
import { LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import { VerdictBadge } from '../components/VerdictBadge.tsx';
import type { LanguageCode, VerificationReport } from '../types/verification.ts';

interface ResultsPageProps {
  code?: string;
}

export const ResultsPage: React.FC<ResultsPageProps> = ({ code }) => {
  const { activeReport, sessionReports, rememberReport, navigate, showToast, copy, user } = useApp();
  const [report, setReport] = useState<VerificationReport | null>(() => {
    if (code) {
      const fromSession = sessionReports.find((r) => r.verificationCode === code);
      if (fromSession) return fromSession;
      if (activeReport?.verificationCode === code) return activeReport;
      return null;
    }
    return activeReport;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) {
      setReport(activeReport);
      return;
    }
    const local =
      sessionReports.find((r) => r.verificationCode === code) ||
      (activeReport?.verificationCode === code ? activeReport : null);
    if (local) {
      setReport(local);
      return;
    }
    if (!user) {
      setError('This report is not in your current browser session. Sign in to load saved reports.');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    authFetch(`/api/verifications/${encodeURIComponent(code)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Could not load report.');
        if (!cancelled) {
          setReport(data.report);
          rememberReport(data.report);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load report.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [code, user, activeReport, sessionReports, rememberReport]);

  const handleLanguageSwitch = async (target: LanguageCode) => {
    if (!report || report.explanationLanguage === target || translating) return;
    setTranslating(true);
    try {
      const res = await fetch('/api/translate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report, targetLanguage: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not translate report explanations.');
      setReport(data.report);
      rememberReport(data.report);
      showToast(`Explanations updated to ${LANGUAGE_OPTIONS.find((l) => l.code === target)?.label}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Translation failed.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  const handleCopyReport = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(reportToMarkdown(report));
      setCopied(true);
      showToast('Report copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Clipboard access unavailable. Use Download Markdown instead.', 'error');
    }
  };

  const handleShare = async () => {
    if (!report) return;
    const shareUrl = `${window.location.origin}/results/${report.verificationCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Report link copied to clipboard.', 'success');
    } catch {
      showToast(`Report ID: ${report.verificationCode}`, 'info');
    }
  };

  const handleDownloadMd = () => {
    if (!report) return;
    triggerFileDownload(
      `${report.verificationCode}.md`,
      reportToMarkdown(report),
      'text/markdown;charset=utf-8',
    );
  };

  const handleDownloadJson = () => {
    if (!report) return;
    triggerFileDownload(
      `${report.verificationCode}.json`,
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8',
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-24 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#D9A441]" />
        <p className="mt-4 text-sm text-[#929BAD]">Loading verification report…</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <HelpCircle className="mx-auto h-10 w-10 text-[#929BAD]" />
        <h1 className="mt-4 text-2xl font-bold text-[#D9DEE7]">Verification report unavailable</h1>
        <p className="mt-2 text-sm text-[#929BAD]">
          {error || 'Run a new news, media, or Telugu verification to generate a grounded evidence report.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/verify')}
            className="rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
          >
            Verify a Claim
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="rounded-lg border border-white/[0.14] px-5 py-2.5 text-sm text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    );
  }

  const verdictStyle = getVerdictStyle(report.overallVerdict);
  const strengthBars = getStrengthBars(report.evidenceStrength);
  const derivedCount = report.sources.filter((s) => !s.isPrimarySource).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 print-clean">
      {/* Top breadcrumb + actions */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <button
          type="button"
          onClick={() => navigate('/history')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#929BAD] hover:text-[#F2CB79] cursor-pointer self-start"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Verification History</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Explanation language switcher */}
          <div className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0A1220] px-2.5 py-1.5">
            {translating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D9A441]" />
            ) : (
              <Globe className="h-3.5 w-3.5 text-[#D9A441]" />
            )}
            <select
              value={report.explanationLanguage}
              disabled={translating}
              onChange={(e) => handleLanguageSwitch(e.target.value as LanguageCode)}
              aria-label={copy.translateResult}
              className="bg-transparent text-xs font-medium text-[#D9DEE7] focus:outline-none disabled:opacity-60 cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#0A1220] text-[#D9DEE7]">
                  {opt.native} ({opt.label})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Report Metadata Header */}
      <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 sm:p-8 print-clean">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#929BAD]">
          <span className="font-mono font-medium text-[#F2CB79] tabular-nums">
            ID: {report.verificationCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatDateTime(report.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>Language: {report.detectedLanguage}</span>
          <span aria-hidden="true">·</span>
          <span>Input: {report.inputType.toUpperCase()}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#20C997]">Completed</span>
          {report.savedToAccount && (
            <>
              <span aria-hidden="true">·</span>
              <span>Saved to account</span>
            </>
          )}
        </div>

        <h1 className="mt-4 text-xl font-semibold leading-snug text-[#D9DEE7] sm:text-2xl">
          {report.submittedContent}
        </h1>

        {safeExternalUrl(report.submittedUrl) && (
          <a
            href={safeExternalUrl(report.submittedUrl)!}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#6DB3FF] hover:underline break-all"
          >
            <span>{report.submittedUrl}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        )}

        {report.mediaFileName && (
          <p className="mt-2 text-xs text-[#929BAD]">
            Attached media: <span className="text-[#D9DEE7]">{report.mediaFileName}</span>
            {report.mediaMimeType ? ` (${report.mediaMimeType})` : ''}
          </p>
        )}

        {report.pipelineNotes && report.pipelineNotes.length > 0 && (
          <p className="mt-2 text-[11px] text-[#929BAD]">
            {report.pipelineNotes.join(' · ')}
          </p>
        )}

        {/* Prominent Verdict & Evidence Strength */}
        <div className={`mt-7 rounded-xl border p-5 sm:p-6 ${verdictStyle.bg} ${verdictStyle.border}`}>
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#929BAD]">Overall Verdict</p>
              <div className="mt-2">
                <VerdictBadge verdict={report.overallVerdict} size="lg" />
              </div>
              <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#D9DEE7]">
                {report.verdictSummary}
              </p>
            </div>

            <div className="w-full md:w-56 shrink-0 border-t md:border-t-0 md:border-l border-white/[0.1] pt-4 md:pt-0 md:pl-6">
              <p className="text-xs text-[#929BAD]">Evidence Strength</p>
              <p className="mt-1 text-sm font-semibold text-[#D9DEE7]">
                {copy.strengths[report.evidenceStrength] || report.evidenceStrength}
              </p>
              <div className="mt-2.5 flex items-center gap-1.5" aria-label={`Evidence strength ${strengthBars} of 4`}>
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={`h-2 flex-1 rounded-sm ${
                      level <= strengthBars ? 'bg-[#D9A441]' : 'bg-white/[0.12]'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-[#929BAD]">
                Reflects source quality and corroboration, not a truth probability.
              </p>
            </div>
          </div>
        </div>

        {/* Human Review Escalation Notice */}
        {report.humanReviewFlag && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-[#E9A83B]/40 bg-[#E9A83B]/10 p-4 text-xs sm:text-sm text-[#F2CB79]">
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-[#E9A83B]" />
            <div>
              <p className="font-semibold">Flagged for Human Editorial Review</p>
              <p className="mt-0.5 text-[#D9DEE7]/90">
                {report.humanReviewReason ||
                  'This claim carries high stakes, conflicting reporting, or ambiguous evidence and should be reviewed by an independent journalist or domain specialist.'}
              </p>
            </div>
          </div>
        )}

        {/* Opinion / Satire Indicator */}
        {report.isOpinionOrSatire && (
          <div className="mt-4 rounded-lg border border-[#268BFF]/35 bg-[#268BFF]/10 px-4 py-3 text-xs text-[#6DB3FF]">
            Note: Portions of this submission contain opinion, commentary, prediction, or rhetorical phrasing rather than strictly verifiable facts.
          </div>
        )}

        {/* Audio Transcript */}
        {report.transcript && (
          <div className="mt-6 rounded-lg border border-white/[0.08] bg-[#0A1220] p-4">
            <p className="text-xs font-semibold text-[#F2CB79]">Transcribed Spoken Content</p>
            <p className="mt-2 text-sm leading-relaxed text-[#D9DEE7] whitespace-pre-wrap">
              {report.transcript}
            </p>
          </div>
        )}

        {/* Report Action Bar */}
        <div className="mt-7 flex flex-wrap items-center gap-2.5 border-t border-white/[0.08] pt-5 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-4 py-2 text-xs font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Download PDF Report</span>
          </button>
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0A1220] px-4 py-2 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#20C997]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Report'}</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0A1220] px-4 py-2 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share Report</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0A1220] px-4 py-2 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Markdown</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0A1220] px-4 py-2 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/evidence-network')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#268BFF]/40 bg-[#268BFF]/10 px-4 py-2 text-xs font-medium text-[#6DB3FF] hover:bg-[#268BFF]/20 cursor-pointer"
          >
            <Network className="h-3.5 w-3.5" />
            <span>View Evidence Network</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/verify')}
            className="ml-auto inline-flex items-center gap-2 text-xs font-medium text-[#F2CB79] hover:underline cursor-pointer"
          >
            Verify Another Claim
          </button>
        </div>
      </div>

      {/* Confirmed / Disputed / Unknown Summary */}
      <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#20C997]">
            <CheckCircle2 className="h-4 w-4" />
            <span>What is confirmed</span>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-[#D9DEE7]/90">
            {report.whatConfirmed.length > 0 ? (
              report.whatConfirmed.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  · {item}
                </li>
              ))
            ) : (
              <li className="text-xs text-[#929BAD]">No elements independently confirmed by retrieved records.</li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#E45D65]">
            <XCircle className="h-4 w-4" />
            <span>What is disputed</span>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-[#D9DEE7]/90">
            {report.whatDisputed.length > 0 ? (
              report.whatDisputed.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  · {item}
                </li>
              ))
            ) : (
              <li className="text-xs text-[#929BAD]">No direct contradictions observed in retrieved sources.</li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#E9A83B]">
            <AlertTriangle className="h-4 w-4" />
            <span>What remains unknown</span>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-[#D9DEE7]/90">
            {report.whatUnknown.length > 0 ? (
              report.whatUnknown.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  · {item}
                </li>
              ))
            ) : (
              <li className="text-xs text-[#929BAD]">No major open gaps flagged for this submission.</li>
            )}
          </ul>
        </div>
      </section>

      {/* Claim-by-Claim Analysis */}
      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Claim Decomposition</p>
            <h2 className="mt-1 text-2xl font-bold text-[#D9DEE7]">
              Claim-by-Claim Analysis ({report.claims.length})
            </h2>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {report.claims.map((claim, idx) => {
            const entities = [
              ...claim.namedEntities.people.map((v) => ({ k: 'Person', v })),
              ...claim.namedEntities.organizations.map((v) => ({ k: 'Org', v })),
              ...claim.namedEntities.locations.map((v) => ({ k: 'Location', v })),
              ...claim.namedEntities.dates.map((v) => ({ k: 'Date', v })),
              ...claim.namedEntities.numbers.map((v) => ({ k: 'Number', v })),
              ...claim.namedEntities.events.map((v) => ({ k: 'Event', v })),
            ];
            return (
              <article
                key={idx}
                className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#929BAD]">
                      <span className="font-mono tabular-nums">Claim {idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{claim.statementType}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#D9DEE7]">
                      {claim.claimText}
                    </h3>
                  </div>
                  <div className="shrink-0">
                    <VerdictBadge verdict={claim.verdict} />
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#929BAD]">{claim.explanation}</p>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="border-t border-white/[0.07] pt-3">
                    <p className="text-xs font-semibold text-[#20C997]">Supporting evidence</p>
                    {claim.supportingEvidence.length > 0 ? (
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#D9DEE7]/90">
                        {claim.supportingEvidence.map((e, i) => (
                          <li key={i}>· {e}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#929BAD]">None found in retrieved sources.</p>
                    )}
                  </div>
                  <div className="border-t border-white/[0.07] pt-3">
                    <p className="text-xs font-semibold text-[#E45D65]">Contradicting evidence</p>
                    {claim.contradictingEvidence.length > 0 ? (
                      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#D9DEE7]/90">
                        {claim.contradictingEvidence.map((e, i) => (
                          <li key={i}>· {e}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#929BAD]">None found in retrieved sources.</p>
                    )}
                  </div>
                </div>

                {claim.sourceReliabilitySummary && (
                  <p className="mt-4 text-xs text-[#929BAD]">
                    <span className="font-medium text-[#D9DEE7]">Source reliability note:</span>{' '}
                    {claim.sourceReliabilitySummary}
                  </p>
                )}

                {entities.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.06] pt-3 text-xs text-[#929BAD]">
                    <span className="font-medium text-[#D9DEE7]">Entities:</span>
                    {entities.map((ent, i) => (
                      <span key={`${ent.k}-${i}`}>
                        {ent.k}: <span className="text-[#D9DEE7]">{ent.v}</span>
                        {i < entities.length - 1 && <span aria-hidden="true"> ·</span>}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Evidence Sources */}
      <section className="mt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Grounded Citations</p>
            <h2 className="mt-1 text-2xl font-bold text-[#D9DEE7]">
              Evidence Sources ({report.sources.length})
            </h2>
          </div>
          {derivedCount > 0 && (
            <p className="text-xs text-[#E9A83B]">
              {derivedCount} derived source{derivedCount === 1 ? '' : 's'} detected — not counted as independent confirmation.
            </p>
          )}
        </div>

        {report.sources.length === 0 ? (
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 text-sm text-[#929BAD]">
            No verifiable web URLs were returned during live evidence retrieval. As a result, claims lacking independent corroboration remain marked Unverified.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {report.sources.map((src, idx) => {
              const validHref = safeExternalUrl(src.url);
              const relColor =
                src.relationship === 'SUPPORTS'
                  ? 'text-[#20C997]'
                  : src.relationship === 'CONTRADICTS'
                    ? 'text-[#E45D65]'
                    : src.relationship === 'DERIVES_FROM'
                      ? 'text-[#E9A83B]'
                      : 'text-[#6DB3FF]';
              return (
                <div
                  key={`${src.url}-${idx}`}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101B2B] p-5 print-clean"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#929BAD]">
                      <span className="font-semibold text-[#D9DEE7]">{src.sourceName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{src.publicationDate || 'Date not specified'}</span>
                      <span aria-hidden="true">·</span>
                      <span className={relColor}>{src.relationship.replace('_', ' ')}</span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold leading-snug text-[#D9DEE7]">
                      {src.headline}
                    </h3>
                    {src.evidenceSummary && (
                      <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
                        {src.evidenceSummary}
                      </p>
                    )}
                    {!src.isPrimarySource && (
                      <p className="mt-2 text-xs text-[#E9A83B]">
                        Secondary / repeated reporting
                        {src.derivedFromSourceName ? ` (derives from ${src.derivedFromSourceName})` : ''}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <span className="truncate text-[11px] text-[#929BAD]">{src.domain}</span>
                    {validHref && (
                      <a
                        href={validHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#6DB3FF] hover:underline shrink-0"
                      >
                        <span>Visit source</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Rationale & Additional Evidence */}
      <section className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean">
          <h3 className="text-base font-semibold text-[#D9DEE7]">Why this verdict was assigned</h3>
          <p className="mt-3 text-sm leading-relaxed text-[#929BAD]">
            {report.verdictRationale || report.verdictSummary}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 print-clean">
          <h3 className="text-base font-semibold text-[#D9DEE7]">What additional evidence would help</h3>
          {report.additionalEvidenceNeeded.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm text-[#929BAD]">
              {report.additionalEvidenceNeeded.map((item, i) => (
                <li key={i} className="leading-relaxed">
                  · {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#929BAD]">
              Cross-checking with additional primary institutional records or official filings can strengthen verification over time.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
