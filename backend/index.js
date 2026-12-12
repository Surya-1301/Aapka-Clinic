import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { store } from './store.js';
import {
  createLoginRateLimiter,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './auth.js';

const loginRateLimiter = createLoginRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 5 });

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

function requireAuth(allowedRoles = null) {
  return (req, res, next) => {
    const payload = verifyAuthToken(getBearerToken(req));
    if (!payload) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    if (Array.isArray(allowedRoles) && !allowedRoles.includes(payload.role)) {
      return res.status(403).json({ error: 'You do not have permission for this action.' });
    }
    req.authUser = payload;
    return next();
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.delete('/api/clinics/:id', requireAuth(['owner']), async (req, res) => {
  try { await store.deleteClinic(req.params.id); await broadcastUpdate(); res.status(204).end(); }
  catch (err) { res.status(400).json({ error: err.message }); }
});

app.patch('/api/clinics/:id', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    if (req.authUser.role === 'clinic_admin' && req.authUser.clinicId && req.authUser.clinicId !== req.params.id) {
      return res.status(403).json({ error: 'You can only update your assigned clinic.' });
    }
    const snapshot = await store.getSnapshot();
    const existing = (snapshot.clinics || []).find((c) => c.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Clinic not found.' });
    const { name, specialty, address, phone, email, tokenLimit, opdTiming } = req.body || {};
    const cleanName = String(name ?? existing.name ?? '').trim();
    if (!cleanName) return res.status(400).json({ error: 'Clinic name is required.' });
    const updated = {
      ...existing,
      name: cleanName,
      specialty: specialty !== undefined ? String(specialty).trim() : existing.specialty,
      address: address !== undefined ? String(address).trim() : existing.address,
      phone: phone !== undefined ? String(phone).trim() : existing.phone,
      email: email !== undefined ? String(email).trim() : existing.email,
      ...(tokenLimit !== undefined ? { tokenLimit: Math.max(1, Number(tokenLimit) || 60) } : {}),
      ...(opdTiming !== undefined ? { opdTiming: String(opdTiming).trim() } : {}),
    };
    await store.upsertClinic(updated);
    await broadcastUpdate();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/clinics', requireAuth(['owner']), async (req, res) => {
  try {
    const payload = req.body || {};
    const clinic = await store.upsertClinic(payload);
    let initialPassword = null;
    if (payload.email) {
      const existingStaff = await store.findStaffByIdentifier({ email: String(payload.email).trim().toLowerCase() });
      if (!existingStaff) {
        initialPassword = String(payload.password || '').trim();
        if (!initialPassword) {
          initialPassword = `Clinic-${Math.random().toString(36).slice(2, 10)}!`;
        }
        await store.createStaffAccount({
          name: `${payload.name || 'Clinic'} Admin`,
          email: payload.email,
          phone: payload.phone,
          role: 'clinic_admin',
          clinicId: clinic.id,
          password: initialPassword,
        });
      }
    }
    await broadcastUpdate();
    res.status(201).json({ ...clinic, initialPassword });
  }
  catch (err) { res.status(400).json({ error: err.message }); }
});

// SSE clients
const sseClients = new Set();

async function broadcastUpdate(event = 'state', customPayload = null) {
  const payload = JSON.stringify(customPayload ?? (await store.getSnapshot()));
  for (const res of sseClients) {
    try {
      res.write(`event: ${event}\n`);
      res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

// SSE live stream
app.get('/api/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  try {
    res.write(`event: state\n`);
    res.write(`data: ${JSON.stringify(await store.getSnapshot())}\n\n`);
  } catch (err) {
    res.status(500).end();
    return;
  }

  sseClients.add(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Get full clinic state
app.get('/api/state', async (_req, res) => {
  try {
    res.json(await store.getSnapshot());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Monitor per-shard database storage utilization (no credentials exposed)
app.get('/api/storage', async (_req, res) => {
  try {
    const shards = await store.getStorageMetrics();
    const totalUsedMb = Number(shards.reduce((sum, s) => sum + s.usedMb, 0).toFixed(2));
    const totalMaxMb = Number(shards.reduce((sum, s) => sum + s.maxMb, 0).toFixed(2));
    res.json({
      shardCount: shards.length,
      totalUsedMb,
      totalMaxMb,
      shards,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Book token (online or walk-in)
app.post('/api/tokens', async (req, res) => {
  try {
    const { name, phone, doctorId, clinicId, day, source } = req.body;
    if (!name?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Name and phone number are required.' });
    }
    const token = await store.bookToken({ name, phone, doctorId, clinicId, day, source });
    await broadcastUpdate();
    res.status(201).json(token);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update token status / arrived (patient can cancel; all other updates require staff auth)
app.patch('/api/tokens/:id', async (req, res) => {
  try {
    const { status, arrived } = req.body || {};
    const isPatientCancel = status === 'CANCELLED' && arrived === undefined;
    if (!isPatientCancel) {
      const payload = verifyAuthToken(getBearerToken(req));
      if (!payload) {
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
      }
      if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(payload.role)) {
        return res.status(403).json({ error: 'You do not have permission for this action.' });
      }
    }
    const token = await store.updateTokenStatus(req.params.id, req.body);
    await broadcastUpdate();
    res.json(token);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// Doctor NEXT / Skip
app.post('/api/doctor/next', requireAuth(['doctor', 'clinic_admin', 'owner']), async (req, res) => {
  try {
    const { doctorId, action = 'next' } = req.body;
    const result = await store.advanceDoctorQueue(doctorId, action);
    await broadcastUpdate();
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Add medication or advice to a patient's visit history
app.post('/api/patients/:id/visits', requireAuth(['doctor', 'clinic_admin', 'owner']), async (req, res) => {
  try {
    const { summary, notes = '', advice = '', attachments = [] } = req.body;
    if (!summary?.trim()) {
      return res.status(400).json({ error: 'Visit summary is required.' });
    }
    const visit = await store.addPatientVisit(req.params.id, { summary, notes, advice, attachments });
    await broadcastUpdate();
    res.status(201).json(visit);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// Update clinic settings (clinic admin)
app.patch('/api/settings', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const settings = await store.updateSettings(req.body);
    await broadcastUpdate();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add or remove doctors (clinic admin)
app.post('/api/doctors', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const { name, opdName, timing, avgConsultMins } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Doctor name is required.' });
    }
    const doc = await store.addDoctor({ name, opdName, timing, avgConsultMins });
    await broadcastUpdate();
    res.status(201).json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/doctors/:id', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const doc = await store.updateDoctor(req.params.id, req.body || {});
    await broadcastUpdate();
    res.json(doc);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.post('/api/doctors/:id/break', requireAuth(['doctor', 'clinic_admin', 'owner']), async (req, res) => {
  try {
    const { onBreak = false, breakMessage = 'Back in 15m' } = req.body || {};
    const doc = await store.setDoctorBreak(req.params.id, {
      onBreak: Boolean(onBreak),
      breakMessage: String(breakMessage || 'Back in 15m').trim(),
    });
    await broadcastUpdate();
    res.json(doc);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.delete('/api/doctors/:id', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const doctors = await store.removeDoctor(req.params.id);
    await broadcastUpdate();
    res.json(doctors);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Staff login with Email or Mobile + Password (rate-limited + per-staff hashed password + signed token)
app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, email, phone, password, otp } = req.body || {};
    const secret = String(password ?? otp ?? '');
    const rawEmail = email || (String(identifier || '').includes('@') ? identifier : '');
    const cleanEmail = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    const cleanPhone = !cleanEmail
      ? String(phone || identifier || '')
          .replace(/\D/g, '')
          .slice(-10)
      : '';

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
    const rateKey = `${clientIp}:${cleanEmail || cleanPhone || 'anon'}`;
    const rateCheck = loginRateLimiter.check(rateKey);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      return res.status(429).json({
        error: `Too many failed login attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} minute(s).`,
      });
    }

    const staff = cleanEmail
      ? await store.findStaffByIdentifier({ email: cleanEmail })
      : await store.findStaffByIdentifier({ phone: cleanPhone });

    if (!staff) {
      loginRateLimiter.recordFailure(rateKey);
      return res.status(404).json({
        error: cleanEmail
          ? 'This email is not registered as clinic staff.'
          : 'This mobile number is not registered as clinic staff.',
      });
    }

    if (!verifyPassword(secret, staff.passwordHash || null)) {
      loginRateLimiter.recordFailure(rateKey);
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(staff.role)) {
      return res.status(401).json({ error: 'This staff account is no longer active.' });
    }

    if (staff.role !== 'owner') {
      const state = await store.getSnapshot();
      const clinics = state?.clinics || [];
      if (clinics.length === 0 || (staff.clinicId && !clinics.some((c) => c.id === staff.clinicId))) {
        return res.status(403).json({ error: 'No active clinic is assigned to this account.' });
      }
    }

    loginRateLimiter.reset(rateKey);
    const { passwordHash: _ignored, ...safeUser } = staff;
    const token = signAuthToken(safeUser);
    res.json({ user: safeUser, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Change own password (authenticated staff)
app.post('/api/auth/change-password', requireAuth(['reception', 'doctor', 'clinic_admin', 'owner']), async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    await store.updateStaffPassword(req.authUser.sub, currentPassword, newPassword);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// List staff accounts (admin only)
app.get('/api/staff', requireAuth(['clinic_admin', 'owner']), async (_req, res) => {
  try {
    const staff = await store.listStaff();
    res.json(_req.authUser.role === 'owner' ? staff : staff.filter((member) => member.role !== 'owner'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new staff account (admin only)
app.post('/api/staff', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const member = await store.createStaffAccount(req.body || {});
    res.status(201).json(member);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Reset any staff member's password (admin only)
app.post('/api/staff/:id/reset-password', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const { newPassword } = req.body || {};
    await store.resetStaffPassword(req.params.id, newPassword);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Permanently delete a staff account (admin only)
app.delete('/api/staff/:id', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    await store.deleteStaffAccount(req.params.id, req.authUser.sub);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Edit a staff account (admin only)
app.patch('/api/staff/:id', requireAuth(['clinic_admin', 'owner']), async (req, res) => {
  try {
    const updated = await store.updateStaffAccount(req.params.id, req.body || {});
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Return JSON 404 for unknown API routes instead of falling through to SPA HTML
app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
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
