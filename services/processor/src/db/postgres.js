import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  host:                    process.env.PG_HOST     || 'localhost',
  port:     parseInt(process.env.PG_PORT           || '5432'),
  database:                process.env.PG_DATABASE || 'trustlens',
  user:                    process.env.PG_USER     || 'trustlens',
  password:                process.env.PG_PASSWORD || 'trustlens',
  max:                     20,
  idleTimeoutMillis:       30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => console.error('[PG] Pool error:', err.message));

export async function query(text, params) {
  const client = await pool.connect();
  try {
    return await client.query(text, params);
  } finally {
    client.release();
  }
}

export async function getUserBaseline(userId) {
  const result = await query(
    `SELECT
       AVG(amount)::FLOAT AS avg_amount,
       COUNT(*)::INT AS txn_count,
       ARRAY_AGG(DISTINCT merchant_category) AS categories,
       ARRAY_AGG(DISTINCT device_id) AS devices
     FROM transactions
     WHERE user_id = $1
       AND timestamp > NOW() - INTERVAL '90 days'
       AND status = 'completed'`,
    [userId]
  );
  return result.rows[0] || { avg_amount: null, txn_count: 0, categories: [], devices: [] };
}

export async function saveTransaction(txn) {
  await query(
    `INSERT INTO transactions
       (id, user_id, amount, currency, merchant, merchant_category, device_id,
        ip_address, latitude, longitude, timestamp, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending')
     ON CONFLICT (id) DO NOTHING`,
    [
      txn.txn_id, txn.user_id, txn.amount, txn.currency, txn.merchant,
      txn.category, txn.device_id, txn.ip,
      txn.location?.lat, txn.location?.lon, txn.timestamp,
    ]
  );
}

export async function updateTransactionResult(txnId, { riskScore, decision, shapValues, llmExplanation, features, processingTimeMs }) {
  await query(
    `UPDATE transactions
     SET risk_score=$2, decision=$3, shap_values=$4, llm_explanation=$5,
         features=$6, processing_time_ms=$7, status='completed'
     WHERE id=$1`,
    [
      txnId, riskScore, decision,
      JSON.stringify(shapValues),
      llmExplanation,
      JSON.stringify(features),
      processingTimeMs,
    ]
  );
}

export async function getRecentTransactions(limit = 50) {
  const result = await query(
    `SELECT t.*, f.label, f.notes
     FROM transactions t
     LEFT JOIN feedback f ON f.transaction_id = t.id
     ORDER BY t.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}
