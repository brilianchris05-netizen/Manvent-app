const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Every row here is either a fixed, published earn amount or a fixed,
// published redemption cost — see config/rewards.js for both tables. There
// is no random/variable reward anywhere in this model on purpose: the
// person can always predict exactly what an action is worth before they
// take it.
const RewardTransaction = sequelize.define('RewardTransaction', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  direction: { type: DataTypes.ENUM('earn', 'redeem'), allowNull: false },
  points: { type: DataTypes.INTEGER, allowNull: false }, // always positive; direction says which way
  reason: { type: DataTypes.STRING, allowNull: false }, // e.g. 'session_completed', 'referral_bonus', 'redeem:session_credit_5'
  relatedConversationId: { type: DataTypes.UUID, allowNull: true },
}, { timestamps: true });

module.exports = RewardTransaction;
