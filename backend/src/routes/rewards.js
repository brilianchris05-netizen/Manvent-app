const express = require('express');
const { authenticate } = require('../middleware/auth');
const { RewardTransaction } = require('../models');
const { EARN_RULES, REDEMPTION_CATALOG } = require('../config/rewards');

const router = express.Router();

router.get('/balance', authenticate, async (req, res) => {
  res.json({ pointsBalance: req.user.pointsBalance, referralCode: req.user.referralCode });
});

// Published, not hidden behind a "mystery box" — this is the whole catalog,
// every time.
router.get('/catalog', authenticate, async (req, res) => {
  res.json({ earnRules: EARN_RULES, redemptionCatalog: REDEMPTION_CATALOG });
});

router.get('/history', authenticate, async (req, res) => {
  const history = await RewardTransaction.findAll({
    where: { userId: req.user.id },
    order: [['createdAt', 'DESC']],
    limit: 100,
  });
  res.json({ history });
});

router.post('/redeem', authenticate, async (req, res) => {
  const { itemId } = req.body;
  const item = REDEMPTION_CATALOG.find((i) => i.id === itemId);
  if (!item) return res.status(404).json({ error: 'Unknown reward item' });

  if (req.user.pointsBalance < item.points) {
    return res.status(400).json({ error: 'Not enough points', have: req.user.pointsBalance, need: item.points });
  }

  req.user.pointsBalance -= item.points;
  await req.user.save();

  await RewardTransaction.create({
    userId: req.user.id,
    direction: 'redeem',
    points: item.points,
    reason: `redeem:${item.id}`,
  });

  // Fulfil the reward — create a concrete credit depending on the item type.
  // session_credit_5 → a voucher record on the user (free $5 off next booking)
  // free_text_20 → a free-session entitlement (same as trial but one-off)
  // free_basic_month → extend or add one subscription month credit
  // All three are stored in User.rewardCredits so the conversation booking
  // route can deduct them at checkout without touching Stripe.
  const credits = req.user.rewardCredits ? JSON.parse(req.user.rewardCredits) : [];
  credits.push({ item: item.id, valueCents: item.valueCents, grantedAt: new Date().toISOString(), used: false });
  req.user.rewardCredits = JSON.stringify(credits);
  await req.user.save();

  res.json({ redeemed: item, newBalance: req.user.pointsBalance, credit: credits[credits.length - 1] });
});

module.exports = router;
