# Aapka Clinic

[![GitHub release](https://img.shields.io/github/v/release/Surya-1301/Aapka-Clinic)](https://github.com/Surya-1301/Aapka-Clinic/releases)
[![Live site](https://img.shields.io/website?url=https%3A%2F%2Faapka-clinic.pages.dev&label=live%20site)](https://aapka-clinic.pages.dev)
[![Android app](https://img.shields.io/badge/Android-APK_download-3DDC84?logo=android&logoColor=white)](https://github.com/Surya-1301/Aapka-Clinic/releases)
[![License](https://img.shields.io/github/license/Surya-1301/Aapka-Clinic)](LICENSE)

**Real-time clinic queue & OPD management platform — online token booking, live queue tracking, reception desk, doctor console, waiting-room TV display, and clinic analytics.**

Built for fast walk-in and online OPD workflows with instant Server-Sent Events (SSE) synchronization across every screen.

<div align="center">

| 🏥 Patient Portal | 🖥️ Staff Workspace | 📺 Waiting Room TV |
|---|---|---|
| Online booking & live queue | Reception, Doctor, Admin & Owner | Live token & bilingual voice callouts |

</div>

---

## Design & UX

Aapka Clinic is crafted for speed on both clinic desktops and patient phones:

- **Responsive Role-Aware Shell**: Desktop sidebar for **Doctor**, **Reception**, and **Clinic Admin**, and a compact mobile bottom navigation bar for **Patient**, **Reception**, and **Doctor** views.
- **Role-Based Access Control**: Dedicated workspaces and route protection for **Reception**, **Doctor**, **Clinic Admin**, and **Owner** roles.
- **Multi-Language Support (English / Hindi)**: `EN / हिं` toggle on the Patient Portal and Waiting-Room TV Display, including Hindi (`hi-IN`) and English (`en-IN`) voice announcements.
- **Global Patient & Clinic Search**: Instant header search bar to look up patients by name or mobile number (or clinics by name/ID for Owners).
- **Unified Staff Login**: Single **Email or Mobile + Password** login with per-staff salted password hashing, HMAC-signed tokens, and rate limiting.
- **Real-Time Live Sync**: All queue updates, walk-ins, arrivals, doctor breaks, clinic edits, and doctor callouts broadcast immediately via SSE (`text/event-stream`).

---

## Android App

Aapka Clinic also ships native Android builds wrapped with **Capacitor 9**:

- **Patient App** (`npm run cap:sync`): Dedicated booking, confirmation, and live queue experience (`VITE_APP_MODE=patient`).
- **Doctor / Staff App** (`npm run cap:sync:doctor`): Staff login and clinic workspace (`VITE_APP_MODE=doctor`).

---

## Features

### Patient Portal

<div align="center">

| Feature | What it does |
|---|---|
| Token Booking | Select clinic & doctor/OPD, choose Today or Tomorrow, view live wait estimate, and book an online token |
| Token Confirmation | View confirmed token number, estimated time, WhatsApp share link, and cancel option |
| Live Queue | Real-time `NOW SERVING` display, ahead-of-you counter, progress bar, `EN / हिं` toggle, and turn reminder toggle |

</div>

### Reception Desk

| Feature | What it does |
|---|---|
| Today's Queue | Filter by Today/Tomorrow, doctor, search, or active status; mark patients arrived, send into cabin, mark no-show, or cancel |
| Walk-in Entry | Register walk-in patients, generate the next token number, print slip, or send SMS confirmation |
| Header Patient Search | Search any patient by name or phone from the top bar and open their visit history |

### Doctor & Waiting Room

| Feature | What it does |
|---|---|
| Patient Queue | View current patient & visit count, preview upcoming tokens with arrival indicators, advance (`NEXT`), skip (`Skip / Hold`), or toggle **Take Break / Resume Queue** |
| Patient History | View chronological visit timeline, add visit notes/advice, print **Visit Summary / Prescription PDF**, and schedule **Follow-up** tokens via calendar |
| TV Display | High-contrast waiting-room screen with `NOW SERVING`, `UP NEXT`, live clock, `EN / हिं` toggle, Hindi/English Web Speech voice announcements, and fullscreen toggle |

### Clinic Admin & Owner

| Feature | What it does |
|---|---|
| Daily Report | Today's patient count, average wait time, online vs. walk-in breakdown, 7-day chart, and one-click PDF/XLS export |
| Settings | Edit **Clinic details** (name, specialty, address, phone, email), toggle online token booking, set daily token limit & OPD timing, manage doctors, and manage staff accounts |
| Owner Dashboard | Monitor clinics across the network, open clinic dashboards, register/remove clinics, edit owner profile, and change password |
| Staff Login | Sign in with Email or Mobile + Password; redirects each role to its home workspace |
| Privacy & Legal Terms | DPDP Act 2023-aligned privacy notice, Data Principal rights, security practices, and legal terms |

---

## How It Works

**Live SSE synchronization.** The Express backend (`backend/index.js`) maintains a `/api/stream` Server-Sent Events endpoint. Whenever a token is booked, updated, advanced by a doctor, or clinic settings change, the server broadcasts the updated state snapshot to all connected clients.

**Self-Hosted PostgreSQL + Local JSON Fallback.** Production persistence uses **PostgreSQL 16** (`backend/postgresStore.js`) hosted on the Oracle Cloud VM with an attached **100 GB Always Free Block Volume** (`/mnt/pgdata`) and in-memory snapshot caching invalidated on writes. When PostgreSQL environment variables (`DATABASE_URL`, `POSTGRES_URL`, or `PG*`) are not set, the backend automatically falls back to local JSON persistence (`backend/data/clinic.json`) via `ClinicStore` (`backend/store.js`).

---

## Tech Stack

### Frontend

- **React 19** + **Vite 8**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Lucide React** — Icons
- **Capacitor 9** — Native Android wrapper

### Backend (`backend/`)

- **Node.js** + **Express 5** — REST API, SSE stream & static serving
- **PostgreSQL 16** (`pg`) — Self-hosted production relational database (with local JSON fallback)
- **Server-Sent Events (SSE)** — Real-time state streaming
- **Node.js Test Runner** (`node --test`) — Unit & integration tests

---

## Project Structure

```txt
Aapka-Clinic/
├─ backend/
│  ├─ aiVoiceAgent.js              # AI voice call booking helper
│  ├─ auth.js                      # Password hashing, HMAC tokens & login rate limiting
│  ├─ callBooking.js               # Phone / IVR (Twilio, Exotel, Vapi) booking helpers
│  ├─ demoCleanup.js               # Demo record cleanup migration
│  ├─ dev.js                       # Runs Express API (3001) + Vite dev server (3000)
│  ├─ index.js                     # Express REST API, SSE stream & static frontend server
│  ├─ postgresStore.js             # PostgreSQL store with snapshot caching & storage metrics
│  ├─ schema.postgres.sql          # PostgreSQL table definitions & indexes
│  ├─ store.js                     # Store selector (PostgreSQL or local JSON fallback)
│  └─ *.test.js                    # Backend unit tests
├─ frontend/
│  ├─ public/
│  │  └─ _redirects                # Cloudflare Pages SPA fallback routing
│  ├─ index.html                   # App entry HTML
│  ├─ vite.config.js               # Vite + React + Tailwind config & /api proxy
│  └─ src/
│     ├─ Admin/
│     │  ├─ ClinicAppShell.jsx     # Role-aware staff shell & header search
│     │  ├─ ClinicAdminScreens.jsx # Daily report, settings & staff login
│     │  ├─ DoctorTvScreens.jsx    # Patient queue, history, PDF print & TV display
│     │  └─ ReceptionScreens.jsx   # Today's queue, walk-in entry & patient search
│     ├─ Owner/
│     │  ├─ OwnerDashboard.jsx     # Multi-clinic owner workspace
│     │  └─ clinicScope.js         # Clinic-scoped staff & report helpers
│     ├─ User/
│     │  └─ PatientScreens.jsx     # Token booking, confirmation & live queue
│     ├─ App.jsx                   # Root router & SSE state manager
│     ├─ PortalLandingScreen.jsx   # Public portal chooser
│     ├─ PrivacyTermsScreen.jsx    # DPDP Act 2023 Privacy & Legal Terms
│     ├─ api.js                    # Backend API client
│     ├─ i18n.js                   # English / Hindi translations & voice helpers
│     ├─ navigation.js             # Routes & role-based access control
│     └─ *.test.js                 # Frontend unit tests
├─ android/                        # Capacitor Android project
├─ .github/workflows/              # Oracle VM backend deploy & APK build workflows
├─ package.json
├─ LICENSE
└─ README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**
- **PostgreSQL** 14+ (optional for local dev; leave unset to use local JSON storage)

### 1. Clone the repository

```bash
git clone https://github.com/Surya-1301/Aapka-Clinic.git
cd Aapka-Clinic
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Create a `.env` file on the **backend** (never expose backend secrets to Cloudflare Pages):

```env
PORT=3000
DATABASE_URL=postgres://<db_user>:<db_password>@127.0.0.1:5432/aapka_clinic
AUTH_SECRET=<long-random-secret>
PG_MAX_STORAGE_MB=102400

# Optional: seeds the initial owner account only if no owner exists yet
OWNER_EMAIL=<owner@example.com>
OWNER_PHONE=<10-digit-phone>
OWNER_PASSWORD=<strong-password>
```

Leave `DATABASE_URL` (and `POSTGRES_URL` / `PG*`) unset to use local JSON storage during development. Tables are created automatically on first startup.

### 4. Run in development

Start both the Express backend (`3001`) and Vite dev server (`3000`, proxying `/api` to `3001`):

```bash
npm run dev
```

Open http://localhost:3000

### 5. Production build & run

```bash
npm run build
npm start
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Express backend (`3001`) + Vite dev server (`3000`) |
| `npm run build` | Build frontend into `frontend/dist/` |
| `npm start` | Start production Express server (`PORT=3000`) |
| `npm test` | Run all Node.js unit & integration tests |
| `npm run cap:sync` | Build patient app & sync Capacitor Android project |
| `npm run build:doctor` | Build doctor app bundle (`dist-doctor`) |

---

## Deployment

| Component | Platform | Notes |
|---|---|---|
| **Frontend (Web)** | **Cloudflare Pages** | Build: `npm run build`, Output: `frontend/dist`, Env: `VITE_API_BASE_URL` |
| **Backend API** | **Oracle Cloud VM (PM2)** | Auto-deploys on push to `main` via `.github/workflows/deploy-backend-oracle.yml` |
| **Database** | **PostgreSQL 16 (same Oracle VM)** | Stored on attached 100 GB Always Free Block Volume (`/mnt/pgdata`) |
| **Android APKs** | **GitHub Actions → Releases** | Manual `workflow_dispatch` builds for Doctor (`build-apk.yml`) & Patient (`build-patient-apk.yml`) |

### Database backups (Oracle VM)

```bash
pg_dump "$DATABASE_URL" > ~/aapka-backup-$(date +%F).sql
```

---


## Privacy & Data Protection

- **DPDP Act 2023**: Collects only essential OPD and staff authentication data on the basis of explicit consent.
- **Security**: HTTPS transport, per-staff salted password hashing, HMAC-signed auth tokens, and role-based access control.
- Full details: `/privacy`

---

## License

MIT — see [LICENSE](LICENSE).
