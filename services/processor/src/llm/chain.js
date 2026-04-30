import { ChatOpenAI } from '@langchain/openai';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';

const ENABLED = process.env.ENABLE_LLM_REASONING !== 'false';

let highRiskChain = null;
let safeChain     = null;

function buildHighRiskChain() {
  const model = new ChatOpenAI({ model: 'gpt-4o-mini', maxTokens: 200, temperature: 0.1 });

  const prompt = ChatPromptTemplate.fromMessages([
    [
      'system',
      `You are a fraud analyst. Given transaction risk signals, write exactly 2 sentences in plain English explaining why this transaction is suspicious. Be specific — cite the actual values. Never use jargon or technical terms.`,
    ],
    [
      'human',
      `Transaction details:
- Amount: {amount} {currency} ({deviation_pct}% above the user's 90-day average of {avg_amount} {currency})
- Location: {merchant_location} — user's last transaction was {geo_km} km away {geo_time_context}
- Device: {device_context}
- Transaction velocity: {velocity} transactions in the last hour
- Merchant category: {category_context}
- Time: {hour_context}
- Risk score: {risk_score}/100

Top risk signals: {top_signals}

Write your 2-sentence explanation of why this is suspicious:`,
    ],
  ]);

  return prompt.pipe(model).pipe(new StringOutputParser());
}

function buildSafeChain() {
  const model = new ChatOpenAI({ model: 'gpt-4o-mini', maxTokens: 200, temperature: 0.1 });

  const prompt = ChatPromptTemplate.fromMessages([
    [
      'system',
      `You are a fraud analyst reviewing a low-risk transaction. Write exactly 2 sentences in plain English explaining why this transaction appears legitimate and safe. Be specific — cite the actual values. Never use jargon or technical terms.`,
    ],
    [
      'human',
      `Transaction details:
- Amount: {amount} {currency} ({deviation_pct}% deviation from the user's 90-day average of {avg_amount} {currency})
- Location: {merchant_location} — user's last transaction was {geo_km} km away
- Device: {device_context}
- Transaction velocity: {velocity} transactions in the last hour
- Merchant category: {category_context}
- Time: {hour_context}
- Risk score: {risk_score}/100

Top contributing signals: {top_signals}

Write your 2-sentence explanation of why this transaction looks safe:`,
    ],
  ]);

  return prompt.pipe(model).pipe(new StringOutputParser());
}

/**
 * Generates a plain-English explanation for any transaction.
 * High-risk → explains why it's suspicious.
 * Low-risk  → explains why it's safe.
 */
export async function generateExplanation({ txn, features, shapValues, riskScore }) {
  if (!ENABLED) return null;
  if (!process.env.OPENAI_API_KEY) {
    console.warn('[LLM] OPENAI_API_KEY not set — LLM reasoning disabled');
    return null;
  }

  const isHighRisk = riskScore >= 75;

  if (isHighRisk && !highRiskChain) highRiskChain = buildHighRiskChain();
  if (!isHighRisk && !safeChain)    safeChain     = buildSafeChain();

  const chain = isHighRisk ? highRiskChain : safeChain;
  if (!chain) return null;

  const topSignals = shapValues
    .slice(0, 4)
    .map((s) => `${s.feature} (SHAP: ${s.shap_value.toFixed(2)})`)
    .join(', ');

  const meta      = features._meta || {};
  const avgAmount = meta.avg_amount ? `${Math.round(meta.avg_amount)}` : 'unknown';
  const geoKm     = features.geo_distance_km;

  const input = {
    amount:            Number(txn.amount).toLocaleString('en-IN'),
    currency:          txn.currency || 'INR',
    deviation_pct:     Math.abs(Math.round(features.amount_deviation_pct)),
    avg_amount:        avgAmount,
    merchant_location: txn.merchant || 'unknown merchant',
    geo_km:            geoKm,
    geo_time_context:  geoKm > 500 ? 'within a short time window — physically impossible travel' : '',
    device_context:    features.is_new_device
      ? 'New device fingerprint never seen on this account'
      : 'Known trusted device',
    velocity:          features.velocity_1h,
    category_context:  features.is_new_merchant_category
      ? `${txn.category} — never seen in this account's 90-day history`
      : `${txn.category} — familiar category for this user`,
    hour_context:      `${features.hour_of_day}:00 UTC ${features.hour_of_day < 5 || features.hour_of_day > 22 ? '(unusual nighttime hour)' : '(normal business hours)'}`,
    risk_score:        riskScore,
    top_signals:       topSignals,
  };

  try {
    const explanation = await chain.invoke(input);
    return explanation.trim();
  } catch (err) {
    console.error('[LLM] Explanation error:', err.message);
    return null;
  }
}
