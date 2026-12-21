import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { hashPassword, verifyPassword } from './auth.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_FILE = path.join(__dirname, 'schema.postgres.sql');

const DEFAULT_SETTINGS = {
  clinicName: 'Aapka Clinic',
  onlineTokenEnabled: true,
  callBookingEnabled: true,
  callBookingPhone: '',
  callBookingWebhookSecret: '',
  tokenLimit: 60,
  opdTiming: '10-2 · 5-9',
};

export function isPostgresConfigured(env = process.env) {
  return Boolean(
    env.DATABASE_URL ||
    env.POSTGRES_URL ||
    (env.PGHOST && env.PGDATABASE && env.PGUSER)
  );
}

export function buildPostgresPoolConfig(env = process.env) {
  const connectionString = env.DATABASE_URL || env.POSTGRES_URL;
  const sslEnabled = String(env.PGSSL || '').toLowerCase() === 'true';
  const base = {
    max: Number(env.PG_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
  if (sslEnabled) {
    base.ssl = { rejectUnauthorized: false };
  }
  if (connectionString) {
    return { connectionString, ...base };
  }
  return {
    host: env.PGHOST,
    port: Number(env.PGPORT) || 5432,
    database: env.PGDATABASE,
    user: env.PGUSER,
    password: env.PGPASSWORD || '',
    ...base,
  };
}

function cleanPhone(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

function calculateEstimatedTime(aheadCount, avgMins = 5) {
  const now = new Date();
  const est = new Date(now.getTime() + Math.max(1, aheadCount) * avgMins * 60000);
  return est.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
}

export class PostgresStore {
  constructor(env = process.env, pool = null) {
    this.env = env;
    this.pool = pool;
    this.initPromise = null;
    this.snapshotCache = null;
  }

  invalidateSnapshotCache() {
    this.snapshotCache = null;
  }

  getPoolInstance() {
    if (!this.pool) {
      this.pool = new Pool(buildPostgresPoolConfig(this.env));
    }
    return this.pool;
  }

  async ready() {
    if (!this.initPromise) {
      this.initPromise = this.ensureSchemaAndSeed().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    await this.initPromise;
    return this.getPoolInstance();
  }

  async ensureSchemaAndSeed() {
    const pool = this.getPoolInstance();
    const schemaSql = fs.readFileSync(SCHEMA_FILE, 'utf-8');
    await pool.query(schemaSql);

    const settingsRes = await pool.query('SELECT COUNT(*)::int AS count FROM settings');
    if (settingsRes.rows[0].count === 0) {
      await pool.query(
        `INSERT INTO settings (id, clinic_name, online_token_enabled, call_booking_enabled, token_limit, opd_timing)
         VALUES (1, $1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [
          DEFAULT_SETTINGS.clinicName,
          DEFAULT_SETTINGS.onlineTokenEnabled,
          DEFAULT_SETTINGS.callBookingEnabled,
          DEFAULT_SETTINGS.tokenLimit,
          DEFAULT_SETTINGS.opdTiming,
        ]
      );
    }

    const ownerEmail = String(this.env.OWNER_EMAIL || '').trim().toLowerCase();
    const ownerPhone = cleanPhone(this.env.OWNER_PHONE || '');
    const ownerPassword = String(this.env.OWNER_PASSWORD || '');
    if (ownerEmail && ownerPassword) {
      const staffRes = await pool.query(
        'SELECT id FROM staff WHERE LOWER(email) = LOWER($1) OR id = $2 LIMIT 1',
        [ownerEmail, 'staff-3']
      );
      if (staffRes.rows.length === 0) {
        await pool.query(
          `INSERT INTO staff (id, name, phone, email, role, clinic_id, doctor_id, password_hash)
           VALUES ($1, $2, $3, $4, $5, NULL, NULL, $6)
           ON CONFLICT (id) DO NOTHING`,
          ['staff-3', 'Clinic Admin', ownerPhone || '0000000000', ownerEmail, 'owner', hashPassword(ownerPassword)]
        );
      }
    } else {
      const ownerExists = await pool.query("SELECT id FROM staff WHERE role = 'owner' LIMIT 1");
      if (ownerExists.rows.length === 0) {
        console.warn('No owner account exists yet. Set OWNER_EMAIL, OWNER_PHONE, and OWNER_PASSWORD in .env to seed one.');
      }
    }
  }

  async getSnapshot() {
    if (this.snapshotCache) {
      return this.snapshotCache;
    }

    const pool = await this.ready();
    const [settingsRes, clinicsRes, doctorsRes, staffAdminRes, patientsRes, visitsRes, tokensRes, callBookingsRes] =
      await Promise.all([
        pool.query('SELECT * FROM settings WHERE id = 1 LIMIT 1'),
        pool.query('SELECT * FROM clinics ORDER BY id ASC'),
        pool.query('SELECT * FROM doctors ORDER BY id ASC'),
        pool.query("SELECT clinic_id, email, phone FROM staff WHERE role = 'clinic_admin'"),
        pool.query('SELECT * FROM patients ORDER BY id ASC'),
        pool.query('SELECT * FROM visits ORDER BY created_at DESC'),
        pool.query('SELECT * FROM tokens ORDER BY number ASC'),
        pool.query('SELECT * FROM call_bookings ORDER BY created_at DESC LIMIT 50'),
      ]);

    const sRow = settingsRes.rows[0];
    const settings = sRow
      ? {
          clinicName: sRow.clinic_name,
          onlineTokenEnabled: Boolean(sRow.online_token_enabled),
          callBookingEnabled: sRow.call_booking_enabled === undefined ? true : Boolean(sRow.call_booking_enabled),
          callBookingPhone: sRow.call_booking_phone || '',
          callBookingWebhookSecret: sRow.call_booking_webhook_secret || '',
          tokenLimit: Number(sRow.token_limit) || 60,
          opdTiming: sRow.opd_timing || '10-2 · 5-9',
        }
      : { ...DEFAULT_SETTINGS };

    const clinics = clinicsRes.rows.map((c) => {
      let email = c.email || '';
      if (!email) {
        const cPhone = cleanPhone(c.phone);
        const admin = staffAdminRes.rows.find(
          (s) => s.email && (s.clinic_id === c.id || (cPhone && cleanPhone(s.phone) === cPhone))
        );
        if (admin) email = admin.email;
      }
      return {
        id: c.id,
        name: c.name,
        specialty: c.specialty || '',
        address: c.address || '',
        phone: c.phone || '',
        email,
        callBookingPhone: c.call_booking_phone || '',
        opdTiming: c.opd_timing || settings.opdTiming,
        tokenLimit: Number(c.token_limit) || settings.tokenLimit,
        onlineTokenEnabled: c.online_token_enabled === null ? true : Boolean(c.online_token_enabled),
        about: c.about || '',
      };
    });

    const doctors = doctorsRes.rows.map((d) => ({
      id: d.id,
      clinicId: d.clinic_id,
      name: d.name,
      opdName: d.opd_name,
      timing: d.timing,
      avgConsultMins: Number(d.avg_consult_mins) || 5,
      active: Boolean(d.active),
      onBreak: Boolean(d.on_break),
      breakMessage: d.break_message || '',
    }));

    const visitsByPatient = new Map();
    for (const v of visitsRes.rows) {
      let attachments = [];
      try {
        attachments = JSON.parse(v.attachments_json || '[]');
      } catch {
        attachments = [];
      }
      const list = visitsByPatient.get(v.patient_id) || [];
      list.push({
        id: v.id,
        date: v.date_label,
        summary: v.summary,
        notes: v.notes || '',
        advice: v.advice || '',
        attachments,
      });
      visitsByPatient.set(v.patient_id, list);
    }

    const patients = patientsRes.rows.map((p) => ({
      id: p.id,
      name: p.name,
      phone: p.phone,
      visits: visitsByPatient.get(p.id) || [],
    }));

    const tokens = tokensRes.rows.map((t) => ({
      id: t.id,
      number: Number(t.number),
      patientId: t.patient_id,
      patientName: t.patient_name,
      phone: t.phone,
      clinicId: t.clinic_id,
      doctorId: t.doctor_id,
      opdName: t.opd_name,
      day: t.day,
      source: t.source,
      status: t.status,
      arrived: Boolean(t.arrived),
      estimatedTime: t.estimated_time || '',
      createdAt: t.created_at instanceof Date ? t.created_at.toISOString() : String(t.created_at || ''),
    }));

    const callBookings = callBookingsRes.rows.map((b) => ({
      id: b.id,
      clinicId: b.clinic_id || '',
      doctorId: b.doctor_id || '',
      tokenId: b.token_id || null,
      tokenNumber: b.token_number ?? null,
      patientName: b.patient_name || '',
      callerPhone: b.caller_phone || '',
      provider: b.provider || 'webhook',
      externalCallId: b.external_call_id || '',
      transcript: b.transcript || '',
      status: b.status || 'BOOKED',
      errorMessage: b.error_message || '',
      createdAt: b.created_at instanceof Date ? b.created_at.toISOString() : String(b.created_at || ''),
    }));

    const todayTokens = tokens.filter((t) => t.day === 'today' && t.status !== 'CANCELLED');
    const currentToken = todayTokens.find((t) => t.status === 'IN_PROGRESS') || null;
    const upcomingTokens = todayTokens
      .filter((t) => t.status === 'WAITING')
      .sort((a, b) => a.number - b.number);

    this.snapshotCache = {
      settings,
      clinics,
      doctors,
      tokens,
      patients,
      callBookings,
      currentToken,
      upcomingTokens,
      todayTotal: todayTokens.length,
      weeklyStats: [{ day: 'Today', count: todayTokens.length }],
    };

    return this.snapshotCache;
  }

  async deleteClinic(clinicId) {
    const pool = await this.ready();
    const exists = await pool.query('SELECT id FROM clinics WHERE id = $1', [clinicId]);
    if (exists.rows.length === 0) throw new Error('Clinic not found.');
    await pool.query('DELETE FROM tokens WHERE clinic_id = $1', [clinicId]);
    await pool.query('DELETE FROM doctors WHERE clinic_id = $1', [clinicId]);
    await pool.query('DELETE FROM clinics WHERE id = $1', [clinicId]);
    this.invalidateSnapshotCache();
  }

  async upsertClinic(clinic) {
    const pool = await this.ready();
    const id = clinic.id || `clinic-${Date.now()}`;
    const record = {
      id,
      name: String(clinic.name || '').trim(),
      specialty: clinic.specialty ? String(clinic.specialty).trim() : null,
      address: clinic.address ? String(clinic.address).trim() : null,
      phone: clinic.phone ? String(clinic.phone).trim() : null,
      email: clinic.email ? String(clinic.email).trim() : null,
      callBookingPhone: clinic.callBookingPhone ? String(clinic.callBookingPhone).trim() : null,
      opdTiming: clinic.opdTiming ? String(clinic.opdTiming).trim() : null,
      tokenLimit: Math.max(1, Number(clinic.tokenLimit) || 60),
      onlineTokenEnabled: clinic.onlineTokenEnabled === undefined ? true : Boolean(clinic.onlineTokenEnabled),
      about: clinic.about ? String(clinic.about) : null,
    };

    await pool.query(
      `INSERT INTO clinics (id, name, specialty, address, phone, email, call_booking_phone, opd_timing, token_limit, online_token_enabled, about)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         specialty = EXCLUDED.specialty,
         address = EXCLUDED.address,
         phone = EXCLUDED.phone,
         email = EXCLUDED.email,
         call_booking_phone = EXCLUDED.call_booking_phone,
         opd_timing = EXCLUDED.opd_timing,
         token_limit = EXCLUDED.token_limit,
         online_token_enabled = EXCLUDED.online_token_enabled,
         about = EXCLUDED.about`,
      [
        record.id,
        record.name,
        record.specialty,
        record.address,
        record.phone,
        record.email,
        record.callBookingPhone,
        record.opdTiming,
        record.tokenLimit,
        record.onlineTokenEnabled,
        record.about,
      ]
    );
    this.invalidateSnapshotCache();
    return { ...clinic, ...record };
  }

  async bookToken({ name, phone, doctorId, clinicId, day = 'today', source = 'online' }) {
    const pool = await this.ready();
    const snapshot = await this.getSnapshot();

    if (source === 'online' && !snapshot.settings.onlineTokenEnabled) {
      throw new Error('Online token booking is currently closed. Please contact the clinic reception.');
    }
    if (source === 'call' && snapshot.settings.callBookingEnabled === false) {
      throw new Error('Phone call token booking is currently disabled.');
    }

    const dayTokens = snapshot.tokens.filter((t) => t.day === day && t.status !== 'CANCELLED');
    if (dayTokens.length >= snapshot.settings.tokenLimit) {
      throw new Error(`Today's token limit (${snapshot.settings.tokenLimit}) has been reached.`);
    }

    const doctor = snapshot.doctors.find((d) => d.id === doctorId && (!clinicId || d.clinicId === clinicId));
    if (!doctor || !snapshot.clinics.some((c) => c.id === doctor.clinicId)) {
      throw new Error('Select a doctor from an existing clinic.');
    }

    const normalizedPhone = cleanPhone(phone);
    const trimmedName = String(name || '').trim();
    const patRes = await pool.query(
      'SELECT id, name, phone FROM patients WHERE phone = $1 AND LOWER(name) = LOWER($2) LIMIT 1',
      [normalizedPhone, trimmedName]
    );
    let patient = patRes.rows[0];
    if (!patient) {
      patient = {
        id: `pat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: trimmedName,
        phone: normalizedPhone,
      };
      await pool.query(
        'INSERT INTO patients (id, name, phone) VALUES ($1, $2, $3)',
        [patient.id, patient.name, patient.phone]
      );
    }

    const maxRes = await pool.query(
      "SELECT COALESCE(MAX(number), 0)::int AS max_num FROM tokens WHERE day = $1 AND status <> 'CANCELLED'",
      [day]
    );
    const nextNumber = (maxRes.rows[0]?.max_num || 0) + 1;

    const waitingAhead = dayTokens.filter(
      (t) => t.doctorId === doctor.id && (t.status === 'WAITING' || t.status === 'IN_PROGRESS')
    ).length;

    const token = {
      id: `tok-${Date.now()}-${nextNumber}`,
      number: nextNumber,
      patientId: patient.id,
      patientName: patient.name,
      phone: patient.phone,
      clinicId: doctor.clinicId,
      doctorId: doctor.id,
      opdName: doctor.opdName,
      day,
      source,
      status: 'WAITING',
      arrived: source === 'walk-in',
      estimatedTime: calculateEstimatedTime(waitingAhead + 1, doctor.avgConsultMins),
      createdAt: new Date().toISOString(),
    };

    await pool.query(
      `INSERT INTO tokens (id, number, patient_id, patient_name, phone, clinic_id, doctor_id, opd_name, day, source, status, arrived, estimated_time, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        token.id,
        token.number,
        token.patientId,
        token.patientName,
        token.phone,
        token.clinicId,
        token.doctorId,
        token.opdName,
        token.day,
        token.source,
        token.status,
        token.arrived,
        token.estimatedTime,
        token.createdAt,
      ]
    );
    this.invalidateSnapshotCache();
    return token;
  }

  async updateTokenStatus(tokenId, { status, arrived }) {
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM tokens WHERE id = $1 LIMIT 1', [tokenId]);
    const row = res.rows[0];
    if (!row) throw new Error('Token not found.');

    const nextStatus = status || row.status;
    const nextArrived = typeof arrived === 'boolean' ? arrived : Boolean(row.arrived);

    if (status === 'IN_PROGRESS') {
      await pool.query(
        `UPDATE tokens SET status = 'COMPLETED'
         WHERE day = $1 AND doctor_id = $2 AND status = 'IN_PROGRESS' AND id <> $3`,
        [row.day, row.doctor_id, tokenId]
      );
    }

    await pool.query(
      'UPDATE tokens SET status = $1, arrived = $2 WHERE id = $3',
      [nextStatus, nextArrived, tokenId]
    );
    this.invalidateSnapshotCache();
    return {
      id: row.id,
      number: Number(row.number),
      patientId: row.patient_id,
      patientName: row.patient_name,
      phone: row.phone,
      clinicId: row.clinic_id,
      doctorId: row.doctor_id,
      opdName: row.opd_name,
      day: row.day,
      source: row.source,
      status: nextStatus,
      arrived: nextArrived,
      estimatedTime: row.estimated_time || '',
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at || ''),
    };
  }

  async deleteToken(tokenId) {
    const pool = await this.ready();
    const res = await pool.query('DELETE FROM tokens WHERE id = $1', [tokenId]);
    if (res.rowCount === 0) throw new Error('Token not found.');
    this.invalidateSnapshotCache();
  }

  async advanceDoctorQueue(doctorId, action = 'next') {
    const pool = await this.ready();
    const res = await pool.query(
      "SELECT * FROM tokens WHERE day = 'today' AND doctor_id = $1 AND status <> 'CANCELLED' ORDER BY number ASC",
      [doctorId]
    );
    const list = res.rows;
    const current = list.find((t) => t.status === 'IN_PROGRESS') || null;
    if (current) {
      await pool.query(
        'UPDATE tokens SET status = $1 WHERE id = $2',
        [action === 'skip' ? 'NO_SHOW' : 'COMPLETED', current.id]
      );
    }
    const nextWaiting = list.find((t) => t.status === 'WAITING') || null;
    if (nextWaiting) {
      await pool.query(
        "UPDATE tokens SET status = 'IN_PROGRESS', arrived = TRUE WHERE id = $1",
        [nextWaiting.id]
      );
    }
    this.invalidateSnapshotCache();
    return {
      previous: current ? { id: current.id, number: Number(current.number), status: action === 'skip' ? 'NO_SHOW' : 'COMPLETED' } : null,
      current: nextWaiting ? { id: nextWaiting.id, number: Number(nextWaiting.number), status: 'IN_PROGRESS', arrived: true } : null,
    };
  }

  async addPatientVisit(patientId, { summary, notes = '', advice = '', attachments = [] }) {
    const pool = await this.ready();
    const patRes = await pool.query('SELECT id FROM patients WHERE id = $1 LIMIT 1', [patientId]);
    if (patRes.rows.length === 0) throw new Error('Patient not found.');

    const todayLabel = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const visit = {
      id: `vis-${Date.now()}`,
      date: todayLabel,
      summary: String(summary || '').trim(),
      notes: String(notes || '').trim(),
      advice: String(advice || '').trim(),
      attachments: Array.isArray(attachments) ? attachments : [],
    };
    await pool.query(
      `INSERT INTO visits (id, patient_id, date_label, summary, notes, advice, attachments_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [visit.id, patientId, visit.date, visit.summary, visit.notes, visit.advice, JSON.stringify(visit.attachments)]
    );
    this.invalidateSnapshotCache();
    return visit;
  }

  async updateSettings(updates) {
    const pool = await this.ready();
    const current = (await this.getSnapshot()).settings;
    const next = { ...current };

    if (typeof updates.onlineTokenEnabled === 'boolean') next.onlineTokenEnabled = updates.onlineTokenEnabled;
    if (typeof updates.callBookingEnabled === 'boolean') next.callBookingEnabled = updates.callBookingEnabled;
    if (typeof updates.callBookingPhone === 'string') next.callBookingPhone = updates.callBookingPhone.trim();
    if (typeof updates.callBookingWebhookSecret === 'string') next.callBookingWebhookSecret = updates.callBookingWebhookSecret.trim();
    if (updates.tokenLimit !== undefined) {
      const parsed = Number(updates.tokenLimit);
      if (Number.isFinite(parsed) && parsed >= 1) next.tokenLimit = Math.floor(parsed);
    }
    if (typeof updates.opdTiming === 'string' && updates.opdTiming.trim()) next.opdTiming = updates.opdTiming.trim();
    if (typeof updates.clinicName === 'string' && updates.clinicName.trim()) next.clinicName = updates.clinicName.trim();

    await pool.query(
      `INSERT INTO settings (id, clinic_name, online_token_enabled, call_booking_enabled, call_booking_phone, call_booking_webhook_secret, token_limit, opd_timing)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         clinic_name = EXCLUDED.clinic_name,
         online_token_enabled = EXCLUDED.online_token_enabled,
         call_booking_enabled = EXCLUDED.call_booking_enabled,
         call_booking_phone = EXCLUDED.call_booking_phone,
         call_booking_webhook_secret = EXCLUDED.call_booking_webhook_secret,
         token_limit = EXCLUDED.token_limit,
         opd_timing = EXCLUDED.opd_timing`,
      [
        next.clinicName,
        next.onlineTokenEnabled,
        next.callBookingEnabled,
        next.callBookingPhone,
        next.callBookingWebhookSecret,
        next.tokenLimit,
        next.opdTiming,
      ]
    );
    this.invalidateSnapshotCache();
    return next;
  }

  async addDoctor({ name, opdName, timing, avgConsultMins = 5, clinicId }) {
    const pool = await this.ready();
    const snapshot = await this.getSnapshot();
    const clinic = clinicId
      ? snapshot.clinics.find((c) => c.id === clinicId)
      : snapshot.clinics.length === 1
      ? snapshot.clinics[0]
      : null;
    if (!clinic) throw new Error('Select an existing clinic before adding a doctor.');

    const doc = {
      id: `doc-${Date.now()}`,
      clinicId: clinic.id,
      name: String(name || '').trim(),
      opdName: String(opdName || '').trim() || 'General OPD',
      timing: String(timing || '').trim() || '10 AM – 2 PM',
      avgConsultMins: Number(avgConsultMins) || 5,
      active: true,
      onBreak: false,
      breakMessage: '',
    };
    await pool.query(
      `INSERT INTO doctors (id, clinic_id, name, opd_name, timing, avg_consult_mins, active, on_break, break_message)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, FALSE, '')`,
      [doc.id, doc.clinicId, doc.name, doc.opdName, doc.timing, doc.avgConsultMins]
    );
    this.invalidateSnapshotCache();
    return doc;
  }

  async updateDoctor(doctorId, { name, opdName, timing, avgConsultMins }) {
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM doctors WHERE id = $1 LIMIT 1', [doctorId]);
    const row = res.rows[0];
    if (!row) throw new Error('Doctor not found.');

    const next = {
      id: row.id,
      clinicId: row.clinic_id,
      name: typeof name === 'string' && name.trim() ? name.trim() : row.name,
      opdName: typeof opdName === 'string' && opdName.trim() ? opdName.trim() : row.opd_name,
      timing: typeof timing === 'string' && timing.trim() ? timing.trim() : row.timing,
      avgConsultMins: avgConsultMins !== undefined ? Math.max(1, Number(avgConsultMins) || row.avg_consult_mins || 5) : Number(row.avg_consult_mins) || 5,
      active: Boolean(row.active),
      onBreak: Boolean(row.on_break),
      breakMessage: row.break_message || '',
    };
    await pool.query(
      'UPDATE doctors SET name = $1, opd_name = $2, timing = $3, avg_consult_mins = $4 WHERE id = $5',
      [next.name, next.opdName, next.timing, next.avgConsultMins, doctorId]
    );
    this.invalidateSnapshotCache();
    return next;
  }

  async setDoctorBreak(doctorId, { onBreak = false, breakMessage = 'Back in 15m' }) {
    const pool = await this.ready();
    const nextOnBreak = Boolean(onBreak);
    const nextMsg = nextOnBreak ? String(breakMessage || 'Back in 15m').trim() : '';
    const res = await pool.query(
      'UPDATE doctors SET on_break = $1, break_message = $2 WHERE id = $3 RETURNING *',
      [nextOnBreak, nextMsg, doctorId]
    );
    if (res.rows.length === 0) throw new Error('Doctor not found.');
    this.invalidateSnapshotCache();
    const d = res.rows[0];
    return {
      id: d.id,
      clinicId: d.clinic_id,
      name: d.name,
      opdName: d.opd_name,
      timing: d.timing,
      avgConsultMins: Number(d.avg_consult_mins) || 5,
      active: Boolean(d.active),
      onBreak: Boolean(d.on_break),
      breakMessage: d.break_message || '',
    };
  }

  async removeDoctor(doctorId) {
    const pool = await this.ready();
    const countRes = await pool.query('SELECT COUNT(*)::int AS count FROM doctors');
    if (countRes.rows[0].count <= 1) {
      throw new Error('At least one doctor must remain.');
    }
    await pool.query('DELETE FROM doctors WHERE id = $1', [doctorId]);
    this.invalidateSnapshotCache();
    return (await this.getSnapshot()).doctors;
  }

  mapStaffRow(row, includeHash = false) {
    if (!row) return null;
    const base = {
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      role: row.role,
      clinicId: row.clinic_id || null,
      ...(row.role === 'doctor' ? { doctorId: row.doctor_id || null } : {}),
    };
    if (includeHash) base.passwordHash = row.password_hash || null;
    return base;
  }

  async findStaffByIdentifier({ email, phone }) {
    const pool = await this.ready();
    if (email) {
      const res = await pool.query('SELECT * FROM staff WHERE LOWER(email) = LOWER($1) LIMIT 1', [email.trim()]);
      return this.mapStaffRow(res.rows[0], true);
    }
    const res = await pool.query('SELECT * FROM staff WHERE phone = $1 LIMIT 1', [cleanPhone(phone)]);
    return this.mapStaffRow(res.rows[0], true);
  }

  async updateStaffPassword(staffId, currentPassword, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM staff WHERE id = $1 LIMIT 1', [staffId]);
    const member = res.rows[0];
    if (!member) throw new Error('Staff account not found.');
    if (!verifyPassword(currentPassword, member.password_hash || null)) {
      throw new Error('Current password is incorrect.');
    }
    await pool.query('UPDATE staff SET password_hash = $1 WHERE id = $2', [hashPassword(newPassword), staffId]);
  }

  async listStaff() {
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM staff ORDER BY id ASC');
    return res.rows.map((r) => this.mapStaffRow(r, false));
  }

  async createStaffAccount({ name, email, phone, role, password, doctorId = null, clinicId = null }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const normalizedPhone = cleanPhone(phone);
    if (!cleanName) throw new Error('Name is required.');
    if (!cleanEmail.includes('@')) throw new Error('Valid email is required.');
    if (normalizedPhone.length < 10) throw new Error('Valid 10-digit phone number is required.');
    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(role)) {
      throw new Error('Invalid staff role.');
    }
    if (!password || String(password).length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }

    const pool = await this.ready();
    const dup = await pool.query(
      'SELECT id FROM staff WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1',
      [cleanEmail, normalizedPhone]
    );
    if (dup.rows.length > 0) {
      throw new Error('A staff account with this email or phone already exists.');
    }

    const id = `staff-${Date.now()}`;
    await pool.query(
      `INSERT INTO staff (id, name, phone, email, role, clinic_id, doctor_id, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        cleanName,
        normalizedPhone,
        cleanEmail,
        role,
        clinicId || null,
        role === 'doctor' ? doctorId || null : null,
        hashPassword(password),
      ]
    );
    this.invalidateSnapshotCache();
    return {
      id,
      name: cleanName,
      phone: normalizedPhone,
      email: cleanEmail,
      role,
      clinicId: clinicId || null,
      ...(role === 'doctor' ? { doctorId: doctorId || null } : {}),
    };
  }

  async resetStaffPassword(staffId, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const pool = await this.ready();
    const res = await pool.query('UPDATE staff SET password_hash = $1 WHERE id = $2', [hashPassword(newPassword), staffId]);
    if (res.rowCount === 0) throw new Error('Staff account not found.');
  }

  async deleteStaffAccount(staffId, requestingStaffId) {
    if (staffId === requestingStaffId) {
      throw new Error('You cannot delete your own active account.');
    }
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM staff WHERE id = $1 LIMIT 1', [staffId]);
    const target = res.rows[0];
    if (!target) throw new Error('Staff account not found.');
    if (target.role === 'clinic_admin') {
      const countRes = await pool.query("SELECT COUNT(*)::int AS count FROM staff WHERE role = 'clinic_admin'");
      if (countRes.rows[0].count <= 1) {
        throw new Error('At least one Clinic Admin account must remain.');
      }
    }
    await pool.query('DELETE FROM staff WHERE id = $1', [staffId]);
    this.invalidateSnapshotCache();
  }

  async updateStaffAccount(staffId, { name, email, phone, role }) {
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM staff WHERE id = $1 LIMIT 1', [staffId]);
    const target = res.rows[0];
    if (!target) throw new Error('Staff account not found.');

    const nextName = typeof name === 'string' && name.trim() ? name.trim() : target.name;
    const nextEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : target.email;
    const nextPhone = phone !== undefined ? cleanPhone(phone) : target.phone;
    const nextRole = role !== undefined ? role : target.role;

    if (!nextEmail.includes('@')) throw new Error('Valid email is required.');
    if (nextPhone.length < 10) throw new Error('Valid 10-digit phone number is required.');
    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(nextRole)) {
      throw new Error('Invalid staff role.');
    }

    if (target.role === 'clinic_admin' && nextRole !== 'clinic_admin') {
      const countRes = await pool.query("SELECT COUNT(*)::int AS count FROM staff WHERE role = 'clinic_admin'");
      if (countRes.rows[0].count <= 1) {
        throw new Error('At least one Clinic Admin account must remain.');
      }
    }

    const dup = await pool.query(
      'SELECT id FROM staff WHERE id <> $1 AND (LOWER(email) = LOWER($2) OR phone = $3) LIMIT 1',
      [staffId, nextEmail, nextPhone]
    );
    if (dup.rows.length > 0) {
      throw new Error('Another staff account already uses this email or phone.');
    }

    const nextDoctorId = nextRole === 'doctor' ? target.doctor_id || null : null;
    await pool.query(
      'UPDATE staff SET name = $1, email = $2, phone = $3, role = $4, doctor_id = $5 WHERE id = $6',
      [nextName, nextEmail, nextPhone, nextRole, nextDoctorId, staffId]
    );
    this.invalidateSnapshotCache();
    return {
      id: staffId,
      name: nextName,
      email: nextEmail,
      phone: nextPhone,
      role: nextRole,
      clinicId: target.clinic_id || null,
      ...(nextRole === 'doctor' ? { doctorId: nextDoctorId } : {}),
    };
  }

  async recordCallBooking(entry) {
    const pool = await this.ready();
    const record = {
      id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clinicId: entry.clinicId || '',
      doctorId: entry.doctorId || '',
      tokenId: entry.tokenId || null,
      tokenNumber: entry.tokenNumber ?? null,
      patientName: entry.patientName || '',
      callerPhone: entry.callerPhone || '',
      provider: entry.provider || 'webhook',
      externalCallId: entry.externalCallId || '',
      transcript: entry.transcript || '',
      status: entry.status || 'BOOKED',
      errorMessage: entry.errorMessage || '',
      createdAt: entry.createdAt || new Date().toISOString(),
    };
    await pool.query(
      `INSERT INTO call_bookings (id, clinic_id, doctor_id, token_id, token_number, patient_name, caller_phone, provider, external_call_id, transcript, status, error_message, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        record.id,
        record.clinicId || null,
        record.doctorId || null,
        record.tokenId,
        record.tokenNumber,
        record.patientName || null,
        record.callerPhone,
        record.provider,
        record.externalCallId || null,
        record.transcript || null,
        record.status,
        record.errorMessage || null,
        record.createdAt,
      ]
    );
    this.invalidateSnapshotCache();
    return record;
  }

  async listCallBookings(limit = 50) {
    const pool = await this.ready();
    const res = await pool.query('SELECT * FROM call_bookings ORDER BY created_at DESC LIMIT $1', [Math.max(1, Number(limit) || 50)]);
    return res.rows.map((b) => ({
      id: b.id,
      clinicId: b.clinic_id || '',
      doctorId: b.doctor_id || '',
      tokenId: b.token_id || null,
      tokenNumber: b.token_number ?? null,
      patientName: b.patient_name || '',
      callerPhone: b.caller_phone || '',
      provider: b.provider || 'webhook',
      externalCallId: b.external_call_id || '',
      transcript: b.transcript || '',
      status: b.status || 'BOOKED',
      errorMessage: b.error_message || '',
      createdAt: b.created_at instanceof Date ? b.created_at.toISOString() : String(b.created_at || ''),
    }));
  }

  async getStorageMetrics() {
    const pool = await this.ready();
    const res = await pool.query('SELECT pg_database_size(current_database())::bigint AS bytes');
    const usedMb = Number((Number(res.rows[0]?.bytes || 0) / (1024 * 1024)).toFixed(2));
    const maxMb = Number(this.env.PG_MAX_STORAGE_MB) || 102400; // 100 GB default display cap
    const usedPercent = Number(((usedMb / maxMb) * 100).toFixed(2));
    return [
      {
        shardId: 'oracle-postgres',
        usedMb,
        maxMb,
        usedPercent,
        status: usedPercent >= 90 ? 'warning' : 'healthy',
      },
    ];
  }
}
