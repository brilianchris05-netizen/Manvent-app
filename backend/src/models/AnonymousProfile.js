const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AnonymousProfile = sequelize.define('AnonymousProfile', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false, unique: true },
  displayName: { type: DataTypes.STRING, allowNull: false }, // pseudonym, never real name
  avatarSeed: { type: DataTypes.STRING, allowNull: false }, // drives generated geometric avatar
  bio: { type: DataTypes.TEXT, allowNull: true },
  topics: { type: DataTypes.JSON, defaultValue: [] }, // e.g. ['work', 'fatherhood', 'anxiety']
  isListener: { type: DataTypes.BOOLEAN, defaultValue: false },
  isCertified: { type: DataTypes.BOOLEAN, defaultValue: false },
  certifiedAt: { type: DataTypes.DATE, allowNull: true },
  rating: { type: DataTypes.FLOAT, defaultValue: 0 },
  ratingCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  isOnline: { type: DataTypes.BOOLEAN, defaultValue: false },
  lastNameChangeAt: { type: DataTypes.DATE, allowNull: true }, // enforce 30-day cooldown
  // Self-reported, optional, listener-side only — exists purely to support
  // gender-aware matching (e.g. the women's vertical). Never required,
  // 'undisclosed' is always a valid and equally-functional choice.
  gender: { type: DataTypes.ENUM('male', 'female', 'nonbinary', 'undisclosed'), defaultValue: 'undisclosed' },
}, { timestamps: true });

module.exports = AnonymousProfile;
