const User = require('./User');
const AnonymousProfile = require('./AnonymousProfile');
const Conversation = require('./Conversation');
const Message = require('./Message');
const { TrainingCourse, UserTraining } = require('./TrainingCourse');
const Transaction = require('./Transaction');
const RewardTransaction = require('./RewardTransaction');

User.hasOne(AnonymousProfile, { foreignKey: 'userId' });
AnonymousProfile.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(Conversation, { as: 'VenterConversations', foreignKey: 'venterId' });
User.hasMany(Conversation, { as: 'ListenerConversations', foreignKey: 'listenerId' });
Conversation.belongsTo(User, { as: 'Venter', foreignKey: 'venterId' });
Conversation.belongsTo(User, { as: 'Listener', foreignKey: 'listenerId' });

Conversation.hasMany(Message, { foreignKey: 'conversationId' });
Message.belongsTo(Conversation, { foreignKey: 'conversationId' });

User.hasMany(UserTraining, { foreignKey: 'userId' });
UserTraining.belongsTo(User, { foreignKey: 'userId' });
TrainingCourse.hasMany(UserTraining, { foreignKey: 'courseId' });
UserTraining.belongsTo(TrainingCourse, { foreignKey: 'courseId' });

User.hasMany(Transaction, { foreignKey: 'userId' });
Transaction.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(RewardTransaction, { foreignKey: 'userId' });
RewardTransaction.belongsTo(User, { foreignKey: 'userId' });

module.exports = {
  User,
  AnonymousProfile,
  Conversation,
  Message,
  TrainingCourse,
  UserTraining,
  Transaction,
  RewardTransaction,
};
