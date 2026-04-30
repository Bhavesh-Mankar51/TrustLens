import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  host:                    process.env.PG_HOST     || 'postgres',
  port:     parseInt(process.env.PG_PORT           || '5432'),
  database:                process.env.PG_DATABASE || 'trustlens',
  user:                    process.env.PG_USER     || 'trustlens',
  password:                process.env.PG_PASSWORD || 'trustlens',
  max:                     10,
  idleTimeoutMillis:       30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => console.error('[Gateway PG] Pool error:', err.message));

async function query(text, params) {
  const client = await pool.connect();
  try {
    return await client.query(text, params);
  } finally {
    client.release();
  }
}

export async function findUserByEmail(email) {
  const r = await query('SELECT * FROM users WHERE email = $1', [email]);
  return r.rows[0] || null;
}

export async function findUserById(id) {
  const r = await query(
    'SELECT id, name, email, role, account_balance, phone, created_at FROM users WHERE id = $1',
    [id]
  );
  return r.rows[0] || null;
}

export async function createUser({ id, name, email, passwordHash, phone }) {
  const r = await query(
    `INSERT INTO users (id, name, email, password_hash, role, phone)
     VALUES ($1,$2,$3,$4,'user',$5)
     RETURNING id, name, email, role, account_balance`,
    [id, name, email, passwordHash, phone || null]
  );
  return r.rows[0];
}

export async function createAnalyst({ id, name, email, passwordHash }) {
  const r = await query(
    `INSERT INTO users (id, name, email, password_hash, role)
     VALUES ($1,$2,$3,$4,'analyst')
     RETURNING id, name, email, role`,
    [id, name, email, passwordHash]
  );
  return r.rows[0];
}

export async function getAnalysts() {
  const r = await query(
    `SELECT id, name, email, role, created_at
     FROM users WHERE role = 'analyst'
     ORDER BY created_at DESC`
  );
  return r.rows;
}

export async function deleteAnalyst(id) {
  await query("DELETE FROM users WHERE id = $1 AND role = 'analyst'", [id]);
}

export async function getUserTransactions(userId, limit = 50) {
  const r = await query(
    `SELECT id, user_id, amount, currency, merchant, merchant_category,
            risk_score, decision, status, timestamp, created_at,
            processing_time_ms, shap_values, llm_explanation, features
     FROM transactions
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
  return r.rows;
}

export async function getAllUsersWithTxnCount() {
  const r = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.account_balance, u.created_at,
            COUNT(t.id)::INTEGER AS txn_count
     FROM users u
     LEFT JOIN transactions t ON t.user_id = u.id
     WHERE u.role = 'user'
     GROUP BY u.id
     ORDER BY txn_count DESC, u.created_at DESC`
  );
  return r.rows;
}

export async function upsertAdmin(email, passwordHash) {
  await query(
    `INSERT INTO users (id, name, email, password_hash, role)
     VALUES ('ADMIN_001','System Admin',$1,$2,'admin')
     ON CONFLICT (id) DO UPDATE SET password_hash = $2, email = $1`,
    [email, passwordHash]
  );
}
