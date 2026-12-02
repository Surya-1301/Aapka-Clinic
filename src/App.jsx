import React, { useState, useEffect } from 'react';
import { Stethoscope, CheckCircle2 } from 'lucide-react';
import { fetchState, resetDemoData } from './api.js';
import ClinicAppShell from './components/ClinicAppShell.jsx';
import {
  SCREENS,
  getAccessibleScreenId,
  getScreenIdForRole,
  getScreenIdFromPath,
  isPublicScreen,
} from './navigation.js';
import {
  TokenBookingScreen,
  TokenConfirmScreen,
  LiveQueueScreen,
} from './screens/PatientScreens.jsx';
import PortalLandingScreen from './screens/PortalLandingScreen.jsx';
import {
  AajKiListScreen,
  WalkInEntryScreen,
  PatientSearchScreen,
} from './screens/ReceptionScreens.jsx';
import {
  NextPatientScreen,
  PatientHistoryScreen,
  TVScreen,
} from './screens/DoctorTvScreens.jsx';
import {
  RozKiReportScreen,
  SettingsScreen,
  StaffLoginScreen,
} from './screens/MalikAuthScreens.jsx';

function readStoredJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [state, setState] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [sseConnected, setSseConnected] = useState(false);
  const [activeScreen, setActiveScreenState] = useState(() =>
    getScreenIdFromPath(window.location.pathname)
  );
  const [activeToken, setActiveToken] = useState(() => readStoredJson('aapka_clinic_active_token'));
  const [selectedPatient, setSelectedPatient] = useState(() =>
    readStoredJson('aapka_clinic_selected_patient')
  );
  const [staffUser, setStaffUser] = useState(() => readStoredJson('aapka_clinic_staff_user'));
  const [toast, setToast] = useState('');

  function setActiveScreen(id) {
    const meta = SCREENS.find((screen) => screen.id === id);
    if (!meta) return;

    setActiveScreenState(id);
    if (window.location.pathname + window.location.search !== meta.path) {
      window.history.pushState({ screenId: id }, '', meta.path);
    }
  }

  useEffect(() => {
    const onPopState = () => {
      setActiveScreenState(getScreenIdFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const accessibleScreen = getAccessibleScreenId(activeScreen, staffUser);
    if (accessibleScreen === activeScreen) return;

    const meta = SCREENS.find((screen) => screen.id === accessibleScreen);
    if (!meta) return;
    setActiveScreenState(accessibleScreen);
    window.history.replaceState({ screenId: accessibleScreen }, '', meta.path);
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
      if (staffUser) localStorage.setItem('aapka_clinic_staff_user', JSON.stringify(staffUser));
      else localStorage.removeItem('aapka_clinic_staff_user');
    } catch {
      // ignore storage errors
    }
  }, [staffUser]);

  function notify(msg) {
    setToast(msg);
  }

  function handleLogout() {
    setStaffUser(null);
    setActiveScreen(12);
    notify('Logout ho gaye.');
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    fetchState()
      .then((data) => {
        setState(data);
        setLoadError('');
      })
      .catch((err) => {
        console.error(err);
        setLoadError(err.message || 'Server se connect nahi ho pa raha hai.');
      });

    const es = new EventSource('/api/stream');
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);
    es.addEventListener('state', (e) => {
      try {
        setState(JSON.parse(e.data));
        setLoadError('');
        setSseConnected(true);
      } catch {
        // ignore parse errors
      }
    });
    return () => es.close();
  }, []);

  async function handleReset() {
    try {
      const fresh = await resetDemoData();
      setState(fresh);
      setActiveToken(null);
      setSelectedPatient(null);
      notify('Demo data reset ho gaya!');
    } catch (err) {
      notify(err.message || 'Reset failed');
    }
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 text-center text-sm font-semibold text-slate-600">
          <Stethoscope className="h-6 w-6 animate-pulse text-emerald-600" />
          <span>{loadError || 'Aapka Clinic load ho raha hai...'}</span>
          {loadError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Dobara Try Karein
            </button>
          )}
        </div>
      </div>
    );
  }

  const currentScreenId = getAccessibleScreenId(activeScreen, staffUser);
  const isStaffPage = currentScreenId !== 12 && !isPublicScreen(currentScreenId);
  const screenContent = (
    <>
      {currentScreenId === 13 && <PortalLandingScreen onNavigate={setActiveScreen} />}
      {currentScreenId === 1 && (
        <TokenBookingScreen
          state={state}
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
          activeToken={activeToken}
          onSelectToken={(token) => setActiveToken(token)}
          onNotify={notify}
        />
      )}
      {currentScreenId === 4 && <AajKiListScreen state={state} onNotify={notify} />}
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
      {currentScreenId === 9 && <TVScreen state={state} />}
      {currentScreenId === 10 && <RozKiReportScreen state={state} onNotify={notify} />}
      {currentScreenId === 11 && <SettingsScreen state={state} onNotify={notify} />}
      {currentScreenId === 12 && (
        <StaffLoginScreen
          currentUser={staffUser}
          onNotify={notify}
          onNavigate={setActiveScreen}
          onLoginSuccess={(user) => {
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
          sseConnected={sseConnected}
          onNavigate={setActiveScreen}
          onLogout={handleLogout}
          onResetDemo={handleReset}
        >
          {screenContent}
        </ClinicAppShell>
      ) : (
        <main
          className={`min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50/40 px-4 py-8 ${
            currentScreenId === 12 ? 'flex items-center justify-center' : ''
          }`}
        >
          {screenContent}
        </main>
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
