import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  FileSearch,
  GitBranch,
  Globe2,
  Image as ImageIcon,
  Layers,
  Mic,
  Network,
  Scale,
  SearchCheck,
  Info,
  ShieldCheck,
  Video,
  CheckCircle2,
  BookOpenCheck,
  Clock,
  Eye,
  Link2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { VerificationWorkbench } from '../components/VerificationWorkbench.tsx';

export const HomePage: React.FC = () => {
  const { copy, navigate } = useApp();
  const workbenchRef = useRef<HTMLDivElement>(null);

  const scrollToWorkbench = () => {
    workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const featureCards = [
    {
      title: 'News Verification',
      description: 'Investigate news articles, claims and suspicious headlines.',
      icon: FileSearch,
      path: '/verify',
      accent: 'text-[#D9A441]',
    },
    {
      title: 'Image Check',
      description: 'Examine image context and investigate potentially misleading media.',
      icon: ImageIcon,
      path: '/verify/image',
      accent: 'text-[#268BFF]',
    },
    {
      title: 'Video Check',
      description: 'Extract video content and investigate claims using available evidence.',
      icon: Video,
      path: '/verify/video',
      accent: 'text-[#D9A441]',
    },
    {
      title: 'Audio Check',
      description: 'Transcribe spoken content and investigate factual statements.',
      icon: Mic,
      path: '/verify/audio',
      accent: 'text-[#268BFF]',
    },
    {
      title: 'News DNA Tracker',
      description: 'Compare different versions of news claims across time and sources.',
      icon: GitBranch,
      path: '/news-dna',
      accent: 'text-[#D9A441]',
    },
    {
      title: 'Evidence Network',
      description: 'Explore relationships between claims, sources and supporting evidence.',
      icon: Network,
      path: '/evidence-network',
      accent: 'text-[#268BFF]',
    },
  ];

  const pillars = [
    {
      title: 'Evidence-based verification',
      body: 'Every outcome begins with live retrieval from official announcements, public records, fact-checkers, and established newsrooms.',
      icon: SearchCheck,
    },
    {
      title: 'Multilingual intelligence',
      body: 'Dedicated workflows for English, Hindi, Telugu script, transliterated Telugu, and mixed-language messages without altering facts.',
      icon: Globe2,
    },
    {
      title: 'Multimodal analysis',
      body: 'Inspect written articles, uploaded photographs, video clips, and recorded voice messages inside one coherent investigation report.',
      icon: Layers,
    },
    {
      title: 'Source transparency',
      body: 'Clickable source URLs, publication dates when available, and clear distinctions between primary records and repeated coverage.',
      icon: Link2,
    },
    {
      title: 'Historical context',
      body: 'Trace how numbers, headlines, locations, and framing shifted across observed versions of a developing story.',
      icon: Clock,
    },
    {
      title: 'Explainable assessments',
      body: 'Explicit reasoning separating what is confirmed, what is disputed, what remains unknown, and when evidence is insufficient.',
      icon: Scale,
    },
  ];

  const workflow = [
    { step: '01', title: 'Submit Content', desc: 'Paste text, URL, or upload image, video, or audio.', icon: FileSearch },
    { step: '02', title: 'Extract Claims', desc: 'Isolate discrete factual claims from opinions and rhetoric.', icon: Layers },
    { step: '03', title: 'Retrieve Evidence', desc: 'Search official records, fact-checks, and news sources.', icon: Globe2 },
    { step: '04', title: 'Analyse Sources', desc: 'Weigh provenance and check independent corroboration.', icon: BookOpenCheck },
    { step: '05', title: 'Generate Verification Report', desc: 'Produce a structured verdict with citations and gaps.', icon: ShieldCheck },
  ];

  const trustItems = [
    { label: 'Relevant evidence', icon: CheckCircle2 },
    { label: 'Source links', icon: Link2 },
    { label: 'Publication dates', icon: Calendar },
    { label: 'Clear explanation', icon: Eye },
    { label: 'Uncertainty indicators', icon: AlertTriangle },
  ];

  return (
    <div className="w-full">
      {/* Cinematic Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.06] bg-[#050912]">
        {/* Supplied hero artwork subtly integrated behind contrast scrim */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src="/assets/aistudio/TruthGuard__Think__Verify__Be_Sure_626f5855.png"
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-28 mix-blend-lighten scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050912]/80 via-[#050912]/72 to-[#050912]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(38,139,255,0.14),transparent_60%)]" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 sm:pb-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-3xl text-center"
          >
            <h1 className="text-balance text-4xl font-bold tracking-tight text-[#D9DEE7] sm:text-5xl lg:text-6xl leading-[1.08]">
              {copy.heroTagline.includes('Be Sure.') ? (
                <>
                  Think. Verify.{' '}
                  <span className="text-[#F2CB79]">Be Sure.</span>
                </>
              ) : (
                copy.heroTagline
              )}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#929BAD] sm:text-lg">
              {copy.heroDesc}
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={scrollToWorkbench}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{copy.heroPrimaryCta}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-white/[0.14] bg-[#0A1220]/70 px-6 py-3 text-sm font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 hover:text-[#F2CB79] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{copy.heroSecondaryCta}</span>
              </button>
            </div>
          </motion.div>

          {/* Main 5-tab Verification Interface */}
          <motion.div
            ref={workbenchRef}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-12 max-w-4xl"
          >
            <VerificationWorkbench />
          </motion.div>

          {/* Quiet capability strip */}
          <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#929BAD]">
            <span>Evidence-Grounded Verification</span>
            <span aria-hidden="true">·</span>
            <span>English, తెలుగు &amp; हिन्दी</span>
            <span aria-hidden="true">·</span>
            <span>Multimodal Analysis</span>
            <span aria-hidden="true">·</span>
            <span>Transparent Source Provenance</span>
          </div>
        </div>
      </section>

      {/* Six Feature Cards */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Verification Modules</p>
            <h2 className="mt-2 text-2xl font-bold text-[#D9DEE7] sm:text-3xl">
              Investigate every format with verifiable rigor
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D9A441] hover:text-[#F2CB79] transition-colors cursor-pointer self-start md:self-auto"
          >
            <span>Open full workspace</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => navigate(card.path)}
                className="group flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101B2B] p-6 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D9A441]/45 cursor-pointer"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A1220]">
                    <Icon className={`h-5 w-5 ${card.accent}`} />
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-[#D9DEE7] group-hover:text-[#F2CB79] transition-colors">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">
                    {card.description}
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#D9DEE7]/80 group-hover:text-[#F2CB79] transition-colors">
                  <span>Open module</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Why TRUTHGUARD */}
      <section className="border-y border-white/[0.06] bg-[#0A1220]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Why TRUTHGUARD</p>
            <h2 className="mt-2 text-2xl font-bold text-[#D9DEE7] sm:text-3xl text-balance">
              Built for researchers, journalists, and informed citizens
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="border-t border-white/[0.08] pt-6">
                  <Icon className="h-5 w-5 text-[#D9A441]" />
                  <h3 className="mt-4 text-base font-semibold text-[#D9DEE7]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works — 5-step horizontal workflow */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-medium tracking-wider text-[#F2CB79]">How It Works</p>
          <h2 className="mt-2 text-2xl font-bold text-[#D9DEE7] sm:text-3xl">
            An evidence-first investigation workflow
          </h2>
        </div>

        <div className="relative mt-14 grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Horizontal connecting line on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute top-6 left-[10%] right-[10%] h-[1px] bg-gradient-to-r from-transparent via-[#D9A441]/35 to-transparent"
          />
          {workflow.map((w) => {
            const Icon = w.icon;
            return (
              <div key={w.step} className="relative flex flex-col items-start lg:items-center lg:text-center">
                <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-[#D9A441]/40 bg-[#0A1220]">
                  <Icon className="h-5 w-5 text-[#F2CB79]" />
                </div>
                <p className="mt-4 font-mono text-xs text-[#929BAD] tabular-nums">{w.step}</p>
                <h3 className="mt-1 text-sm font-semibold text-[#D9DEE7]">{w.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#929BAD]">{w.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trust & Transparency Section */}
      <section className="border-t border-white/[0.06] bg-[#0A1220]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Trust &amp; Transparency</p>
              <h2 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-4xl text-balance">
                {copy.trustHeadline}
              </h2>
              <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-[#929BAD]">
                {copy.trustSub}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/verify')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-5 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] transition-colors cursor-pointer"
                >
                  <span>Verify a Claim</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/about')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] px-5 py-2.5 text-sm font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 transition-colors cursor-pointer"
                >
                  <span>Our Principles</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
                <p className="text-xs font-semibold text-[#D9DEE7]">Every report includes</p>
                <ul className="mt-5 divide-y divide-white/[0.06]">
                  {trustItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.label} className="flex items-center gap-3 py-3 text-sm text-[#D9DEE7]">
                        <Icon className="h-4 w-4 shrink-0 text-[#D9A441]" />
                        <span>{item.label}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-4 flex items-start gap-2 text-xs text-[#929BAD]">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#268BFF]" />
                  <span>When credible evidence is missing or conflicting, TRUTHGUARD reports Unverified instead of forcing a conclusion.</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
