CREATE TABLE IF NOT EXISTS users (
    id               VARCHAR(50)     PRIMARY KEY,
    name             VARCHAR(100)    NOT NULL,
    email            VARCHAR(100)    UNIQUE NOT NULL,
    password_hash    VARCHAR(255),
    role             VARCHAR(20)     DEFAULT 'user' CHECK (role IN ('user','analyst','admin')),
    account_balance  DECIMAL(14,2)   DEFAULT 50000.00,
    phone            VARCHAR(20),
    created_at       TIMESTAMP       DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
    id                  VARCHAR(50)     PRIMARY KEY,
    user_id             VARCHAR(50)     REFERENCES users(id),
    amount              DECIMAL(14,2)   NOT NULL,
    currency            VARCHAR(10)     DEFAULT 'INR',
    merchant            VARCHAR(200),
    merchant_category   VARCHAR(100),
    device_id           VARCHAR(100),
    ip_address          VARCHAR(45),
    latitude            DECIMAL(10,7),
    longitude           DECIMAL(10,7),
    timestamp           TIMESTAMP       NOT NULL,
    risk_score          INTEGER,
    decision            VARCHAR(20),
    status              VARCHAR(20)     DEFAULT 'pending',
    shap_values         JSONB,
    llm_explanation     TEXT,
    features            JSONB,
    processing_time_ms  INTEGER,
    created_at          TIMESTAMP       DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feedback (
    id              SERIAL          PRIMARY KEY,
    transaction_id  VARCHAR(50)     REFERENCES transactions(id),
    analyst_id      VARCHAR(50)     DEFAULT 'analyst_1',
    label           INTEGER         NOT NULL CHECK (label IN (0,1)),
    notes           TEXT,
    created_at      TIMESTAMP       DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_versions (
    id               SERIAL          PRIMARY KEY,
    version          VARCHAR(50)     NOT NULL,
    accuracy         DECIMAL(6,4),
    precision_score  DECIMAL(6,4),
    recall           DECIMAL(6,4),
    f1_score         DECIMAL(6,4),
    auc_roc          DECIMAL(6,4),
    training_samples INTEGER,
    is_active        BOOLEAN         DEFAULT FALSE,
    created_at       TIMESTAMP       DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txn_user_id    ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_txn_timestamp  ON transactions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_txn_risk_score ON transactions(risk_score);
CREATE INDEX IF NOT EXISTS idx_txn_decision   ON transactions(decision);
CREATE INDEX IF NOT EXISTS idx_feedback_txn   ON feedback(transaction_id);

INSERT INTO users (id, name, email, role, account_balance) VALUES
    ('U_4482', 'Rahul Sharma',  'rahul@example.com',  'user', 125000.00),
    ('U_1234', 'Priya Patel',   'priya@example.com',  'user',  87500.00),
    ('U_5678', 'Amit Kumar',    'amit@example.com',   'user',  62000.00),
    ('U_9012', 'Sneha Joshi',   'sneha@example.com',  'user',  43000.00),
    ('U_3344', 'Vikram Singh',  'vikram@example.com', 'user',  95000.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO transactions (id, user_id, amount, currency, merchant, merchant_category,
                          device_id, ip_address, latitude, longitude,
                          timestamp, risk_score, decision, status)
SELECT
    'HIST_' || gs.n::TEXT,
    CASE (gs.n % 5)
        WHEN 0 THEN 'U_4482'
        WHEN 1 THEN 'U_1234'
        WHEN 2 THEN 'U_5678'
        WHEN 3 THEN 'U_9012'
        ELSE        'U_3344'
    END,
    (RANDOM() * 4000 + 500)::DECIMAL(14,2),
    'INR',
    CASE (gs.n % 4)
        WHEN 0 THEN 'BigBazaar Mumbai'
        WHEN 1 THEN 'Amazon India'
        WHEN 2 THEN 'Swiggy'
        ELSE        'Zomato'
    END,
    CASE (gs.n % 4)
        WHEN 0 THEN 'grocery'
        WHEN 1 THEN 'online_retail'
        WHEN 2 THEN 'food_delivery'
        ELSE        'food_delivery'
    END,
    'DEV_' || (1000 + (gs.n % 3))::TEXT,
    '103.21.' || (gs.n % 255)::TEXT || '.1',
    18.9 + RANDOM() * 0.5,
    72.8 + RANDOM() * 0.5,
    NOW() - (RANDOM() * INTERVAL '90 days'),
    (RANDOM() * 30)::INTEGER,
    'allow',
    'completed'
FROM generate_series(1, 200) AS gs(n)
ON CONFLICT (id) DO NOTHING;
