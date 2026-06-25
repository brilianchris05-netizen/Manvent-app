// Crisis resources are never paywalled, never require login, and are never
// routed through a paid listener. They are surfaced directly, every time
// risk language is detected, regardless of trial/subscription/payment status.
//
// IMPORTANT: Verify these numbers/links before launch — helplines change.
// Expand this table with every region you actually serve.

const CRISIS_RESOURCES = {
  US: [
    { name: '988 Suicide & Crisis Lifeline', contact: 'Call or text 988', url: 'https://988lifeline.org' },
    { name: 'Crisis Text Line', contact: 'Text HOME to 741741', url: 'https://www.crisistextline.org' },
  ],
  UK: [
    { name: 'Samaritans', contact: 'Call 116 123 (free, 24/7)', url: 'https://www.samaritans.org' },
  ],
  CA: [
    { name: 'Talk Suicide Canada', contact: 'Call or text 988', url: 'https://talksuicide.ca' },
  ],
  AU: [
    { name: 'Lifeline Australia', contact: 'Call 13 11 14', url: 'https://www.lifeline.org.au' },
  ],
  INTL: [
    { name: 'International Association for Suicide Prevention', contact: 'Find a local crisis line', url: 'https://www.iasp.info/resources/Crisis_Centres/' },
  ],
};

const getCrisisResources = (region) => {
  return CRISIS_RESOURCES[region] || CRISIS_RESOURCES.INTL;
};

// Lightweight first-pass keyword net. This is NOT a substitute for clinical
// judgment — it exists to guarantee a floor: if any of these phrases appear
// anywhere (free trial, paid session, listener or venter message), the
// crisis resource panel fires immediately client-side, in addition to
// whatever moderation/escalation a real deployment adds on top.
const RISK_SIGNALS = [
  'kill myself', 'suicide', 'end my life', 'want to die', 'better off dead',
  'hurt myself', 'self harm', 'can\'t go on', 'no reason to live',
];

const containsRiskSignal = (text = '') => {
  const lower = text.toLowerCase();
  return RISK_SIGNALS.some((phrase) => lower.includes(phrase));
};

module.exports = { CRISIS_RESOURCES, getCrisisResources, containsRiskSignal };
