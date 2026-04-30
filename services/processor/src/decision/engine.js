const THRESHOLD_BLOCK = parseInt(process.env.ML_SCORE_THRESHOLD_BLOCK || '76');
const THRESHOLD_STEPUP = parseInt(process.env.ML_SCORE_THRESHOLD_STEPUP || '40');

export function makeDecision(riskScore) {
  if (riskScore >= THRESHOLD_BLOCK) {
    return {
      decision: 'block',
      action: 'Transaction blocked. User notified. Analyst review queued.',
      notify_user: true,
      notify_analyst: true,
    };
  }

  if (riskScore >= THRESHOLD_STEPUP) {
    return {
      decision: 'step_up',
      action: 'Step-up authentication required (OTP / biometric).',
      notify_user: true,
      notify_analyst: false,
    };
  }

  return {
    decision: 'allow',
    action: 'Transaction approved.',
    notify_user: false,
    notify_analyst: false,
  };
}
