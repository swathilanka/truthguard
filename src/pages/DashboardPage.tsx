import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Eye, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { formatDate } from '../lib/format.ts';
import { VerdictBadge } from '../components/VerdictBadge.tsx';
import type { DashboardStats, Verdict } from '../types/verification.ts';

interface HistoryItem {
  id: number;
  verificationCode: string;
  inputType: string;
  submittedContent: string;
  detectedLanguage: string;
  overallVerdict: Verdict;
  evidenceStrength: string;
  createdAt: string;
}

export const DashboardPage: React.FC = () => {
  const { user, authLoading, navigate, showToast } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [statsRes, listRes] = await Promise.all([
        authFetch('/api/dashboard/stats'),
        authFetch(
          `/api/verifications?q=${encodeURIComponent(search)}&verdict=${encodeURIComponent(verdictFilter)}`,
        ),
      ]);
      if (statsRes.ok) {
        const sData = await statsRes.json();
        setStats(sData.stats);
      }
      if (listRes.ok) {
        const lData = await listRes.json();
        setItems(lData.items ?? []);
      }
    } catch {
      showToast('Unable to load dashboard records right now.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, search, verdictFilter, showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    loadData();
  }, [authLoading, user, loadData]);

  const handleDelete = async (code: string) => {
    setDeletingCode(code);
    try {
      const res = await authFetch(`/api/verifications/${encodeURIComponent(code)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setItems((prev) => prev.filter((item) => item.verificationCode !== code));
      showToast(`Removed ${code} from your history.`, 'success');
      // Refresh stats after delete
      const statsRes = await authFetch('/api/dashboard/stats');
      if (statsRes.ok) {
        const sData = await statsRes.json();
        setStats(sData.stats);
      }
    } catch {
      showToast('Could not delete verification record.', 'error');
    } finally {
      setDeletingCode(null);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-24 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#D9A441]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-[#D9DEE7]">Sign in to access your dashboard</h1>
        <p className="mt-3 text-sm text-[#929BAD]">
          Your private verification analytics, saved reports, and evidence history are securely linked to your account.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="rounded-lg bg-[#D9A441] px-6 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="rounded-lg border border-white/[0.14] px-6 py-2.5 text-sm text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const verdictChartData = [
    { name: 'Verified True', count: stats?.verifiedTrue ?? 0, color: '#20C997' },
    { name: 'False', count: stats?.falseCount ?? 0, color: '#E45D65' },
    { name: 'Misleading', count: stats?.misleading ?? 0, color: '#E9A83B' },
    { name: 'Unverified', count: stats?.unverified ?? 0, color: '#929BAD' },
  ];

  const kpis = [
    { label: 'Total Verifications', value: stats?.total ?? 0, accent: 'text-[#F2CB79]' },
    { label: 'Verified True', value: stats?.verifiedTrue ?? 0, accent: 'text-[#20C997]' },
    { label: 'False Claims', value: stats?.falseCount ?? 0, accent: 'text-[#E45D65]' },
    { label: 'Misleading Claims', value: stats?.misleading ?? 0, accent: 'text-[#E9A83B]' },
    { label: 'Unverified Claims', value: stats?.unverified ?? 0, accent: 'text-[#929BAD]' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Intelligence Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold text-[#D9DEE7]">
            Welcome back{user.displayName ? `, ${user.displayName}` : ''}
          </h1>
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

      {/* KPI Strip */}
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-5">
            <p className="text-xs text-[#929BAD]">{k.label}</p>
            <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${k.accent}`}>
              {loading && !stats ? '—' : k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
          <h2 className="text-sm font-semibold text-[#D9DEE7]">Verdict Distribution</h2>
          <p className="mt-0.5 text-xs text-[#929BAD]">Saved verifications categorized by evidence outcome</p>
          <div className="mt-5 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={verdictChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#929BAD', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#929BAD', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0A1220',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 8,
                    color: '#D9DEE7',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {verdictChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
          <h2 className="text-sm font-semibold text-[#D9DEE7]">Recent Activity</h2>
          <p className="mt-0.5 text-xs text-[#929BAD]">Daily verification volume over your last 14 active days</p>
          <div className="mt-5 h-56 w-full">
            {stats?.recentActivity && stats.recentActivity.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.recentActivity} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#929BAD', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#929BAD', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(38,139,255,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0A1220',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 8,
                      color: '#D9DEE7',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" fill="#268BFF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#929BAD]">
                Run your first verification to populate activity trends.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Verification History Table */}
      <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#101B2B] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-[#D9DEE7]">Recent Verification History</h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#929BAD]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID or claim…"
                className="w-full sm:w-56 rounded-md border border-white/[0.1] bg-[#050912] pl-8 pr-3 py-1.5 text-xs text-[#D9DEE7] placeholder-[#929BAD]/70 focus:border-[#D9A441]/60 focus:outline-none"
              />
            </div>
            <select
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
              aria-label="Filter by verdict"
              className="rounded-md border border-white/[0.1] bg-[#050912] px-3 py-1.5 text-xs text-[#D9DEE7] focus:border-[#D9A441]/60 focus:outline-none"
            >
              <option value="ALL">All verdicts</option>
              <option value="VERIFIED_TRUE">Verified True</option>
              <option value="FALSE">False</option>
              <option value="MISLEADING">Misleading</option>
              <option value="UNVERIFIED">Unverified</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-white/[0.07] bg-[#0A1220] text-xs font-medium text-[#929BAD]">
              <tr>
                <th className="px-5 py-3">Verification ID</th>
                <th className="px-5 py-3">Claim</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Result</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#929BAD]">
                    Loading saved records…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <p className="text-sm text-[#D9DEE7]">No verification records found</p>
                    <p className="mt-1 text-xs text-[#929BAD]">
                      {search || verdictFilter !== 'ALL'
                        ? 'Try clearing your search or verdict filter.'
                        : 'Submit a news claim, URL, or media file to save your first report.'}
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.verificationCode} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#F2CB79] tabular-nums whitespace-nowrap">
                      {row.verificationCode}
                    </td>
                    <td className="px-5 py-3.5 max-w-sm">
                      <p className="truncate text-sm text-[#D9DEE7]">{row.submittedContent}</p>
                      <p className="text-[11px] text-[#929BAD]">
                        {row.inputType.toUpperCase()} · {row.detectedLanguage}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#929BAD] tabular-nums whitespace-nowrap">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <VerdictBadge verdict={row.overallVerdict} size="sm" />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/results/${row.verificationCode}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs text-[#D9DEE7] hover:border-[#D9A441]/50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Report
                        </button>
                        <button
                          type="button"
                          disabled={deletingCode === row.verificationCode}
                          onClick={() => handleDelete(row.verificationCode)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] text-[#929BAD] hover:border-[#E45D65]/40 hover:text-[#E45D65] disabled:opacity-50 cursor-pointer"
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
