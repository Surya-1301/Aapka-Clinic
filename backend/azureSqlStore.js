import { DEMO_CLEANUP_SQL } from './demoCleanup.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';
import { hashPassword, verifyPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

export const MAX_SHARDS = 10; // Up to 10 x 32 GB = 320 GB combined storage
const STORAGE_CACHE_TTL_MS = 5 * 60 * 1000;
const SNAPSHOT_CACHE_TTL_MS = 30 * 1000;
const SHARD_FULL_THRESHOLD_PCT = 95;

const POOL_OPTIONS = {
  max: 5,
  min: 0,
  idleTimeoutMillis: 30000,
};

/**
 * Parses up to 10 Azure SQL shard configurations from environment variables.
 * Supports AZURE_SQL_SHARD_<0..9>_CONNECTION_STRING or individual
 * AZURE_SQL_SHARD_<0..9>_{SERVER,DATABASE,USER,PASSWORD}, plus legacy
 * single-DB AZURE_SQL_CONNECTION_STRING / AZURE_SQL_* as shard-0.
 */
export function parseShardConfigs(env = process.env) {
  const configs = [];

  for (let i = 0; i < MAX_SHARDS; i += 1) {
    const prefix = `AZURE_SQL_SHARD_${i}_`;
    const connStr = env[`${prefix}CONNECTION_STRING`];
    const server = env[`${prefix}SERVER`];
    const database = env[`${prefix}DATABASE`];
    const user = env[`${prefix}USER`];
    const password = env[`${prefix}PASSWORD`];

    if (connStr) {
      configs.push({
        shardId: `shard-${i}`,
        index: i,
        connectionString: connStr,
        poolOptions: POOL_OPTIONS,
      });
    } else if (server && database && user && password) {
      configs.push({
        shardId: `shard-${i}`,
        index: i,
        config: {
          server,
          database,
          user,
          password,
          pool: POOL_OPTIONS,
          options: { encrypt: true, trustServerCertificate: false },
        },
      });
    } else if (i === 0) {
      if (env.AZURE_SQL_CONNECTION_STRING) {
        configs.push({
          shardId: 'shard-0',
          index: 0,
          connectionString: env.AZURE_SQL_CONNECTION_STRING,
          poolOptions: POOL_OPTIONS,
        });
      } else if (env.AZURE_SQL_SERVER && env.AZURE_SQL_DATABASE && env.AZURE_SQL_USER && env.AZURE_SQL_PASSWORD) {
        configs.push({
          shardId: 'shard-0',
          index: 0,
          config: {
            server: env.AZURE_SQL_SERVER,
            database: env.AZURE_SQL_DATABASE,
            user: env.AZURE_SQL_USER,
            password: env.AZURE_SQL_PASSWORD,
            pool: POOL_OPTIONS,
            options: { encrypt: true, trustServerCertificate: false },
          },
        });
      }
    }
  }

  return configs;
}

export function isAzureSqlConfigured(env = process.env) {
  return parseShardConfigs(env).length > 0;
}

/**
 * Selects the best shard for a new record based on cached storage utilization.
 * Skips shards >= 95% full unless all shards are above threshold.
 */
export function selectLeastUtilizedShard(shardIds, storageByShard = new Map(), fallbackIndex = 0) {
  if (!shardIds.length) throw new Error('No Azure SQL shards are configured.');
  if (shardIds.length === 1) return shardIds[0];

  const candidates = shardIds.filter((id) => {
    const metric = storageByShard.get(id);
    return !metric || metric.usedPercent < SHARD_FULL_THRESHOLD_PCT;
  });
  const poolList = candidates.length > 0 ? candidates : shardIds;

  let bestId = poolList[fallbackIndex % poolList.length];
  let bestPct = Number.POSITIVE_INFINITY;
  let hasMetrics = false;

  for (const id of poolList) {
    const metric = storageByShard.get(id);
    if (metric && Number.isFinite(metric.usedPercent)) {
      hasMetrics = true;
      if (metric.usedPercent < bestPct) {
        bestPct = metric.usedPercent;
        bestId = id;
      }
    }
  }

  return hasMetrics ? bestId : poolList[fallbackIndex % poolList.length];
}

function extractShardIdFromEntityId(entityId) {
  const match = String(entityId || '').match(/^s(\d+)-/);
  return match ? `shard-${match[1]}` : null;
}

function calculateEstimatedTime(aheadCount, avgMins = 5) {
  const now = new Date();
  const est = new Date(now.getTime() + Math.max(1, aheadCount) * avgMins * 60000);
  return est
    .toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    .toUpperCase();
}

function sanitizeDbError(err) {
  const msg = String(err?.message || 'Database operation failed.');
  return new Error(msg.replace(/Password=[^;]+/gi, 'Password=***'));
}

export class AzureSqlStore {
  constructor(env = process.env) {
    this.shardConfigs = parseShardConfigs(env);
    this.poolPromises = new Map();
    this.initializedShards = new Set();
    this.directoryCache = new Map();
    this.storageCache = { updatedAt: 0, metrics: [], byShard: new Map() };
    this.snapshotCache = { updatedAt: 0, data: null };
    this.roundRobinCursor = 0;
  }

  getShardIds() {
    return this.shardConfigs.map((c) => c.shardId);
  }

  getPrimaryShardId() {
    return this.shardConfigs[0]?.shardId || 'shard-0';
  }

  async getPool(shardId = this.getPrimaryShardId()) {
    const cfg = this.shardConfigs.find((c) => c.shardId === shardId);
    if (!cfg) {
      throw new Error(`Unknown database shard: ${shardId}`);
    }

    if (!this.poolPromises.has(shardId)) {
      const pool = cfg.connectionString
        ? new sql.ConnectionPool(cfg.connectionString)
        : new sql.ConnectionPool(cfg.config);

      if (cfg.connectionString && pool.config) {
        pool.config.pool = { ...(pool.config.pool || {}), ...POOL_OPTIONS };
      }

      const connectPromise = pool.connect().catch((err) => {
        this.poolPromises.delete(shardId);
        throw sanitizeDbError(err);
      });
      this.poolPromises.set(shardId, connectPromise);
    }

    const connectedPool = await this.poolPromises.get(shardId);
    if (!this.initializedShards.has(shardId)) {
      await this.ensureSchemaAndSeed(shardId, connectedPool);
      this.initializedShards.add(shardId);
    }
    return connectedPool;
  }

  async ensureSchemaAndSeed(shardId, pool) {
    const schemaSql = fs.readFileSync(SCHEMA_FILE, 'utf-8');
    await pool.request().batch(schemaSql);
    await pool
      .request()
      .batch("IF COL_LENGTH('dbo.staff', 'password_hash') IS NULL ALTER TABLE dbo.staff ADD password_hash NVARCHAR(255) NULL;");

    // Remove legacy/demo operational data on startup. Only the owner account is
    // retained; clinics and staff are created explicitly by the owner.
    if (shardId !== this.getPrimaryShardId()) {
      await pool.request().batch(DEMO_CLEANUP_SQL);
      return;
    }

    const existing = await pool.request().query('SELECT COUNT(*) AS count FROM dbo.settings');
    if ((existing.recordset[0]?.count || 0) > 0) {
      const ownerUpdate = await pool
        .request()
        .input('email', sql.NVarChar(255), 'shubhamrebel0102@gmail.com')
        .input('passwordHash', sql.NVarChar(255), hashPassword('Rebel_0102'))
        .query(
          "UPDATE dbo.staff SET email = @email, password_hash = @passwordHash, role = 'owner' WHERE role = 'owner' AND (id = 'staff-3' OR email = 'shubhamrebel0102@gmail.com')"
        );
      if ((ownerUpdate.rowsAffected?.[0] || 0) === 0) {
        await pool
          .request()
          .input('id', sql.NVarChar(64), 'staff-3')
          .input('name', sql.NVarChar(200), 'Shubham')
          .input('phone', sql.NVarChar(32), '9876543212')
          .input('email', sql.NVarChar(255), 'shubhamrebel0102@gmail.com')
          .input('passwordHash', sql.NVarChar(255), hashPassword('Rebel_0102'))
          .query("INSERT INTO dbo.staff (id, name, phone, email, role, password_hash) VALUES (@id, @name, @phone, @email, 'owner', @passwordHash)");
      }
      await pool.request().batch(DEMO_CLEANUP_SQL);
      return;
    }

    await pool
      .request()
      .input('id', sql.Int, 1)
      .input('clinicName', sql.NVarChar(200), 'Aapka Clinic')
      .input('onlineTokenEnabled', sql.Bit, 1)
      .input('tokenLimit', sql.Int, 60)
      .input('opdTiming', sql.NVarChar(100), '10-2 · 5-9')
      .query(
        'INSERT INTO dbo.settings (id, clinic_name, online_token_enabled, token_limit, opd_timing) VALUES (@id, @clinicName, @onlineTokenEnabled, @tokenLimit, @opdTiming)'
      );

    const initialStaff = [
      { id: 'staff-3', name: 'Shubham', phone: '9876543212', email: 'shubhamrebel0102@gmail.com', role: 'owner', doctorId: null, password: 'Rebel_0102' },
    ];
    for (const member of initialStaff) {
      await pool
        .request()
        .input('id', sql.NVarChar(64), member.id)
        .input('name', sql.NVarChar(200), member.name)
        .input('phone', sql.NVarChar(32), member.phone)
        .input('email', sql.NVarChar(255), member.email)
        .input('role', sql.NVarChar(64), member.role)
        .input('doctorId', sql.NVarChar(64), member.doctorId)
        .input('passwordHash', sql.NVarChar(255), hashPassword(member.password))
        .query(
          'INSERT INTO dbo.staff (id, name, phone, email, role, doctor_id, password_hash) VALUES (@id, @name, @phone, @email, @role, @doctorId, @passwordHash)'
        );
    }

    await pool.request().batch(DEMO_CLEANUP_SQL);
  }

  invalidateSnapshotCache() {
    this.snapshotCache = { updatedAt: 0, data: null };
  }

  async getMappedShard(entityType, entityKey) {
    const cacheKey = `${entityType}:${entityKey}`;
    if (this.directoryCache.has(cacheKey)) {
      return this.directoryCache.get(cacheKey);
    }

    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const res = await primaryPool
      .request()
      .input('entityType', sql.NVarChar(32), entityType)
      .input('entityKey', sql.NVarChar(128), entityKey)
      .query(
        'SELECT TOP 1 shard_id FROM dbo.shard_directory WHERE entity_type = @entityType AND entity_key = @entityKey'
      );

    const shardId = res.recordset[0]?.shard_id || extractShardIdFromEntityId(entityKey);
    if (shardId) {
      this.directoryCache.set(cacheKey, shardId);
    }
    return shardId || null;
  }

  async saveShardMapping(entityType, entityKey, shardId) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    await primaryPool
      .request()
      .input('entityType', sql.NVarChar(32), entityType)
      .input('entityKey', sql.NVarChar(128), entityKey)
      .input('shardId', sql.NVarChar(32), shardId)
      .query(
        `IF NOT EXISTS (
          SELECT 1 FROM dbo.shard_directory WHERE entity_type = @entityType AND entity_key = @entityKey
        )
        INSERT INTO dbo.shard_directory (entity_type, entity_key, shard_id) VALUES (@entityType, @entityKey, @shardId)`
      );
    this.directoryCache.set(`${entityType}:${entityKey}`, shardId);
  }

  async getStorageMetrics(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.storageCache.metrics.length > 0 && now - this.storageCache.updatedAt < STORAGE_CACHE_TTL_MS) {
      return this.storageCache.metrics;
    }

    const metrics = await Promise.all(
      this.shardConfigs.map(async (cfg) => {
        try {
          const pool = await this.getPool(cfg.shardId);
          const res = await pool.request().query(`
            SELECT
              CAST(SUM(CAST(FILEPROPERTY(name, 'SpaceUsed') AS BIGINT)) * 8.0 / 1024.0 AS DECIMAL(12, 2)) AS used_mb,
              CAST(DATABASEPROPERTYEX(DB_NAME(), 'MaxSizeInBytes') AS BIGINT) / 1048576.0 AS max_mb
            FROM sys.database_files
            WHERE type = 0
          `);
          const row = res.recordset[0] || {};
          const usedMb = Number(row.used_mb || 0);
          const maxMb = Number(row.max_mb || 32768);
          const usedPercent = maxMb > 0 ? Number(((usedMb / maxMb) * 100).toFixed(2)) : 0;
          return {
            shardId: cfg.shardId,
            usedMb,
            maxMb,
            usedPercent,
            status: usedPercent >= SHARD_FULL_THRESHOLD_PCT ? 'near_limit' : 'healthy',
          };
        } catch {
          return {
            shardId: cfg.shardId,
            usedMb: 0,
            maxMb: 32768,
            usedPercent: 0,
            status: 'unreachable',
          };
        }
      })
    );

    const byShard = new Map(metrics.map((m) => [m.shardId, m]));
    this.storageCache = { updatedAt: now, metrics, byShard };
    return metrics;
  }

  async pickTargetShardForNewEntity() {
    if (this.storageCache.byShard.size === 0) {
      await this.getStorageMetrics();
    }
    const shardId = selectLeastUtilizedShard(
      this.getShardIds(),
      this.storageCache.byShard,
      this.roundRobinCursor
    );
    this.roundRobinCursor = (this.roundRobinCursor + 1) % Math.max(1, this.shardConfigs.length);
    return shardId;
  }

  async getSnapshot() {
    const now = Date.now();
    if (this.snapshotCache.data && now - this.snapshotCache.updatedAt < SNAPSHOT_CACHE_TTL_MS) {
      return this.snapshotCache.data;
    }

    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const [settingsRes, clinicsRes, doctorsRes, clinicAdminStaffRes, callBookingsRes, shardDataList] = await Promise.all([
      primaryPool.request().query('SELECT TOP 1 * FROM dbo.settings'),
      primaryPool.request().query('SELECT * FROM dbo.clinics'),
      primaryPool.request().query('SELECT * FROM dbo.doctors'),
      primaryPool.request().query("SELECT clinic_id, email, phone FROM dbo.staff WHERE role = 'clinic_admin'").catch(() => ({ recordset: [] })),
      primaryPool.request().query('SELECT TOP 50 * FROM dbo.call_bookings ORDER BY created_at DESC').catch(() => ({ recordset: [] })),
      Promise.all(
        this.shardConfigs.map(async (cfg) => {
          const pool = await this.getPool(cfg.shardId);
          const [patientsRes, visitsRes, tokensRes] = await Promise.all([
            pool.request().query('SELECT * FROM dbo.patients'),
            pool.request().query('SELECT * FROM dbo.visits ORDER BY created_at DESC'),
            pool.request().query('SELECT * FROM dbo.tokens ORDER BY number ASC'),
          ]);
          return {
            shardId: cfg.shardId,
            patients: patientsRes.recordset,
            visits: visitsRes.recordset,
            tokens: tokensRes.recordset,
          };
        })
      ),
    ]);

    const sRow = settingsRes.recordset[0];
    const settings = sRow
      ? {
          clinicName: sRow.clinic_name,
          onlineTokenEnabled: Boolean(sRow.online_token_enabled),
          callBookingEnabled: sRow.call_booking_enabled === undefined ? true : Boolean(sRow.call_booking_enabled),
          callBookingPhone: sRow.call_booking_phone || '',
          callBookingWebhookSecret: sRow.call_booking_webhook_secret || '',
          tokenLimit: sRow.token_limit,
          opdTiming: sRow.opd_timing,
        }
      : {
          clinicName: 'Aapka Clinic',
          onlineTokenEnabled: true,
          callBookingEnabled: true,
          callBookingPhone: '',
          callBookingWebhookSecret: '',
          tokenLimit: 60,
          opdTiming: '10-2 · 5-9',
        };

    const adminEmailByClinic = new Map();
    const adminEmailByPhone = new Map();
    for (const s of clinicAdminStaffRes?.recordset || []) {
      if (s.clinic_id && s.email && !adminEmailByClinic.has(s.clinic_id)) {
        adminEmailByClinic.set(s.clinic_id, s.email);
      }
      const cleanPhone = String(s.phone || '').replace(/\D/g, '').slice(-10);
      if (cleanPhone && s.email && !adminEmailByPhone.has(cleanPhone)) {
        adminEmailByPhone.set(cleanPhone, s.email);
      }
    }

    const clinics = clinicsRes.recordset.map((c) => {
      const cleanPhone = String(c.phone || '').replace(/\D/g, '').slice(-10);
      return {
        id: c.id,
        name: c.name,
        specialty: c.specialty,
        address: c.address,
        phone: c.phone,
        email: c.email || adminEmailByClinic.get(c.id) || (cleanPhone ? adminEmailByPhone.get(cleanPhone) : '') || '',
        callBookingPhone: c.call_booking_phone || '',
        opdTiming: c.opd_timing,
        tokenLimit: c.token_limit,
        onlineTokenEnabled: Boolean(c.online_token_enabled),
        about: c.about,
      };
    });

    const doctors = doctorsRes.recordset.map((d) => {
      const brk = this.doctorBreaks?.get(d.id);
      return {
        id: d.id,
        clinicId: d.clinic_id,
        name: d.name,
        opdName: d.opd_name,
        timing: d.timing,
        avgConsultMins: d.avg_consult_mins,
        active: Boolean(d.active),
        onBreak: Boolean(brk?.onBreak),
        breakMessage: brk?.breakMessage || '',
      };
    });

    const visitsByPatient = new Map();
    const patientsMap = new Map();
    const tokensMap = new Map();

    for (const shardData of shardDataList) {
      for (const v of shardData.visits) {
        const list = visitsByPatient.get(v.patient_id) || [];
        let attachments = [];
        try {
          attachments = JSON.parse(v.attachments_json || '[]');
        } catch {
          attachments = [];
        }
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

      for (const p of shardData.patients) {
        if (!patientsMap.has(p.id)) {
          patientsMap.set(p.id, {
            id: p.id,
            name: p.name,
            phone: p.phone,
            visits: [],
          });
        }
      }

      for (const t of shardData.tokens) {
        if (!tokensMap.has(t.id)) {
          tokensMap.set(t.id, {
            id: t.id,
            number: t.number,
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
            estimatedTime: t.estimated_time,
            createdAt: t.created_at instanceof Date ? t.created_at.toISOString() : t.created_at,
          });
        }
      }
    }

    const patients = Array.from(patientsMap.values()).map((p) => ({
      ...p,
      visits: visitsByPatient.get(p.id) || [],
    }));
    const tokens = Array.from(tokensMap.values()).sort((a, b) => a.number - b.number);

    const todayTokens = tokens.filter((t) => t.day === 'today' && t.status !== 'CANCELLED');
    const currentToken = todayTokens.find((t) => t.status === 'IN_PROGRESS') || null;
    const upcomingTokens = todayTokens
      .filter((t) => t.status === 'WAITING')
      .sort((a, b) => a.number - b.number);

    const callBookings = (callBookingsRes?.recordset || []).map((row) => ({
      id: row.id,
      clinicId: row.clinic_id || '',
      doctorId: row.doctor_id || '',
      tokenId: row.token_id || null,
      tokenNumber: row.token_number ?? null,
      patientName: row.patient_name || '',
      callerPhone: row.caller_phone || '',
      provider: row.provider || 'webhook',
      externalCallId: row.external_call_id || '',
      transcript: row.transcript || '',
      status: row.status || 'BOOKED',
      errorMessage: row.error_message || '',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    }));

    const snapshot = {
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

    this.snapshotCache = { updatedAt: now, data: snapshot };
    return snapshot;
  }

  async findStaffByIdentifier({ email, phone }) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    if (email) {
      const res = await primaryPool
        .request()
        .input('email', sql.NVarChar(255), email.trim().toLowerCase())
        .query('SELECT TOP 1 * FROM dbo.staff WHERE LOWER(email) = @email');
      const row = res.recordset[0];
      return row
        ? {
            id: row.id,
            name: row.name,
            phone: row.phone,
            email: row.email,
            role: row.role,
            clinicId: row.clinic_id || undefined,
            doctorId: row.doctor_id || undefined,
            passwordHash: row.password_hash || null,
          }
        : null;
    }

    const res = await primaryPool
      .request()
      .input('phone', sql.NVarChar(32), phone)
      .query('SELECT TOP 1 * FROM dbo.staff WHERE phone = @phone');
    const row = res.recordset[0];
    return row
      ? {
          id: row.id,
          name: row.name,
          phone: row.phone,
          email: row.email,
          role: row.role,
          clinicId: row.clinic_id || undefined,
          doctorId: row.doctor_id || undefined,
          passwordHash: row.password_hash || null,
        }
      : null;
  }

  async updateStaffPassword(staffId, currentPassword, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const res = await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .query('SELECT TOP 1 * FROM dbo.staff WHERE id = @id');
    const row = res.recordset[0];
    if (!row) throw new Error('Staff account not found.');
    if (!verifyPassword(currentPassword, row.password_hash || null)) {
      throw new Error('Current password is incorrect.');
    }
    const nextHash = hashPassword(newPassword);
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .input('passwordHash', sql.NVarChar(255), nextHash)
      .query('UPDATE dbo.staff SET password_hash = @passwordHash WHERE id = @id');
  }

  async listStaff() {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const res = await primaryPool.request().query('SELECT id, name, phone, email, role, doctor_id, clinic_id FROM dbo.staff ORDER BY id ASC');
    return res.recordset.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      role: row.role,
      clinicId: row.clinic_id || undefined,
      doctorId: row.doctor_id || undefined,
    }));
  }

  async createStaffAccount({ name, email, phone, role, password, doctorId = null, clinicId = null }) {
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

    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const existing = await primaryPool
      .request()
      .input('email', sql.NVarChar(255), cleanEmail)
      .input('phone', sql.NVarChar(32), cleanPhone)
      .query('SELECT TOP 1 id FROM dbo.staff WHERE LOWER(email) = @email OR phone = @phone');
    if (existing.recordset[0]) {
      throw new Error('A staff account with this email or phone already exists.');
    }

    const member = {
      id: `staff-${Date.now()}`,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      role: normalizedRole,
      clinicId,
      doctorId: normalizedRole === 'doctor' ? doctorId || null : undefined,
    };
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), member.id)
      .input('name', sql.NVarChar(200), member.name)
      .input('phone', sql.NVarChar(32), member.phone)
      .input('email', sql.NVarChar(255), member.email)
      .input('role', sql.NVarChar(64), member.role)
      .input('clinicId', sql.NVarChar(64), clinicId)
      .input('doctorId', sql.NVarChar(64), member.doctorId || null)
      .input('passwordHash', sql.NVarChar(255), hashPassword(password))
      .query(
        'INSERT INTO dbo.staff (id, name, phone, email, role, doctor_id, password_hash, clinic_id) VALUES (@id, @name, @phone, @email, @role, @doctorId, @passwordHash, @clinicId)'
      );
    return member;
  }

  async resetStaffPassword(staffId, newPassword) {
    if (!newPassword || String(newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const res = await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .query('SELECT TOP 1 id FROM dbo.staff WHERE id = @id');
    if (!res.recordset[0]) throw new Error('Staff account not found.');
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .input('passwordHash', sql.NVarChar(255), hashPassword(newPassword))
      .query('UPDATE dbo.staff SET password_hash = @passwordHash WHERE id = @id');
  }

  async deleteStaffAccount(staffId, requestingStaffId) {
    if (staffId === requestingStaffId) {
      throw new Error('You cannot delete your own active account.');
    }
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const allRes = await primaryPool.request().query('SELECT id, role FROM dbo.staff');
    const target = allRes.recordset.find((r) => r.id === staffId);
    if (!target) throw new Error('Staff account not found.');

    const adminCount = allRes.recordset.filter((r) => r.role === 'clinic_admin').length;
    if (target.role === 'clinic_admin' && adminCount <= 1) {
      throw new Error('At least one Clinic Admin account must remain.');
    }

    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .query('DELETE FROM dbo.staff WHERE id = @id');
  }

  async updateStaffAccount(staffId, { name, email, phone, role }) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const allRes = await primaryPool.request().query('SELECT id, name, phone, email, role, doctor_id FROM dbo.staff');
    const target = allRes.recordset.find((r) => r.id === staffId);
    if (!target) throw new Error('Staff account not found.');

    const nextName = typeof name === 'string' && name.trim() ? name.trim() : target.name;
    const nextEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : target.email;
    const nextPhone = phone !== undefined ? String(phone).replace(/\D/g, '').slice(-10) : target.phone;
    const nextRole = role !== undefined ? role : target.role;

    if (!nextEmail.includes('@')) throw new Error('Valid email is required.');
    if (nextPhone.length < 10) throw new Error('Valid 10-digit phone number is required.');
    if (!['reception', 'doctor', 'clinic_admin', 'owner'].includes(nextRole)) {
      throw new Error('Invalid staff role.');
    }

    const adminCount = allRes.recordset.filter((r) => r.role === 'clinic_admin').length;
    if (target.role === 'clinic_admin' && nextRole !== 'clinic_admin' && adminCount <= 1) {
      throw new Error('At least one Clinic Admin account must remain.');
    }

    const duplicate = allRes.recordset.find(
      (r) => r.id !== staffId && (r.email?.toLowerCase() === nextEmail || r.phone === nextPhone)
    );
    if (duplicate) {
      throw new Error('Another staff account already uses this email or phone.');
    }

    const nextDoctorId = nextRole === 'doctor' ? target.doctor_id || null : null;
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), staffId)
      .input('name', sql.NVarChar(200), nextName)
      .input('email', sql.NVarChar(255), nextEmail)
      .input('phone', sql.NVarChar(32), nextPhone)
      .input('role', sql.NVarChar(64), nextRole)
      .input('doctorId', sql.NVarChar(64), nextDoctorId)
      .query(
        'UPDATE dbo.staff SET name = @name, email = @email, phone = @phone, role = @role, doctor_id = @doctorId WHERE id = @id'
      );

    return {
      id: staffId,
      name: nextName,
      email: nextEmail,
      phone: nextPhone,
      role: nextRole,
      doctorId: nextDoctorId || undefined,
    };
  }

  async bookToken({ name, phone, doctorId, clinicId, day = 'today', source = 'online' }) {
    const normalizedDay = day;
    const snapshot = await this.getSnapshot();

    if (source === 'online' && !snapshot.settings.onlineTokenEnabled) {
      throw new Error('Online token booking is currently closed. Please contact the clinic reception.');
    }
    if (source === 'call' && snapshot.settings.callBookingEnabled === false) {
      throw new Error('Phone call token booking is currently disabled.');
    }

    const dayTokens = snapshot.tokens.filter((t) => t.day === normalizedDay && t.status !== 'CANCELLED');
    if (dayTokens.length >= snapshot.settings.tokenLimit) {
      throw new Error(`Today's token limit (${snapshot.settings.tokenLimit}) has been reached.`);
    }

    const doctor = snapshot.doctors.find((d) => d.id === doctorId && (!clinicId || d.clinicId === clinicId));
    if (!doctor || !snapshot.clinics.some((clinic) => clinic.id === doctor.clinicId)) throw new Error('Select a doctor from an existing clinic.');
    const nextNumber = dayTokens.reduce((max, t) => Math.max(max, t.number), 0) + 1;
    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    const cleanName = name.trim();
    const patientKey = `${cleanPhone}:${cleanName.toLowerCase()}`;

    let targetShardId = await this.getMappedShard('patient_key', patientKey);
    let patient = snapshot.patients.find(
      (p) => p.phone === cleanPhone && p.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (!targetShardId) {
      targetShardId = await this.pickTargetShardForNewEntity();
    }

    const shardIdx = Number(targetShardId.replace('shard-', '')) || 0;
    const targetPool = await this.getPool(targetShardId);

    if (!patient) {
      patient = {
        id: `s${shardIdx}-pat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: cleanName,
        phone: cleanPhone,
        visits: [],
      };
      await targetPool
        .request()
        .input('id', sql.NVarChar(64), patient.id)
        .input('name', sql.NVarChar(200), patient.name)
        .input('phone', sql.NVarChar(32), patient.phone)
        .query(
          'IF NOT EXISTS (SELECT 1 FROM dbo.patients WHERE id = @id) INSERT INTO dbo.patients (id, name, phone) VALUES (@id, @name, @phone)'
        );
      await this.saveShardMapping('patient_key', patientKey, targetShardId);
      await this.saveShardMapping('patient', patient.id, targetShardId);
    }

    const waitingAhead = dayTokens.filter(
      (t) => t.doctorId === doctor.id && (t.status === 'WAITING' || t.status === 'IN_PROGRESS')
    ).length;

    const token = {
      id: `s${shardIdx}-tok-${Date.now()}-${nextNumber}`,
      number: nextNumber,
      patientId: patient.id,
      patientName: patient.name,
      phone: patient.phone,
      clinicId: doctor.clinicId,
      doctorId: doctor.id,
      opdName: doctor.opdName,
      day: normalizedDay,
      source,
      status: 'WAITING',
      arrived: source === 'walk-in',
      estimatedTime: calculateEstimatedTime(waitingAhead + 1, doctor.avgConsultMins),
      createdAt: new Date().toISOString(),
    };

    await targetPool
      .request()
      .input('id', sql.NVarChar(64), token.id)
      .input('number', sql.Int, token.number)
      .input('patientId', sql.NVarChar(64), token.patientId)
      .input('patientName', sql.NVarChar(200), token.patientName)
      .input('phone', sql.NVarChar(32), token.phone)
      .input('clinicId', sql.NVarChar(64), token.clinicId)
      .input('doctorId', sql.NVarChar(64), token.doctorId)
      .input('opdName', sql.NVarChar(200), token.opdName)
      .input('day', sql.NVarChar(32), token.day)
      .input('source', sql.NVarChar(32), token.source)
      .input('status', sql.NVarChar(32), token.status)
      .input('arrived', sql.Bit, token.arrived ? 1 : 0)
      .input('estimatedTime', sql.NVarChar(64), token.estimatedTime)
      .query(
        'INSERT INTO dbo.tokens (id, number, patient_id, patient_name, phone, clinic_id, doctor_id, opd_name, day, source, status, arrived, estimated_time) VALUES (@id, @number, @patientId, @patientName, @phone, @clinicId, @doctorId, @opdName, @day, @source, @status, @arrived, @estimatedTime)'
      );

    await this.saveShardMapping('token', token.id, targetShardId);
    this.invalidateSnapshotCache();
    return token;
  }

  async resolveTokenShard(tokenId) {
    const mapped = await this.getMappedShard('token', tokenId);
    if (mapped) {
      const pool = await this.getPool(mapped);
      const res = await pool
        .request()
        .input('id', sql.NVarChar(64), tokenId)
        .query('SELECT TOP 1 * FROM dbo.tokens WHERE id = @id');
      if (res.recordset[0]) return { shardId: mapped, pool, row: res.recordset[0] };
    }

    for (const cfg of this.shardConfigs) {
      const pool = await this.getPool(cfg.shardId);
      const res = await pool
        .request()
        .input('id', sql.NVarChar(64), tokenId)
        .query('SELECT TOP 1 * FROM dbo.tokens WHERE id = @id');
      if (res.recordset[0]) {
        await this.saveShardMapping('token', tokenId, cfg.shardId);
        return { shardId: cfg.shardId, pool, row: res.recordset[0] };
      }
    }

    throw new Error('Token not found.');
  }

  async updateTokenStatus(tokenId, { status, arrived }) {
    const { pool, row } = await this.resolveTokenShard(tokenId);
    const normalizedStatus = status;

    if (normalizedStatus === 'IN_PROGRESS') {
      await Promise.all(
        this.shardConfigs.map(async (cfg) => {
          const shardPool = await this.getPool(cfg.shardId);
          await shardPool
            .request()
            .input('day', sql.NVarChar(32), row.day)
            .input('doctorId', sql.NVarChar(64), row.doctor_id)
            .input('id', sql.NVarChar(64), tokenId)
            .query(
              "UPDATE dbo.tokens SET status = 'COMPLETED' WHERE day = @day AND doctor_id = @doctorId AND status = 'IN_PROGRESS' AND id <> @id"
            );
        })
      );
    }

    const nextStatus = normalizedStatus || row.status;
    const nextArrived = typeof arrived === 'boolean' ? (arrived ? 1 : 0) : row.arrived;
    await pool
      .request()
      .input('id', sql.NVarChar(64), tokenId)
      .input('status', sql.NVarChar(32), nextStatus)
      .input('arrived', sql.Bit, nextArrived)
      .query('UPDATE dbo.tokens SET status = @status, arrived = @arrived WHERE id = @id');

    this.invalidateSnapshotCache();
    return {
      id: row.id,
      number: row.number,
      patientId: row.patient_id,
      patientName: row.patient_name,
      phone: row.phone,
      clinicId: row.clinic_id,
      doctorId: row.doctor_id,
      opdName: row.opd_name,
      day: row.day,
      source: row.source,
      status: nextStatus,
      arrived: Boolean(nextArrived),
      estimatedTime: row.estimated_time,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    };
  }

  async deleteToken(tokenId) {
    const { pool } = await this.resolveTokenShard(tokenId);
    await pool.request().input('id', sql.NVarChar(64), tokenId).query('DELETE FROM dbo.tokens WHERE id = @id');
    this.invalidateSnapshotCache();
  }

  async advanceDoctorQueue(doctorId, action = 'next') {
    const snapshot = await this.getSnapshot();
    const todayDoctorTokens = snapshot.tokens
      .filter((t) => t.day === 'today' && t.doctorId === doctorId && t.status !== 'CANCELLED')
      .sort((a, b) => a.number - b.number);

    const current = todayDoctorTokens.find((t) => t.status === 'IN_PROGRESS') || null;
    if (current) {
      const nextState = action === 'skip' ? 'NO_SHOW' : 'COMPLETED';
      const { pool } = await this.resolveTokenShard(current.id);
      await pool
        .request()
        .input('id', sql.NVarChar(64), current.id)
        .input('status', sql.NVarChar(32), nextState)
        .query('UPDATE dbo.tokens SET status = @status WHERE id = @id');
      current.status = nextState;
    }

    const nextWaiting = todayDoctorTokens.find((t) => t.status === 'WAITING') || null;
    if (nextWaiting) {
      const { pool } = await this.resolveTokenShard(nextWaiting.id);
      await pool
        .request()
        .input('id', sql.NVarChar(64), nextWaiting.id)
        .query("UPDATE dbo.tokens SET status = 'IN_PROGRESS', arrived = 1 WHERE id = @id");
      nextWaiting.status = 'IN_PROGRESS';
      nextWaiting.arrived = true;
    }

    this.invalidateSnapshotCache();
    return { previous: current, current: nextWaiting };
  }

  async resolvePatientShard(patientId) {
    const mapped = await this.getMappedShard('patient', patientId);
    if (mapped) {
      const pool = await this.getPool(mapped);
      const res = await pool
        .request()
        .input('id', sql.NVarChar(64), patientId)
        .query('SELECT TOP 1 id FROM dbo.patients WHERE id = @id');
      if (res.recordset[0]) return { shardId: mapped, pool };
    }

    for (const cfg of this.shardConfigs) {
      const pool = await this.getPool(cfg.shardId);
      const res = await pool
        .request()
        .input('id', sql.NVarChar(64), patientId)
        .query('SELECT TOP 1 id FROM dbo.patients WHERE id = @id');
      if (res.recordset[0]) {
        await this.saveShardMapping('patient', patientId, cfg.shardId);
        return { shardId: cfg.shardId, pool };
      }
    }

    throw new Error('Patient not found.');
  }

  async addPatientVisit(patientId, { summary, notes = '', advice = '', attachments = [] }) {
    const { shardId, pool } = await this.resolvePatientShard(patientId);
    const shardIdx = Number(shardId.replace('shard-', '')) || 0;
    const todayLabel = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const visit = {
      id: `s${shardIdx}-vis-${Date.now()}`,
      date: todayLabel,
      summary: summary.trim(),
      notes: notes.trim(),
      advice: advice.trim(),
      attachments,
    };

    await pool
      .request()
      .input('id', sql.NVarChar(64), visit.id)
      .input('patientId', sql.NVarChar(64), patientId)
      .input('dateLabel', sql.NVarChar(64), visit.date)
      .input('summary', sql.NVarChar(500), visit.summary)
      .input('notes', sql.NVarChar(sql.MAX), visit.notes)
      .input('advice', sql.NVarChar(sql.MAX), visit.advice)
      .input('attachmentsJson', sql.NVarChar(sql.MAX), JSON.stringify(attachments))
      .query(
        'INSERT INTO dbo.visits (id, patient_id, date_label, summary, notes, advice, attachments_json) VALUES (@id, @patientId, @dateLabel, @summary, @notes, @advice, @attachmentsJson)'
      );

    this.invalidateSnapshotCache();
    return visit;
  }

  async deleteClinic(clinicId) {
    const pool = await this.getPool(this.getPrimaryShardId());
    const exists = await pool.request().input('id', sql.NVarChar(64), clinicId).query('SELECT id FROM dbo.clinics WHERE id = @id');
    if (!exists.recordset[0]) throw new Error('Clinic not found.');
    await pool.request().input('clinicId', sql.NVarChar(64), clinicId).query('DELETE FROM dbo.tokens WHERE clinic_id = @clinicId; DELETE FROM dbo.doctors WHERE clinic_id = @clinicId; DELETE FROM dbo.clinics WHERE id = @clinicId;');
    this.invalidateSnapshotCache();
  }

  async upsertClinic(clinic) {
    const pool = await this.getPool(this.getPrimaryShardId());
    const existing = await pool.request().input('id', sql.NVarChar(64), clinic.id).query('SELECT id FROM dbo.clinics WHERE id = @id');
    const req = pool
      .request()
      .input('id', sql.NVarChar(64), clinic.id)
      .input('name', sql.NVarChar(200), clinic.name)
      .input('specialty', sql.NVarChar(200), clinic.specialty || '')
      .input('address', sql.NVarChar(500), clinic.address || '')
      .input('phone', sql.NVarChar(32), clinic.phone || '')
      .input('email', sql.NVarChar(255), clinic.email || '')
      .input('callBookingPhone', sql.NVarChar(32), clinic.callBookingPhone || '')
      .input('opdTiming', sql.NVarChar(100), clinic.opdTiming || '10-2 · 5-9')
      .input('tokenLimit', sql.Int, Math.max(1, Number(clinic.tokenLimit) || 60))
      .input('online', sql.Bit, clinic.onlineTokenEnabled === false ? 0 : 1);
    if (existing.recordset[0]) {
      await req.query(
        'UPDATE dbo.clinics SET name=@name, specialty=@specialty, address=@address, phone=@phone, email=@email, call_booking_phone=@callBookingPhone, opd_timing=@opdTiming, token_limit=@tokenLimit, online_token_enabled=@online WHERE id=@id'
      );
    } else {
      await req.query(
        'INSERT INTO dbo.clinics (id,name,specialty,address,phone,email,call_booking_phone,opd_timing,token_limit,online_token_enabled) VALUES (@id,@name,@specialty,@address,@phone,@email,@callBookingPhone,@opdTiming,@tokenLimit,@online)'
      );
    }
    this.invalidateSnapshotCache();
    return clinic;
  }

  async updateSettings(updates) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const snapshot = await this.getSnapshot();
    const next = { ...snapshot.settings };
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

    await primaryPool
      .request()
      .input('clinicName', sql.NVarChar(200), next.clinicName)
      .input('onlineTokenEnabled', sql.Bit, next.onlineTokenEnabled ? 1 : 0)
      .input('callBookingEnabled', sql.Bit, next.callBookingEnabled === false ? 0 : 1)
      .input('callBookingPhone', sql.NVarChar(32), next.callBookingPhone || '')
      .input('callBookingWebhookSecret', sql.NVarChar(128), next.callBookingWebhookSecret || '')
      .input('tokenLimit', sql.Int, next.tokenLimit)
      .input('opdTiming', sql.NVarChar(100), next.opdTiming)
      .query(
        'UPDATE dbo.settings SET clinic_name = @clinicName, online_token_enabled = @onlineTokenEnabled, call_booking_enabled = @callBookingEnabled, call_booking_phone = @callBookingPhone, call_booking_webhook_secret = @callBookingWebhookSecret, token_limit = @tokenLimit, opd_timing = @opdTiming WHERE id = 1'
      );

    this.invalidateSnapshotCache();
    return next;
  }

  async addDoctor({ name, opdName, timing, avgConsultMins = 5, clinicId }) {
    const snapshot = await this.getSnapshot();
    const clinic = clinicId ? snapshot.clinics.find((item) => item.id === clinicId) : snapshot.clinics.length === 1 ? snapshot.clinics[0] : null;
    if (!clinic) throw new Error('Select an existing clinic before adding a doctor.');
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const doc = {
      id: `doc-${Date.now()}`,
      clinicId: clinic.id,
      name: name.trim(),
      opdName: (opdName || '').trim() || 'General OPD',
      timing: (timing || '').trim() || '10 AM – 2 PM',
      avgConsultMins: Number(avgConsultMins) || 5,
      active: true,
    };
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), doc.id)
      .input('clinicId', sql.NVarChar(64), doc.clinicId)
      .input('name', sql.NVarChar(200), doc.name)
      .input('opdName', sql.NVarChar(200), doc.opdName)
      .input('timing', sql.NVarChar(100), doc.timing)
      .input('avgConsultMins', sql.Int, doc.avgConsultMins)
      .input('active', sql.Bit, 1)
      .query(
        'INSERT INTO dbo.doctors (id, clinic_id, name, opd_name, timing, avg_consult_mins, active) VALUES (@id, @clinicId, @name, @opdName, @timing, @avgConsultMins, @active)'
      );
    this.invalidateSnapshotCache();
    return doc;
  }

  async updateDoctor(doctorId, { name, opdName, timing, avgConsultMins }) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const existingRes = await primaryPool
      .request()
      .input('id', sql.NVarChar(64), doctorId)
      .query('SELECT TOP 1 * FROM dbo.doctors WHERE id = @id');
    const row = existingRes.recordset[0];
    if (!row) throw new Error('Doctor not found.');

    const updated = {
      id: row.id,
      clinicId: row.clinic_id,
      name: typeof name === 'string' && name.trim() ? name.trim() : row.name,
      opdName: typeof opdName === 'string' && opdName.trim() ? opdName.trim() : row.opd_name,
      timing: typeof timing === 'string' && timing.trim() ? timing.trim() : row.timing,
      avgConsultMins: avgConsultMins !== undefined ? Math.max(1, Number(avgConsultMins) || row.avg_consult_mins) : row.avg_consult_mins,
      active: Boolean(row.active),
    };

    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), doctorId)
      .input('name', sql.NVarChar(200), updated.name)
      .input('opdName', sql.NVarChar(200), updated.opdName)
      .input('timing', sql.NVarChar(100), updated.timing)
      .input('avgConsultMins', sql.Int, updated.avgConsultMins)
      .query(
        'UPDATE dbo.doctors SET name = @name, opd_name = @opdName, timing = @timing, avg_consult_mins = @avgConsultMins WHERE id = @id'
      );

    this.invalidateSnapshotCache();
    return updated;
  }

  async setDoctorBreak(doctorId, { onBreak = false, breakMessage = 'Back in 15m' }) {
    if (!this.doctorBreaks) this.doctorBreaks = new Map();
    const cleanMsg = onBreak ? String(breakMessage || 'Back in 15m').trim() : '';
    this.doctorBreaks.set(doctorId, { onBreak: Boolean(onBreak), breakMessage: cleanMsg });
    this.invalidateSnapshotCache();
    return { id: doctorId, onBreak: Boolean(onBreak), breakMessage: cleanMsg };
  }

  async removeDoctor(doctorId) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const countRes = await primaryPool.request().query('SELECT COUNT(*) AS count FROM dbo.doctors');
    if ((countRes.recordset[0]?.count || 0) <= 1) {
      throw new Error('At least one doctor must remain.');
    }
    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), doctorId)
      .query('DELETE FROM dbo.doctors WHERE id = @id');
    this.invalidateSnapshotCache();
    const snapshot = await this.getSnapshot();
    return snapshot.doctors;
  }

  async recordCallBooking(entry) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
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

    await primaryPool
      .request()
      .input('id', sql.NVarChar(64), record.id)
      .input('clinicId', sql.NVarChar(64), record.clinicId)
      .input('doctorId', sql.NVarChar(64), record.doctorId)
      .input('tokenId', sql.NVarChar(64), record.tokenId)
      .input('tokenNumber', sql.Int, record.tokenNumber)
      .input('patientName', sql.NVarChar(200), record.patientName)
      .input('callerPhone', sql.NVarChar(32), record.callerPhone)
      .input('provider', sql.NVarChar(32), record.provider)
      .input('externalCallId', sql.NVarChar(128), record.externalCallId)
      .input('transcript', sql.NVarChar(sql.MAX), record.transcript)
      .input('status', sql.NVarChar(32), record.status)
      .input('errorMessage', sql.NVarChar(500), record.errorMessage)
      .query(
        'INSERT INTO dbo.call_bookings (id, clinic_id, doctor_id, token_id, token_number, patient_name, caller_phone, provider, external_call_id, transcript, status, error_message) VALUES (@id, @clinicId, @doctorId, @tokenId, @tokenNumber, @patientName, @callerPhone, @provider, @externalCallId, @transcript, @status, @errorMessage)'
      );

    this.invalidateSnapshotCache();
    return record;
  }

  async listCallBookings(limit = 50) {
    const primaryPool = await this.getPool(this.getPrimaryShardId());
    const res = await primaryPool
      .request()
      .input('limit', sql.Int, Math.max(1, Math.min(200, Number(limit) || 50)))
      .query('SELECT TOP (@limit) * FROM dbo.call_bookings ORDER BY created_at DESC');
    return res.recordset.map((row) => ({
      id: row.id,
      clinicId: row.clinic_id || '',
      doctorId: row.doctor_id || '',
      tokenId: row.token_id || null,
      tokenNumber: row.token_number ?? null,
      patientName: row.patient_name || '',
      callerPhone: row.caller_phone || '',
      provider: row.provider || 'webhook',
      externalCallId: row.external_call_id || '',
      transcript: row.transcript || '',
      status: row.status || 'BOOKED',
      errorMessage: row.error_message || '',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    }));
  }
}
