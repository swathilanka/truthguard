import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { Verdict } from '../types/verification.ts';
import { getVerdictStyle } from '../lib/format.ts';
import { useApp } from '../context/AppContext.tsx';

interface VerdictBadgeProps {
  verdict: Verdict;
  size?: 'sm' | 'md' | 'lg';
}

export const VerdictBadge: React.FC<VerdictBadgeProps> = ({ verdict, size = 'md' }) => {
  const { copy } = useApp();
  const style = getVerdictStyle(verdict);
  const label = copy.verdicts[verdict] || verdict.replace('_', ' ');

  const Icon =
    verdict === 'VERIFIED_TRUE'
      ? CheckCircle2
      : verdict === 'FALSE'
        ? XCircle
        : verdict === 'MISLEADING'
          ? AlertTriangle
          : HelpCircle;

  if (size === 'lg') {
    return (
      <div className={`inline-flex items-center gap-2.5 rounded-lg border px-4 py-2 ${style.bg} ${style.border} ${style.text}`}>
        <Icon className="h-5 w-5 shrink-0" />
        <span className="text-base font-bold tracking-wide uppercase">{label}</span>
      </div>
    );
  }

  if (size === 'sm') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${style.text}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${style.bg} ${style.border} ${style.text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
