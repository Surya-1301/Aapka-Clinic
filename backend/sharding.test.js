import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SHARDS,
  isAzureSqlConfigured,
  parseShardConfigs,
  selectLeastUtilizedShard,
} from './azureSqlStore.js';

test('parses two Azure SQL shards for 64 GB combined storage', () => {
  const env = {
    AZURE_SQL_SHARD_0_CONNECTION_STRING: 'Server=tcp:s0.database.windows.net,1433;Initial Catalog=db0;User ID=u;Password=p;',
    AZURE_SQL_SHARD_1_CONNECTION_STRING: 'Server=tcp:s1.database.windows.net,1433;Initial Catalog=db1;User ID=u;Password=p;',
  };
  const shards = parseShardConfigs(env);
  assert.equal(shards.length, 2);
  assert.deepEqual(
    shards.map((s) => s.shardId),
    ['shard-0', 'shard-1']
  );
  assert.equal(isAzureSqlConfigured(env), true);
});

test('expands seamlessly up to 10 Azure SQL shards (320 GB)', () => {
  const env = {};
  for (let i = 0; i < MAX_SHARDS; i += 1) {
    env[`AZURE_SQL_SHARD_${i}_SERVER`] = `s${i}.database.windows.net`;
    env[`AZURE_SQL_SHARD_${i}_DATABASE`] = `aapka-clinic-${i}`;
    env[`AZURE_SQL_SHARD_${i}_USER`] = 'clinicadmin';
    env[`AZURE_SQL_SHARD_${i}_PASSWORD`] = 'secret';
  }
  const shards = parseShardConfigs(env);
  assert.equal(shards.length, 10);
  assert.equal(shards[0].shardId, 'shard-0');
  assert.equal(shards[9].shardId, 'shard-9');
});

test('supports legacy single AZURE_SQL_CONNECTION_STRING as shard-0', () => {
  const shards = parseShardConfigs({
    AZURE_SQL_CONNECTION_STRING: 'Server=tcp:legacy.database.windows.net,1433;Initial Catalog=db;User ID=u;Password=p;',
  });
  assert.equal(shards.length, 1);
  assert.equal(shards[0].shardId, 'shard-0');
});

test('selects the least utilized shard and skips shards near 95% capacity', () => {
  const shardIds = ['shard-0', 'shard-1', 'shard-2'];
  const metrics = new Map([
    ['shard-0', { shardId: 'shard-0', usedPercent: 96.5 }],
    ['shard-1', { shardId: 'shard-1', usedPercent: 42.0 }],
    ['shard-2', { shardId: 'shard-2', usedPercent: 12.5 }],
  ]);
  assert.equal(selectLeastUtilizedShard(shardIds, metrics, 0), 'shard-2');
});
