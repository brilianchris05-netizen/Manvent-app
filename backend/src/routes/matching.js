const express = require('express');
const { authenticate } = require('../middleware/auth');
const { AnonymousProfile } = require('../models');

const router = express.Router();

// POST /api/v1/matching/find  { topics: ['work','anxiety'], maxPriceCents }
router.post('/find', authenticate, async (req, res) => {
  const { topics = [] } = req.body;
  const genderPref = req.user.preferredListenerGender || 'any';

  const where = { isListener: true, isCertified: true, isOnline: true };
  if (genderPref !== 'any') where.gender = genderPref;

  const candidates = await AnonymousProfile.findAll({ where });

  const scored = candidates
    .map((listener) => {
      const overlap = (listener.topics || []).filter((t) => topics.includes(t)).length;
      const score = overlap * 2 + (listener.rating || 0);
      return { listener, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  res.json({ matches: scored });
});

module.exports = router;
