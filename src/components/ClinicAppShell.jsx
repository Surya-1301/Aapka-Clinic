import React, { useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  History,
  LogOut,
  Menu,
  RotateCcw,
  Search,
  Settings,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { SCREENS, getScreensForRole } from '../navigation.js';

const SCREEN_ICONS = {
  4: ClipboardList,
  5: UserPlus,
  6: Search,
  7: Stethoscope,
  8: History,
  10: BarChart3,
  11: Settings,
};

const ROLE_LABELS = {
  reception: 'Reception',
  doctor: 'Doctor',
  malik: 'Clinic owner',
};

export default function ClinicAppShell({
  clinicName,
  staffUser,
  activeScreen,
  sseConnected,
  onNavigate,
  onLogout,
  onResetDemo,
  children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const screens = getScreensForRole(staffUser.role);
  const activePage = SCREENS.find((screen) => screen.id === activeScreen);
  const activeNavScreen = activeScreen === 8 && staffUser.role === 'reception' ? 6 : activeScreen;

  function navigateTo(screenId) {
    setMenuOpen(false);
    onNavigate(screenId);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(82vw,280px)] flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:w-64 lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-700/20">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{clinicName}</p>
            <p className="text-xs font-medium text-slate-500">Clinic workspace</p>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
            className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-6">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {ROLE_LABELS[staffUser.role] || 'Clinic staff'}
          </p>
          <nav aria-label={`${ROLE_LABELS[staffUser.role] || 'Staff'} navigation`} className="mt-2 space-y-1">
            {screens.map((screen) => {
              const Icon = SCREEN_ICONS[screen.id] || ClipboardList;
              const isActive = screen.id === activeNavScreen;
              return (
                <button
                  key={screen.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigateTo(screen.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{screen.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-100 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
              {String(staffUser.name || '').trim().charAt(0).toUpperCase() || 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800">{staffUser.name}</p>
              <p className="text-[11px] font-medium capitalize text-slate-500">
                {ROLE_LABELS[staffUser.role] || staffUser.role}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900">
                {activePage?.label || clinicName}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                {clinicName} · {ROLE_LABELS[staffUser.role] || 'Clinic staff'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset demo data"
              aria-label="Reset demo data"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>
            <div
              title={sseConnected ? 'Real-time sync active' : 'Reconnecting...'}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                sseConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span className="hidden sm:inline">{sseConnected ? 'Live' : 'Syncing'}</span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
