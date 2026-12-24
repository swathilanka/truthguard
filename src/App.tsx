import React from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { VerifyPage } from './pages/VerifyPage.tsx';
import { ResultsPage } from './pages/ResultsPage.tsx';
import { NewsDnaPage } from './pages/NewsDnaPage.tsx';
import { EvidenceNetworkPage } from './pages/EvidenceNetworkPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { LoginPage, SignUpPage } from './pages/AuthPages.tsx';
import { ProfilePage, SettingsPage } from './pages/ProfileSettingsPages.tsx';
import { AboutPage, HowItWorksPage, ResourcesPage } from './pages/InfoPages.tsx';

const RouteView: React.FC = () => {
  const { route } = useApp();
  const clean = route.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/';

  if (clean === '/') return <HomePage />;
  if (clean === '/verify') return <VerifyPage mode="text" />;
  if (clean === '/verify/image') return <VerifyPage mode="image" />;
  if (clean === '/verify/video') return <VerifyPage mode="video" />;
  if (clean === '/verify/audio') return <VerifyPage mode="audio" />;
  if (clean === '/verify/telugu') return <VerifyPage mode="telugu" />;
  if (clean === '/results') return <ResultsPage />;
  if (clean.startsWith('/results/')) {
    const code = decodeURIComponent(clean.slice('/results/'.length));
    return <ResultsPage code={code} />;
  }
  if (clean === '/news-dna') return <NewsDnaPage />;
  if (clean === '/evidence-network') return <EvidenceNetworkPage />;
  if (clean === '/history') return <HistoryPage />;
  if (clean === '/about') return <AboutPage />;
  if (clean === '/how-it-works') return <HowItWorksPage />;
  if (clean === '/resources') return <ResourcesPage />;
  if (clean === '/dashboard') return <DashboardPage />;
  if (clean === '/login') return <LoginPage />;
  if (clean === '/signup') return <SignUpPage />;
  if (clean === '/profile') return <ProfilePage />;
  if (clean === '/settings') return <SettingsPage />;

  return <HomePage />;
};

export default function App() {
  return (
    <AppProvider>
      <div className="flex min-h-screen flex-col bg-[#050912] text-[#D9DEE7]">
        <Navbar />
        <main className="flex-1 pb-16 lg:pb-0">
          <RouteView />
        </main>
        <Footer />
        <MobileBottomNav />
      </div>
    </AppProvider>
  );
}
