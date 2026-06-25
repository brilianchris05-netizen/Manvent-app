const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');
const { Conversation, Message } = require('../models');
const { encryptMessage } = require('../utils/encryption');
const { containsRiskSignal, getCrisisResources } = require('../config/crisisResources');
const { aiRiskCheck, aiListenerCoachSuggestions } = require('../services/aiService');

const setupWebSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL },
    transports: ['websocket', 'polling'],
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = verifyAccessToken(token);
      socket.userId = payload.userId;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(socket.userId); // personal room for direct targeting (e.g. AI coaching suggestions)

    socket.on('conversation:join', async ({ conversationId }) => {
      const convo = await Conversation.findByPk(conversationId);
      if (!convo || ![convo.venterId, convo.listenerId].includes(socket.userId)) return;
      socket.join(conversationId);
      socket.to(conversationId).emit('conversation:participant_joined', { userId: socket.userId });
    });

    // Plaintext content never touches the DB — only the encrypted blob does.
    // The risk check runs on plaintext in-memory, before encryption, so it
    // works regardless of payment/trial status and cannot be bypassed by
    // running out of paid minutes.
    socket.on('message:send', async ({ conversationId, plaintext }) => {
      const convo = await Conversation.findByPk(conversationId);
      if (!convo || ![convo.venterId, convo.listenerId].includes(socket.userId)) return;

      // Deterministic check first — this can never be overridden or
      // suppressed by the AI layer. AI only ever adds a flag, never removes
      // one: finalRisk = deterministic OR ai, never deterministic AND ai.
      const deterministicRisk = containsRiskSignal(plaintext);
      const aiResult = await aiRiskCheck(plaintext); // no-ops safely if ANTHROPIC_API_KEY isn't set
      const risk = deterministicRisk || aiResult.risk;

      const { encrypted, iv, authTag } = encryptMessage(plaintext, convo.encryptionKey);

      await Message.create({
        conversationId,
        senderId: socket.userId,
        encryptedContent: encrypted,
        iv,
        authTag,
        flaggedRiskSignal: risk,
      });

      io.to(conversationId).emit('message:new', {
        senderId: socket.userId,
        encrypted, iv, authTag,
        timestamp: new Date().toISOString(),
      });

      if (risk) {
        // Fires for BOTH participants, free, immediately — independent of
        // session payment/trial state. This does not end the session by
        // itself; it surfaces real resources alongside it.
        io.to(conversationId).emit('crisis:resources', {
          resources: getCrisisResources(convo.region || 'INTL'),
        });
        convo.status = 'crisis_escalated';
        await convo.save();
        // [Real deployment] also notify a human safety reviewer here —
        // see GET /api/v1/admin/crisis-queue.
      } else if (socket.userId === convo.venterId) {
        // Only offer coaching to the listener, only on the venter's
        // messages, only when nothing risky is happening.
        const coaching = await aiListenerCoachSuggestions(plaintext, false);
        if (coaching.suggestions.length) {
          io.to(convo.listenerId).emit('ai:coach_suggestions', {
            conversationId,
            suggestions: coaching.suggestions,
          });
        }
      }
    });

    socket.on('webrtc:offer', (data) => socket.to(data.conversationId).emit('webrtc:offer', data));
    socket.on('webrtc:answer', (data) => socket.to(data.conversationId).emit('webrtc:answer', data));
    socket.on('webrtc:ice-candidate', (data) => socket.to(data.conversationId).emit('webrtc:ice-candidate', data));

    // Manual SOS button — same free, unconditional resource surfacing.
    socket.on('crisis:trigger', async ({ conversationId, region }) => {
      socket.emit('crisis:resources', { resources: getCrisisResources(region || 'INTL') });
      if (conversationId) {
        const convo = await Conversation.findByPk(conversationId);
        if (convo) {
          convo.status = 'crisis_escalated';
          await convo.save();
        }
      }
    });

    socket.on('disconnect', async () => {
      try {
        const { AnonymousProfile } = require('../models');
        const profile = await AnonymousProfile.findOne({ where: { userId: socket.userId } });
        if (profile && profile.isListener) {
          profile.isOnline = false;
          await profile.save();
        }
      } catch (err) {
        console.error('Presence cleanup error:', err.message);
      }
    });
  });

  return io;
};

module.exports = { setupWebSocket };
