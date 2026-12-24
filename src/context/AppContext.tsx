import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut } from '../lib/firebase.ts';
import type { LanguageCode, VerificationReport } from '../types/verification.ts';
import { isLanguageCode, UI_COPY } from '../lib/i18n.ts';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  route: string;
  navigate: (path: string) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  copy: (typeof UI_COPY)['en'];
  user: User | null;
  authLoading: boolean;
  signOutUser: () => Promise<void>;
  activeReport: VerificationReport | null;
  setActiveReport: (report: VerificationReport | null) => void;
  sessionReports: VerificationReport[];
  rememberReport: (report: VerificationReport) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
  isVerifying: boolean;
  setIsVerifying: (v: boolean) => void;
  verifyStage: string;
  setVerifyStage: (s: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'tg_preferred_lang';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (isLanguageCode(saved)) return saved;
    } catch {
      // Ignore storage restrictions
    }
    return 'en';
  });
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeReport, setActiveReport] = useState<VerificationReport | null>(null);
  const [sessionReports, setSessionReports] = useState<VerificationReport[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyStage, setVerifyStage] = useState('');

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3600);
  }, []);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      setLanguageState(lang);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch {
        // ignore
      }
      if (auth.currentUser) {
        authFetch('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({ preferredLanguage: lang }),
        }).catch(() => {});
      }
    },
    [],
  );

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        try {
          const res = await authFetch('/api/profile');
          if (res.ok) {
            const data = await res.json();
            const pref = data?.profile?.preferredLanguage;
            if (isLanguageCode(pref)) {
              setLanguageState(pref);
            }
          }
        } catch {
          // non-fatal profile sync error
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setUser(null);
    showToast('Signed out successfully.', 'success');
    navigate('/');
  }, [navigate, showToast]);

  const rememberReport = useCallback((report: VerificationReport) => {
    setActiveReport(report);
    setSessionReports((prev) => {
      const filtered = prev.filter((r) => r.verificationCode !== report.verificationCode);
      return [report, ...filtered].slice(0, 25);
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        language,
        setLanguage,
        copy: UI_COPY[language],
        user,
        authLoading,
        signOutUser,
        activeReport,
        setActiveReport,
        sessionReports,
        rememberReport,
        toast,
        showToast,
        isVerifying,
        setIsVerifying,
        verifyStage,
        setVerifyStage,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 max-w-sm rounded-lg border px-4 py-3 text-sm shadow-2xl backdrop-blur-md transition-all no-print ${
            toast.tone === 'success'
              ? 'border-[#20C997]/40 bg-[#0A1220]/95 text-[#20C997]'
              : toast.tone === 'error'
                ? 'border-[#E45D65]/40 bg-[#0A1220]/95 text-[#E45D65]'
                : 'border-[#D9A441]/35 bg-[#0A1220]/95 text-[#F2CB79]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
