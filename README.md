# Aapka Clinic — Clinic Queue Management

A real-time clinic queue and OPD management web application built with **React**, **Vite**, **Tailwind CSS**, and **Express**, featuring live Server-Sent Events (SSE) synchronization across patient booking, reception, doctor console, waiting-room TV display, and clinic admin views.

---

## Project Structure

```text
aapka-clinic/
├── backend/
│   ├── data/
│   │   └── clinic.json        # Persisted clinic state (auto-created on startup)
│   ├── dev.js                 # Runs Express API (port 3001) + Vite dev server (port 3000)
│   ├── index.js               # Express REST API, SSE stream, and static frontend server
│   └── store.js               # JSON-backed clinic data store and queue logic
├── frontend/
│   ├── dist/                  # Production Vite build output
│   ├── index.html             # App entry HTML
│   ├── vite.config.js         # Vite + React + Tailwind config and /api proxy
│   └── src/
│       ├── Admin/
│       │   ├── ClinicAppShell.jsx   # Role-aware staff navigation shell
│       │   ├── DoctorTvScreens.jsx  # Doctor console & waiting-room TV screen
│       │   ├── MalikAuthScreens.jsx # Staff login, daily report, & clinic settings
│       │   └── ReceptionScreens.jsx # Today's queue, walk-in entry, & patient search
│       ├── User/
│       │   └── PatientScreens.jsx   # Online token booking, confirmation, & live queue
│       ├── App.jsx
│       ├── PortalLandingScreen.jsx
│       ├── api.js
│       ├── displayText.js
│       ├── index.css
│       ├── main.jsx
│       ├── navigation.js
│       └── *.test.js
├── package.json
└── .gitignore
```

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, Lucide React
- **Backend:** Node.js, Express 5, CORS, Server-Sent Events (`text/event-stream`)
- **Persistence:** Local JSON file (`backend/data/clinic.json`)
- **Testing:** Node.js built-in test runner (`node --test`)

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (or newer LTS)
- **npm**

### Installation

```bash
npm install
```

### Development

Start both the Express backend (port `3001`) and the Vite dev server (port `3000`, proxying `/api` to `3001`):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Run

Build the frontend into `frontend/dist/` and serve it from the Express backend:

```bash
npm run build
npm start
```

By default, `npm start` runs `backend/index.js` on `PORT=3000` (override with `PORT=<port> npm start`).

### Other Scripts

- `npm run server` — Run only the Express backend (`node backend/index.js`)
- `npm test` — Run all unit/integration tests (`node --test`)

---

## Application Routes & Roles

| Route | Screen | Access |
| --- | --- | --- |
| `/` | Portal Chooser | Public |
| `/booking` | Patient Token Booking | Public |
| `/confirm` | Booking Confirmation | Public |
| `/queue` | Patient Live Queue | Public |
| `/tv` | Waiting Room TV Display | Public |
| `/login` | Staff Login (Mobile + OTP) | Public |
| `/reception` | Reception — Today's Queue | Reception |
| `/walk-in` | Reception — Walk-in Entry | Reception |
| `/patients` | Reception — Patient Search | Reception |
| `/doctor` | Doctor — Next Patient Console | Doctor |
| `/history` | Patient Visit History | Doctor & Reception |
| `/report` | Clinic Admin — Daily Report | Clinic Admin (`malik`) |
| `/settings` | Clinic Admin — Settings & Doctors | Clinic Admin (`malik`) |

---

## Demo Staff Credentials

Use `/login` with any of the seeded staff phone numbers and demo OTP **`1234`**:

| Role | Name | Phone | Landing Route |
| --- | --- | --- | --- |
| Reception | Priya (Reception) | `9876543210` | `/reception` |
| Doctor (`doc-1`) | Dr. Sharma | `9876543211` | `/doctor` |
| Clinic Admin (`malik`) | Clinic Admin | `9876543212` | `/report` |

---

## Backend API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/stream` | SSE stream pushing live clinic state snapshots |
| `GET` | `/api/state` | Fetch current clinic state snapshot |
| `POST` | `/api/tokens` | Book an online or walk-in token (`name`, `phone`, `doctorId`, `day`, `source`) |
| `PATCH` | `/api/tokens/:id` | Update token `status` or `arrived` flag |
| `POST` | `/api/doctor/next` | Advance or skip current patient (`doctorId`, `action`: `'next'` \| `'skip'`) |
| `POST` | `/api/patients/:id/visits` | Add a visit record (`summary`, `notes`, `advice`, `attachments`) |
| `PATCH` | `/api/settings` | Update clinic settings (`clinicName`, `onlineTokenEnabled`, `tokenLimit`, `opdTiming`) |
| `POST` | `/api/doctors` | Add a doctor (`name`, `opdName`, `timing`, `avgConsultMins`) |
| `DELETE` | `/api/doctors/:id` | Remove a doctor (at least one doctor must remain) |
| `POST` | `/api/auth/login` | Staff login with `phone` and `otp` |
| `POST` | `/api/reset` | Reset `backend/data/clinic.json` to initial demo data |
