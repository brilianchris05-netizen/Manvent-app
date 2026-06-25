const { Op } = require('sequelize');
const { Message, Conversation } = require('../models');

const RETENTION_HOURS = parseInt(process.env.MESSAGE_RETENTION_HOURS || '72', 10);

// Deletes message content older than the retention window — EXCEPT messages
// belonging to a conversation still under safety review (crisis_escalated
// and not yet resolved by admin). Run on an interval from server.js.
const deleteExpiredMessages = async () => {
  const cutoff = new Date(Date.now() - RETENTION_HOURS * 60 * 60 * 1000);

  const protectedConvoIds = (await Conversation.findAll({
    where: { status: 'crisis_escalated' },
    attributes: ['id'],
  })).map((c) => c.id);

  const deleted = await Message.destroy({
    where: {
      createdAt: { [Op.lt]: cutoff },
      conversationId: { [Op.notIn]: protectedConvoIds.length ? protectedConvoIds : ['__none__'] },
    },
  });

  if (deleted > 0) console.log(`Retention cleanup: deleted ${deleted} message(s) older than ${RETENTION_HOURS}h`);
  return deleted;
};

const startRetentionCleanup = () => {
  const intervalMs = 60 * 60 * 1000; // hourly
  setInterval(() => {
    deleteExpiredMessages().catch((err) => console.error('Retention cleanup failed:', err.message));
  }, intervalMs);
};

module.exports = { deleteExpiredMessages, startRetentionCleanup, RETENTION_HOURS };
