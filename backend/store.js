import { removeDemoData } from './demoCleanup.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PostgresStore, isPostgresConfigured } from './postgresStore.js';
import { hashPassword, verifyPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'clinic.json');

function createInitialData() {
  return {
    settings: {
      clinicName: 'Aapka Clinic',
      onlineTokenEnabled: true,
      callBookingEnabled: true,
      callBookingPhone: '',
      callBookingWebhookSecret: '',
      tokenLimit: 60,
      opdTiming: '10-2 · 5-9',
    },
    clinics: [],
    doctors: [],
    staff: [
      {
        id: 'staff-3',
        name: 'Clinic Admin',
        phone: '9876543212',
        email: 'shubhamrebel0102@gmail.com',
        role: 'owner',
        passwordHash: hashPassword('Rebel_0102'),
      },
    ],
    patients: [],
    tokens: [],
    callBookings: [],
    weeklyStats: [],
  };
}

class ClinicStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    let parsed = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        parsed = JSON.parse(raw);
        const initial = createInitialData();
        if (!Array.isArray(parsed.clinics)) {
          parsed.clinics = initial.clinics;
        }
        if (!Array.isArray(parsed.callBookings)) {
          parsed.callBookings = [];
        }
        parsed.settings = {
          ...initial.settings,
          ...(parsed.settings || {}),
        };
        if (Array.isArray(parsed.staff)) {
          parsed.staff = parsed.staff.map((s) => {
            const fallback = initial.staff.find((item) => item.id === s.id);
            const merged = fallback ? { ...fallback, ...s } : s;
            if (merged.id === 'staff-3' && (merged.email === 'admin@aapkaclinic.com' || merged.email === 'vmazedaar@gmail.com')) {
              return {
                ...merged,
                email: 'shubhamrebel0102@gmail.com',
                role: 'owner',
                passwordHash: hashPassword('Rebel_0102'),
              };
            }
            return merged;
          });
        }
      }
    } catch (err) {
      console.error('Failed to load clinic.json, reinitializing:', err);
      parsed = null;
    }
    if (parsed) {
      const cleaned = removeDemoData(parsed);
      this.save(cleaned);
      return cleaned;
    }
    const initial = createInitialData();
    this.save(initial);
    return initial;
  }

  save(data = this.data) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  }

  getSnapshot() {
    const todayTokens = this.data.tokens.filter((t) => t.day === 'today' && t.status !== 'CANCELLED');
    const currentToken = todayTokens.find((t) => t.status === 'IN_PROGRESS') || null;
    const upcomingTokens = todayTokens
      .filter((t) => t.status === 'WAITING')
      .sort((a, b) => a.number - b.number);

    const clinics = (this.data.clinics || []).map((c) => {
      if (c.email) return c;
      const cleanPhone = String(c.phone || '').replace(/\D/g, '').slice(-10);
      const admin = (this.data.staff || []).find(
        (s) =>
          s.role === 'clinic_admin' &&
          s.email &&
          (s.clinicId === c.id || (cleanPhone && String(s.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone))
      );
      return admin ? { ...c, email: admin.email } : c;
    });

    return {
      settings: this.data.settings,
      clinics,
      doctors: this.data.doctors,
      tokens: this.data.tokens,
      patients: this.data.patients,
      callBookings: (this.data.callBookings || []).slice(0, 50),
      currentToken,
      upcomingTokens,
      todayTotal: todayTokens.length,
      weeklyStats: [
        ...this.data.weeklyStats,
        { day: 'Today', count: todayTokens.length },
      ],
    };
  }

  deleteClinic(clinicId) {
    if (!this.data.clinics.some((clinic) => clinic.id === clinicId)) throw new Error('Clinic not found.');
    this.data.clinics = this.data.clinics.filter((clinic) => clinic.id !== clinicId);
    this.data.doctors = this.data.doctors.filter((doctor) => doctor.clinicId !== clinicId);
    this.data.tokens = this.data.tokens.filter((token) => token.clinicId !== clinicId);
    this.save();
  }

  upsertClinic(clinic) {
    const index = this.data.clinics.findIndex((item) => item.id === clinic.id);
    if (index >= 0) this.data.clinics[index] = { ...this.data.clinics[index], ...clinic };
    else this.data.clinics.push(clinic);
    this.save();
    return clinic;
  }

  findOrCreatePatient(name, phone) {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    let patient = this.data.patients.find(
      (p) => p.phone === cleanPhone && p.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (!patient) {
      patient = {
        id: `pat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: name.trim(),
        phone: cleanPhone,
        visits: [],
      };
      this.data.patients.push(patient);
    }
    return patient;
  }

  calculateEstimatedTime(aheadCount, avgMins = 5) {
    const now = new Date();
    const est = new Date(now.getTime() + Math.max(1, aheadCount) * avgMins * 60000);
    return est.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
  }

  bookToken({ name, phone, doctorId, clinicId, day = 'today', source = 'online' }) {
    if (source === 'online' && !this.data.settings.onlineTokenEnabled) {
      throw new Error('Online token booking is currently closed. Please contact the clinic reception.');
    }
    if (source === 'call' && this.data.settings.callBookingEnabled === false) {
      throw new Error('Phone call token booking is currently disabled.');
    }

    const dayTokens = this.data.tokens.filter((t) => t.day === day && t.status !== 'CANCELLED');
    if (dayTokens.length >= this.data.settings.tokenLimit) {
      throw new Error(`Today's token limit (${this.data.settings.tokenLimit}) has been reached.`);
    }

    const doctor = this.data.doctors.find((d) => d.id === doctorId && (!clinicId || d.clinicId === clinicId));
    if (!doctor || !this.data.clinics.some((clinic) => clinic.id === doctor.clinicId)) throw new Error('Select a doctor from an existing clinic.');
    const maxNumber = dayTokens.reduce((max, t) => Math.max(max, t.number), 0);
    const nextNumber = maxNumber + 1;

    const patient = this.findOrCreatePatient(name, phone);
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
      estimatedTime: this.calculateEstimatedTime(waitingAhead + 1, doctor.avgConsultMins),
      createdAt: new Date().toISOString(),
    };

    this.data.tokens.push(token);
    this.save();
    return token;
  }

  updateTokenStatus(tokenId, { status, arrived }) {
    const token = this.data.tokens.find((t) => t.id === tokenId);
    if (!token) throw new Error('Token not found.');
    if (status) {
      if (status === 'IN_PROGRESS') {
        this.data.tokens.forEach((t) => {
          if (t.day === token.day && t.doctorId === token.doctorId && t.status === 'IN_PROGRESS' && t.id !== token.id) {
            t.status = 'COMPLETED';
          }
        });
      }
      token.status = status;
    }
    if (typeof arrived === 'boolean') {
      token.arrived = arrived;
    }
    this.save();
    return token;
  }

  deleteToken(tokenId) {
    const idx = this.data.tokens.findIndex((t) => t.id === tokenId);
    if (idx === -1) throw new Error('Token not found.');
    this.data.tokens.splice(idx, 1);
    this.save();
  }

  advanceDoctorQueue(doctorId, action = 'next') {
    const todayDoctorTokens = this.data.tokens
      .filter((t) => t.day === 'today' && t.doctorId === doctorId && t.status !== 'CANCELLED')
      .sort((a, b) => a.number - b.number);

    const current = todayDoctorTokens.find((t) => t.status === 'IN_PROGRESS');

    if (current) {
      current.status = action === 'skip' ? 'NO_SHOW' : 'COMPLETED';
    }

    const nextWaiting = todayDoctorTokens.find((t) => t.status === 'WAITING');
    if (nextWaiting) {
      nextWaiting.status = 'IN_PROGRESS';
      nextWaiting.arrived = true;
    }

    this.save();
    return { previous: current || null, current: nextWaiting || null };
  }

  addPatientVisit(patientId, { summary, notes, advice, attachments = [] }) {
    const patient = this.data.patients.find((p) => p.id === patientId);
    if (!patient) throw new Error('Patient not found.');

    const todayLabel = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const visit = {
      id: `vis-${Date.now()}`,
      date: todayLabel,
      summary: summary.trim(),
      notes: notes.trim(),
      advice: advice.trim(),
      attachments,
    };

    patient.visits.unshift(visit);
    this.save();
    return visit;
  }

  updateSettings(updates) {
    const next = { ...this.data.settings };
    if (typeof updates.onlineTokenEnabled === 'boolean') {
      next.onlineTokenEnabled = updates.onlineTokenEnabled;
    }
    if (typeof updates.callBookingEnabled === 'boolean') {
      next.callBookingEnabled = updates.callBookingEnabled;
    }
    if (typeof updates.callBookingPhone === 'string') {
      next.callBookingPhone = updates.callBookingPhone.trim();
    }
    if (typeof updates.callBookingWebhookSecret === 'string') {
      next.callBookingWebhookSecret = updates.callBookingWebhookSecret.trim();
    }
    if (updates.tokenLimit !== undefined) {
      const parsed = Number(updates.tokenLimit);
      if (Number.isFinite(parsed) && parsed >= 1) {
        next.tokenLimit = Math.floor(parsed);
      }
    }
    if (typeof updates.opdTiming === 'string' && updates.opdTiming.trim()) {
      next.opdTiming = updates.opdTiming.trim();
    }
    if (typeof updates.clinicName === 'string' && updates.clinicName.trim()) {
      next.clinicName = updates.clinicName.trim();
    }
    this.data.settings = next;
    if (Array.isArray(this.data.clinics) && this.data.clinics[0]) {
      this.data.clinics[0] = {
        ...this.data.clinics[0],
        name: next.clinicName,
        tokenLimit: next.tokenLimit,
        onlineTokenEnabled: next.onlineTokenEnabled,
        opdTiming: next.opdTiming,
      };
    }
    this.save();
    return this.data.settings;
  }

  addDoctor({ name, opdName, timing, avgConsultMins = 5, clinicId }) {
    const clinic = clinicId ? this.data.clinics.find((item) => item.id === clinicId) : this.data.clinics.length === 1 ? this.data.clinics[0] : null;
    if (!clinic) throw new Error('Select an existing clinic before adding a doctor.');
    const doc = {
      id: `doc-${Date.now()}`,
      clinicId: clinic.id,
      name: name.trim(),
      opdName: opdName.trim() || 'General OPD',
      timing: timing.trim() || '10 AM – 2 PM',
      avgConsultMins: Number(avgConsultMins) || 5,
      active: true,
    };
    this.data.doctors.push(doc);
    this.save();
    return doc;
  }

  setDoctorBreak(doctorId, { onBreak = false, breakMessage = 'Back in 15m' }) {
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    if (!doc) throw new Error('Doctor not found.');
    doc.onBreak = Boolean(onBreak);
    doc.breakMessage = doc.onBreak ? String(breakMessage || 'Back in 15m').trim() : '';
    this.save();
    return doc;
  }

  updateDoctor(doctorId, { name, opdName, timing, avgConsultMins }) {
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    if (!doc) throw new Error('Doctor not found.');
    if (typeof name === 'string' && name.trim()) doc.name = name.trim();
    if (typeof opdName === 'string' && opdName.trim()) doc.opdName = opdName.trim();
    if (typeof timing === 'string' && timing.trim()) doc.timing = timing.trim();
    if (avgConsultMins !== undefined) {
      doc.avgConsultMins = Math.max(1, Number(avgConsultMins) || doc.avgConsultMins || 5);
    }
    this.save();
    return doc;
  }

  setDoctorBreak(doctorId, { onBreak = false, breakMessage = 'Back in 15m' }) {
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    if (!doc) throw new Error('Doctor not found.');
    doc.onBreak = Boolean(onBreak);
    doc.breakMessage = doc.onBreak ? String(breakMessage || 'Back in 15m').trim() : '';
    this.save();
    return doc;
  }

  removeDoctor(doctorId) {
    if (this.data.doctors.length <= 1) {
      throw new Error('At least one doctor must remain.');
    }
    this.data.doctors = this.data.doctors.filter((d) => d.id !== doctorId);
    this.save();
    return this.data.doctors;
  }

  findStaffByIdentifier({ email, phone }) {
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      return this.data.staff.find((s) => s.email?.toLowerCase() === cleanEmail) || null;
    }
    return this.data.staff.find((s) => s.phone === phone) || null;
  }

  updateStaffPassword(staffId, currentPassword, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const member = this.data.staff.find((s) => s.id === staffId);
    if (!member) throw new Error('Staff account not found.');
    if (!verifyPassword(currentPassword, member.passwordHash || null)) {
      throw new Error('Current password is incorrect.');
    }
    member.passwordHash = hashPassword(newPassword);
    this.save();
  }

  listStaff() {
    return this.data.staff.map(({ passwordHash: _ignored, ...safe }) => safe);
  }

  createStaffAccount({ name, email, phone, role, password, doctorId = null, clinicId = null }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const normalizedRole = role;
    if (!cleanName) throw new Error('Name is required.');
    if (!cleanEmail.includes('@')) throw new Error('Valid email is required.');
    if (cleanPhone.length < 10) throw new Error('Valid 10-digit phone number is required.');
    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(normalizedRole)) {
      throw new Error('Invalid staff role.');
    }
    if (!password || String(password).length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }
    const exists = this.data.staff.some(
      (s) => s.email?.toLowerCase() === cleanEmail || s.phone === cleanPhone
    );
    if (exists) throw new Error('A staff account with this email or phone already exists.');

    const member = {
      id: `staff-${Date.now()}`,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      role: normalizedRole,
      clinicId,
      ...(normalizedRole === 'doctor' ? { doctorId: doctorId || null } : {}),
      passwordHash: hashPassword(password),
    };
    this.data.staff.push(member);
    this.save();
    const { passwordHash: _ignored, ...safe } = member;
    return safe;
  }

  resetStaffPassword(staffId, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const member = this.data.staff.find((s) => s.id === staffId);
    if (!member) throw new Error('Staff account not found.');
    member.passwordHash = hashPassword(newPassword);
    this.save();
  }

  deleteStaffAccount(staffId, requestingStaffId) {
    if (staffId === requestingStaffId) {
      throw new Error('You cannot delete your own active account.');
    }
    const target = this.data.staff.find((s) => s.id === staffId);
    if (!target) throw new Error('Staff account not found.');
    const adminCount = this.data.staff.filter((s) => s.role === 'clinic_admin').length;
    if (target.role === 'clinic_admin' && adminCount <= 1) {
      throw new Error('At least one Clinic Admin account must remain.');
    }
    this.data.staff = this.data.staff.filter((s) => s.id !== staffId);
    this.save();
  }

  updateStaffAccount(staffId, { name, email, phone, role }) {
    const target = this.data.staff.find((s) => s.id === staffId);
    if (!target) throw new Error('Staff account not found.');

    const nextName = typeof name === 'string' && name.trim() ? name.trim() : target.name;
    const nextEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : target.email;
    const nextPhone = phone !== undefined ? String(phone).replace(/\D/g, '').slice(-10) : target.phone;
    const nextRole = role !== undefined ? role : target.role;

    if (!nextEmail.includes('@')) throw new Error('Valid email is required.');
    if (nextPhone.length < 10) throw new Error('Valid 10-digit phone number is required.');
    // Owners can update their own profile details, but their role must remain owner.
    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(nextRole)) {
      throw new Error('Invalid staff role.');
    }

    const adminCount = this.data.staff.filter((s) => s.role === 'clinic_admin').length;
    if (target.role === 'clinic_admin' && nextRole !== 'clinic_admin' && adminCount <= 1) {
      throw new Error('At least one Clinic Admin account must remain.');
    }

    const duplicate = this.data.staff.find(
      (s) => s.id !== staffId && (s.email?.toLowerCase() === nextEmail || s.phone === nextPhone)
    );
    if (duplicate) {
      throw new Error('Another staff account already uses this email or phone.');
    }

    target.name = nextName;
    target.email = nextEmail;
    target.phone = nextPhone;
    target.role = nextRole;
    if (nextRole === 'doctor') {
      target.doctorId = target.doctorId || null;
    } else {
      delete target.doctorId;
    }
    this.save();
    const { passwordHash: _ignored, ...safe } = target;
    return safe;
  }

  recordCallBooking(entry) {
    if (!Array.isArray(this.data.callBookings)) {
      this.data.callBookings = [];
    }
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
    this.data.callBookings.unshift(record);
    this.data.callBookings = this.data.callBookings.slice(0, 100);
    this.save();
    return record;
  }

  listCallBookings(limit = 50) {
    return (this.data.callBookings || []).slice(0, limit);
  }

  getStorageMetrics() {
    return [
      {
        shardId: 'local-json',
        usedMb: 0,
        maxMb: 32768,
        usedPercent: 0,
        status: 'healthy',
      },
    ];
  }
}

export { ClinicStore, PostgresStore };
export const store = isPostgresConfigured()
  ? new PostgresStore()
  : new ClinicStore();
