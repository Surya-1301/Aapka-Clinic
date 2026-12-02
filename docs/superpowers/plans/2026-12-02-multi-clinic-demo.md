# Multi-Clinic Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add demo-only multi-clinic support to one app, with clinic-specific links, isolated clinic state, a platform-admin clinic setup flow, and per-clinic staff.

**Architecture:** Keep the existing Express/React app and JSON persistence, add a clinic directory that resolves a unique slug to its own state store, and scope API/SSE requests to that resolved clinic. Clinic pages use `/c/:clinicSlug/...`; the current unprefixed routes keep targeting the existing default clinic. A platform-admin page creates clinics, and each Malik can add staff inside their clinic.

**Tech Stack:** React 19, Express 5, Node.js built-in `node:test`, existing JSON file storage; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-multi-clinic-demo-design.md`

## Global Constraints

- One app deployment serves multiple clinics.
- The fixed demo OTP remains `1234`.
- Do not use this build with real patient information.
- Tenant routing prevents accidental state mixing in the normal UI, but it does not prevent a user from directly requesting another clinic's API when they know its slug.
- The existing `data/clinic.json` remains the state for the default clinic, registered as `aapka-clinic`; it must not be overwritten during setup.
- New clinic state starts with clinic-specific settings, a starter doctor, the Malik account entered during creation, and empty patients, visits, and tokens.
- The workspace is not a Git repository; do not include commit steps.

---

## File Map

| File | Responsibility |
|---|---|
| `server/store.js` | Keep clinic operations in `ClinicStore`; allow a store to load/save a specified tenant state file and create empty tenant data. |
| `server/clinicDirectory.js` | Persist clinic metadata, resolve slugs, create clinics, and return a clinic's store. |
| `server/clinicDirectory.test.js` | Verify default clinic preservation, slug validation, new-clinic initialization, and tenant file isolation. |
| `server/index.js` | Export an app factory for API tests and route all API/SSE operations through a clinic-resolved store. |
| `server/index.test.js` | Exercise tenant-scoped API behavior, demo admin creation, default-route compatibility, and SSE isolation. |
| `src/navigation.js` | Parse clinic-prefixed routes and produce clinic-prefixed screen links while preserving current default routes. |
| `src/navigation.test.js` | Cover clinic slugs, prefixed screen paths, legacy routes, and invalid paths. |
| `src/api.js` | Add clinic slug to all clinic API requests and add admin/clinic-staff API calls. |
| `src/App.jsx` | Resolve the active clinic from the URL, load only that clinic state, scope SSE, clear clinic-specific browser state on tenant changes, and route the admin page without loading patient state. |
| `src/screens/PlatformAdminScreen.jsx` | List clinic links and create a clinic with its first Malik account using the clearly labeled demo credentials. |
| `src/screens/MalikAuthScreens.jsx` | Show the current clinic in staff login and add clinic-scoped staff creation to Malik Settings. |
| `src/screens/PatientScreens.jsx` | Pass the active clinic slug to token booking and cancellation API calls. |
| `src/screens/ReceptionScreens.jsx` | Pass the active clinic slug to token and patient API calls. |
| `src/screens/DoctorTvScreens.jsx` | Pass the active clinic slug to queue and visit API calls. |
| `docs/multi-clinic-demo.md` | Explain clinic setup, clinic-specific links, demo credentials, storage limitations, and the prohibition on real patient data. |

## Task 1: Create a Clinic Directory and Independent State Stores

**Files:**
- Create: `server/clinicDirectory.js`
- Create: `server/clinicDirectory.test.js`
- Modify: `server/store.js`

**Interfaces:**
- `createClinicDirectory({ dataDir })` returns:
  - `listClinics()` → clinic metadata only.
  - `getClinic(slug)` → active clinic metadata plus its `ClinicStore`, or throws a typed not-found/inactive error.
  - `createClinic({ name, slug, ownerName, ownerPhone })` → newly persisted metadata.
- `ClinicStore` accepts a state-file path while retaining existing methods and the default `store` export for existing callers.
- `createEmptyClinicData(clinicName, owner)` returns clinic settings, one starter doctor, only that clinic's owner staff entry, and empty `patients`, `tokens`, and `weeklyStats`.

- [ ] **Step 1: Write failing directory tests**

Create tests for:

```js
test('registers the existing clinic without changing its state file', () => {
  const before = fs.readFileSync(defaultStateFile, 'utf8');
  const directory = createClinicDirectory({ dataDir });
  assert.equal(directory.getClinic('aapka-clinic').store.data.settings.clinicName, 'Aapka Clinic');
  assert.equal(fs.readFileSync(defaultStateFile, 'utf8'), before);
});

