const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  email: { type: DataTypes.STRING, unique: true, allowNull: false },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM('venter', 'listener', 'admin'), allowNull: false }, // initial/primary role at signup
  roles: { type: DataTypes.JSON, allowNull: false, defaultValue: ['venter'] }, // ['venter'], ['listener'], or both — one account, two hats
  activeMode: { type: DataTypes.ENUM('venter', 'listener'), defaultValue: 'venter' }, // which "hat" the app is currently showing them
  realName: { type: DataTypes.STRING, allowNull: true }, // collected later during KYC; never exposed publicly
  dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
  region: { type: DataTypes.STRING, defaultValue: 'INTL' }, // drives crisis resource routing
  kycStatus: { type: DataTypes.ENUM('pending', 'verified', 'rejected'), defaultValue: 'pending' },
  stripeCustomerId: { type: DataTypes.STRING, allowNull: true },
  stripeConnectAccountId: { type: DataTypes.STRING, allowNull: true }, // listeners only
  trialEndsAt: { type: DataTypes.DATE, allowNull: true },
  trialSessionsToday: { type: DataTypes.INTEGER, defaultValue: 0 },
  trialLastResetDate: { type: DataTypes.DATEONLY, allowNull: true },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  aiReflectionsOptIn: { type: DataTypes.BOOLEAN, defaultValue: false }, // opt-in only, see routes/ai.js
  preferredListenerGender: { type: DataTypes.ENUM('any', 'male', 'female', 'nonbinary'), defaultValue: 'any' },
  pointsBalance: { type: DataTypes.INTEGER, defaultValue: 0 },
  referralCode: { type: DataTypes.STRING, unique: true, allowNull: true },
  referredByUserId: { type: DataTypes.UUID, allowNull: true },
  referralRewardGranted: { type: DataTypes.BOOLEAN, defaultValue: false },
  rewardCredits: { type: DataTypes.TEXT, allowNull: true, defaultValue: '[]' }, // JSON array of issued reward credits // prevents double-granting on first session
}, {
  timestamps: true,
  defaultScope: {
    attributes: { exclude: ['passwordHash'] }, // never leak hash by default
  },
});

module.exports = User;
