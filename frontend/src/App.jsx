import { normalizeClinicState, updateClinicList } from './clinicState.js';
import React, { useState, useEffect } from 'react';
import { CalendarPlus, CheckCircle2, Clock3 } from 'lucide-react';
import { fetchState, getApiUrl, getAuthToken, setAuthToken } from './api.js';
import ClinicAppShell from './Admin/ClinicAppShell.jsx';
import {
  SCREENS,
  getAccessibleScreenId,
  getPathForScreen,
  getPatientScreenId,
  getScreenIdForRole,
  getScreenIdFromPath,
  isPublicScreen,
} from './navigation.js';

const IS_PATIENT_APP = import.meta.env.VITE_APP_MODE === 'patient';
const IS_DOCTOR_APP = import.meta.env.VITE_APP_MODE === 'doctor';
import {
  TokenBookingScreen,
  TokenConfirmScreen,
  LiveQueueScreen,
} from './User/PatientScreens.jsx';
import PortalLandingScreen from './PortalLandingScreen.jsx';
import PrivacyTermsScreen from './PrivacyTermsScreen.jsx';
import { getSavedLanguage, getT, saveLanguage } from './i18n.js';
import {
  TodayQueueScreen,
  WalkInEntryScreen,
  PatientSearchScreen,
} from './Admin/ReceptionScreens.jsx';
import {
  NextPatientScreen,
  PatientHistoryScreen,
  TVScreen,
} from './Admin/DoctorTvScreens.jsx';
import {
  DailyReportScreen,
  SettingsScreen,
  StaffLoginScreen,
} from './Admin/ClinicAdminScreens.jsx';
import OwnerDashboardScreen, { OwnerClinicDashboard } from './Owner/OwnerDashboard.jsx';

