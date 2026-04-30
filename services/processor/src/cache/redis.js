import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 200, 3000),
  lazyConnect: true,
});

redis.on('connect', () => console.log('[Redis] Connected'));
redis.on('error', (err) => console.error('[Redis] Error:', err.message));

export async function connect() {
  await redis.connect();
}

export async function recordTransaction(userId, txnId, timestampMs) {
  const key = `vel:${userId}`;
  const nowMs = timestampMs || Date.now();
  await redis.zadd(key, nowMs, txnId);
  await redis.expire(key, 3600);
}

export async function getVelocity(userId, windowSeconds = 3600) {
  const key = `vel:${userId}`;
  const minScore = Date.now() - windowSeconds * 1000;
  const count = await redis.zcount(key, minScore, '+inf');
  return count;
}

export async function setLastLocation(userId, lat, lon) {
  await redis.set(`loc:${userId}`, JSON.stringify({ lat, lon }), 'EX', 86400);
}

export async function getLastLocation(userId) {
  const raw = await redis.get(`loc:${userId}`);
  return raw ? JSON.parse(raw) : null;
}

export async function cacheResult(txnId, result) {
  await redis.set(`result:${txnId}`, JSON.stringify(result), 'EX', 3600);
}

export default redis;
