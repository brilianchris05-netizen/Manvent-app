// Earning rules: every one is tied to an action that already generates real
// value (a completed paid session, a referral that converts, a kept
// subscription) — never to raw engagement like opening the app, and never
// on a streak-loss/decay design that punishes a missed day.
const EARN_RULES = {
  paid_session_completed: { points: 10, label: 'Completed a paid session' },
  subscription_month_kept: { points: 20, label: 'Kept your subscription active a full month' },
  referral_bonus: { points: 50, label: 'Someone you referred completed their first paid session' },
  referee_welcome_bonus: { points: 20, label: 'Welcome bonus for joining via a referral' },
  opt_in_reflection_completed: { points: 5, label: 'Completed an opt-in AI session reflection' },
};

// Redemption catalog: fixed cost, fixed value, published here — what you
// see is what you get, every time, no reveal mechanic.
const REDEMPTION_CATALOG = [
  { id: 'session_credit_5', points: 100, label: '$5 credit toward any session', valueCents: 500 },
  { id: 'free_text_20', points: 250, label: 'One free 20-min text session', valueCents: 1200 },
  { id: 'free_basic_month', points: 500, label: 'One month of Basic free', valueCents: 1499 },
];

module.exports = { EARN_RULES, REDEMPTION_CATALOG };
