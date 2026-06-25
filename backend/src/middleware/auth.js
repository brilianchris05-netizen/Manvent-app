const { verifyAccessToken } = require('../utils/jwt');
const { User } = require('../models');

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Missing access token' });

    const payload = verifyAccessToken(token);
    const user = await User.findByPk(payload.userId);
    if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid session' });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  const userRoles = req.user?.roles || [req.user?.role];
  const hasRole = roles.some((r) => userRoles.includes(r));
  if (!req.user || !hasRole) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

const requireKYC = (req, res, next) => {
  if (req.user.role === 'listener' && req.user.kycStatus !== 'verified') {
    return res.status(403).json({ error: 'Identity verification required before this action' });
  }
  next();
};

const requireCertifiedListener = async (req, res, next) => {
  const { AnonymousProfile } = require('../models');
  const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
  if (!profile || !profile.isCertified) {
    return res.status(403).json({ error: 'Listener certification required' });
  }
  next();
};

module.exports = { authenticate, requireRole, requireKYC, requireCertifiedListener };
