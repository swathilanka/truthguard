import React from 'react';
import { ShieldCheck, Info } from 'lucide-react';
import { VerificationWorkbench, type WorkbenchTab } from '../components/VerificationWorkbench.tsx';

interface VerifyPageProps {
  mode: WorkbenchTab;
}

const MODE_META: Record<WorkbenchTab, { title: string; subtitle: string; note: string }> = {
  text: {
    title: 'Verify News & Claims',
    subtitle: 'Submit articles, forwarded messages, headlines, or public URLs for claim-by-claim evidence retrieval.',
    note: 'Each distinct factual claim is separated from opinions and checked against live web sources.',
  },
  image: {
    title: 'Image Context Verification',
    subtitle: 'Upload a screenshot, news photo, or viral graphic to examine visible text, claims, and available context.',
    note: 'Supported formats: JPG, JPEG, PNG, WEBP up to 10 MB. Add an accompanying caption for deeper corroboration.',
  },
  video: {
    title: 'Video Claim Verification',
    subtitle: 'Inspect uploaded clips to identify observable statements, scenes, overlays, and related evidence.',
    note: 'Supported formats: MP4, WEBM, MOV up to 20 MB. Claims extracted from the clip are researched against public sources.',
  },
  audio: {
    title: 'Audio & Voice Note Verification',
    subtitle: 'Upload voice notes or broadcast clips to transcribe spoken claims across 10 languages and verify facts against public sources.',
    note: 'Supported formats: MP3, WAV, M4A, AAC, OGG, FLAC, WEBM up to 20 MB. You can preview the transcript, cancel, or retry uploads anytime.',
  },
  telugu: {
    title: 'Telugu Verification Workspace',
    subtitle: 'Verify news written in Telugu script, transliterated Tanglish, or mixed Telugu-English messages.',
    note: 'Proper nouns, dates, numbers, and locations are preserved accurately when retrieving regional and English evidence.',
  },
};

export const VerifyPage: React.FC<VerifyPageProps> = ({ mode }) => {
  const meta = MODE_META[mode];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Verification Workspace</p>
        <h1 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-4xl">{meta.title}</h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#929BAD] leading-relaxed">{meta.subtitle}</p>
      </div>

      <VerificationWorkbench initialTab={mode} key={mode} />

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#D9DEE7]">
            <Info className="h-4 w-4 text-[#268BFF]" />
            <span>Submission guidance</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">{meta.note}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#D9DEE7]">
            <ShieldCheck className="h-4 w-4 text-[#D9A441]" />
            <span>Evidence standard</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
            Sources are returned directly from live search grounding. Absence of evidence results in Unverified, never a guessed falsehood.
          </p>
        </div>
      </div>
    </div>
  );
};
