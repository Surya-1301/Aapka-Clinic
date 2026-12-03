import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createServer } from 'vite';

test('loads patient screens from User and clinic-team screens from Admin', async (t) => {
  const vite = await createServer({
    configFile: path.resolve('frontend/vite.config.js'),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  t.after(() => vite.close());

  const patientScreens = await vite.ssrLoadModule('/src/User/PatientScreens.jsx');
  const receptionScreens = await vite.ssrLoadModule('/src/Admin/ReceptionScreens.jsx');
  const doctorScreens = await vite.ssrLoadModule('/src/Admin/DoctorTvScreens.jsx');
  const adminScreens = await vite.ssrLoadModule('/src/Admin/ClinicAdminScreens.jsx');
  const clinicAppShell = await vite.ssrLoadModule('/src/Admin/ClinicAppShell.jsx');

  assert.equal(typeof patientScreens.TokenBookingScreen, 'function');
  assert.equal(typeof receptionScreens.TodayQueueScreen, 'function');
  assert.equal(typeof doctorScreens.NextPatientScreen, 'function');
  assert.equal(typeof adminScreens.DailyReportScreen, 'function');
  assert.equal(typeof adminScreens.StaffLoginScreen, 'function');
  assert.equal(typeof clinicAppShell.default, 'function');
});
