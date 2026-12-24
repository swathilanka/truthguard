import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getLanguageOption, LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import { Logo } from './Logo.tsx';

export const Navbar: React.FC = () => {
  const { route, navigate, language, setLanguage, copy, user, signOutUser } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navItems = [
    { label: copy.navHome, path: '/' },
    { label: copy.navNewsDna, path: '/news-dna' },
    { label: copy.navEvidenceMap, path: '/evidence-network' },
    { label: copy.navHistory, path: '/history' },
    { label: copy.navResources, path: '/resources' },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    setUserOpen(false);
    setLangOpen(false);
    navigate(path);
  };

  const currentLangObj = getLanguageOption(language);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#050912]/95 backdrop-blur-md no-print">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="flex items-center shrink-0 focus-visible:outline-none rounded cursor-pointer"
          aria-label="TRUTHGUARD Home"
        >
          <Logo heightClass="h-5 sm:h-6" />
        </button>

        {/* Zone 2: Clean single-line links (desktop) */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = item.path === '/' ? route === '/' : route.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`py-1 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F2CB79] font-medium'
                    : 'text-[#929BAD] hover:text-[#D9DEE7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language (mobile & desktop) + Login/Sign Up */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="relative" ref={langRef}>
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#0A1220] px-2 sm:px-2.5 py-1.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-haspopup="listbox"
              aria-expanded={langOpen}
              aria-label={copy.navLanguage}
            >
              <Globe className="h-3.5 w-3.5 text-[#D9A441]" />
              <span className="hidden sm:inline">{currentLangObj.native}</span>
              <span className="sm:hidden">{currentLangObj.short}</span>
              <ChevronDown className="h-3 w-3 text-[#929BAD]" />
            </button>
            {langOpen && (
              <div
                role="listbox"
                aria-label={copy.navLanguage}
                className="absolute right-0 mt-2 w-64 sm:w-72 rounded-lg border border-white/[0.12] bg-[#0A1220] p-1.5 shadow-2xl grid grid-cols-2 gap-1 max-h-80 overflow-y-auto"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setLanguage(opt.code);
                        setLangOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#D9A441]/15 text-[#F2CB79]'
                          : 'text-[#D9DEE7] hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium leading-tight">{opt.native}</p>
                        <p className="truncate text-[10px] text-[#929BAD]">{opt.label}</p>
                      </div>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#F2CB79]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {user ? (
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-md border border-[#D9A441]/30 bg-[#101B2B] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[80px] sm:max-w-[96px] truncate">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#D9A441]" />
              </button>
              {userOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg border border-white/[0.1] bg-[#0A1220] py-1 shadow-2xl">
                  <div className="border-b border-white/[0.07] px-3 py-2">
                    <p className="truncate text-xs font-medium text-[#D9DEE7]">
                      {user.displayName || 'Researcher'}
                    </p>
                    <p className="truncate text-[11px] text-[#929BAD]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNav('/dashboard')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-[#D9A441]" />
                    {copy.navDashboard}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/history')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5 text-[#929BAD]" />
                    {copy.navHistory}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/profile')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#929BAD]" />
                    {copy.navProfile}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/settings')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#929BAD]" />
                    {copy.navSettings}
                  </button>
                  <div className="border-t border-white/[0.07] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserOpen(false);
                        signOutUser();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#E45D65] hover:bg-[#E45D65]/10 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {copy.navSignOut}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-medium text-[#D9DEE7] hover:text-[#F2CB79] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navLogin}
              </button>
              <button
                type="button"
                onClick={() => handleNav('/signup')}
                className="rounded-md bg-[#D9A441] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#050912] hover:bg-[#F2CB79] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navSignUp}
              </button>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/[0.1] text-[#D9DEE7] lg:hidden cursor-pointer shrink-0"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0A1220] px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => handleNav('/')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navHome}
            </button>
            <button type="button" onClick={() => handleNav('/dashboard')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navDashboard}
            </button>
            <button type="button" onClick={() => handleNav('/verify/image')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navImageCheck}
            </button>
            <button type="button" onClick={() => handleNav('/verify/audio')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navAudioCheck}
            </button>
            <button type="button" onClick={() => handleNav('/verify/telugu')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navTeluguCheck}
            </button>
            <button type="button" onClick={() => handleNav('/news-dna')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navNewsDna}
            </button>
            <button type="button" onClick={() => handleNav('/evidence-network')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navEvidenceMap}
            </button>
            <button type="button" onClick={() => handleNav('/history')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navHistory}
            </button>
            <button type="button" onClick={() => handleNav('/about')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navAbout}
            </button>
            <button type="button" onClick={() => handleNav('/how-it-works')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navHowItWorks}
            </button>
            <button type="button" onClick={() => handleNav('/resources')} className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer">
              {copy.navResources}
            </button>
          </div>

          <div className="mt-4 border-t border-white/[0.08] pt-3">
            <p className="mb-2 px-1 text-xs text-[#929BAD]">{copy.navLanguage}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setLanguage(opt.code);
                    setMobileOpen(false);
                  }}
                  className={`rounded-md border px-2.5 py-2 text-left text-xs font-medium cursor-pointer ${
                    language === opt.code
                      ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F2CB79]'
                      : 'border-white/[0.1] text-[#D9DEE7]/85'
                  }`}
                >
                  <span className="block truncate">{opt.native}</span>
                  <span className="block text-[10px] text-[#929BAD]">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