test('creates independent empty state for clinics with unique slugs', () => {
  const directory = createClinicDirectory({ dataDir });
  directory.createClinic({ name: 'Green Clinic', slug: 'green-clinic', ownerName: 'Asha', ownerPhone: '9000000001' });
  directory.createClinic({ name: 'Blue Clinic', slug: 'blue-clinic', ownerName: 'Ravi', ownerPhone: '9000000002' });
  directory.getClinic('green-clinic').store.updateSettings({ clinicName: 'Green Updated' });
  assert.equal(directory.getClinic('blue-clinic').store.data.settings.clinicName, 'Blue Clinic');
  assert.deepEqual(directory.getClinic('blue-clinic').store.data.patients, []);
});
```

Also test that duplicate/invalid slugs are rejected, and malformed existing JSON produces an explicit error rather than resetting data. Use a fresh `node:os` temporary directory per test and remove only that resolved test directory in `t.after`.

- [ ] **Step 2: Run the directory tests and verify the expected failures**

Run: `node --test server/clinicDirectory.test.js`

Expected: FAIL because the directory factory and tenant store support do not exist yet.

- [ ] **Step 3: Implement tenant state storage**

In `server/store.js`, parameterize `ClinicStore` with a state file path, export the class and `createEmptyClinicData`, and keep `store` bound to the existing `data/clinic.json`. Do not catch parse/read failures for an existing file and then overwrite it with initial data.

In `server/clinicDirectory.js`, persist registry metadata in `data/clinics.json`; register `aapka-clinic` to the current `data/clinic.json` without rewriting it. Generate new tenant IDs with `node:crypto` and store new state under `data/clinics/<stable-id>.json`. Normalize and validate slugs before writing, reject duplicates, and never use a user-provided slug as a path.

- [ ] **Step 4: Run directory tests and the existing suite**

Run: `node --test server/clinicDirectory.test.js`

Expected: PASS for default preservation, empty tenant initialization, slug validation, duplicate rejection, and corrupted-file handling.

Run: `npm test`

Expected: all existing navigation tests and new directory tests PASS.

## Task 2: Scope API Routes, Admin Setup, and Live Streams by Clinic

**Files:**
- Modify: `server/index.js`
- Create: `server/index.test.js`
- Use: `server/clinicDirectory.js`
- Use: `server/store.js`

**Interfaces:**
- Export `createApp({ clinicDirectory })` from `server/index.js`; when the file is run directly, create the default directory and listen on `process.env.PORT || 3000`.
- Clinic routes use `/api/clinics/:slug/...`; each handler resolves `slug` once and uses only the returned store.
- `GET /api/admin/clinics` returns clinic metadata only.
- `POST /api/admin/clinics` accepts `{ adminPhone, adminOtp, name, slug, ownerName, ownerPhone }`, verifies the demo admin phone `9999999999` and OTP `1234`, then creates a clinic.
- `GET /api/clinics/:slug/staff` returns that clinic's staff list for the Settings screen; staff is not added to the public clinic-state snapshot.
- `POST /api/clinics/:slug/staff` adds staff to only that clinic; accepted roles are `reception`, `doctor`, and `malik`, and doctor staff must refer to an existing doctor in that clinic.
- Existing unprefixed clinic API endpoints remain aliases to `aapka-clinic`.

- [ ] **Step 1: Write failing API isolation tests**

Start `createApp` on an ephemeral port with a temporary clinic directory. Test:

1. `GET /api/clinics/green-clinic/state` returns Green Clinic's name and `GET /api/clinics/blue-clinic/state` returns Blue Clinic's name.
2. `PATCH /api/clinics/green-clinic/settings` changes only Green Clinic.
3. Staff login and staff listing on a clinic path return only that clinic's staff.
4. Adding staff, booking/updating tokens, adding a patient visit, changing settings, and resetting one clinic do not mutate another clinic.
5. Unknown/inactive slugs return 404 and do not fall back to the default clinic.
6. `POST /api/admin/clinics` rejects incorrect demo credentials and creates an isolated clinic with correct credentials.
7. `/api/state` still returns the default clinic.
8. A Green Clinic SSE subscriber receives Green updates, while a Blue Clinic subscriber receives none of those events.

- [ ] **Step 2: Run the API tests and verify the expected failures**

Run: `node --test server/index.test.js`

Expected: FAIL because `createApp` and clinic-prefixed API routes are not implemented.

- [ ] **Step 3: Refactor the server for testable app creation**

Move route registration into `createApp({ clinicDirectory })`. Keep `app.listen` in the direct-run path only, so importing the app in tests does not bind a port. Use shared handler functions for legacy default aliases and tenant-prefixed routes to avoid divergent behavior.

- [ ] **Step 4: Make every clinic route use the resolved store**

Scope state, token create/update, doctor queue advancement, patient visits, settings, doctor add/remove, staff login, staff add, and reset to the clinic resolved from the route. Validate referenced patient, token, doctor, and staff IDs inside that same store. Return explicit 404 for an unknown clinic; preserve existing validation response shapes for clinic data errors.

- [ ] **Step 5: Scope server-sent events**

Replace the global SSE set with a map keyed by clinic slug. Send each stream its own initial snapshot and broadcast mutations only to that clinic's connected clients. Remove disconnected clients from the matching set.

- [ ] **Step 6: Run API and full test suites**

Run: `node --test server/index.test.js`

Expected: PASS, including a stream test that observes a Green Clinic mutation on Green's stream and no event on Blue's stream.

Run: `npm test`

Expected: all tests PASS.

## Task 3: Add Clinic-Aware Routing and Client API Calls

**Files:**
- Modify: `src/navigation.js`
- Modify: `src/navigation.test.js`
- Modify: `src/api.js`
- Modify: `src/App.jsx`
- Modify: `src/screens/PatientScreens.jsx`
- Modify: `src/screens/ReceptionScreens.jsx`
- Modify: `src/screens/DoctorTvScreens.jsx`
- Modify: `src/screens/MalikAuthScreens.jsx`

**Interfaces:**
- `DEFAULT_CLINIC_SLUG` is `'aapka-clinic'`.
- `getClinicSlugFromPath(pathname)` returns the route slug or the default slug for legacy paths.
- `getClinicPath(screenId, clinicSlug)` returns `/c/${clinicSlug}${screen.path}`.
- `getScreenIdFromPath(pathname)` resolves both clinic-prefixed and existing unprefixed paths.
- Every clinic API helper accepts `clinicSlug` as its first argument; the active slug is passed from `App` to the screens that invoke API helpers.

- [ ] **Step 1: Write route helper tests**

Add assertions that:

```js
assert.equal(getClinicSlugFromPath('/c/green-clinic/booking'), 'green-clinic');
assert.equal(getClinicSlugFromPath('/booking'), 'aapka-clinic');
assert.equal(getScreenIdFromPath('/c/green-clinic/booking'), 1);
assert.equal(getScreenIdFromPath('/c/green-clinic/reception'), 4);
assert.equal(getScreenIdFromPath('/c/green-clinic/login'), 12);
assert.equal(getScreenIdFromPath('/reception'), 4);
assert.equal(getClinicPath(4, 'green-clinic'), '/c/green-clinic/reception');
```

- [ ] **Step 2: Run navigation tests and verify the expected failures**

Run: `node --test src/navigation.test.js`

Expected: FAIL because clinic slug/path helpers do not exist.

- [ ] **Step 3: Implement clinic-aware path parsing**

Add the constants/helpers in `src/navigation.js`; preserve role checks, public route behavior, `/screen/:id` compatibility, and the current unprefixed route mapping to the default clinic.

- [ ] **Step 4: Add tenant paths to API helpers and callers**

Change clinic API URLs to `/api/clinics/${clinicSlug}/...`. Update screen props and API calls so booking, status changes, queue actions, patient visits, settings, doctor management, login, reset, and staff creation always pass the active slug. Keep admin API helpers separate from clinic API helpers.

- [ ] **Step 5: Make `App` load one tenant at a time**

Resolve slug from `window.location.pathname`; use it for initial state, EventSource, and all screen actions. When the slug changes, close the old stream, clear the old clinic's selected patient/token/staff state, then fetch the new tenant. Do not fall back to default clinic state after a missing-slug error.

Route `/admin/clinics` before starting a clinic state fetch, so the platform-admin page does not load a clinic patient snapshot. Keep the existing unprefixed routes mapped to the default clinic.

- [ ] **Step 6: Run navigation tests and build**

Run: `node --test src/navigation.test.js`

Expected: PASS for prefixed and legacy paths.

Run: `npm run build`

Expected: Vite build completes successfully with all clinic API call sites passing a slug.

## Task 4: Add Clinic Admin and Per-Clinic Staff Setup UI

**Files:**
- Create: `src/screens/PlatformAdminScreen.jsx`
- Modify: `src/App.jsx`
- Modify: `src/screens/MalikAuthScreens.jsx`
- Modify: `src/api.js`
- Create: `docs/multi-clinic-demo.md`

**Interfaces:**
- `PlatformAdminScreen` uses `listClinics()` and `createClinic(payload)` from `src/api.js`.
- The create form submits clinic name, slug, Malik name/phone, and demo admin phone/OTP.
- Successful clinic creation displays its staff login and booking links using `/c/:slug/login` and `/c/:slug/booking`.
- Malik Settings uses `listStaff(clinicSlug)` to list the clinic's staff without adding staff phone numbers to the public state snapshot, and submits `{ name, phone, role, doctorId }` to the clinic-scoped staff endpoint.

- [ ] **Step 1: Add platform-admin UI**

Create the `/admin/clinics` screen with a visible demo-only warning, the seeded demo admin phone/OTP, a clinic list, and a create-clinic form. Show API validation errors inline and only show success after the server confirms creation. Display the clinic's generated login and booking links after creation.

- [ ] **Step 2: Add clinic staff management in Malik Settings**

Add a staff list and an add-staff form with name, 10-digit phone, role, and doctor selector when role is `doctor`. Validate required values in the form and rely on server validation for authoritative role and doctor checks. Refresh the staff list after successful creation; surface API errors without success-shaped fallbacks.

- [ ] **Step 3: Document setup and limitations**

In `docs/multi-clinic-demo.md`, explain the admin demo credentials, creating each clinic, sharing clinic-specific login/booking links, clinic-scoped staff, where JSON state is stored, the single-process/persistent-disk requirement, and the warning not to use real patient information.

- [ ] **Step 4: Run all tests and build**

Run: `npm test`

Expected: all navigation, directory, and API isolation tests PASS.

Run: `npm run build`

Expected: production build succeeds.

- [ ] **Step 5: Smoke-test both tenants**

Run the app and verify:

1. Create two clinics in `/admin/clinics`; each gets a unique slug and links.
2. Open each clinic's booking link, book a token in one, and verify the other clinic's queue remains unchanged.
3. Log into each clinic with its own Malik/staff phone and add a staff member; confirm the staff appears only in that clinic.
4. Open `/booking` and `/login`; confirm the current default clinic still loads.
5. Confirm an unknown slug shows an explicit error and the admin page does not request clinic patient state.

Expected: every tenant shows only its own state in the normal app flow, with the demo-only security warning visible.
