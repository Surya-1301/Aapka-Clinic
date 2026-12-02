# Aapka Clinic App Shell Design

## Goal

Turn the existing 12-screen clinic prototype into a cohesive, responsive web app while preserving its API-backed demo workflows and existing screen behavior.

## Routes and navigation

- `/` and `/login` show the staff login.
- After demo login, reception lands on `/reception`, doctors on `/doctor`, and malik on `/report`.
- Staff pages share a responsive shell with clinic name, live-sync status, current user, logout, and role-grouped navigation:
  - Reception: `/reception`, `/walk-in`, `/patients`; selecting a patient can open their history.
  - Doctor: `/doctor`, `/history`
  - Malik: `/report`, `/settings`
- Patient routes `/booking`, `/confirm`, and `/queue` remain directly reachable without the staff shell.
- `/tv` remains directly reachable and keeps its fullscreen behavior.
- Role-aware navigation is a UI convenience only. The existing demo login and API do not enforce authorization.

## Layout and interaction

- Use the available desktop canvas for staff workflows instead of wrapping every page in a phone-shaped frame.
- Provide a collapsible navigation drawer on narrow screens and persistent navigation on wider screens.
- Keep the emerald/slate palette and existing Hindi/Hinglish copy.
- Preserve the mobile-first booking and confirmation experience and fullscreen waiting-room TV.
- Reuse existing screen components and actions; limit layout changes to what is needed to fit the shared shell.

## Data flow and implementation boundaries

- Keep the current Express API, JSON-backed demo state, API calls, and Server-Sent Events.
- Reuse the current path and browser-history handling; do not add a routing or UI dependency.
- Preserve token booking/cancellation, arrival status, doctor queue advancement, patient visit notes, settings, report export, demo login, logout, and reset behavior.
- Support direct URLs, refresh, browser back/forward, and role-specific post-login landing routes.

## Validation

- Run `npm run build`.
- Smoke-test all 12 routes, direct navigation, refresh, back/forward, and responsive navigation.
- Verify representative API-backed actions and that live state updates continue to appear through the existing event stream.
