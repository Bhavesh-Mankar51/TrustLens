import { getUserBaseline } from '../db/postgres.js';
import { getVelocity, getLastLocation } from '../cache/redis.js';
import { haversineKm } from './geo.js';

export async function extractFeatures(txn) {
  const [velocity, lastLoc, baseline] = await Promise.all([
    getVelocity(txn.user_id, 3600),
    getLastLocation(txn.user_id),
    getUserBaseline(txn.user_id),
  ]);

  const lat = txn.location?.lat;
  const lon = txn.location?.lon;

  let geoDistanceKm = 0;
  if (lastLoc && lat != null && lon != null) {
    geoDistanceKm = haversineKm(lastLoc.lat, lastLoc.lon, lat, lon);
  }

  const avgAmount = baseline.avg_amount || txn.amount;
  const amountDeviationPct = avgAmount > 0
    ? ((txn.amount - avgAmount) / avgAmount) * 100
    : 0;

  const knownDevices    = baseline.devices    || [];
  const knownCategories = baseline.categories || [];
  const isNewDevice             = !knownDevices.includes(txn.device_id)  ? 1 : 0;
  const isNewMerchantCategory   = !knownCategories.includes(txn.category) ? 1 : 0;

  const txnDate  = new Date(txn.timestamp);
  const hourOfDay = txnDate.getUTCHours();
  const dayOfWeek = txnDate.getUTCDay();
  const amountLog = txn.amount > 0 ? Math.log(txn.amount) : 0;

  return {
    velocity_1h:              velocity,
    geo_distance_km:          Math.round(geoDistanceKm),
    amount_deviation_pct:     Math.round(amountDeviationPct),
    is_new_device:            isNewDevice,
    is_new_merchant_category: isNewMerchantCategory,
    hour_of_day:              hourOfDay,
    amount_log:               parseFloat(amountLog.toFixed(4)),
    day_of_week:              dayOfWeek,
    _meta: {
      avg_amount:          avgAmount,
      known_devices_count: knownDevices.length,
      geo_distance_km:     Math.round(geoDistanceKm),
    },
  };
}
