# Aapka Clinic

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![License](https://img.shields.io/badge/License-ISC-blue)](package.json)

**Real-time clinic queue & OPD management platform — online token booking, live queue tracking, reception desk, doctor console, waiting-room TV display, and clinic admin analytics.**

Built for fast walk-in and online OPD workflows with instant Server-Sent Events (SSE) synchronization across every screen.

<div align="center">

| 🏥 Patient Portal | 🖥️ Staff Workspace | 📺 Waiting Room TV |
|---|---|---|
| Online booking & live queue | Reception, Doctor & Admin | Live token & voice callouts |

</div>

---

## Design & UX

Aapka Clinic is built for speed on both clinic desktops and patient phones:

- **Mobile Full-Screen Experience**: Every patient, staff, login, and TV screen renders edge-to-edge full-screen on mobile viewports (`< 640px`) and switches to framed cards/panels on larger screens.
- **Role-Based Staff Workspace**: Dedicated navigation shell for **Reception**, **Doctor**, and **Clinic Admin** roles with automatic route protection.
- **Global Patient Search**: Instant header search bar across all staff screens to look up patients by name or mobile number and jump directly to their visit history.
- **Unified Staff Login**: Single **Email or Mobile + Password** login form for all clinic staff.
- **Real-Time Live Sync**: All queue updates, walk-ins, arrivals, and doctor callouts broadcast immediately via SSE (`text/event-stream`).

---

## Features

### Patient Portal (Public)

<div align="center">

| Screen | What it does |
|---|---|
| Token Booking (`/booking`) | Select clinic & doctor/OPD, choose Today or Tomorrow, view live wait estimate, and book an online token |
| Token Confirmation (`/confirm`) | View confirmed token number, estimated time, WhatsApp share link, and cancel option |
| Live Queue (`/queue`) | Real-time `NOW SERVING` display, ahead-of-you counter, progress bar, and turn reminder toggle |

</div>

### Reception Desk

| Screen | What it does |
|---|---|
| Today's Queue (`/reception`) | Filter by Today/Tomorrow, doctor, search, or active status; mark patients arrived, send into cabin, mark no-show, or cancel |
| Walk-in Entry (`/walk-in`) | Register walk-in patients, generate the next token number, print slip, or send SMS confirmation |
| Header Patient Search | Search any patient by name or phone from the top bar and open their visit history |

### Doctor & Waiting Room

| Screen | What it does |
|---|---|
| Next Patient Console (`/doctor`) | View current patient & visit count, preview upcoming tokens with arrival indicators, advance (`NEXT`) or skip (`Skip / Hold`) |
| Patient History (`/history`) | View chronological visit timeline and add new visit notes, symptoms, advice, and report attachments |
| TV Display (`/tv`) | High-contrast waiting-room screen with `NOW SERVING`, `UP NEXT`, live clock, optional Web Speech voice announcement, and fullscreen toggle |

### Clinic Admin

| Screen | What it does |
|---|---|
| Daily Report (`/report`) | Today's patient count, average wait time, online vs. walk-in breakdown, 7-day chart, and one-click CSV export |
| Settings (`/settings`) | Toggle online token booking, edit clinic name, daily token limit, OPD timing, and add or remove doctors |
| Staff Login (`/login`) | Sign in with Email or Mobile + Password; redirects each role to its home workspace |

---

## How It Works

**Live SSE synchronization.** The Express backend (`backend/index.js`) maintains a `/api/stream` Server-Sent Events endpoint. Whenever a token is booked, updated, advanced by a doctor, or clinic settings change, the server broadcasts the updated state snapshot to all connected clients.

**Sharded Azure SQL persistence.** When `AZURE_SQL_SHARD_0_CONNECTION_STRING` .. `AZURE_SQL_SHARD_9_CONNECTION_STRING` (or `AZURE_SQL_SHARD_<N>_*` credentials) are configured, the backend opens a separate `mssql.ConnectionPool` per database shard (`backend/azureSqlStore.js`), keeps schemas in sync from `backend/schema.sql`, routes reads/writes via a persistent `dbo.shard_directory` on `shard-0`, and caches snapshots/storage metrics to stay within Azure's free compute limits. Without Azure SQL credentials, it falls back to local JSON persistence (`backend/data/clinic.json`).

---

## Tech Stack

### Frontend

- **React 19** + **Vite 8**
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Lucide React** — Icons

### Backend (`backend/`)

- **Node.js** + **Express 5** — REST API & static asset serving
- **Azure SQL Database** (`mssql`) — Production SQL persistence (with local JSON fallback)
- **CORS** — Cross-origin support
- **Server-Sent Events (SSE)** — Real-time state streaming
- **Node.js Test Runner** (`node --test`) — Unit & integration tests

---

## Project Structure

```txt
aapka-clinic/
├─ backend/
│  ├─ data/
│  │  └─ clinic.json              # Local JSON fallback (auto-created when Azure SQL is not set)
│  ├─ azureSqlStore.js            # Azure SQL Database store (mssql)
│  ├─ schema.sql                  # Azure SQL table definitions
│  ├─ dataNormalization.test.js   # Shared normalization tests
│  ├─ dev.js                      # Runs Express API (3001) + Vite dev server (3000)
│  ├─ index.js                    # Express REST API, SSE stream & static frontend server
│  └─ store.js                    # Store selector (Azure SQL or local JSON)
├─ frontend/
│  ├─ public/
│  │  └─ _redirects               # Cloudflare Pages SPA fallback routing
│  ├─ index.html                  # App entry HTML
│  ├─ vite.config.js              # Vite + React + Tailwind config & /api proxy
│  └─ src/
│     ├─ Admin/
│     │  ├─ ClinicAppShell.jsx    # Role-aware staff shell & header patient search
│     │  ├─ ClinicAdminScreens.jsx# Daily report, settings & staff login
│     │  ├─ DoctorTvScreens.jsx   # Doctor console, patient history & TV display
│     │  └─ ReceptionScreens.jsx  # Today's queue, walk-in entry & patient search
│     ├─ User/
│     │  └─ PatientScreens.jsx    # Token booking, confirmation & live queue
│     ├─ App.jsx                  # Root router & SSE state manager
│     ├─ PortalLandingScreen.jsx  # Public portal chooser
│     ├─ api.js                   # Backend API client
│     ├─ displayText.js           # Human-readable day & status labels
│     ├─ navigation.js            # Routes & role-based access control
│     ├─ index.css                # Tailwind & TV glow styles
│     ├─ main.jsx                 # React mount point
│     └─ *.test.js                # Frontend unit tests
├─ shared/
│  └─ dataNormalization.js        # Canonical day, status & role normalization
├─ package.json
└─ README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**

### 1. Clone the repository

```bash
git clone https://github.com/Surya-1301/Aapka-Clinic.git
cd Aapka-Clinic
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment (Sharded Azure SQL + Cloudflare Pages)

Copy `.env.example` and add your Azure SQL shard credentials on the **backend** only (never expose `AZURE_SQL_*` variables to Cloudflare Pages):

```env
AZURE_SQL_SHARD_0_CONNECTION_STRING=Server=tcp:<server-0>.database.windows.net,1433;Initial Catalog=aapka-clinic;User ID=<user>;Password=<password>;Encrypt=True;TrustServerCertificate=False;
AZURE_SQL_SHARD_1_CONNECTION_STRING=Server=tcp:<server-1>.database.windows.net,1433;Initial Catalog=aapka-clinic-shard-1;User ID=<user>;Password=<password>;Encrypt=True;TrustServerCertificate=False;
```

You can expand up to `AZURE_SQL_SHARD_9_CONNECTION_STRING` (10 × 32 GB = 320 GB). Leave `AZURE_SQL_*` unset to use local JSON storage during development.

### 4. Run in development

Start both the Express backend (`3001`) and Vite dev server (`3000`, proxying `/api` to `3001`):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Production build & run

Build the frontend into `frontend/dist/` and serve it from Express:

```bash
npm run build
npm start
```

By default, `npm start` serves on `PORT=3000` (override with `PORT=<port> npm start`).

### Deploying Frontend to Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `frontend/dist`
- **Environment variable:** `VITE_API_BASE_URL` set to your deployed Express + Azure SQL backend URL
- SPA routes are handled by `frontend/public/_redirects` (`/* /index.html 200`).

### Other Scripts

- `npm run server` — Run only the Express backend (`node backend/index.js`)
- `npm test` — Run all tests (`node --test`)

---

## Application Routes & Roles

| Route | Screen | Access |
|---|---|---|
| `/` | Portal Chooser | Public |
| `/booking` | Patient Token Booking | Public |
| `/confirm` | Booking Confirmation | Public |
| `/queue` | Patient Live Queue | Public |
| `/tv` | Waiting Room TV Display | Public |
| `/login` | Staff Login (Email or Mobile + Password) | Public |
| `/reception` | Reception — Today's Queue | Reception |
| `/walk-in` | Reception — Walk-in Entry | Reception |
| `/patients` | Reception — Patient Search | Reception |
| `/doctor` | Doctor — Next Patient Console | Doctor |
| `/history` | Patient Visit History | Doctor, Reception & Clinic Admin |
| `/report` | Clinic Admin — Daily Report | Clinic Admin |
| `/settings` | Clinic Admin — Settings & Doctors | Clinic Admin |

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/stream` | SSE stream pushing live clinic state snapshots |
| `GET` | `/api/state` | Fetch current clinic state snapshot |
| `GET` | `/api/storage` | Monitor per-shard database storage utilization (MB, %, status) |
| `POST` | `/api/tokens` | Book an online or walk-in token (`name`, `phone`, `clinicId`, `doctorId`, `day`, `source`) |
| `PATCH` | `/api/tokens/:id` | Update token `status` or `arrived` flag |
| `POST` | `/api/doctor/next` | Advance or skip current patient (`doctorId`, `action`: `'next'` \| `'skip'`) |
| `POST` | `/api/patients/:id/visits` | Add a visit record (`summary`, `notes`, `advice`, `attachments`) |
| `PATCH` | `/api/settings` | Update clinic settings (`clinicName`, `onlineTokenEnabled`, `tokenLimit`, `opdTiming`) |
| `POST` | `/api/doctors` | Add a doctor (`name`, `opdName`, `timing`, `avgConsultMins`) |
| `DELETE` | `/api/doctors/:id` | Remove a doctor (at least one doctor must remain) |
| `POST` | `/api/auth/login` | Staff login with `identifier` (`email` or `phone`) and `password` |

---

## License

[ISC](package.json)
