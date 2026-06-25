const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Conversation = sequelize.define('Conversation', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  venterId: { type: DataTypes.UUID, allowNull: false },
  listenerId: { type: DataTypes.UUID, allowNull: false },
  packageId: { type: DataTypes.STRING, allowNull: false }, // references SESSION_PACKAGES, e.g. 'text_20'
  priceCents: { type: DataTypes.INTEGER, allowNull: false }, // locked in at booking, flat — no live metering
  durationMinutesCap: { type: DataTypes.INTEGER, allowNull: false },
  isFreeTrialSession: { type: DataTypes.BOOLEAN, defaultValue: false },
  status: {
    type: DataTypes.ENUM('pending', 'active', 'completed', 'cancelled', 'crisis_escalated', 'disputed'),
    defaultValue: 'pending',
  },
  encryptionKey: { type: DataTypes.STRING, allowNull: true }, // per-conversation symmetric key
  startedAt: { type: DataTypes.DATE, allowNull: true },
  endedAt: { type: DataTypes.DATE, allowNull: true },
  rating: { type: DataTypes.INTEGER, allowNull: true },
  feedback: { type: DataTypes.TEXT, allowNull: true },
  stripePaymentIntentId: { type: DataTypes.STRING, allowNull: true },
  crisisResolvedAt: { type: DataTypes.DATE, allowNull: true },
  crisisResolutionNotes: { type: DataTypes.TEXT, allowNull: true },
}, { timestamps: true });

module.exports = Conversation;
