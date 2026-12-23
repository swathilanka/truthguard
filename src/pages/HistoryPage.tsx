import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { formatDate } from '../lib/format.ts';
import { VerdictBadge } from '../components/VerdictBadge.tsx';
import type { Verdict } from '../types/verification.ts';

interface HistoryRow {
  verificationCode: string;
  inputType: string;
  submittedContent: string;
  detectedLanguage: string;
  overallVerdict: Verdict;
  createdAt: string;
  fromDb: boolean;
}

export const HistoryPage: React.FC = () => {
  const { user, sessionReports, navigate, showToast } = useApp();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setRows(
        sessionReports.map((r) => ({
          verificationCode: r.verificationCode,
          inputType: r.inputType,
          submittedContent: r.submittedContent,
          detectedLanguage: r.detectedLanguage,
          overallVerdict: r.overallVerdict,
          createdAt: r.createdAt,
          fromDb: false,
        })),
      );
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(
        `/api/verifications?q=${encodeURIComponent(search)}&verdict=${encodeURIComponent(verdictFilter)}`,
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        const dbRows: HistoryRow[] = data.items.map((item: HistoryRow) => ({ ...item, fromDb: true }));
        const seen = new Set(dbRows.map((d) => d.verificationCode));
        const localOnly = sessionReports
          .filter((r) => !seen.has(r.verificationCode))
          .map((r) => ({
            verificationCode: r.verificationCode,
            inputType: r.inputType,
            submittedContent: r.submittedContent,
            detectedLanguage: r.detectedLanguage,
            overallVerdict: r.overallVerdict,
            createdAt: r.createdAt,
            fromDb: false,
          }));
        setRows([...localOnly, ...dbRows]);
      }
    } catch {
      showToast('Failed to load verification history.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, sessionReports, search, verdictFilter, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = rows.filter((r) => {
    if (verdictFilter !== 'ALL' && r.overallVerdict !== verdictFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.verificationCode.toLowerCase().includes(q) ||
      r.submittedContent.toLowerCase().includes(q)
    );
  });

  const handleDelete = async (row: HistoryRow) => {
    if (!row.fromDb) {
      setRows((prev) => prev.filter((x) => x.verificationCode !== row.verificationCode));
      return;
    }
    try {
      const res = await authFetch(`/api/verifications/${encodeURIComponent(row.verificationCode)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed');
      setRows((prev) => prev.filter((x) => x.verificationCode !== row.verificationCode));
      showToast(`Deleted ${row.verificationCode}.`, 'success');
    } catch {
      showToast('Could not delete record.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Records</p>
          <h1 className="mt-1 text-3xl font-bold text-[#D9DEE7]">Verification History</h1>
          <p className="mt-2 text-sm text-[#929BAD]">
            {user
              ? 'All reports linked to your account are stored securely and searchable below.'
              : 'Showing reports from this session. Sign in to save and sync history across devices.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/verify')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Verification</span>
        </button>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#929BAD]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by verification ID or claim text…"
            className="w-full rounded-lg border border-white/[0.1] bg-[#0A1220] pl-10 pr-4 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-white/[0.08] bg-[#0A1220] p-1">
          {['ALL', 'VERIFIED_TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdictFilter(v)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                verdictFilter === v ? 'bg-[#101B2B] text-[#F2CB79]' : 'text-[#929BAD] hover:text-[#D9DEE7]'
              }`}
            >
              {v === 'ALL' ? 'All' : v.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#101B2B] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-white/[0.07] bg-[#0A1220] text-xs font-medium text-[#929BAD]">
              <tr>
                <th className="px-5 py-3.5">Verification ID</th>
                <th className="px-5 py-3.5">Claim</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Result</th>
                <th className="px-5 py-3.5 text-right">View Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-xs text-[#929BAD]">
                    Loading verification history…
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center">
                    <p className="text-sm text-[#D9DEE7]">No verification reports yet</p>
                    <p className="mt-1 text-xs text-[#929BAD]">
                      {user
                        ? 'Run a verification to create your first saved record.'
                        : 'Run a verification now or sign in to view your saved reports.'}
                    </p>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="mt-4 rounded-md border border-[#D9A441]/40 px-4 py-2 text-xs font-medium text-[#F2CB79] hover:bg-[#D9A441]/10 cursor-pointer"
                      >
                        Login to Sync History
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.verificationCode} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-4 font-mono text-xs text-[#F2CB79] tabular-nums whitespace-nowrap">
                      {row.verificationCode}
                    </td>
                    <td className="px-5 py-4 max-w-md">
                      <p className="truncate text-sm text-[#D9DEE7]">{row.submittedContent}</p>
                      <p className="text-[11px] text-[#929BAD]">
                        {row.inputType.toUpperCase()} · {row.detectedLanguage}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#929BAD] tabular-nums whitespace-nowrap">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <VerdictBadge verdict={row.overallVerdict} size="sm" />
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/results/${row.verificationCode}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-3 py-1.5 text-xs text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] text-[#929BAD] hover:border-[#E45D65]/40 hover:text-[#E45D65] cursor-pointer"
                          aria-label={`Delete ${row.verificationCode}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
