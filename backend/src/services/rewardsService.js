const { User, RewardTransaction } = require('../models');
const { EARN_RULES } = require('../config/rewards');

// Single chokepoint for granting points, so every earn in the app goes
// through the same published EARN_RULES table — no ad-hoc point grants
// hiding somewhere in a route file.
const awardPoints = async (userId, ruleKey, { relatedConversationId } = {}) => {
  const rule = EARN_RULES[ruleKey];
  if (!rule) throw new Error(`Unknown earn rule: ${ruleKey}`);

  const user = await User.findByPk(userId);
  if (!user) return null;

  user.pointsBalance += rule.points;
  await user.save();

  await RewardTransaction.create({
    userId,
    direction: 'earn',
    points: rule.points,
    reason: ruleKey,
    relatedConversationId: relatedConversationId || null,
  });

  return user.pointsBalance;
};

module.exports = { awardPoints };
