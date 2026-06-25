const express = require('express');
const { authenticate, requireKYC } = require('../middleware/auth');
const { checkFreeTrial } = require('../middleware/freeTrial');
const { Conversation, AnonymousProfile, User } = require('../models');
const { stripe, SESSION_PACKAGES, calculateApplicationFee } = require('../config/stripe');
const { generateConversationKey } = require('../utils/encryption');
const { awardPoints } = require('../services/rewardsService');

const router = express.Router();

// POST /api/v1/conversations/book  { listenerProfileId, packageId }
// Price and duration are locked in here, before the session starts — the
// venter always knows the exact total cost upfront. There is no live meter.
router.post('/book', authenticate, checkFreeTrial, async (req, res) => {
  const { listenerProfileId, packageId } = req.body;

  const listenerProfile = await AnonymousProfile.findByPk(listenerProfileId);
  if (!listenerProfile || !listenerProfile.isListener) {
    return res.status(404).json({ error: 'Listener not found' });
  }

  const pkg = SESSION_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return res.status(400).json({ error: 'Unknown session package' });

  const useFreeTrial = req.trial.active && req.trial.sessionsRemainingToday > 0 && packageId.startsWith('text_');

  const conversation = await Conversation.create({
    venterId: req.user.id,
    listenerId: listenerProfile.userId,
    packageId: pkg.id,
    priceCents: useFreeTrial ? 0 : pkg.priceCents,
    durationMinutesCap: pkg.minutes,
    isFreeTrialSession: useFreeTrial,
    status: 'pending',
    encryptionKey: generateConversationKey(),
  });

  if (useFreeTrial) {
    req.user.trialSessionsToday += 1;
    await req.user.save();
    return res.status(201).json({ conversation, requiresPayment: false });
  }

  if (!stripe) {
    return res.status(201).json({ conversation, requiresPayment: true, note: 'Stripe not configured in this environment' });
  }

  const applicationFee = calculateApplicationFee(pkg.priceCents);
  const paymentIntent = await stripe.paymentIntents.create({
    amount: pkg.priceCents,
    currency: 'usd',
    customer: req.user.stripeCustomerId || undefined,
    application_fee_amount: applicationFee,
    transfer_data: { destination: listenerProfile.stripeConnectAccountId },
    capture_method: 'manual', // captured on session completion, see /:id/end
    metadata: { conversationId: conversation.id },
  });

  conversation.stripePaymentIntentId = paymentIntent.id;
  await conversation.save();

  res.status(201).json({ conversation, requiresPayment: true, clientSecret: paymentIntent.client_secret });
});

router.post('/:id/start', authenticate, requireKYC, async (req, res) => {
  const conversation = await Conversation.findByPk(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  if (![conversation.venterId, conversation.listenerId].includes(req.user.id)) {
    return res.status(403).json({ error: 'Not a participant in this conversation' });
  }

  conversation.status = 'active';
  conversation.startedAt = new Date();
  await conversation.save();

  // [Real deployment] notify the other participant via Socket.io room join
  res.json({ conversation });
});

router.post('/:id/end', authenticate, async (req, res) => {
  const conversation = await Conversation.findByPk(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

  conversation.status = 'completed';
  conversation.endedAt = new Date();
  await conversation.save();

  // Flat price was locked at booking — capture exactly that, regardless of
  // actual elapsed time. No partial-minute billing.
  if (stripe && conversation.stripePaymentIntentId) {
    await stripe.paymentIntents.capture(conversation.stripePaymentIntentId);
  }

  // Points and referral bonuses only fire on real paid sessions — never on
  // free trial usage, so this always ties back to actual revenue.
  if (!conversation.isFreeTrialSession && conversation.priceCents > 0) {
    const venter = await User.findByPk(conversation.venterId);
    await awardPoints(conversation.venterId, 'paid_session_completed', { relatedConversationId: conversation.id });

    if (venter && venter.referredByUserId && !venter.referralRewardGranted) {
      const priorPaidSessions = await Conversation.count({
        where: { venterId: venter.id, status: 'completed', isFreeTrialSession: false },
      });
      if (priorPaidSessions === 1) { // this is their first
        await awardPoints(venter.referredByUserId, 'referral_bonus', { relatedConversationId: conversation.id });
        await awardPoints(venter.id, 'referee_welcome_bonus', { relatedConversationId: conversation.id });
        venter.referralRewardGranted = true;
        await venter.save();
      }
    }
  }

  res.json({ conversation });
});

router.post('/:id/rate', authenticate, async (req, res) => {
  const { rating, feedback } = req.body;
  const conversation = await Conversation.findByPk(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  if (conversation.venterId !== req.user.id) return res.status(403).json({ error: 'Only the venter can rate this session' });

  conversation.rating = rating;
  conversation.feedback = feedback;
  await conversation.save();

  const listenerProfile = await AnonymousProfile.findOne({ where: { userId: conversation.listenerId } });
  if (listenerProfile) {
    const newCount = listenerProfile.ratingCount + 1;
    listenerProfile.rating = ((listenerProfile.rating * listenerProfile.ratingCount) + rating) / newCount;
    listenerProfile.ratingCount = newCount;
    await listenerProfile.save();
  }

  res.json({ ok: true });
});

router.get('/packages', (req, res) => {
  res.json({ packages: SESSION_PACKAGES });
});

module.exports = router;
