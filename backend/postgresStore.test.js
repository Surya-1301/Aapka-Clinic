import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PostgresStore,
  buildPostgresPoolConfig,
  isPostgresConfigured,
} from './postgresStore.js';

function createMockPool() {
  const calls = [];
  const state = {
    settings: [
      {
        id: 1,
        clinic_name: 'Aapka Clinic',
        online_token_enabled: true,
        call_booking_enabled: true,
        call_booking_phone: '',
        call_booking_webhook_secret: '',
        token_limit: 60,
        opd_timing: '10-2 · 5-9',
      },
    ],
    clinics: [
      {
        id: 'clinic-1',
        name: 'City Care',
        specialty: 'General',
        address: 'Main Rd',
        phone: '9999999999',
        email: 'admin@citycare.test',
        call_booking_phone: '',
        opd_timing: '10-2',
        token_limit: 60,
        online_token_enabled: true,
        about: '',
      },
    ],
    doctors: [
      {
        id: 'doc-1',
        clinic_id: 'clinic-1',
        name: 'Dr. Rao',
        opd_name: 'General OPD',
        timing: '10 AM – 2 PM',
        avg_consult_mins: 5,
        active: true,
        on_break: false,
        break_message: '',
      },
    ],
    staff: [],
    patients: [],
    visits: [],
    tokens: [],
    call_bookings: [],
  };

  return {
    calls,
    state,
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql.includes('CREATE TABLE') || sql.includes('CREATE INDEX')) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT COUNT(*)::int AS count FROM settings')) return { rows: [{ count: state.settings.length }] };
      if (sql.includes('SELECT id FROM staff WHERE LOWER(email)')) return { rows: [] };
      if (sql.includes("SELECT id FROM staff WHERE role = 'owner'")) return { rows: [{ id: 'staff-3' }] };
      if (sql.includes('INSERT INTO staff')) return { rows: [], rowCount: 1 };
      if (sql.includes('SELECT * FROM settings')) return { rows: state.settings };
      if (sql.includes('SELECT * FROM clinics')) return { rows: state.clinics };
      if (sql.includes('SELECT * FROM doctors')) return { rows: state.doctors };
      if (sql.includes("WHERE role = 'clinic_admin'")) return { rows: [] };
      if (sql.includes('SELECT * FROM patients ORDER BY')) return { rows: state.patients };
      if (sql.includes('SELECT * FROM visits ORDER BY')) return { rows: state.visits };
      if (sql.includes('SELECT * FROM tokens ORDER BY number ASC')) return { rows: state.tokens };
      if (sql.includes('SELECT * FROM call_bookings ORDER BY')) return { rows: state.call_bookings };
      if (sql.includes('SELECT id, name, phone FROM patients WHERE phone =')) return { rows: [] };
      if (sql.includes('INSERT INTO patients')) {
        state.patients.push({ id: params[0], name: params[1], phone: params[2] });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('SELECT COALESCE(MAX(number), 0)')) {
        const maxNum = state.tokens.reduce((m, t) => Math.max(m, t.number), 0);
        return { rows: [{ max_num: maxNum }] };
      }
      if (sql.includes('INSERT INTO tokens')) {
        state.tokens.push({
          id: params[0],
          number: params[1],
          patient_id: params[2],
          patient_name: params[3],
          phone: params[4],
          clinic_id: params[5],
          doctor_id: params[6],
          opd_name: params[7],
          day: params[8],
          source: params[9],
          status: params[10],
          arrived: params[11],
          estimated_time: params[12],
          created_at: new Date(params[13]),
        });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('pg_database_size')) {
        return { rows: [{ bytes: String(10 * 1024 * 1024) }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test('isPostgresConfigured detects DATABASE_URL, POSTGRES_URL, and discrete PG vars', () => {
  assert.equal(isPostgresConfigured({}), false);
  assert.equal(isPostgresConfigured({ DATABASE_URL: 'postgres://u:p@localhost:5432/db' }), true);
  assert.equal(isPostgresConfigured({ POSTGRES_URL: 'postgres://u:p@localhost:5432/db' }), true);
  assert.equal(isPostgresConfigured({ PGHOST: '127.0.0.1', PGDATABASE: 'aapka', PGUSER: 'aapka' }), true);
  assert.equal(isPostgresConfigured({ PGHOST: '127.0.0.1' }), false);
});

test('buildPostgresPoolConfig supports URL, discrete vars, and optional SSL', () => {
  const urlCfg = buildPostgresPoolConfig({ DATABASE_URL: 'postgres://a:b@127.0.0.1:5432/clinic', PGSSL: 'true' });
  assert.equal(urlCfg.connectionString, 'postgres://a:b@127.0.0.1:5432/clinic');
  assert.deepEqual(urlCfg.ssl, { rejectUnauthorized: false });

  const discreteCfg = buildPostgresPoolConfig({
    PGHOST: '127.0.0.1',
    PGPORT: '5433',
    PGDATABASE: 'clinic',
    PGUSER: 'clinic_user',
    PGPASSWORD: 'secret',
  });
  assert.equal(discreteCfg.host, '127.0.0.1');
  assert.equal(discreteCfg.port, 5433);
  assert.equal(discreteCfg.database, 'clinic');
  assert.equal(discreteCfg.user, 'clinic_user');
  assert.equal(discreteCfg.ssl, undefined);
});

test('PostgresStore caches snapshots and invalidates cache on bookToken write', async () => {
  const pool = createMockPool();
  const pgStore = new PostgresStore({}, pool);

  const snap1 = await pgStore.getSnapshot();
  const queryCountAfterFirst = pool.calls.length;
  const snap2 = await pgStore.getSnapshot();
  assert.equal(pool.calls.length, queryCountAfterFirst);
  assert.equal(snap1, snap2);

  const token = await pgStore.bookToken({
    name: 'Ravi Kumar',
    phone: '+91 9876543210',
    doctorId: 'doc-1',
    clinicId: 'clinic-1',
  });
  assert.equal(token.number, 1);
  assert.equal(token.phone, '9876543210');

  const snap3 = await pgStore.getSnapshot();
  assert.equal(snap3.tokens.length, 1);
  assert.equal(snap3.todayTotal, 1);
});

test('PostgresStore reports storage metrics in expected shard shape', async () => {
  const pool = createMockPool();
  const pgStore = new PostgresStore({ PG_MAX_STORAGE_MB: '100' }, pool);

  const metrics = await pgStore.getStorageMetrics();
  assert.equal(metrics.length, 1);
  assert.equal(metrics[0].shardId, 'oracle-postgres');
  assert.equal(metrics[0].usedMb, 10);
  assert.equal(metrics[0].maxMb, 100);
  assert.equal(metrics[0].usedPercent, 10);
  assert.equal(metrics[0].status, 'healthy');
});
