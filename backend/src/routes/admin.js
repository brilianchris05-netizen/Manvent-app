const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { Conversation, User } = require('../models');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

// GET /api/v1/admin/crisis-queue
// Every conversation a risk signal fired in (deterministic or AI-assisted),
// unresolved first. This is the "who gets paged" surface mentioned in the
// README — wire your paging/alerting to this list, or to a webhook fired
// alongside it in a real deployment.
router.get('/crisis-queue', async (req, res) => {
  const queue = await Conversation.findAll({
    where: { status: ['crisis_escalated', 'disputed'] },
    order: [['updatedAt', 'DESC']],
  });
  res.json({ queue });
});

router.post('/crisis-queue/:id/resolve', async (req, res) => {
  const { notes } = req.body;
  const convo = await Conversation.findByPk(req.params.id);
  if (!convo) return res.status(404).json({ error: 'Conversation not found' });

  convo.status = 'completed';
  convo.crisisResolvedAt = new Date();
  convo.crisisResolutionNotes = notes || null;
  await convo.save();

  res.json({ convo });
});

// GET /api/v1/admin/kyc-queue
router.get('/kyc-queue', async (req, res) => {
  const pending = await User.scope(null).findAll({
    where: { kycStatus: 'pending', role: 'listener' },
    attributes: { exclude: ['passwordHash'] },
  });
  res.json({ pending });
});

router.post('/kyc-queue/:userId/decision', async (req, res) => {
  const { decision } = req.body; // 'verified' | 'rejected'
  if (!['verified', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be verified or rejected' });
  }
  const user = await User.findByPk(req.params.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  user.kycStatus = decision;
  await user.save();
  res.json({ userId: user.id, kycStatus: user.kycStatus });
});

module.exports = router;
