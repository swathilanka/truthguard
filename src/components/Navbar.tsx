import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, LogOut, Menu, Settings, User as UserIcon, X, LayoutDashboard, History } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import { Logo } from './Logo.tsx';

export const Navbar: React.FC = () => {
  const { route, navigate, language, setLanguage, copy, user, signOutUser } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    { label: copy.navAbout, path: '/about' },
    { label: copy.navFeatures, path: '/verify' },
    { label: copy.navHowItWorks, path: '/how-it-works' },
    { label: copy.navResources, path: '/resources' },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    setUserOpen(false);
    navigate(path);
  };

  const currentLangObj = LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-200 border-b no-print ${
        scrolled
          ? 'bg-[#050912]/95 border-white/[0.08] backdrop-blur-xl'
          : 'bg-[#050912]/75 border-white/[0.05] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Left: Supplied TRUTHGUARD wordmark only */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A441] rounded"
          aria-label="TRUTHGUARD Home"
        >
          <Logo heightClass="h-6 sm:h-7" />
        </button>

        {/* Center: Primary navigation links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? route === '/'
                : item.path === '/verify'
                  ? route.startsWith('/verify') || route === '/news-dna' || route === '/evidence-network'
                  : route === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`relative py-1 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-[#F2CB79] font-medium' : 'text-[#929BAD] hover:text-[#D9DEE7]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[1.5px] bg-[#D9A441]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Language selector + auth actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <div className="relative" ref={langRef}>
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#0A1220] px-2.5 py-1.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-haspopup="listbox"
              aria-expanded={langOpen}
            >
              <Globe className="h-3.5 w-3.5 text-[#D9A441]" />
              <span>{currentLangObj.native}</span>
              <ChevronDown className="h-3 w-3 text-[#929BAD]" />
            </button>
            {langOpen && (
              <div
                role="listbox"
                className="absolute right-0 mt-2 w-36 rounded-lg border border-white/[0.1] bg-[#0A1220] py-1 shadow-2xl"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setLanguage(opt.code);
                      setLangOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      language === opt.code
                        ? 'bg-[#D9A441]/12 text-[#F2CB79]'
                        : 'text-[#D9DEE7] hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{opt.native}</span>
                    <span className="text-[#929BAD]">{opt.code.toUpperCase()}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-[#D9A441]/30 bg-[#101B2B] px-3 py-1.5 text-xs font-medium text-[#D9DEE7] hover:border-[#D9A441] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[120px] truncate">{user.displayName || user.email?.split('@')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#D9A441]" />
              </button>
              {userOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg border border-white/[0.1] bg-[#0A1220] py-1 shadow-2xl">
                  <div className="border-b border-white/[0.07] px-3 py-2">
                    <p className="truncate text-xs font-medium text-[#D9DEE7]">{user.displayName || 'Researcher'}</p>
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
                    Verification History
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/profile')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#929BAD]" />
                    Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/settings')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#929BAD]" />
                    Settings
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
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="px-3 py-1.5 text-xs font-medium text-[#D9DEE7] hover:text-[#F2CB79] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navLogin}
              </button>
              <button
                type="button"
                onClick={() => handleNav('/signup')}
                className="rounded-md bg-[#D9A441] px-4 py-2 text-xs font-semibold text-[#050912] hover:bg-[#F2CB79] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navGetStarted}
              </button>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/[0.1] text-[#D9DEE7] lg:hidden cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0A1220] px-4 py-5 lg:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`rounded-md px-3 py-2.5 text-left text-sm cursor-pointer ${
                  route === item.path
                    ? 'bg-[#D9A441]/12 text-[#F2CB79] font-medium'
                    : 'text-[#D9DEE7] hover:bg-white/[0.05]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('/news-dna')}
              className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
            >
              News DNA Tracker
            </button>
            <button
              type="button"
              onClick={() => handleNav('/evidence-network')}
              className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
            >
              Evidence Network
            </button>
            <button
              type="button"
              onClick={() => handleNav('/history')}
              className="rounded-md px-3 py-2.5 text-left text-sm text-[#D9DEE7] hover:bg-white/[0.05] cursor-pointer"
            >
              Verification History
            </button>
          </div>

          <div className="mt-4 border-t border-white/[0.08] pt-4">
            <p className="mb-2 px-3 text-xs text-[#929BAD]">Language</p>
            <div className="flex gap-2 px-2">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`flex-1 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer ${
                    language === opt.code
                      ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F2CB79]'
                      : 'border-white/[0.1] text-[#929BAD]'
                  }`}
                >
                  {opt.native}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex gap-2 border-t border-white/[0.08] pt-4 px-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/dashboard')}
                  className="flex-1 rounded-md bg-[#D9A441] px-4 py-2.5 text-xs font-semibold text-[#050912] cursor-pointer"
                >
                  {copy.navDashboard}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    signOutUser();
                  }}
                  className="rounded-md border border-[#E45D65]/40 px-4 py-2.5 text-xs font-medium text-[#E45D65] cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="flex-1 rounded-md border border-white/[0.14] px-4 py-2.5 text-xs font-medium text-[#D9DEE7] cursor-pointer"
                >
                  {copy.navLogin}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/signup')}
                  className="flex-1 rounded-md bg-[#D9A441] px-4 py-2.5 text-xs font-semibold text-[#050912] cursor-pointer"
                >
                  {copy.navGetStarted}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
