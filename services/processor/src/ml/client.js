import axios from 'axios';

const ML_URL = process.env.ML_SERVICE_URL || 'http://localhost:8001';

const mlClient = axios.create({
  baseURL: ML_URL,
  timeout: 5000,
  headers: { 'Content-Type': 'application/json' },
});

export async function scoreTransaction(features) {
  const { _meta, ...mlFeatures } = features;

  const { data } = await mlClient.post('/score', mlFeatures);
  return {
    riskScore: data.risk_score,
    rawProbability: data.raw_probability,
    shapValues: data.shap_values,
    inferenceTimeMs: data.inference_time_ms,
    modelVersion: data.model_version,
  };
}
