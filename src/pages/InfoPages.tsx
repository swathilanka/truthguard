import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ExternalLink, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const AboutPage: React.FC = () => {
  const { navigate } = useApp();
  const principles = [
    'Never fabricate evidence, quotations, or supporting claims.',
    'Never invent source URLs or unverified publication dates.',
    'Never claim a source supports something it does not explicitly state.',
    'Distinguish source credibility from actual evidence strength.',
    'Explicitly surface contradictory information from reliable reporting.',
    'Clearly communicate uncertainty and choose Unverified when proof is weak.',
    'Separate opinions, predictions, and satire from factual assertions.',
    'Flag high-impact ambiguous claims for human editorial review.',
    'Preserve source provenance so copied articles do not inflate confidence.',
    'Maintain original names, dates, numbers, and locations across translations.',
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
      <div>
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">About TRUTHGUARD</p>
        <h1 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-5xl text-balance">
          Evidence-first intelligence built for public trust
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-[#929BAD]">
          TRUTHGUARD is a news verification and misinformation intelligence platform engineered to replace guesswork with transparent evidence. Instead of asking a language model for an ungrounded opinion, TRUTHGUARD decomposes submissions into discrete factual claims, retrieves live public records and credible reporting, compares corroboration and provenance, and explains every uncertainty clearly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 border-y border-white/[0.08] py-10">
        <div>
          <h2 className="text-base font-semibold text-[#F2CB79]">Our Mission</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">
            Equip readers, newsrooms, and researchers with fast, auditable verification workflows across global and regional languages.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-[#F2CB79]">Multilingual Reach</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">
            First-class support for Telugu script, Telugu-English code-mixed messages, Hindi, and English so vital checks work where misinformation spreads fastest.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-[#F2CB79]">Provenance Rigor</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">
            Syndicated reprints and derivative summaries are mapped separately so repeated reporting is never mistaken for independent confirmation.
          </p>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-[#D9DEE7]">Ten AI Verification Principles</h2>
        <ol className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {principles.map((p, idx) => (
            <li key={p} className="flex items-start gap-3 rounded-lg border border-white/[0.08] bg-[#101B2B] p-4">
              <span className="font-mono text-xs text-[#F2CB79] tabular-nums mt-0.5">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="text-sm leading-relaxed text-[#D9DEE7]">{p}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-xl border border-[#D9A441]/30 bg-[#101B2B] p-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#D9DEE7]">Think. Verify. Be Sure.</h2>
          <p className="mt-1 text-sm text-[#929BAD]">Submit a headline, article URL, image, video, or audio note.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/verify')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <span>Start Verifying</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const HowItWorksPage: React.FC = () => {
  const { navigate } = useApp();
  const stages = [
    { n: '01', t: 'Input & Format Detection', d: 'Accepts pasted claims, public URLs, images, videos, audio clips, and Telugu/mixed-script messages with strict type and size validation.' },
    { n: '02', t: 'Language Identification', d: 'Detects English, Telugu, Hindi, or code-mixed text while preserving proper nouns, dates, numbers, and locations.' },
    { n: '03', t: 'Transcription & Media Inspection', d: 'Transcribes uploaded audio clips via speech recognition and extracts observable statements, captions, or visual claims from media.' },
    { n: '04', t: 'Claim Extraction', d: 'Splits multi-sentence articles into individual factual claims while separating opinions, predictions, satire, and rhetoric.' },
    { n: '05', t: 'Live Evidence Retrieval', d: 'Queries official government portals, fact-checking organizations, credible news publishers, public records, and research publications via live web grounding.' },
    { n: '06', t: 'Source & Provenance Analysis', d: 'Classifies primary sources versus secondary reprints so copied coverage is not counted as independent confirmation.' },
    { n: '07', t: 'Evidence Comparison', d: 'Maps supporting and contradicting details against each extracted claim alongside observed publication dates.' },
    { n: '08', t: 'Verdict Assignment', d: 'Assigns Verified True, False, Misleading, or Unverified without ever using absence of evidence to declare a claim false.' },
    { n: '09', t: 'Explanation Generation', d: 'Builds structured prose in your selected explanation language detailing what is confirmed, disputed, unknown, and why.' },
    { n: '10', t: 'Traceable Report & Graph', d: 'Exports PDF/Markdown/JSON reports, populates the interactive Evidence Network, and saves records to your PostgreSQL account history.' },
  ];

  const categories = [
    { label: 'Verified True', color: 'text-[#20C997]', desc: 'Reliable available evidence directly supports the factual claim as stated.' },
    { label: 'False', color: 'text-[#E45D65]', desc: 'Reliable primary or corroborated evidence directly contradicts the claim.' },
    { label: 'Misleading', color: 'text-[#E9A83B]', desc: 'Contains genuine elements but materially distorts timing, context, scale, or meaning.' },
    { label: 'Unverified', color: 'text-[#929BAD]', desc: 'Evidence is insufficient, inaccessible, conflicting, or too weak for a responsible conclusion.' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
      <div className="max-w-3xl">
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Methodology</p>
        <h1 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-5xl">
          How the verification pipeline works
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#929BAD]">
          Every submission moves through a transparent, ten-stage evidence-first pipeline designed to prioritize accuracy and provenance over speed alone.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {stages.map((s) => (
          <div key={s.n} className="rounded-xl border border-white/[0.08] bg-[#101B2B] p-6">
            <p className="font-mono text-xs text-[#F2CB79] tabular-nums">Stage {s.n}</p>
            <h2 className="mt-1.5 text-base font-semibold text-[#D9DEE7]">{s.t}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#929BAD]">{s.d}</p>
          </div>
        ))}
      </div>

      <div className="border-t border-white/[0.08] pt-12">
        <h2 className="text-2xl font-bold text-[#D9DEE7]">Verification Categories</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => (
            <div key={c.label} className="rounded-xl border border-white/[0.08] bg-[#0A1220] p-5">
              <p className={`text-sm font-bold ${c.color}`}>{c.label}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-center pt-4">
        <button
          type="button"
          onClick={() => navigate('/verify')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441] px-6 py-3 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] cursor-pointer"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Try the Pipeline Now</span>
        </button>
      </div>
    </div>
  );
};

export const ResourcesPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const directories = [
    { name: 'Press Information Bureau (PIB) Fact Check', url: 'https://factcheck.pib.gov.in/', desc: 'Official Government of India verification unit for central schemes and notifications.' },
    { name: 'Reuters Fact Check', url: 'https://www.reuters.com/fact-check/', desc: 'Global newsroom fact-checking desk investigating viral photos, videos, and claims.' },
    { name: 'AP Fact Check', url: 'https://apnews.com/hub/ap-fact-check', desc: 'Independent reporting examining public statements and viral misinformation.' },
    { name: 'Alt News', url: 'https://www.altnews.in/', desc: 'IFCN-aligned fact-checking organization covering regional and national Indian media.' },
  ];

  const faqs = [
    {
      q: 'Why does TRUTHGUARD avoid showing a percentage chance that a claim is true?',
      a: 'Single-number percentages imply false mathematical precision when real-world news often has incomplete records. Instead, TRUTHGUARD shows one of four transparent verdict categories paired with an evidence-strength indicator reflecting source quality and corroboration.',
    },
    {
      q: 'Does "Unverified" mean a claim is false?',
      a: 'No. Absence of evidence does not prove falsity. Unverified means publicly available, credible sources returned insufficient or conflicting data to support a responsible conclusion.',
    },
    {
      q: 'Can I paste Telugu-English mixed WhatsApp forwards?',
      a: 'Yes. Select the Telugu tab to paste Telugu script, transliterated Tanglish, or mixed Telugu-English messages. Proper nouns, dates, numbers, and locations remain preserved during verification.',
    },
    {
      q: 'How does the Evidence Network handle copied articles?',
      a: 'When multiple outlets simply repeat or rewrite the same original statement, TRUTHGUARD flags them as derived sources so repeated headlines are not mistaken for independent confirmation.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
      <div>
        <p className="text-xs font-medium tracking-wider text-[#F2CB79]">Resources</p>
        <h1 className="mt-2 text-3xl font-bold text-[#D9DEE7] sm:text-5xl">
          Verification literacy &amp; reference directory
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#929BAD]">
          Trusted external fact-checking desks, regional verification guidance, frequently asked questions, and platform policies.
        </p>
      </div>

      {/* Reference Directory */}
      <section>
        <h2 className="text-xl font-bold text-[#D9DEE7]">Established Fact-Checking References</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {directories.map((d) => (
            <a
              key={d.name}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-xl border border-white/[0.08] bg-[#101B2B] p-5 hover:border-[#D9A441]/45 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#D9DEE7] group-hover:text-[#F2CB79]">
                  {d.name}
                </h3>
                <ExternalLink className="h-3.5 w-3.5 text-[#929BAD] shrink-0" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">{d.desc}</p>
            </a>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section>
        <h2 className="text-xl font-bold text-[#D9DEE7]">Frequently Asked Questions</h2>
        <div className="mt-5 divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#101B2B]">
          {faqs.map((faq, idx) => (
            <div key={faq.q} className="px-6 py-4">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="flex w-full items-center justify-between gap-4 text-left text-sm font-medium text-[#D9DEE7] cursor-pointer"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#D9A441] shrink-0 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-sm leading-relaxed text-[#929BAD]">{faq.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Legal & Policies */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2 border-t border-white/[0.08] pt-10">
        <div id="privacy" className="scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#D9DEE7]">Privacy Policy</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
            Signed-in users retain ownership of saved verification history and may export or delete all records at any time from Settings. TRUTHGUARD never accesses private messaging apps or scrapes restricted accounts.
          </p>
        </div>
        <div id="terms" className="scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#D9DEE7]">Terms of Service</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
            Use TRUTHGUARD responsibly for research, journalism, and verification. Automated abuse, deceptive submissions, or attempting to bypass rate limits are prohibited.
          </p>
        </div>
        <div id="disclaimer" className="scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#D9DEE7]">Editorial Disclaimer</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
            Assessments reflect publicly indexed information retrieved at verification time. Developing stories can change as new primary records emerge; always consult linked source URLs and human editors for high-stakes decisions.
          </p>
        </div>
        <div id="contact" className="scroll-mt-24">
          <h3 className="text-sm font-semibold text-[#D9DEE7]">Contact &amp; Corrections</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">
            Spotted a correction or primary document that updates a report? Re-verify the updated link directly inside Verify News to generate a fresh traceable report.
          </p>
        </div>
      </section>
    </div>
  );
};
