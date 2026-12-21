-- PostgreSQL schema for Aapka Clinic (self-hosted on Oracle VM)

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY,
  clinic_name TEXT NOT NULL,
  online_token_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  call_booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  call_booking_phone TEXT,
  call_booking_webhook_secret TEXT,
  token_limit INTEGER NOT NULL DEFAULT 60,
  opd_timing TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  specialty TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  call_booking_phone TEXT,
  opd_timing TEXT,
  token_limit INTEGER NOT NULL DEFAULT 60,
  online_token_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  about TEXT
);

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  opd_name TEXT NOT NULL,
  timing TEXT NOT NULL,
  avg_consult_mins INTEGER NOT NULL DEFAULT 5,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  on_break BOOLEAN NOT NULL DEFAULT FALSE,
  break_message TEXT
);

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  clinic_id TEXT,
  doctor_id TEXT,
  password_hash TEXT
);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  date_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  notes TEXT,
  advice TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tokens (
  id TEXT PRIMARY KEY,
  number INTEGER NOT NULL,
  patient_id TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  clinic_id TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  opd_name TEXT NOT NULL,
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  arrived BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_time TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_bookings (
  id TEXT PRIMARY KEY,
  clinic_id TEXT,
  doctor_id TEXT,
  token_id TEXT,
  token_number INTEGER,
  patient_name TEXT,
  caller_phone TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'webhook',
  external_call_id TEXT,
  transcript TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tokens_day_doctor ON tokens (day, doctor_id);
CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_bookings_created ON call_bookings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients (phone);
