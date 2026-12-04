import React from 'react';
import { BookOpenCheck, ClipboardList, Globe, History, LogOut } from 'lucide-react';
import type { NavTab } from '../types/journal';

interface TopNavProps {
  activeTab: NavTab;
  visibleTabs: NavTab[];
  onSelectTab: (tab: NavTab) => void;
  userEmail: string | null;
  authLoading: boolean;
  onExitSession: () => void;
}

const ALL_NAV_ITEMS: {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'admin', label: 'Rekap Admin', mobileLabel: 'Admin', icon: ClipboardList },
  { id: 'jurnal', label: 'Jurnal Harian', mobileLabel: 'Jurnal', icon: BookOpenCheck },
  { id: 'riwayat', label: 'Riwayat Saya', mobileLabel: 'Riwayat', icon: History },
  { id: 'hosting', label: 'Panduan Hosting', mobileLabel: 'Hosting', icon: Globe },
];

export function TopNav({
  activeTab,
  visibleTabs,
  onSelectTab,
  userEmail,
  authLoading,
  onExitSession,
}: TopNavProps) {
  const navItems = visibleTabs
    .map((id) => ALL_NAV_ITEMS.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const mobileGridClass =
    navItems.length === 2
      ? 'grid-cols-2'
      : navItems.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';

  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab(navItems[0]?.id ?? 'jurnal')}
            className="min-w-0 flex-1 md:flex-initial text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate font-display text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            Jurnal 7 Kebiasaan · SMPN 1 Kemangkon
          </button>

          {/* Zone 2: Single-line text navigation links */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isActive
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onExitSession}
              disabled={authLoading}
              title={userEmail ? `Keluar dari ${userEmail}` : 'Kembali ke Halaman Login'}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{userEmail ? 'Keluar Akun' : 'Ganti Akun'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navigasi seluler"
        className={`no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid ${mobileGridClass}`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${
                isActive ? 'text-teal-800 font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] leading-none whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
