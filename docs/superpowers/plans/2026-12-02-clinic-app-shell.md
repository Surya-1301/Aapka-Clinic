# Aapka Clinic App Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the screen-picker prototype with a responsive clinic web app shell that organizes the existing screens by staff role while preserving public patient routes and current API behavior.

**Architecture:** Add a small, dependency-free navigation module for route metadata and role landing routes, then render staff workflows inside one shared responsive shell. Keep existing screen components and API/SSE flows; change their outer layout only where staff pages need to use the desktop canvas.

**Tech Stack:** React 19, Vite 8, Tailwind CSS 4, Express 5, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-02-clinic-app-shell-design.md`

## Global Constraints

- Keep the emerald/slate palette and existing Hindi/Hinglish copy.
- Keep the current Express API, JSON-backed demo state, API calls, and Server-Sent Events.
- Reuse the current path and browser-history handling; do not add a routing or UI dependency.
- Role-aware navigation is a UI convenience only; the existing demo login and API do not enforce authorization.
- Preserve the mobile-first booking and confirmation experience and fullscreen waiting-room TV.
- This workspace is not currently a Git repository; skip commit steps unless implementation is moved into a Git checkout.

---

## File Structure

- Create `src/navigation.js` for the shared screen catalog, public/staff classification, role navigation groups, and default routes.
- Create `src/navigation.test.js` for route normalization, direct URL resolution, and role landing behavior using `node:test`.
- Modify `package.json` to expose the built-in Node test runner as `npm test`; add no dependencies.
- Create `src/components/ClinicAppShell.jsx` for the responsive staff sidebar, clinic/live header, current user, logout, and nested screen content.
- Modify `src/App.jsx` to use the navigation module, make `/` the staff login, route by URL, preserve browser history, enforce client-side role routing, and choose shell versus public layouts.
- Modify `src/screens/ReceptionScreens.jsx`, `src/screens/DoctorTvScreens.jsx`, and `src/screens/MalikAuthScreens.jsx` only to make staff screen containers fit the full web workspace; retain patient-facing and TV presentation behavior.

## Task 1: Define And Test Navigation Rules

**Files:**
- Create: `src/navigation.js`
- Create: `src/navigation.test.js`
- Modify: `package.json`

**Interfaces:**
- `SCREENS`: the existing 12 screen records, retaining IDs and paths.
- `PUBLIC_SCREEN_IDS`: IDs `1`, `2`, `3`, and `9`.
- `getScreenIdFromPath(pathname)`: returns the screen ID for a known path or `/screen/:id`; maps `/` and unknown paths to login screen ID `12`.
- `getScreenIdForRole(role)`: returns `4` for reception, `7` for doctor, `10` for malik, and `12` for an unknown role.
- `getScreensForRole(role)`: returns the role’s staff screen records in navigation order.
- `isPublicScreen(screenId)`: returns whether a screen can be viewed without the staff shell.

- [ ] **Step 1: Add failing navigation tests**

Create `src/navigation.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getScreenIdForRole,
  getScreenIdFromPath,
  getScreensForRole,
  isPublicScreen,
} from './navigation.js';

test('resolves root, known paths, legacy screen links, and unknown paths', () => {
  assert.equal(getScreenIdFromPath('/'), 12);
  assert.equal(getScreenIdFromPath('/reception/'), 4);
  assert.equal(getScreenIdFromPath('/screen/9'), 9);
  assert.equal(getScreenIdFromPath('/not-a-screen'), 12);
});

test('maps each staff role to its landing screen and menu', () => {
  assert.equal(getScreenIdForRole('reception'), 4);
  assert.equal(getScreenIdForRole('doctor'), 7);
  assert.equal(getScreenIdForRole('malik'), 10);
  assert.deepEqual(getScreensForRole('reception').map((screen) => screen.id), [4, 5, 6]);
  assert.deepEqual(getScreensForRole('doctor').map((screen) => screen.id), [7, 8]);
  assert.deepEqual(getScreensForRole('malik').map((screen) => screen.id), [10, 11]);
});

test('keeps patient and waiting-room routes public, but not staff pages', () => {
  for (const screenId of [1, 2, 3, 9]) assert.equal(isPublicScreen(screenId), true);
  assert.equal(isPublicScreen(4), false);
  assert.equal(isPublicScreen(12), false);
});
```

- [ ] **Step 2: Run the tests and verify the missing module fails**

Run: `node --test src/navigation.test.js`
Expected: FAIL because `src/navigation.js` does not exist yet.

- [ ] **Step 3: Implement the navigation module and test script**

Move the existing 12 `SCREENS` records from `src/App.jsx` into `src/navigation.js`. Preserve their IDs and paths. Keep each role’s existing screen grouping; use the existing labels and role names. Implement the five exported interfaces above. Normalize trailing slashes before lookup, map invalid IDs to login, and retain `/screen/:id` compatibility for existing links.

Add `"test": "node --test"` to `package.json` scripts without changing dependencies.

- [ ] **Step 4: Run the navigation tests**

Run: `npm test`
Expected: all three tests pass.

## Task 2: Add The Shared Staff Shell And Role Guard

**Files:**
- Create: `src/components/ClinicAppShell.jsx`
- Test: `src/navigation.test.js`

**Interfaces:**
- `ClinicAppShell` props: `{ clinicName, staffUser, activeScreen, sseConnected, onNavigate, onLogout, children }`.
- `onNavigate(screenId)` uses the screen IDs defined in `src/navigation.js`.
- The shell uses `getScreensForRole(staffUser.role)` for its sidebar and highlights the item matching `activeScreen`.
- Add `getAccessibleScreenId(screenId, staffUser)` to `src/navigation.js`. It returns public screen IDs and login unchanged, returns a staff screen unchanged for a matching role, preserves reception’s patient-history detail route, redirects a logged-out user to `12`, and redirects a logged-in user from another role to their default screen.

- [ ] **Step 1: Add failing tests for role-based route resolution**

Add assertions to `src/navigation.test.js`:

```js
import { getAccessibleScreenId } from './navigation.js';

