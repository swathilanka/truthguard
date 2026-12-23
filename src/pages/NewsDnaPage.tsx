import React, { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, GitBranch, Loader2, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { getDnaChangeColor, safeExternalUrl } from '../lib/format.ts';
import type { NewsDnaResult } from '../types/verification.ts';

const SAMPLE_DNA_QUERIES = [
  'ISRO Chandrayaan-3 south pole landing announcement',
  'Reserve Bank of India 2000 rupee banknote withdrawal timeline',
];

export const NewsDnaPage: React.FC = () => {
  const { language, user, showToast } = useApp();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NewsDnaResult | null>(null);
  const [recentQueries, setRecentQueries] = useState<Array<{ claimQuery: string; count: number }>>([]);

  useEffect(() => {
    if (!user) return;
    authFetch('/api/dna/recent')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.queries) setRecentQueries(data.queries);
      })
      .catch(() => {});
  }, [user, result]);

  const handleAnalyze = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const target = (overrideQuery ?? query).trim();
    if (!target || target.length < 4) {
      setError('Enter a news claim or headline (at least 4 characters) to trace.');
      return;
    }
    setError(null);
    setLoading(true);
    setQuery(target);
    try {
      const res = await authFetch('/api/dna/analyze', {
        method: 'POST',
        body: JSON.stringify({
          claimQuery: target,
          explanationLanguage: language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not trace News DNA timeline.');
      setResult(data.result);
      showToast('News DNA timeline updated from observed sources.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete News DNA analysis.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">News DNA Tracker</p>
        <h1 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-4xl">
          Trace how a news claim evolves across time and sources
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#929BAD] leading-relaxed">
          Compare observed headlines, publication dates, numbers, locations, and framing shifts. TRUTHGUARD displays only traceable historical records returned by live search and never invents missing versions.
        </p>
      </div>

      {/* Search bar */}
      <form
        onSubmit={handleAnalyze}
        className="mt-8 rounded-xl border border-white/[0.1] bg-[#0A1220] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929BAD]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a headline, event, or claim to compare observed versions…"
              className="w-full rounded-lg border border-white/[0.1] bg-[#050912] pl-10 pr-4 py-3 text-sm text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitBranch className="h-4 w-4" />}
            <span>{loading ? 'Tracing…' : 'Trace Claim'}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#929BAD]">
          <span>Legend:</span>
          <span className="text-[#F2CB79]">Gold = Important changes</span>
          <span className="text-[#6DB3FF]">Blue = Contextual differences</span>
          <span className="text-[#E45D65]">Red = Contradictions</span>
          <span className="text-[#20C997]">Green = Clarifications</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.06] pt-3 text-xs text-[#929BAD]">
          <span>Examples:</span>
          {SAMPLE_DNA_QUERIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleAnalyze(undefined, s)}
              className="text-[#D9DEE7]/80 underline decoration-white/20 underline-offset-4 hover:text-[#F2CB79] cursor-pointer text-left"
            >
              {s}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div role="alert" className="mt-5 flex items-center gap-2.5 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-4 py-3 text-sm text-[#E45D65]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="mt-12 rounded-xl border border-white/[0.08] bg-[#101B2B] p-10 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#D9A441]" />
          <p className="mt-3 text-sm text-[#D9DEE7]">Retrieving observed historical publications…</p>
          <p className="mt-1 text-xs text-[#929BAD]">Comparing headlines, figures, dates, and clarifications across sources.</p>
        </div>
      )}

      {!loading && result && (
        <div className="mt-10 space-y-8">
          {/* Summary */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#929BAD] tabular-nums">
              <span>{result.observedSourceCount} observed web citations</span>
              <span aria-hidden="true">·</span>
              <span>{result.versions.length} timeline versions</span>
              {result.earliestObservedDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Earliest: {result.earliestObservedDate}</span>
                </>
              )}
              {result.latestObservedDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Latest: {result.latestObservedDate}</span>
                </>
              )}
            </div>
            <h2 className="mt-3 text-lg font-semibold text-[#D9DEE7]">{result.claimQuery}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">
              {result.overallEvolutionSummary}
            </p>
            <p className="mt-3 border-t border-white/[0.06] pt-3 text-xs text-[#929BAD]">
              {result.limitationsNote}
            </p>
          </div>

          {/* Chronological Timeline */}
          {result.versions.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-8 text-center text-sm text-[#929BAD]">
              No traceable historical versions were returned for this query. Try broadening the headline or checking key entities.
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-10 space-y-6">
              <div
                aria-hidden="true"
                className="absolute top-3 bottom-3 left-2 sm:left-3.5 w-[1px] bg-gradient-to-b from-[#D9A441]/50 via-[#268BFF]/40 to-white/10"
              />
              {result.versions.map((v) => {
                const style = getDnaChangeColor(v.changeType);
                const href = safeExternalUrl(v.sourceUrl);
                const hasDiffs =
                  v.changedNumbers.length > 0 ||
                  v.changedLocations.length > 0 ||
                  v.changedNames.length > 0 ||
                  v.changedContext;
                return (
                  <article
                    key={`${v.versionOrder}-${v.headline}`}
                    className={`relative rounded-xl border p-5 sm:p-6 ${style.bg} ${style.border}`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[22px] sm:-left-[32px] top-6 h-3 w-3 rounded-full border-2 border-[#050912]"
                      style={{
                        backgroundColor:
                          v.changeType === 'IMPORTANT_CHANGE'
                            ? '#D9A441'
                            : v.changeType === 'CONTEXTUAL_DIFFERENCE'
                              ? '#268BFF'
                              : v.changeType === 'CONTRADICTION'
                                ? '#E45D65'
                                : v.changeType === 'CLARIFICATION'
                                  ? '#20C997'
                                  : '#D9DEE7',
                      }}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono text-[#D9DEE7] tabular-nums">
                          {v.versionLabel}
                        </span>
                        <span aria-hidden="true" className="text-[#929BAD]">·</span>
                        <span className={`font-semibold ${style.color}`}>{style.label}</span>
                        <span aria-hidden="true" className="text-[#929BAD]">·</span>
                        <span className="text-[#929BAD]">
                          {v.publicationDate || 'Date not specified'}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-[#D9DEE7]">{v.sourceName}</span>
                    </div>

                    <h3 className="mt-2.5 text-base font-semibold text-[#D9DEE7]">{v.headline}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#D9DEE7]/85">{v.summary}</p>

                    {hasDiffs && (
                      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                        {v.changedNumbers.length > 0 && (
                          <div>
                            <p className="font-medium text-[#F2CB79]">Changed numbers</p>
                            <p className="mt-1 text-[#D9DEE7]/90">{v.changedNumbers.join(', ')}</p>
                          </div>
                        )}
                        {v.changedLocations.length > 0 && (
                          <div>
                            <p className="font-medium text-[#6DB3FF]">Changed locations</p>
                            <p className="mt-1 text-[#D9DEE7]/90">{v.changedLocations.join(', ')}</p>
                          </div>
                        )}
                        {v.changedNames.length > 0 && (
                          <div>
                            <p className="font-medium text-[#D9DEE7]">Changed names</p>
                            <p className="mt-1 text-[#D9DEE7]/90">{v.changedNames.join(', ')}</p>
                          </div>
                        )}
                        {v.changedContext && (
                          <div>
                            <p className="font-medium text-[#6DB3FF]">Context shift</p>
                            <p className="mt-1 text-[#D9DEE7]/90">{v.changedContext}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {href && (
                      <div className="mt-4 pt-2">
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6DB3FF] hover:underline"
                        >
                          <span>Inspect observed source</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Recent tracked queries for signed-in users */}
      {!loading && !result && recentQueries.length > 0 && (
        <div className="mt-10 rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
          <h2 className="text-sm font-semibold text-[#D9DEE7]">Your recent DNA investigations</h2>
          <div className="mt-4 divide-y divide-white/[0.06]">
            {recentQueries.map((rq) => (
              <button
                key={rq.claimQuery}
                type="button"
                onClick={() => handleAnalyze(undefined, rq.claimQuery)}
                className="flex w-full items-center justify-between gap-4 py-3 text-left text-sm text-[#D9DEE7] hover:text-[#F2CB79] cursor-pointer"
              >
                <span className="truncate">{rq.claimQuery}</span>
                <span className="text-xs text-[#929BAD] tabular-nums shrink-0">{rq.count} versions</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
