const express = require('express');
const { getCrisisResources, containsRiskSignal } = require('../config/crisisResources');

const router = express.Router();

// GET /api/v1/crisis/resources?region=US
// No authentication required on purpose: a visitor who hasn't even signed up
// yet must be able to reach this instantly.
router.get('/resources', (req, res) => {
  const region = (req.query.region || 'INTL').toUpperCase();
  res.json({ region, resources: getCrisisResources(region) });
});

// POST /api/v1/crisis/check  { text }
// Stateless helper the frontend can call on any input field, session or not,
// paid or not, to decide whether to surface the crisis panel immediately.
router.post('/check', (req, res) => {
  const { text } = req.body || {};
  res.json({ risk: containsRiskSignal(text || '') });
});

module.exports = router;
