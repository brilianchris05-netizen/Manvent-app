const express = require('express');
const { authenticate } = require('../middleware/auth');
const { AnonymousProfile } = require('../models');

const router = express.Router();

router.get('/me', authenticate, async (req, res) => {
  const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
  res.json({ profile });
});

router.put('/me', authenticate, async (req, res) => {
  const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
  if (!profile) return res.status(404).json({ error: 'Profile not found' });

  const { displayName, bio, topics, avatarSeed, gender } = req.body;

  if (gender !== undefined) {
    if (!['male', 'female', 'nonbinary', 'undisclosed'].includes(gender)) {
      return res.status(400).json({ error: 'Invalid gender value' });
    }
    profile.gender = gender; // optional, self-reported, listener-matching only
  }

  if (displayName && displayName !== profile.displayName) {
    const cooldownDays = 30;
    if (profile.lastNameChangeAt) {
      const elapsedDays = (Date.now() - new Date(profile.lastNameChangeAt).getTime()) / 86400000;
      if (elapsedDays < cooldownDays) {
        return res.status(429).json({ error: `Display name can be changed once every ${cooldownDays} days` });
      }
    }
    profile.displayName = displayName;
    profile.lastNameChangeAt = new Date();
  }

  if (bio !== undefined) profile.bio = bio;
  if (topics !== undefined) profile.topics = topics;
  if (avatarSeed !== undefined) profile.avatarSeed = avatarSeed;

  await profile.save();
  res.json({ profile });
});

// GET /api/v1/profiles/listeners?topic=work&gender=female&page=1
router.get('/listeners', authenticate, async (req, res) => {
  const { topic, gender, page = 1, pageSize = 20 } = req.query;
  const where = { isListener: true, isCertified: true };
  if (gender && gender !== 'any') where.gender = gender;

  const profiles = await AnonymousProfile.findAndCountAll({
    where,
    limit: parseInt(pageSize, 10),
    offset: (parseInt(page, 10) - 1) * parseInt(pageSize, 10),
    order: [['rating', 'DESC']],
  });

  const filtered = topic
    ? profiles.rows.filter((p) => (p.topics || []).includes(topic))
    : profiles.rows;

  res.json({ listeners: filtered, total: profiles.count });
});

router.get('/listeners/:id', authenticate, async (req, res) => {
  const profile = await AnonymousProfile.findOne({
    where: { id: req.params.id, isListener: true },
  });
  if (!profile) return res.status(404).json({ error: 'Listener not found' });
  res.json({ listener: profile }); // real identity never included
});

router.patch('/me/online', authenticate, async (req, res) => {
  const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
  if (!profile || !profile.isListener) return res.status(403).json({ error: 'Listener profile required' });
  profile.isOnline = !!req.body.isOnline;
  await profile.save();
  res.json({ isOnline: profile.isOnline });
});

router.patch('/me/ai-reflections', authenticate, async (req, res) => {
  req.user.aiReflectionsOptIn = !!req.body.optIn;
  await req.user.save();
  res.json({ aiReflectionsOptIn: req.user.aiReflectionsOptIn });
});

router.patch('/me/listener-preference', authenticate, async (req, res) => {
  const { preferredListenerGender } = req.body;
  if (!['any', 'male', 'female', 'nonbinary'].includes(preferredListenerGender)) {
    return res.status(400).json({ error: 'Invalid value' });
  }
  req.user.preferredListenerGender = preferredListenerGender;
  await req.user.save();
  res.json({ preferredListenerGender: req.user.preferredListenerGender });
});

module.exports = router;
