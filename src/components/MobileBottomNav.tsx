import React from 'react';
import { GitBranch, History, LayoutDashboard, Search, User } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const MobileBottomNav: React.FC = () => {
  const { route, navigate, copy, user } = useApp();
  const clean = route.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/';

  const items = [
    {
      label: copy.navHome,
      path: '/',
      icon: Search,
      active: clean === '/' || clean.startsWith('/verify') || clean.startsWith('/results'),
    },
    {
      label: copy.navNewsDna,
      path: '/news-dna',
      icon: GitBranch,
      active: clean.startsWith('/news-dna'),
    },
    {
      label: copy.navHistory,
      path: '/history',
      icon: History,
      active: clean.startsWith('/history'),
    },
    {
      label: user ? copy.navDashboard : copy.navLogin,
      path: user ? '/dashboard' : '/login',
      icon: user ? LayoutDashboard : User,
      active: user ? clean.startsWith('/dashboard') : clean.startsWith('/login') || clean.startsWith('/signup'),
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.1] bg-[#050912]/95 backdrop-blur-md lg:hidden no-print"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                item.active ? 'text-[#F2CB79]' : 'text-[#929BAD] hover:text-[#D9DEE7]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-[80px]">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
