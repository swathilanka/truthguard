import type { DnaChangeType, EvidenceStrength, Verdict, VerificationReport } from '../types/verification.ts';

export function getVerdictStyle(verdict: Verdict): {
  text: string;
  bg: string;
  border: string;
  accentHex: string;
} {
  switch (verdict) {
    case 'VERIFIED_TRUE':
      return {
        text: 'text-[#20C997]',
        bg: 'bg-[#20C997]/10',
        border: 'border-[#20C997]/30',
        accentHex: '#20C997',
      };
    case 'FALSE':
      return {
        text: 'text-[#E45D65]',
        bg: 'bg-[#E45D65]/10',
        border: 'border-[#E45D65]/30',
        accentHex: '#E45D65',
      };
    case 'MISLEADING':
      return {
        text: 'text-[#E9A83B]',
        bg: 'bg-[#E9A83B]/10',
        border: 'border-[#E9A83B]/30',
        accentHex: '#E9A83B',
      };
    case 'UNVERIFIED':
    default:
      return {
        text: 'text-[#929BAD]',
        bg: 'bg-[#929BAD]/10',
        border: 'border-[#929BAD]/30',
        accentHex: '#929BAD',
      };
  }
}

export function getStrengthBars(strength: EvidenceStrength): number {
  switch (strength) {
    case 'STRONG':
      return 4;
    case 'MODERATE':
      return 3;
    case 'LIMITED':
      return 2;
    case 'INSUFFICIENT':
    default:
      return 1;
  }
}

export function getDnaChangeColor(changeType: DnaChangeType): {
  label: string;
  color: string;
  bg: string;
  border: string;
} {
  switch (changeType) {
    case 'IMPORTANT_CHANGE':
      return {
        label: 'Important change',
        color: 'text-[#F2CB79]',
        bg: 'bg-[#D9A441]/10',
        border: 'border-[#D9A441]/35',
      };
    case 'CONTEXTUAL_DIFFERENCE':
      return {
        label: 'Contextual difference',
        color: 'text-[#6DB3FF]',
        bg: 'bg-[#268BFF]/10',
        border: 'border-[#268BFF]/35',
      };
    case 'CONTRADICTION':
      return {
        label: 'Contradiction',
        color: 'text-[#E45D65]',
        bg: 'bg-[#E45D65]/10',
        border: 'border-[#E45D65]/35',
      };
    case 'CLARIFICATION':
      return {
        label: 'Clarification',
        color: 'text-[#20C997]',
        bg: 'bg-[#20C997]/10',
        border: 'border-[#20C997]/35',
      };
    case 'ORIGINAL':
    default:
      return {
        label: 'Original observed report',
        color: 'text-[#D9DEE7]',
        bg: 'bg-white/[0.06]',
        border: 'border-white/[0.14]',
      };
  }
}

export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Date not specified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function reportToMarkdown(report: VerificationReport): string {
  const lines: string[] = [
    `# TRUTHGUARD Verification Report`,
    ``,
    `- Verification ID: ${report.verificationCode}`,
    `- Date: ${formatDateTime(report.createdAt)}`,
    `- Detected Language: ${report.detectedLanguage}`,
    `- Input Type: ${report.inputType.toUpperCase()}`,
    `- Overall Verdict: ${report.overallVerdict.replace('_', ' ')}`,
    `- Evidence Strength: ${report.evidenceStrength}`,
    ``,
    `## Submitted Content`,
    report.submittedContent,
    ``,
    `## Verdict Summary`,
    report.verdictSummary,
    ``,
    `## Why This Verdict Was Assigned`,
    report.verdictRationale,
    ``,
    `## What Is Confirmed`,
    ...(report.whatConfirmed.length ? report.whatConfirmed.map((x) => `- ${x}`) : ['- None confirmed by retrieved evidence.']),
    ``,
    `## What Is Disputed`,
    ...(report.whatDisputed.length ? report.whatDisputed.map((x) => `- ${x}`) : ['- None explicitly disputed in retrieved sources.']),
    ``,
    `## What Remains Unknown`,
    ...(report.whatUnknown.length ? report.whatUnknown.map((x) => `- ${x}`) : ['- No material uncertainties recorded.']),
    ``,
    `## Claim-by-Claim Analysis`,
    ...report.claims.flatMap((c, i) => [
      `### ${i + 1}. ${c.claimText}`,
      `- Type: ${c.statementType} · Verdict: ${c.verdict.replace('_', ' ')}`,
      `- Explanation: ${c.explanation}`,
      ``,
    ]),
    `## Evidence Sources`,
    ...(report.sources.length
      ? report.sources.map(
          (s, i) =>
            `${i + 1}. **${s.sourceName}** — ${s.headline}${s.publicationDate ? ` (${s.publicationDate})` : ''}\n   ${s.url}\n   Relationship: ${s.relationship} · ${s.evidenceSummary}`,
        )
      : ['No verified web sources were returned.']),
    ``,
    `---`,
    `Generated by TRUTHGUARD — Think. Verify. Be Sure.`,
  ];
  return lines.join('\n');
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
