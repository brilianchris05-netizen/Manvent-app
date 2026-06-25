const Stripe = require('stripe');
require('dotenv').config();

// Guarded so the server can boot in dev without a real key.
const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

const COMMISSION_PERCENT = parseInt(process.env.PLATFORM_COMMISSION_PERCENT || '20', 10);

// Sessions are sold as flat, pre-agreed packages, never billed live by the
// minute. The price and duration cap are fixed BEFORE the session starts and
// shown to the venter at checkout — no running clock during the conversation.
//
// Pricing is set to keep an entry-level session under the price of a fast
// food meal, since a high barrier here just means fewer people who needed
// to talk ever do. At 80/20 split: a $12 20-min text session pays the
// listener $9.60 (~$28.80/hr-equivalent); a $35 60-min voice session pays
// the listener $28 (~$28/hr-equivalent) — consistent listener earning power
// across formats, not just cheap text sessions subsidized by expensive voice.
const SESSION_PACKAGES = [
  { id: 'text_20', label: '20 min text session', minutes: 20, priceCents: 1200 },
  { id: 'text_45', label: '45 min text session', minutes: 45, priceCents: 2500 },
  { id: 'voice_30', label: '30 min voice session', minutes: 30, priceCents: 2000 },
  { id: 'voice_60', label: '60 min voice session', minutes: 60, priceCents: 3500 },
];

// Subscriptions exist for venters who know they'll want to come back —
// better per-session value in exchange for predictable recurring revenue.
// No auto-upsell, no "use it or lose it" pressure tactics: unused session
// credits roll over one billing cycle, then expire quietly (stated up front
// at signup, not discovered later).
const SUBSCRIPTION_PLANS = [
  {
    id: 'basic_monthly',
    label: 'Basic',
    priceCents: 1499,
    sessionCreditsPerMonth: 2,
    creditType: 'text_20',
    description: '2 × 20-min text sessions/month, ~38% cheaper than pay-per-session',
  },
  {
    id: 'premium_monthly',
    label: 'Premium',
    priceCents: 2999,
    sessionCreditsPerMonth: 5,
    creditType: 'text_20',
    description: '5 × 20-min text sessions/month + priority matching, ~50% cheaper than pay-per-session',
  },
];

const calculateApplicationFee = (priceCents) => Math.round(priceCents * (COMMISSION_PERCENT / 100));

module.exports = { stripe, COMMISSION_PERCENT, SESSION_PACKAGES, SUBSCRIPTION_PLANS, calculateApplicationFee };
