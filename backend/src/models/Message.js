const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Message = sequelize.define('Message', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  conversationId: { type: DataTypes.UUID, allowNull: false },
  senderId: { type: DataTypes.UUID, allowNull: false },
  encryptedContent: { type: DataTypes.TEXT, allowNull: false },
  iv: { type: DataTypes.STRING, allowNull: false },
  authTag: { type: DataTypes.STRING, allowNull: false },
  flaggedRiskSignal: { type: DataTypes.BOOLEAN, defaultValue: false }, // set by crisis keyword net
  // Auto-delete: a scheduled job (see utils/retentionCleanup.js) purges rows
  // older than RETENTION_HOURS, except those attached to a flagged/disputed conversation.
}, { timestamps: true });

module.exports = Message;