function readStoredJson(key) {
  try {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [lang, setLang] = useState(() => getSavedLanguage());
  const tr = getT(lang);
  function toggleLang() {
    setLang((prev) => {
      const next = prev === 'hi' ? 'en' : 'hi';
      saveLanguage(next);
      return next;
    });
  }

  const [state, setState] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [slowLoad, setSlowLoad] = useState(false);
  const [activeScreen, setActiveScreenState] = useState(() => {
    const initialId = getScreenIdFromPath(window.location.pathname);
    return IS_PATIENT_APP ? getPatientScreenId(initialId) : IS_DOCTOR_APP ? 12 : initialId;
  });
  const [activeToken, setActiveToken] = useState(() => readStoredJson('aapka_clinic_active_token'));
  const [selectedPatient, setSelectedPatient] = useState(() =>
    readStoredJson('aapka_clinic_selected_patient')
  );
  const [staffUser, setStaffUser] = useState(() =>
    getAuthToken() ? readStoredJson('aapka_clinic_staff_user') : null
  );
  const [staySignedIn, setStaySignedIn] = useState(() => {
    try {
      return Boolean(localStorage.getItem('aapka_clinic_staff_user'));
    } catch {
      return true;
    }
  });
  const [toast, setToast] = useState('');
  const [selectedClinicId, setSelectedClinicId] = useState(null);

  function setActiveScreen(id) {
    const targetId = IS_PATIENT_APP ? getPatientScreenId(id) : IS_DOCTOR_APP ? id : id;
    const meta = SCREENS.find((screen) => screen.id === targetId);
    if (!meta) return;

    setActiveScreenState(targetId);
    const nextPath = getPathForScreen(targetId, staffUser?.role);
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({ screenId: targetId }, '', nextPath);
    }
  }

  useEffect(() => {
    const onPopState = () => {
      const nextId = getScreenIdFromPath(window.location.pathname);
      setActiveScreenState(IS_PATIENT_APP ? getPatientScreenId(nextId) : nextId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const accessibleScreen = IS_PATIENT_APP
      ? getPatientScreenId(activeScreen)
      : getAccessibleScreenId(activeScreen, staffUser);
    const expectedPath = getPathForScreen(accessibleScreen, staffUser?.role);
    const isOwnerClinicDetail =
      staffUser?.role === 'owner' &&
      accessibleScreen === 10 &&
      /^\/owner\/clinic\/[^/]+$/.test(window.location.pathname);

    if (accessibleScreen === activeScreen) {
      if (!isOwnerClinicDetail && window.location.pathname !== expectedPath) {
        if (staffUser?.role || [1, 2, 3].includes(accessibleScreen)) {
          window.history.replaceState({ screenId: accessibleScreen }, '', expectedPath);
        }
      }
      return;
    }

    const meta = SCREENS.find((screen) => screen.id === accessibleScreen);
    if (!meta) return;
    setActiveScreenState(accessibleScreen);
    window.history.replaceState({ screenId: accessibleScreen }, '', expectedPath);
  }, [activeScreen, staffUser]);

  useEffect(() => {
    try {
      if (activeToken) localStorage.setItem('aapka_clinic_active_token', JSON.stringify(activeToken));
      else localStorage.removeItem('aapka_clinic_active_token');
    } catch {
      // ignore storage errors
    }
  }, [activeToken]);

  useEffect(() => {
    try {
      if (selectedPatient) {
        localStorage.setItem('aapka_clinic_selected_patient', JSON.stringify(selectedPatient));
      } else {
        localStorage.removeItem('aapka_clinic_selected_patient');
      }
    } catch {
      // ignore storage errors
    }
  }, [selectedPatient]);

  useEffect(() => {
    try {
      localStorage.removeItem('aapka_clinic_staff_user');
      sessionStorage.removeItem('aapka_clinic_staff_user');
      if (staffUser) {
        const target = staySignedIn ? localStorage : sessionStorage;
        target.setItem('aapka_clinic_staff_user', JSON.stringify(staffUser));
      }
    } catch {
      // ignore storage errors
    }
  }, [staffUser, staySignedIn]);

  function handleClinicChange(clinic, deleted = false) {
    setState((current) => current ? {
      ...current,
      clinics: updateClinicList(current.clinics || [], clinic, deleted),
    } : current);
  }

  function notify(msg) {
    setToast(msg);
  }

  function handleLogout() {
    setAuthToken(null);
    setStaffUser(null);
    setActiveScreen(12);
    notify('You have been logged out.');
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let active = true;
    let sseOpen = false;
    const slowTimer = setTimeout(() => setSlowLoad(true), 3000);

    function syncState() {
      return fetchState()
        .then((data) => {
          if (!active) return;
          setState(normalizeClinicState(data));
          setLoadError('');
        })
        .catch((err) => {
          if (!active) return;
          console.error(err);
          setLoadError((prev) => prev || err.message || 'Could not connect to the server.');
        });
    }

    syncState().finally(() => clearTimeout(slowTimer));

    const es = new EventSource(getApiUrl('/api/stream'));
    es.onopen = () => {
      sseOpen = true;
    };
    es.onerror = () => {
      sseOpen = false;
    };
    es.addEventListener('state', (e) => {
      try {
        setState(normalizeClinicState(JSON.parse(e.data)));
        setLoadError('');
        sseOpen = true;
      } catch {
        // ignore parse errors
      }
    });

    const onWakeSync = () => {
      if (document.visibilityState === 'visible') {
        syncState();
      }
    };
    document.addEventListener('visibilitychange', onWakeSync);
    window.addEventListener('focus', syncState);
    window.addEventListener('online', syncState);

    // Fallback polling when SSE is disconnected (e.g. mobile network switch)
    const fallbackPoll = setInterval(() => {
      if (!sseOpen && document.visibilityState === 'visible') {
        syncState();
      }
    }, 5000);

    return () => {
      active = false;
      clearTimeout(slowTimer);
      clearInterval(fallbackPoll);
      document.removeEventListener('visibilitychange', onWakeSync);
      window.removeEventListener('focus', syncState);
      window.removeEventListener('online', syncState);
      es.close();
    };
  }, []);

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 text-center text-sm font-semibold text-slate-600">
          <img
            src="/logo.png"
            alt="Aapka Clinic"
            className="h-14 w-auto animate-pulse object-contain"
          />
          <span>
            {loadError ||
              (slowLoad ? '' : '')}
          </span>
          {loadError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    );
  }

  const isLocalhost = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const isNativePatient = IS_PATIENT_APP || (typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.()));
  const rawScreenId = IS_PATIENT_APP
    ? getPatientScreenId(activeScreen)
    : getAccessibleScreenId(activeScreen, staffUser);
  const currentScreenId = !isLocalhost && !isNativePatient && [1, 2, 3].includes(rawScreenId) ? 13 : rawScreenId;
  const isStaffPage = !IS_PATIENT_APP && currentScreenId !== 12 && !isPublicScreen(currentScreenId);
  const screenContent = (
    <>
      {currentScreenId === 13 && <PortalLandingScreen onNavigate={setActiveScreen} />}
      {currentScreenId === 14 && (
        <PrivacyTermsScreen
          onBack={() =>
            IS_PATIENT_APP
              ? setActiveScreen(1)
              : window.history.length > 1
                ? window.history.back()
                : setActiveScreen(13)
          }
        />
      )}
      {currentScreenId === 1 && (
        <TokenBookingScreen
          state={state}
          lang={lang}
          onToggleLang={toggleLang}
          onNotify={notify}
          onBooked={(token) => {
            setActiveToken(token);
            setActiveScreen(2);
          }}
        />
      )}
      {currentScreenId === 2 && (
        <TokenConfirmScreen
          state={state}
          lang={lang}
          onToggleLang={toggleLang}
          activeToken={activeToken}
          onNotify={notify}
          onViewQueue={() => setActiveScreen(3)}
          onCancelled={() => {
            setActiveToken(null);
            setActiveScreen(1);
          }}
        />
      )}
      {currentScreenId === 3 && (
        <LiveQueueScreen
          state={state}
          lang={lang}
          onToggleLang={toggleLang}
          activeToken={activeToken}
          onSelectToken={(token) => setActiveToken(token)}
          onNotify={notify}
        />
      )}
      {currentScreenId === 4 && <TodayQueueScreen state={state} onNotify={notify} />}
      {currentScreenId === 5 && <WalkInEntryScreen state={state} onNotify={notify} />}
      {currentScreenId === 6 && (
        <PatientSearchScreen
          state={state}
          onSelectPatient={(patient) => {
            setSelectedPatient(patient);
            setActiveScreen(8);
          }}
        />
      )}
      {currentScreenId === 7 && (
        <NextPatientScreen
          state={state}
          staffUser={staffUser}
          onNotify={notify}
          onOpenHistory={(patient) => {
            setSelectedPatient(patient);
            setActiveScreen(8);
          }}
        />
      )}
      {currentScreenId === 8 && (
        <PatientHistoryScreen
          state={state}
          selectedPatient={selectedPatient}
          onSelectPatient={setSelectedPatient}
          onNotify={notify}
        />
      )}
      {currentScreenId === 9 && <TVScreen state={state} lang={lang} onToggleLang={toggleLang} />}
      {currentScreenId === 10 && (staffUser?.role === 'owner' ? (selectedClinicId ? <><button type="button" onClick={() => { setSelectedClinicId(null); window.history.pushState({ screenId: 10 }, '', '/owner'); }} className="mb-4 hidden w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm hover:border-emerald-400 hover:text-emerald-700 sm:inline-flex">←&nbsp; Back </button><OwnerClinicDashboard state={state} clinicId={selectedClinicId} onBack={() => setSelectedClinicId(null)} /></> : <OwnerDashboardScreen state={state} onClinicChange={handleClinicChange} onNavigate={setActiveScreen} onSelectClinic={(clinicId) => { setSelectedClinicId(clinicId); window.history.pushState({ screenId: 10 }, '', `/owner/clinic/${clinicId}`); setActiveScreenState(10); }} />) : <DailyReportScreen state={state} onNotify={notify} />)}
      {currentScreenId === 11 && <SettingsScreen state={state} staffUser={staffUser} selectedClinicId={selectedClinicId} onNotify={notify} onBack={() => setActiveScreen(staffUser?.role === 'owner' ? 10 : 4)} onLogout={handleLogout} />}
      {currentScreenId === 12 && (
        <StaffLoginScreen
          currentUser={staffUser}
          onNotify={notify}
          onNavigate={(id) => {
            if (staffUser?.role === 'owner' && id === 10) setSelectedClinicId(null);
            setActiveScreen(id);
          }}
          onLoginSuccess={(user, token, remember = true) => {
            setStaySignedIn(remember);
            setAuthToken(token, remember);
            setStaffUser(user);
            setActiveScreen(getScreenIdForRole(user.role));
          }}
          onLogout={handleLogout}
        />
      )}
    </>
  );

  return (
    <>
      {isStaffPage ? (
        <ClinicAppShell
          clinicName={state.settings.clinicName}
          staffUser={staffUser}
          activeScreen={currentScreenId}
          patients={state.patients}
          clinics={state.clinics}
          onSelectPatient={(patient) => {
            setSelectedPatient(patient);
            setActiveScreen(8);
          }}
          onNavigate={(id) => {
            if (staffUser?.role === 'owner' && id === 10) setSelectedClinicId(null);
            setActiveScreen(id);
          }}
          onSelectClinic={(clinicId) => { setSelectedClinicId(clinicId); setActiveScreen(10); }}
          onLogout={handleLogout}
        >
          {screenContent}
        </ClinicAppShell>
      ) : (
        <main
          className={`min-h-screen p-0 sm:px-4 sm:py-8 ${
            [1, 2, 3].includes(currentScreenId)
              ? 'bg-white sm:bg-gradient-to-br sm:from-slate-100 sm:via-slate-50 sm:to-emerald-50/40'
              : 'bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50/40'
          } ${
            currentScreenId === 12 ? 'flex items-center justify-center' : ''
          }`}
        >
          {screenContent}
        </main>
      )}
      {[1, 2, 3].includes(currentScreenId) && (
        <nav
          aria-label="Patient navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-slate-200 bg-white/95 backdrop-blur-md sm:hidden"
        >
          {[
            { id: 1, label: tr.navBook, Icon: CalendarPlus },
            { id: 2, label: tr.navConfirm, Icon: CheckCircle2 },
            { id: 3, label: tr.navQueue, Icon: Clock3 },
          ].map(({ id, label, Icon }) => {
            const active = currentScreenId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveScreen(id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${
                  active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}
      {![9, 14].includes(currentScreenId) && (
        <footer
          className={`py-4 text-center text-xs text-slate-400 ${
            [1, 2, 3].includes(currentScreenId) ? 'bg-white pb-20 sm:bg-transparent sm:pb-4' : ''
          } ${isStaffPage && staffUser?.role !== 'owner' ? 'lg:pl-64' : ''}`}
        >
          <button
            type="button"
            onClick={() => setActiveScreen(14)}
            className="underline underline-offset-2 hover:text-slate-600"
          >
            {tr.privacyLink}
          </button>
        </footer>
      )}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
