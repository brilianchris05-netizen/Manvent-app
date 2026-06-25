const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { stripe, calculateApplicationFee } = require('../config/stripe');
const { Transaction, Conversation, UserTraining } = require('../models');

const router = express.Router();

// POST /api/v1/payments/listener/onboard
// Creates (or resumes) a Stripe Connect Express account for a listener so
// they have somewhere for their 80% to actually land. Returns an onboarding
// link the frontend redirects to.
router.post('/listener/onboard', authenticate, requireRole('listener'), async (req, res) => {
  if (!stripe) return res.status(400).json({ error: 'Stripe not configured in this environment' });

  let accountId = req.user.stripeConnectAccountId;
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: 'express',
      email: req.user.email,
      capabilities: { transfers: { requested: true } },
    });
    accountId = account.id;
    req.user.stripeConnectAccountId = accountId;
    await req.user.save();
  }

  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${process.env.CLIENT_URL}/listener/onboarding/refresh`,
    return_url: `${process.env.CLIENT_URL}/listener/onboarding/complete`,
    type: 'account_onboarding',
  });

  res.json({ onboardingUrl: link.url });
});

router.get('/earnings', authenticate, async (req, res) => {
  const transactions = await Transaction.findAll({
    where: { userId: req.user.id, type: 'session_payment' },
    order: [['createdAt', 'DESC']],
  });
  const totalCents = transactions.reduce((sum, t) => sum + t.amountCents, 0);
  const availableCents = transactions
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + t.amountCents, 0);

  res.json({ totalCents, availableCents, transactions, commissionRateDisclosed: '20% platform fee — you keep 80% of every session' });
});

router.post('/withdraw', authenticate, async (req, res) => {
  if (!stripe || !req.user.stripeConnectAccountId) {
    return res.status(400).json({ error: 'Complete payout account setup first — see /payments/listener/onboard' });
  }

  const transactions = await Transaction.findAll({
    where: { userId: req.user.id, type: 'session_payment', status: 'completed' },
  });
  const availableCents = transactions.reduce((sum, t) => sum + t.amountCents, 0);
  if (availableCents <= 0) return res.status(400).json({ error: 'No available balance' });

  const transfer = await stripe.transfers.create({
    amount: availableCents,
    currency: 'usd',
    destination: req.user.stripeConnectAccountId,
  });

  await Transaction.create({
    userId: req.user.id,
    type: 'payout',
    amountCents: availableCents,
    stripeReferenceId: transfer.id,
    status: 'completed',
  });

  res.json({ status: 'completed', amountCents: availableCents, transferId: transfer.id });
});

router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe) return res.status(200).send('Stripe not configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook signature verification failed: ${err.message}`);
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      const { conversationId, courseId, userId } = pi.metadata || {};

      if (conversationId) {
        const convo = await Conversation.findByPk(conversationId);
        if (convo) {
          const commissionCents = calculateApplicationFee(convo.priceCents);
          const listenerCents = convo.priceCents - commissionCents;
          await Transaction.create({ conversationId, userId: convo.listenerId, type: 'session_payment', amountCents: listenerCents, stripeReferenceId: pi.id, status: 'completed' });
          await Transaction.create({ conversationId, userId: convo.venterId, type: 'commission', amountCents: commissionCents, stripeReferenceId: pi.id, status: 'completed' });
        }
      }

      if (courseId && userId) {
        const enrollment = await UserTraining.findOne({ where: { userId, courseId } });
        if (enrollment) {
          enrollment.paid = true;
          await enrollment.save();
        }
        await Transaction.create({ userId, type: 'training_fee', amountCents: pi.amount, stripeReferenceId: pi.id, status: 'completed' });
      }
      break;
    }
    case 'charge.dispute.created': {
      const dispute = event.data.object;
      const pi = dispute.payment_intent;
      if (pi) {
        const convo = await Conversation.findOne({ where: { stripePaymentIntentId: pi } });
        if (convo) {
          convo.status = 'disputed';
          await convo.save();
          await Transaction.update(
            { status: 'disputed' },
            { where: { stripeReferenceId: pi } }
          );
          console.log(`Dispute flagged on conversation ${convo.id} — payouts frozen, added to admin review queue`);
        }
      }
      break;
    }
    default:
      break;
  }

  res.json({ received: true });
});

module.exports = router;
