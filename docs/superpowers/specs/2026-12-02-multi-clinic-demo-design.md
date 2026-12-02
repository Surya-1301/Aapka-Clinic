# Multi-Clinic Demo Design

## Goal

Run several clinics from one deployed Aapka Clinic app while making the normal
app flow show and update only the clinic identified by its link. A platform
admin can create clinics, and each clinic can manage its own staff.

This is a demo-only tenant separation feature. It is not suitable for real
patient information.

## Approved scope

- One app deployment serves multiple clinics.
- Each clinic has a unique slug and links such as
  `/c/green-clinic/booking` and `/c/green-clinic/login`.
- `/admin/clinics` provides a platform-admin area to create and list clinics.
- Creating a clinic collects its name, a unique slug, and the first Malik
  account's name and phone number.
- Each clinic's Malik can add clinic staff by name, phone, and role; doctor
  staff can be associated with a doctor.
- Existing screens and demo flows continue to work for the current clinic.
- The fixed demo OTP remains `1234`.

## Approaches considered

1. **One app with per-clinic JSON state (selected):** Smallest change for this
   demo and works with the existing JSON store. It is limited to one server
   process and is not appropriate for real patient data or production
   concurrency.
2. **One app with a tenant-aware database:** Better foundation for production,
   but requires database setup and production-grade authentication; outside
   this demo's scope.
3. **Separate deployment per clinic:** Does not meet the requirement for one
   shared app.

## Tenant and storage model

- A clinic registry stores each clinic's stable ID, display name, unique slug,
  and active status.
- The existing `data/clinic.json` remains the state for the default clinic,
  registered as `aapka-clinic`; it must not be overwritten during setup.
- Newly created clinics receive independent state files keyed by generated
  stable IDs, not user-provided slugs. This prevents a slug from becoming a
  filesystem path.
- New clinic state starts with clinic-specific settings, a starter doctor, the
  Malik account entered during creation, and empty patients, visits, and
  tokens. It must not copy patient history or tokens from the default clinic.
- Clinic slugs are unique and immutable in this demo. Inactive clinics return
  a clear unavailable response and cannot be used for booking or staff work.
- Clinic staff management operates only on the active clinic's staff list.

## Routing and request flow

- All clinic pages use the `/c/:clinicSlug/...` prefix, including staff pages,
  patient booking, queue, confirmation, and TV pages.
- The existing unprefixed clinic routes continue to resolve to the default
  `aapka-clinic` so current demo links do not break.
- Clinic API endpoints include the clinic slug. The server validates the slug
  against the registry before loading that clinic's state.
- Every read and mutation—including token booking and status changes, visits,
  settings, doctor/staff management, reset, and state retrieval—uses only the
  resolved clinic store.
- Server-sent events are grouped by clinic; an update is broadcast only to
  clients connected to that clinic's stream.
- Changing clinic context clears clinic-specific client state such as the
  selected patient and active token.
- The platform-admin area can create and list clinic metadata but cannot read
  clinic patient or queue state.

## Authentication and security limits

- Staff login is resolved within the clinic in the current link. Identical
  phone numbers in different clinics represent separate demo accounts.
- Platform admin access is separate from clinic Malik access.
- The demo platform-admin account uses phone `9999999999` and the fixed OTP
  `1234`; these are demo credentials, not secure authentication.
- The current fixed OTP and browser-stored staff identity are not
  authentication. Tenant routing prevents accidental state mixing in the
  normal UI, but it does not prevent a user from directly requesting another
  clinic's API when they know its slug.
- Do not use this build with real patient information. Before production, add
  server-verified authentication and authorization bound to clinic membership,
  secure sessions, durable production storage, backups, and appropriate
  privacy/security review.

## Error behavior

- Unknown, inactive, or malformed clinic slugs return an explicit error and do
  not fall back to another clinic.
- Duplicate clinic slugs are rejected without creating a partial clinic.
- A clinic state file that cannot be read or parsed surfaces a server error;
  it must not silently initialize over existing data.
- Clinic creation must either create both the registry entry and initial state
  successfully, or report failure without exposing a half-created clinic.

## Compatibility and migration

- Register the existing `data/clinic.json` as the default clinic's state
  without resetting or replacing its contents.
- Preserve the current default-clinic routes and behavior while adding
  clinic-prefixed links.
- Existing data remains owned by the default clinic; it is never copied into a
  newly created clinic.

## Verification

- Unit tests cover slug generation/validation, duplicate clinic rejection,
  independent clinic state, and unknown/inactive clinic errors.
- API tests verify that state reads, patient visits, token operations,
  settings, staff login, and reset affect only the requested clinic.
- SSE tests verify that a clinic update is not sent to another clinic's
  subscribers.
- UI/routing tests cover clinic-prefixed staff and public routes, clinic
  switching state cleanup, platform-admin clinic creation, and legacy default
  routes.
- Run the existing test suite and production build after implementation.

## Out of scope

- Real OTP delivery, production authentication, or protection against a
  malicious user accessing another clinic's known slug.
- A production database, multi-process deployment, backups, audit logging, or
  regulatory/privacy compliance.
- Billing, clinic subscriptions, custom domains, or cross-clinic reporting.
- Migrating patient records between clinics.
