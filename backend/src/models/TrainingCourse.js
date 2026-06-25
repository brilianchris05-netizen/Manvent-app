const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const TrainingCourse = sequelize.define('TrainingCourse', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  priceCents: { type: DataTypes.INTEGER, defaultValue: 7900 },
  modules: { type: DataTypes.JSON, allowNull: false, defaultValue: [] }, // ordered module metadata
  passingQuizScore: { type: DataTypes.INTEGER, defaultValue: 80 },
  isPublished: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { timestamps: true });

const UserTraining = sequelize.define('UserTraining', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  courseId: { type: DataTypes.UUID, allowNull: false },
  paid: { type: DataTypes.BOOLEAN, defaultValue: false },
  completedModuleIds: { type: DataTypes.JSON, defaultValue: [] },
  quizScores: { type: DataTypes.JSON, defaultValue: {} },
  certifiedAt: { type: DataTypes.DATE, allowNull: true },
  // Listeners are required to re-pass the crisis-recognition module annually.
  recertificationDueAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true });

module.exports = { TrainingCourse, UserTraining };
