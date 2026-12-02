import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'clinic.json');

function createInitialData() {
  return {
    settings: {
      clinicName: 'Aapka Clinic',
      onlineTokenEnabled: true,
      tokenLimit: 60,
      opdTiming: '10-2 · 5-9',
    },
    doctors: [
      {
        id: 'doc-1',
        name: 'Dr. Sharma',
        opdName: 'General OPD',
        timing: '10 AM – 2 PM',
        avgConsultMins: 5,
        active: true,
      },
      {
        id: 'doc-2',
        name: 'Dr. Verma',
        opdName: 'Evening OPD',
        timing: '5 PM – 9 PM',
        avgConsultMins: 6,
        active: true,
      },
    ],
    staff: [
      { id: 'staff-1', name: 'Priya (Reception)', phone: '9876543210', role: 'reception' },
      { id: 'staff-2', name: 'Dr. Sharma', phone: '9876543211', role: 'doctor', doctorId: 'doc-1' },
      { id: 'staff-3', name: 'Clinic Admin', phone: '9876543212', role: 'malik' },
    ],
    patients: [
      {
        id: 'pat-1',
        name: 'Patient A',
        phone: '9811122334',
        visits: [
          {
            id: 'vis-3',
            date: '12 Sep',
            summary: 'Fever · 5-day medication',
            notes: 'High fever 101°F, mild throat congestion. Advised rest and hydration.',
            advice: 'Paracetamol 500mg SOS, Azithromycin 500mg OD x 5 days',
            attachments: ['Blood_Report_CBC.pdf'],
          },
          {
            id: 'vis-2',
            date: '20 Aug',
            summary: 'Follow-up · Improving',
            notes: 'BP normal (120/80). Patient feeling much better.',
            advice: 'Continue multivitamins for 2 weeks',
            attachments: [],
          },
          {
            id: 'vis-1',
            date: '2 Aug',
            summary: 'Initial visit · Checkup',
            notes: 'Routine general health checkup. Mild weakness reported.',
            advice: 'Iron + Folic acid supplement daily after lunch',
            attachments: [],
          },
        ],
      },
      {
        id: 'pat-2',
        name: 'Patient A (child)',
        phone: '9811122334',
        visits: [
          {
            id: 'vis-4',
            date: '2 Aug',
            summary: 'Initial visit · Checkup',
            notes: 'Pediatric routine checkup and vaccination counseling.',
            advice: 'Vitamin D3 drops daily',
            attachments: [],
          },
        ],
      },
      {
        id: 'pat-3',
        name: 'Patient B',
        phone: '9822233445',
        visits: [
          {
            id: 'vis-5',
            date: '10 Sep',
            summary: 'Cough · Syrup for 3 days',
            notes: 'Dry cough since 4 days.',
            advice: 'Cough syrup 5ml TDS, warm salt water gargle',
            attachments: [],
          },
        ],
      },
      {
        id: 'pat-4',
        name: 'Patient C',
        phone: '9833344556',
        visits: [],
      },
      {
        id: 'pat-5',
        name: 'Patient D',
        phone: '9844455667',
        visits: [],
      },
      {
        id: 'pat-6',
        name: 'Patient E',
        phone: '9855566778',
        visits: [],
      },
      {
        id: 'pat-7',
        name: 'Suresh Kumar',
        phone: '9866677889',
        visits: [
          {
            id: 'vis-6',
            date: '05 Sep',
            summary: 'BP Check · Normal',
            notes: 'Routine blood pressure monitoring.',
            advice: 'Low salt diet, morning walk 30 mins',
            attachments: [],
          },
        ],
      },
      {
        id: 'pat-8',
        name: 'Anjali Devi',
        phone: '9877788990',
        visits: [],
      },
    ],
    tokens: [
      // Completed tokens #1..#11 for realistic daily count
      ...Array.from({ length: 11 }, (_, idx) => ({
        id: `tok-${idx + 1}`,
        number: idx + 1,
        patientId: `pat-${(idx % 6) + 3}`,
        patientName: `Patient ${String.fromCharCode(70 + idx)}`,
        phone: `98000000${String(idx + 10).padStart(2, '0')}`,
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: idx % 3 === 0 ? 'walk-in' : 'online',
        status: 'COMPLETED',
        arrived: true,
        estimatedTime: '10:30 AM',
        createdAt: new Date(Date.now() - (12 - idx) * 15 * 60000).toISOString(),
      })),
      {
        id: 'tok-12',
        number: 12,
        patientId: 'pat-1',
        patientName: 'Patient A',
        phone: '9811122334',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'online',
        status: 'CHAL RAHA',
        arrived: true,
        estimatedTime: '11:10 AM',
        createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
      },
      {
        id: 'tok-13',
        number: 13,
        patientId: 'pat-3',
        patientName: 'Patient B',
        phone: '9822233445',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'online',
        status: 'WAITING',
        arrived: true,
        estimatedTime: '11:15 AM',
        createdAt: new Date(Date.now() - 35 * 60000).toISOString(),
      },
      {
        id: 'tok-14',
        number: 14,
        patientId: 'pat-4',
        patientName: 'Patient C',
        phone: '9833344556',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'walk-in',
        status: 'WAITING',
        arrived: true,
        estimatedTime: '11:20 AM',
        createdAt: new Date(Date.now() - 30 * 60000).toISOString(),
      },
      {
        id: 'tok-15',
        number: 15,
        patientId: 'pat-5',
        patientName: 'Patient D',
        phone: '9844455667',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'online',
        status: 'AAYA NAHI',
        arrived: false,
        estimatedTime: '11:25 AM',
        createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
      },
      {
        id: 'tok-16',
        number: 16,
        patientId: 'pat-6',
        patientName: 'Patient E',
        phone: '9855566778',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'online',
        status: 'WAITING',
        arrived: false,
        estimatedTime: '11:30 AM',
        createdAt: new Date(Date.now() - 20 * 60000).toISOString(),
      },
      {
        id: 'tok-17',
        number: 17,
        patientId: 'pat-7',
        patientName: 'Suresh Kumar',
        phone: '9866677889',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'walk-in',
        status: 'WAITING',
        arrived: true,
        estimatedTime: '11:35 AM',
        createdAt: new Date(Date.now() - 15 * 60000).toISOString(),
      },
      {
        id: 'tok-18',
        number: 18,
        patientId: 'pat-8',
        patientName: 'Anjali Devi',
        phone: '9877788990',
        doctorId: 'doc-1',
        opdName: 'General OPD',
        day: 'aaj',
        source: 'online',
        status: 'WAITING',
        arrived: false,
        estimatedTime: '11:40 AM',
        createdAt: new Date(Date.now() - 10 * 60000).toISOString(),
      },
    ],
    weeklyStats: [
      { day: 'Mon', count: 42 },
      { day: 'Tue', count: 38 },
      { day: 'Wed', count: 51 },
      { day: 'Thu', count: 46 },
      { day: 'Fri', count: 58 },
      { day: 'Sat', count: 49 },
    ],
  };
}

class ClinicStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (err) {
      console.error('Failed to load clinic.json, reinitializing:', err);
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

  reset() {
    this.data = createInitialData();
    this.save();
    return this.getSnapshot();
  }

  getSnapshot() {
    const aajTokens = this.data.tokens.filter((t) => t.day === 'aaj' && t.status !== 'CANCELLED');
    const currentToken = aajTokens.find((t) => t.status === 'CHAL RAHA') || null;
    const upcomingTokens = aajTokens
      .filter((t) => t.status === 'WAITING')
      .sort((a, b) => a.number - b.number);

    return {
      settings: this.data.settings,
      doctors: this.data.doctors,
      tokens: this.data.tokens,
      patients: this.data.patients,
      currentToken,
      upcomingTokens,
      todayTotal: aajTokens.length,
      weeklyStats: [
        ...this.data.weeklyStats,
        { day: 'Aaj', count: aajTokens.length },
      ],
    };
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

  bookToken({ name, phone, doctorId, day = 'aaj', source = 'online' }) {
    if (source === 'online' && !this.data.settings.onlineTokenEnabled) {
      throw new Error('Online token booking is currently closed. Please contact the clinic reception.');
    }

    const dayTokens = this.data.tokens.filter((t) => t.day === day && t.status !== 'CANCELLED');
    if (dayTokens.length >= this.data.settings.tokenLimit) {
      throw new Error(`Today's token limit (${this.data.settings.tokenLimit}) has been reached.`);
    }

    const doctor = this.data.doctors.find((d) => d.id === doctorId) || this.data.doctors[0];
    const maxNumber = dayTokens.reduce((max, t) => Math.max(max, t.number), 0);
    const nextNumber = maxNumber + 1;

    const patient = this.findOrCreatePatient(name, phone);
    const waitingAhead = dayTokens.filter(
      (t) => t.doctorId === doctor.id && (t.status === 'WAITING' || t.status === 'CHAL RAHA')
    ).length;

    const token = {
      id: `tok-${Date.now()}-${nextNumber}`,
      number: nextNumber,
      patientId: patient.id,
      patientName: patient.name,
      phone: patient.phone,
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
      if (status === 'CHAL RAHA') {
        // Complete any existing CHAL RAHA for the same doctor & day
        this.data.tokens.forEach((t) => {
          if (t.day === token.day && t.doctorId === token.doctorId && t.status === 'CHAL RAHA' && t.id !== token.id) {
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

  advanceDoctorQueue(doctorId = 'doc-1', action = 'next') {
    const aajDocTokens = this.data.tokens
      .filter((t) => t.day === 'aaj' && t.doctorId === doctorId && t.status !== 'CANCELLED')
      .sort((a, b) => a.number - b.number);

    const current = aajDocTokens.find((t) => t.status === 'CHAL RAHA');

    if (current) {
      current.status = action === 'skip' ? 'AAYA NAHI' : 'COMPLETED';
    }

    const nextWaiting = aajDocTokens.find((t) => t.status === 'WAITING');
    if (nextWaiting) {
      nextWaiting.status = 'CHAL RAHA';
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
    this.save();
    return this.data.settings;
  }

  addDoctor({ name, opdName, timing, avgConsultMins = 5 }) {
    const doc = {
      id: `doc-${Date.now()}`,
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

  removeDoctor(doctorId) {
    if (this.data.doctors.length <= 1) {
      throw new Error('At least one doctor must remain.');
    }
    this.data.doctors = this.data.doctors.filter((d) => d.id !== doctorId);
    this.save();
    return this.data.doctors;
  }
}

export const store = new ClinicStore();
