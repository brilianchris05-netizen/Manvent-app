const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { Conversation, Message } = require('../models');
const { decryptMessage } = require('../utils/encryption');
const { aiMatchTopics, aiListenerCoachSuggestions, aiSessionSummary } = require('../services/aiService');
const { containsRiskSignal } = require('../config/crisisResources');

const router = express.Router();

// POST /api/v1/ai/match-topics  { text: "free description of what's going on" }
router.post('/match-topics', authenticate, async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });
  const topics = await aiMatchTopics(text);
  res.json({ topics });
});

// POST /api/v1/ai/coach-suggestions  { conversationId, recentVenterMessage }
// Listener-only. Suggestions are returned to the caller's client, never
// stored, never auto-sent.
router.post('/coach-suggestions', authenticate, requireRole('listener'), async (req, res) => {
  const { conversationId, recentVenterMessage } = req.body;
  const convo = await Conversation.findByPk(conversationId);
  if (!convo || convo.listenerId !== req.user.id) {
    return res.status(403).json({ error: 'Not the listener on this conversation' });
  }

  const riskFlagged = convo.status === 'crisis_escalated' || containsRiskSignal(recentVenterMessage || '');
  const result = await aiListenerCoachSuggestions(recentVenterMessage, riskFlagged);
  res.json(result);
});

// POST /api/v1/ai/session-summary  { conversationId }
// Opt-in only (User.aiReflectionsOptIn). Decrypts the transcript in memory
// for this single call; only the generated summary is returned/stored.
router.post('/session-summary', authenticate, async (req, res) => {
  if (!req.user.aiReflectionsOptIn) {
    return res.status(403).json({ error: 'Opt in to AI session reflections in your privacy settings first' });
  }

  const { conversationId } = req.body;
  const convo = await Conversation.findByPk(conversationId);
  if (!convo || ![convo.venterId, convo.listenerId].includes(req.user.id)) {
    return res.status(403).json({ error: 'Not a participant in this conversation' });
  }

  const messages = await Message.findAll({ where: { conversationId }, order: [['createdAt', 'ASC']] });
  const transcript = messages
    .map((m) => {
      try {
        return decryptMessage({ encrypted: m.encryptedContent, iv: m.iv, authTag: m.authTag }, convo.encryptionKey);
      } catch {
        return '';
      }
    })
    .filter(Boolean)
    .join('\n');

  const summary = await aiSessionSummary(transcript);
  if (!summary) return res.status(503).json({ error: 'AI summary unavailable right now' });

  res.json({ summary });
});

// POST /api/v1/ai/coach  { message }
// Simplified coaching endpoint for the frontend — returns AI suggestions
// without requiring a conversationId. Used in demo/listener mode.
router.post('/coach', authenticate, async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });

  const riskFlagged = containsRiskSignal(message);
  const result = await aiListenerCoachSuggestions(message, riskFlagged);
  res.json(result);
});

module.exports = router;
