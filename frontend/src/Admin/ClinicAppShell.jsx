import React, { useState, useRef, useEffect } from 'react';
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  History,
  LogOut,
  Menu,
  MonitorPlay,
  Search,
  Settings,
  Stethoscope,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { SCREENS, getScreensForRole } from '../navigation.js';
import { updateStaffAccount } from '../api.js';

const SCREEN_ICONS = {
  4: ClipboardList,
  5: UserPlus,
  6: Search,
  7: Stethoscope,
  8: History,
  9: MonitorPlay,
  10: BarChart3,
  11: Settings,
};

const ROLE_LABELS = {
  reception: 'Reception',
  doctor: 'Doctor',
  clinic_admin: 'Clinic owner',
  owner: 'Owner',
};

export default function ClinicAppShell({
  clinicName,
  staffUser,
  activeScreen,
  patients = [],
  clinics = [],
  onSelectPatient,
  onNavigate,
  onSelectClinic,
  onLogout,
  children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState(staffUser.name || '');
  const [profileEmail, setProfileEmail] = useState(staffUser.email || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const searchBoxRef = useRef(null);
  const screens = getScreensForRole(staffUser.role).filter(
    (screen) => screen.id !== 6 && !(staffUser.role === 'doctor' && screen.id === 9)
  );
  const activePage = SCREENS.find((screen) => screen.id === activeScreen);
  const role = staffUser.role;
  const activeNavScreen = activeScreen === 8 && role === 'reception' ? 6 : activeScreen;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchingPatients = trimmedQuery
    ? patients
        .filter(
          (p) =>
            p.name.toLowerCase().includes(trimmedQuery) ||
            String(p.phone || '').includes(trimmedQuery)
        )
        .slice(0, 6)
    : [];
  const matchingClinics = role === 'owner'
    ? clinics.filter((clinic) => `${clinic.name} ${clinic.id}`.toLowerCase().includes(trimmedQuery)).slice(0, 6)
    : [];

  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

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
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(82vw,280px)] flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:w-64 lg:translate-x-0 ${role === 'owner' ? 'hidden' : role === 'reception' || role === 'doctor' ? 'hidden lg:flex' : ''} ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-5">
          <a
            href={role === 'doctor' ? '/doctor' : role === 'reception' ? '/reception' : '/'}
            aria-label={
              role === 'doctor'
                ? 'Go to doctor dashboard'
                : role === 'reception'
                  ? 'Go to reception dashboard'
                  : 'Go to portal home'
            }
            className="flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <img
              src="/logo.png"
              alt={clinicName || 'Aapka Clinic'}
              className="h-10 w-auto max-w-[165px] object-contain"
            />
          </a>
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
            {ROLE_LABELS[role] || 'Clinic staff'}
          </p>
          <nav aria-label={`${ROLE_LABELS[role] || 'Staff'} navigation`} className="mt-2 space-y-1">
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
                  <span>{role === 'owner' && screen.id === 10 ? 'Owner Dashboard' : screen.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-100 p-4">
          <button type="button" onClick={() => role === 'owner' ? onNavigate(11) : undefined} className={`flex w-full items-center gap-3 rounded-xl bg-slate-50 p-3 text-left ${role === 'owner' ? 'cursor-pointer hover:bg-emerald-50' : ''}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
              {String(staffUser.name || '').trim().charAt(0).toUpperCase() || 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800">{role === 'clinic_admin' ? clinicName : staffUser.name}</p>
              <p className="text-[11px] font-medium capitalize text-slate-500">
                {role === 'clinic_admin' ? 'Admin' : ROLE_LABELS[role] || role}
              </p>
            </div>
            <span
              onClick={(event) => { event.stopPropagation(); onLogout(); }}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </span>
          </button>
          {profileOpen && role === 'owner' && (
            <form onSubmit={async (event) => { event.preventDefault(); setProfileSaving(true); try { await updateStaffAccount(staffUser.id, { name: profileName, email: profileEmail, phone: staffUser.phone, role: 'owner' }); setProfileOpen(false); } finally { setProfileSaving(false); } }} className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <p className="text-xs font-bold text-slate-800">Edit owner details</p>
              <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Owner name" className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs" />
              <input required type="email" value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} placeholder="Owner email" className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs" />
              <button disabled={profileSaving} className="w-full rounded-lg bg-emerald-700 py-2 text-xs font-bold text-white">{profileSaving ? 'Saving…' : 'Save details'}</button>
            </form>
          )}
        </div>
      </aside>

      <nav aria-label="Mobile staff navigation" className="fixed inset-x-0 bottom-0 z-40 flex justify-center gap-1.5 overflow-x-auto border-t border-slate-200 bg-white/95 px-2 py-2 shadow-[0_-4px_18px_rgba(15,23,42,0.08)] backdrop-blur-md sm:gap-3 lg:hidden">
        {(role === 'reception' || role === 'doctor' ? screens : screens.filter((screen) => screen.id === 10 || screen.id === 11)).map((screen) => { const Icon = SCREEN_ICONS[screen.id] || ClipboardList; const isActive = screen.id === activeNavScreen; return <button key={screen.id} type="button" onClick={() => navigateTo(screen.id)} className={`flex ${role === 'reception' || role === 'doctor' ? 'min-w-[72px] flex-1 px-1.5' : 'min-w-[110px] px-3'} shrink-0 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'}`}><Icon className="h-5 w-5 sm:h-6 sm:w-6" /><span className="truncate">{screen.label}</span></button>; })}
      </nav>
      <div className={`flex min-h-screen flex-col pb-20 lg:pb-0 ${role === 'owner' ? '' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-3">
            {role !== 'owner' && role !== 'reception' && role !== 'doctor' && <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 sm:p-2 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>}
            {(
              <a href={role === 'owner' ? '/owner' : role === 'doctor' ? '/doctor' : role === 'reception' ? '/reception' : '/'} aria-label={role === 'owner' ? 'Owner dashboard' : role === 'doctor' ? 'Doctor dashboard' : role === 'reception' ? 'Reception dashboard' : 'Aapka Clinic home'} className={`inline-flex shrink-0 items-center ${role === 'owner' ? '' : 'lg:hidden'}`}>
                <img src="/logo.png" alt="Aapka Clinic" className="h-10 w-auto object-contain sm:h-11" />
              </a>
            )}
          </div>

          <div ref={searchBoxRef} className={`relative min-w-0 flex-1 max-w-[162px] sm:flex-none sm:max-w-none ${activeScreen === 11 ? 'hidden' : ''}`}>
            <div className="flex w-full items-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 sm:w-64 sm:py-1.5 md:w-72">
              <Search className="mr-1.5 h-4 w-4 shrink-0 text-slate-400 sm:mr-2" />
              <input
                type="search"
                aria-label={role === 'owner' ? 'Search clinics' : 'Search patients'}
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
                placeholder={role === 'owner' ? 'Search clinics...' : 'Search patients...'}
                className="min-w-0 w-full bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {searchOpen && trimmedQuery && (
              <div className="absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-80">
                {(role === 'owner' ? matchingClinics.length === 0 : matchingPatients.length === 0) ? (
                  <p className="px-4 py-4 text-center text-xs font-medium text-slate-500">
                    {role === 'owner' ? 'No clinics found.' : 'No patients found.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {(role === 'owner' ? matchingClinics : matchingPatients).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          role === 'owner' ? onSelectClinic?.(item.id) : onSelectPatient?.(item);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-emerald-50/60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                            <User className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {item.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {role === 'owner' ? item.id : `+91 ${item.phone}`}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-emerald-600" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col p-3 sm:px-6 sm:py-8 lg:px-8">
          {children}
          {activeScreen !== 9 && (
            <footer className="mt-8 text-center text-xs text-slate-400">
              <button type="button" onClick={() => onNavigate(14)} className="underline underline-offset-2 hover:text-slate-600">
                Privacy &amp; Legal Terms
              </button>
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}
