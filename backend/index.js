import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { store } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// SSE clients
const sseClients = new Set();

function broadcastUpdate(event = 'state') {
  const payload = JSON.stringify(store.getSnapshot());
  for (const res of sseClients) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${payload}\n\n`);
  }
}

// SSE live stream
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: state\n`);
  res.write(`data: ${JSON.stringify(store.getSnapshot())}\n\n`);

  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Get full clinic state
app.get('/api/state', (_req, res) => {
  res.json(store.getSnapshot());
});

// Book token (online or walk-in)
app.post('/api/tokens', (req, res) => {
  try {
    const { name, phone, doctorId, clinicId, day, source } = req.body;
    if (!name?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Name and phone number are required.' });
    }
    const token = store.bookToken({ name, phone, doctorId, clinicId, day, source });
    broadcastUpdate();
    res.status(201).json(token);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update token status / arrived
app.patch('/api/tokens/:id', (req, res) => {
  try {
    const token = store.updateTokenStatus(req.params.id, req.body);
    broadcastUpdate();
    res.json(token);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// Doctor NEXT / Skip
app.post('/api/doctor/next', (req, res) => {
  try {
    const { doctorId = 'doc-1', action = 'next' } = req.body;
    const result = store.advanceDoctorQueue(doctorId, action);
    broadcastUpdate();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Add medication or advice to a patient's visit history
app.post('/api/patients/:id/visits', (req, res) => {
  try {
    const { summary, notes = '', advice = '', attachments = [] } = req.body;
    if (!summary?.trim()) {
      return res.status(400).json({ error: 'Visit summary is required.' });
    }
    const visit = store.addPatientVisit(req.params.id, { summary, notes, advice, attachments });
    broadcastUpdate();
    res.status(201).json(visit);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// Update clinic settings (clinic admin)
app.patch('/api/settings', (req, res) => {
  const settings = store.updateSettings(req.body);
  broadcastUpdate();
  res.json(settings);
});

// Add or remove doctors (clinic admin)
app.post('/api/doctors', (req, res) => {
  try {
    const { name, opdName, timing, avgConsultMins } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Doctor name is required.' });
    }
    const doc = store.addDoctor({ name, opdName, timing, avgConsultMins });
    broadcastUpdate();
    res.status(201).json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/doctors/:id', (req, res) => {
  try {
    const doctors = store.removeDoctor(req.params.id);
    broadcastUpdate();
    res.json(doctors);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Staff login with Email or Mobile + Password
app.post('/api/auth/login', (req, res) => {
  const { identifier, email, phone, password, otp } = req.body;
  const secret = String(password ?? otp ?? '');
  if (secret !== '1234') {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  const rawEmail = email || (String(identifier || '').includes('@') ? identifier : '');
  if (rawEmail) {
    const cleanEmail = String(rawEmail).trim().toLowerCase();
    const staff = store.data.staff.find((s) => s.email?.toLowerCase() === cleanEmail);
    if (!staff) {
      return res.status(404).json({ error: 'This email is not registered as clinic staff.' });
    }
    return res.json({ user: staff });
  }

  const cleanPhone = String(phone || identifier || '').replace(/\D/g, '').slice(-10);
  const staff = store.data.staff.find((s) => s.phone === cleanPhone);
  if (!staff) {
    return res.status(404).json({ error: 'This mobile number is not registered as clinic staff.' });
  }
  res.json({ user: staff });
});

// Serve built frontend if present
const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Aapka Clinic backend running on http://localhost:${PORT}`);
});
