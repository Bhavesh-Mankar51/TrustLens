import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';

import { createConsumer } from './consumer/kafka.js';
import { extractFeatures } from './features/extractor.js';
import { scoreTransaction } from './ml/client.js';
import { generateExplanation } from './llm/chain.js';
import { makeDecision } from './decision/engine.js';
import { initWebSocketServer, broadcast } from './websocket/server.js';
import { connect as connectRedis, recordTransaction, setLastLocation, cacheResult } from './cache/redis.js';
import { saveTransaction, updateTransactionResult, getRecentTransactions } from './db/postgres.js';

const PORT = parseInt(process.env.PORT || '3002');
const KAFKA_TOPIC = process.env.KAFKA_TOPIC_TRANSACTIONS || 'transactions';
const KAFKA_GROUP = process.env.KAFKA_GROUP_ID || 'processor-group';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'processor' }));

app.get('/api/transactions/recent', async (req, res) => {
  try {
    const rows = await getRecentTransactions(50);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const server = http.createServer(app);
initWebSocketServer(server);

async function processTxn(txn) {
  const t0 = Date.now();
  console.log(`\n[Processor] → ${txn.txn_id} | user=${txn.user_id} | ₹${txn.amount}`);

  await saveTransaction(txn);

  const features = await extractFeatures(txn);
  console.log(`[Processor] Features extracted in ${Date.now() - t0}ms`, {
    velocity: features.velocity_1h,
    geo_km: features.geo_distance_km,
    amount_dev: `${features.amount_deviation_pct}%`,
    new_device: features.is_new_device,
  });

  const t1 = Date.now();
  const { riskScore, rawProbability, shapValues, inferenceTimeMs, modelVersion } =
    await scoreTransaction(features);
  console.log(`[Processor] ML score=${riskScore}/100 in ${inferenceTimeMs}ms (model=${modelVersion})`);

  const t2 = Date.now();
  const llmExplanation = await generateExplanation({ txn, features, shapValues, riskScore });
  if (llmExplanation) {
    console.log(`[Processor] LLM explanation in ${Date.now() - t2}ms`);
  }

  const { decision, action, notify_user, notify_analyst } = makeDecision(riskScore);
  const processingTimeMs = Date.now() - t0;

  console.log(`[Processor] Decision: ${decision.toUpperCase()} | total=${processingTimeMs}ms`);

  await updateTransactionResult(txn.txn_id, {
    riskScore, decision, shapValues, llmExplanation, features, processingTimeMs,
  });

  await recordTransaction(txn.user_id, txn.txn_id, new Date(txn.timestamp).getTime());
  if (txn.location?.lat && txn.location?.lon) {
    await setLastLocation(txn.user_id, txn.location.lat, txn.location.lon);
  }

  const result = {
    type: 'transaction_result',
    txn_id: txn.txn_id,
    user_id: txn.user_id,
    amount: txn.amount,
    currency: txn.currency,
    merchant: txn.merchant,
    category: txn.category,
    timestamp: txn.timestamp,
    risk_score: riskScore,
    raw_probability: rawProbability,
    decision,
    action,
    shap_values: shapValues,
    llm_explanation: llmExplanation,
    processing_time_ms: processingTimeMs,
    notify_user,
    notify_analyst,
    features: {
      velocity_1h: features.velocity_1h,
      geo_distance_km: features.geo_distance_km,
      amount_deviation_pct: features.amount_deviation_pct,
      is_new_device: features.is_new_device,
      is_new_merchant_category: features.is_new_merchant_category,
      hour_of_day: features.hour_of_day,
    },
  };

  await cacheResult(txn.txn_id, result);
  broadcast(result);
}

async function main() {
  await connectRedis();

  server.listen(PORT, () => {
    console.log(`[Processor] HTTP + WS server on port ${PORT}`);
  });

  let retries = 0;
  while (retries < 15) {
    try {
      await createConsumer(KAFKA_GROUP, KAFKA_TOPIC, processTxn);
      console.log('[Processor] Ready — consuming transactions');
      break;
    } catch (err) {
      retries++;
      console.warn(`[Processor] Kafka not ready (attempt ${retries}/15), retrying in 3s...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  console.error('[Processor] Fatal startup error:', err);
  process.exit(1);
});