test('allows public routes and redirects staff routes by the active role', () => {
  assert.equal(getAccessibleScreenId(1, null), 1);
  assert.equal(getAccessibleScreenId(4, null), 12);
  assert.equal(getAccessibleScreenId(5, { role: 'reception' }), 5);
  assert.equal(getAccessibleScreenId(7, { role: 'reception' }), 4);
  assert.equal(getAccessibleScreenId(10, { role: 'unknown' }), 12);
});
```

- [ ] **Step 2: Run the tests and verify the missing route helper fails**

Run: `npm test`
Expected: FAIL because `getAccessibleScreenId` does not exist yet.

- [ ] **Step 3: Implement the role route helper and responsive staff shell**

In `src/navigation.js`, implement `getAccessibleScreenId` using `PUBLIC_SCREEN_IDS`, `getScreensForRole`, and `getScreenIdForRole`.

In `src/components/ClinicAppShell.jsx`, render a fixed-width sidebar on desktop and a dismissible menu drawer on small screens. Include the clinic name, live/sync status, role-filtered navigation, current staff name/role, logout control, and a content region. Use accessible button labels and `aria-expanded` for the mobile menu.

- [ ] **Step 4: Run navigation tests and build**

Run: `npm test && npm run build`
Expected: all route tests pass and Vite completes a production build.

## Task 3: Integrate URL-Driven App Routing

**Files:**
- Modify: `src/App.jsx`
- Test: `src/navigation.test.js`

- [ ] **Step 1: Switch the app to the navigation module**

In `src/App.jsx`:

1. Import the screen metadata and route helpers from `src/navigation.js`, removing the duplicate local screen catalog and route resolver.
2. Resolve `/` to screen `12` (staff login); preserve direct URL selection and `popstate` handling.
3. Keep screens `1`, `2`, `3`, and `9` outside the staff shell.
4. For staff screen routes, send logged-out users to `/login`; for a logged-in user visiting a different role’s staff route, navigate to that user’s default screen. This is client-side presentation behavior, not API authorization.
5. After login, use `getScreenIdForRole(user.role)` for the destination. On logout, clear the stored user and navigate to `/login`.
6. Render staff screens inside `ClinicAppShell`; render booking, confirmation, queue, login, and TV directly. Remove the 12-button prototype switcher and standalone/all-screens toggle.
7. Remove the `standalone` UI state and query-string toggle; route metadata determines whether a screen uses the staff shell.
8. Preserve the existing clinic state load, SSE connection, toast messages, screen-to-screen transitions, and demo reset action.

- [ ] **Step 2: Run route tests and build**

Run: `npm test && npm run build`
Expected: route tests pass and Vite completes a production build.

## Task 4: Adapt Staff Screens To The Web Workspace

**Files:**
- Modify: `src/screens/ReceptionScreens.jsx`
- Modify: `src/screens/DoctorTvScreens.jsx`
- Modify: `src/screens/MalikAuthScreens.jsx`

- [ ] **Step 1: Update staff screen outer containers**

Remove the thick phone-frame border and oversized rounded corners from staff screens. Give the reception list, walk-in form, and patient search responsive desktop widths; make the doctor panel and patient history use the workspace width; expand report and settings panels for desktop without stretching their inner data beyond readable measure.

Keep the staff login centered and compact, preserve the phone-oriented booking/confirmation/queue screens in `PatientScreens.jsx`, and leave `TVScreen`’s dark fullscreen design intact.

- [ ] **Step 2: Build and verify all modified screen modules**

Run: `npm run build`
Expected: build succeeds without JSX, import, or Tailwind compilation errors.

## Task 5: Smoke-Test The Complete Web App

**Files:**
- No additional files unless a defect is found.

- [ ] **Step 1: Start the API-backed app**

Run: `npm run dev`
Expected: Vite and the Express API start, the app loads state, and the live indicator connects.

- [ ] **Step 2: Preserve existing demo data before mutating smoke checks**

Before creating tokens or visit notes, copy `data/clinic.json` to a specifically named file under `$TMPDIR`. Do not use the app’s Reset Demo action. After the checks, stop the dev server, restore the exact backup to `data/clinic.json`, and remove only that named temporary backup.

- [ ] **Step 3: Verify public pages and route history**

Open `/booking`, `/confirm`, `/queue`, and `/tv` directly. Confirm they render without a staff sidebar; use booking to create a token, verify confirmation, then open the live queue. Check browser refresh and back/forward on these routes.

- [ ] **Step 4: Verify each staff role and navigation**

At `/`, confirm staff login appears. Sign in with each demo staff phone from `data/clinic.json` and OTP `1234`. Confirm reception sees `/reception`, doctor sees `/doctor`, and malik sees `/report`; each sidebar contains only its role’s pages. Open every sidebar page, then refresh and use back/forward. Confirm a direct staff URL without a logged-in demo user returns to login, and logging out returns to login.

- [ ] **Step 5: Verify existing API-backed interactions and final build**

Mark a patient arrived, advance the doctor queue, add a patient visit note, change a clinic setting, download the daily CSV, and confirm a state change appears on a second open page through SSE. Finish with:

Run: `npm test && npm run build`
Expected: all navigation tests pass and the production build succeeds.
