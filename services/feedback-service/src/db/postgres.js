import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: parseInt(process.env.PG_PORT || '5432'),
  database: process.env.PG_DATABASE || 'trustlens',
  user: process.env.PG_USER || 'trustlens',
  password: process.env.PG_PASSWORD || 'trustlens',
  max: 10,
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

export async function submitFeedback({ transactionId, analystId, label, notes }) {
  const result = await query(
    `INSERT INTO feedback (transaction_id, analyst_id, label, notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [transactionId, analystId, label, notes]
  );
  return result.rows[0];
}

export async function getFlaggedTransactions(limit = 100) {
  const result = await query(
    `SELECT
       t.*,
       f.label,
       f.notes,
       f.analyst_id,
       f.created_at AS reviewed_at
     FROM transactions t
     LEFT JOIN feedback f ON f.transaction_id = t.id
     WHERE t.decision IN ('block', 'step_up')
     ORDER BY t.created_at DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}

export async function getDashboardStats() {
  const result = await query(`
    SELECT
      COUNT(*) FILTER (WHERE t.created_at > NOW() - INTERVAL '24 hours') AS txns_24h,
      COUNT(*) FILTER (WHERE t.decision = 'block' AND t.created_at > NOW() - INTERVAL '24 hours') AS blocked_24h,
      COUNT(*) FILTER (WHERE t.decision = 'step_up' AND t.created_at > NOW() - INTERVAL '24 hours') AS stepup_24h,
      AVG(t.risk_score) FILTER (WHERE t.created_at > NOW() - INTERVAL '24 hours') AS avg_risk_24h,
      COUNT(*) FILTER (WHERE f.label = 0) AS false_positives_total,
      COUNT(*) FILTER (WHERE f.label = 1) AS confirmed_fraud_total,
      COUNT(f.id) AS total_reviewed
    FROM transactions t
    LEFT JOIN feedback f ON f.transaction_id = t.id
  `);
  return result.rows[0];
}

export async function getModelVersions() {
  const result = await query(
    `SELECT * FROM model_versions ORDER BY created_at DESC LIMIT 10`
  );
  return result.rows;
}
