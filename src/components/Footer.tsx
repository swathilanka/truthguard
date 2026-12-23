import React from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from './Logo.tsx';

export const Footer: React.FC = () => {
  const { navigate, copy } = useApp();

  return (
    <footer className="border-t border-white/[0.07] bg-[#050912] no-print">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <button type="button" onClick={() => navigate('/')} className="cursor-pointer">
              <Logo heightClass="h-6" />
            </button>
            <p className="mt-4 text-sm font-medium text-[#F2CB79]">Think. Verify. Be Sure.</p>
            <p className="mt-2 text-xs leading-relaxed text-[#929BAD]">{copy.footerNote}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#D9DEE7]">Verification</h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#929BAD]">
              <li>
                <button type="button" onClick={() => navigate('/verify')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Verify News
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/verify/image')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Image Verification
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/verify/video')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Video Verification
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/verify/audio')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Audio Verification
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#D9DEE7]">Intelligence</h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#929BAD]">
              <li>
                <button type="button" onClick={() => navigate('/news-dna')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  News DNA Tracker
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/evidence-network')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Evidence Network
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/history')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Verification History
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/dashboard')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  User Dashboard
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#D9DEE7]">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-xs text-[#929BAD]">
              <li>
                <button type="button" onClick={() => navigate('/about')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  About
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/how-it-works')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  How It Works
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/resources')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Resources & Methodology
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/resources#contact')} className="hover:text-[#F2CB79] transition-colors cursor-pointer">
                  Contact & Corrections
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/[0.06] pt-6 text-xs text-[#929BAD] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>© {new Date().getFullYear()} TRUTHGUARD</span>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => navigate('/resources#privacy')} className="hover:text-[#D9DEE7] cursor-pointer">
              Privacy Policy
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => navigate('/resources#terms')} className="hover:text-[#D9DEE7] cursor-pointer">
              Terms of Service
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => navigate('/resources#disclaimer')} className="hover:text-[#D9DEE7] cursor-pointer">
              Disclaimer
            </button>
          </div>
          <p className="text-[11px] text-[#929BAD]/80">
            Evidence-based assessments depend on publicly available verifiable sources.
          </p>
        </div>
      </div>
    </footer>
  );
};
