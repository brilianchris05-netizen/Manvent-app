const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const { User, AnonymousProfile } = require('../models');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { authenticate } = require('../middleware/auth');
const { TRIAL_DAYS } = require('../middleware/freeTrial');

const router = express.Router();

const ADJECTIVES = ['Steady', 'Quiet', 'Iron', 'Calm', 'Solid', 'Northern', 'Steel', 'Stoic'];
const NOUNS = ['Oak', 'River', 'Summit', 'Anchor', 'Compass', 'Ridge', 'Forge', 'Harbor'];
const randomDisplayName = () => {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}${n}${Math.floor(Math.random() * 900 + 100)}`;
};

router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 12 }).withMessage('Password must be at least 12 characters'),
  body('roles').isArray({ min: 1 }).custom((arr) => arr.every((r) => ['venter', 'listener'].includes(r))),
  body('realName').optional().trim(),
  body('dateOfBirth').optional().isISO8601(),
  body('region').optional().isString(),
  body('referralCode').optional().isString(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, password, roles, realName, dateOfBirth, region, referralCode } = req.body;

  const existing = await User.findOne({ where: { email } });
  if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

  const passwordHash = await bcrypt.hash(password, 12);

  // Trial applies to the venter side of the account regardless of whether
  // they also signed up to listen.
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

  let referredByUserId = null;
  if (referralCode) {
    const referrer = await User.findOne({ where: { referralCode } });
    if (referrer) referredByUserId = referrer.id;
    // Silently ignore an invalid code rather than blocking signup over it.
  }

  const user = await User.create({
    email, passwordHash,
    realName: realName || null,
    dateOfBirth: dateOfBirth || null,
    role: roles[0],
    roles,
    activeMode: roles.includes('venter') ? 'venter' : 'listener',
    region: region || 'INTL',
    trialEndsAt,
    referralCode: crypto.randomBytes(5).toString('hex'),
    referredByUserId,
  });

  await AnonymousProfile.create({
    userId: user.id,
    displayName: randomDisplayName(),
    avatarSeed: user.id,
    isListener: roles.includes('listener'),
  });

  const accessToken = generateAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken(user.id);

  res.status(201).json({
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, roles: user.roles, activeMode: user.activeMode, trialEndsAt: user.trialEndsAt },
  });
});

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, password } = req.body;
  const user = await User.scope(null).findOne({ where: { email } }); // include hash for this check only
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const accessToken = generateAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken(user.id);

  res.json({
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, roles: user.roles, activeMode: user.activeMode, trialEndsAt: user.trialEndsAt },
  });
});

// POST /api/v1/auth/add-role  { role: 'listener' }
// Lets an existing venter account add listening as a second capability
// (or vice versa) without creating a separate account. Adding 'listener'
// does NOT make them bookable yet — see /training/enroll and the
// requireCertifiedListener middleware, which gate actually appearing in
// the marketplace.
router.post('/add-role', authenticate, async (req, res) => {
  const { role } = req.body;
  if (!['venter', 'listener'].includes(role)) {
    return res.status(400).json({ error: 'role must be venter or listener' });
  }
  const roles = new Set(req.user.roles || [req.user.role]);
  roles.add(role);
  req.user.roles = Array.from(roles);
  await req.user.save();

  if (role === 'listener') {
    const { AnonymousProfile } = require('../models');
    const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
    if (profile) { profile.isListener = true; await profile.save(); }
  }

  res.json({ roles: req.user.roles });
});

// POST /api/v1/auth/switch-mode  { mode: 'listener' }
// Switches which "hat" the app shows — only allowed if the account already
// holds that role.
router.post('/switch-mode', authenticate, async (req, res) => {
  const { mode } = req.body;
  const roles = req.user.roles || [req.user.role];
  if (!['venter', 'listener'].includes(mode) || !roles.includes(mode)) {
    return res.status(400).json({ error: 'Account does not hold that role yet' });
  }
  req.user.activeMode = mode;
  await req.user.save();
  res.json({ activeMode: req.user.activeMode });
});

router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Missing refresh token' });
  try {
    const payload = verifyRefreshToken(refreshToken);
    const user = await User.findByPk(payload.userId);
    if (!user) return res.status(401).json({ error: 'Invalid session' });
    res.json({ accessToken: generateAccessToken(user.id, user.role) });
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  // Stateless JWTs: client discards tokens. For real revocation, maintain a
  // denylist (e.g. Redis) keyed by token jti with TTL = token expiry.
  res.json({ ok: true });
});

module.exports = router;
