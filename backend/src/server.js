require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const http = require('http');

const { sequelize, testConnection } = require('./config/database');
require('./models');

const { setupWebSocket } = require('./websocket/server');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const matchingRoutes = require('./routes/matching');
const conversationRoutes = require('./routes/conversations');
const paymentRoutes = require('./routes/payments');
const trainingRoutes = require('./routes/training');
const crisisRoutes = require('./routes/crisis');
const aiRoutes = require('./routes/ai');
const adminRoutes = require('./routes/admin');
const rewardsRoutes = require('./routes/rewards');
const { startRetentionCleanup } = require('./utils/retentionCleanup');

const app = express();
const server = http.createServer(app);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"],
    },
  },
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(compression());

// Body parsing MUST come before any route that reads req.body.
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Crisis routes are intentionally mounted BEFORE the rate limiter and never
// behind auth, so they can't be throttled or gated under any circumstance.
app.use('/api/v1/crisis', crisisRoutes);

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/profiles', profileRoutes);
app.use('/api/v1/matching', matchingRoutes);
app.use('/api/v1/conversations', conversationRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/training', trainingRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/rewards', rewardsRoutes);

// Convenience alias: frontend can call /api/v1/listeners/* → profiles/listeners/*
app.use('/api/v1/listeners', profileRoutes);

// Serve frontend static files
const path = require('path');
const frontendDir = path.resolve(__dirname, '../../frontend');
app.use(express.static(frontendDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path === '/health') return next();
  res.sendFile(path.resolve(frontendDir, 'index.html'));
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error(`[${new Date().toISOString()}] ${err.stack}`);
  const status = err.status || 500;
  res.status(status).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
  });
});

const PORT = process.env.PORT || 3000;

const start = async () => {
  await testConnection();
  if (process.env.NODE_ENV !== 'production') {
    await sequelize.sync();
  }
  setupWebSocket(server);
  startRetentionCleanup();
  server.listen(PORT, () => {
    console.log(`ManVent API running on port ${PORT}`);
  });
};

if (require.main === module) {
  start();
}

module.exports = { app, server, start };
