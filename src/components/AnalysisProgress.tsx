import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

const PIPELINE_STEPS = [
  { label: 'Format & language detection', detail: 'Identifying script, media structure, and input boundaries' },
  { label: 'Claim extraction', detail: 'Separating factual assertions from opinions and predictions' },
  { label: 'Live evidence retrieval', detail: 'Searching official records, fact-checkers, and news publishers' },
  { label: 'Source & provenance analysis', detail: 'Distinguishing independent reporting from repeated sources' },
  { label: 'Verdict & explanation synthesis', detail: 'Assembling traceable citations and uncertainty indicators' },
];

interface AnalysisProgressProps {
  inputType: string;
}

export const AnalysisProgress: React.FC<AnalysisProgressProps> = ({ inputType }) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setActiveIndex(1), 1600),
      setTimeout(() => setActiveIndex(2), 3600),
      setTimeout(() => setActiveIndex(3), 7500),
      setTimeout(() => setActiveIndex(4), 12000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-[#D9A441]/30 bg-[#0A1220] p-6 sm:p-8"
      aria-live="polite"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.07] pb-5">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Evidence-First Pipeline Active</p>
          <h3 className="mt-1 text-lg font-semibold text-[#D9DEE7]">
            Investigating {inputType.toUpperCase()} submission…
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#929BAD]">
          <Loader2 className="h-4 w-4 animate-spin text-[#D9A441]" />
          <span>Please keep this window open</span>
        </div>
      </div>

      <ol className="mt-6 space-y-4">
        {PIPELINE_STEPS.map((step, idx) => {
          const isDone = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          return (
            <li key={step.label} className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors ${
                  isDone
                    ? 'border-[#20C997]/50 bg-[#20C997]/15 text-[#20C997]'
                    : isCurrent
                      ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F2CB79]'
                      : 'border-white/[0.12] bg-white/[0.03] text-[#929BAD]'
                }`}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" />
                ) : isCurrent ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  idx + 1
                )}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-sm font-medium ${
                    isDone ? 'text-[#20C997]' : isCurrent ? 'text-[#D9DEE7]' : 'text-[#929BAD]'
                  }`}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 text-xs text-[#929BAD]">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </motion.div>
  );
};
