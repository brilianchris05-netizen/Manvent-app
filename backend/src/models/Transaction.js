const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Transaction = sequelize.define('Transaction', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  conversationId: { type: DataTypes.UUID, allowNull: true },
  userId: { type: DataTypes.UUID, allowNull: false }, // who the money moved for
  type: {
    type: DataTypes.ENUM('session_payment', 'commission', 'payout', 'training_fee', 'refund'),
    allowNull: false,
  },
  amountCents: { type: DataTypes.INTEGER, allowNull: false },
  stripeReferenceId: { type: DataTypes.STRING, allowNull: true },
  status: { type: DataTypes.ENUM('pending', 'completed', 'failed', 'disputed'), defaultValue: 'pending' },
}, { timestamps: true });

module.exports = Transaction;
