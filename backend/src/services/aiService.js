// AI integration, built on the Anthropic API.
//
// Ground rules baked into how this module is used elsewhere in the codebase
// (see websocket/server.js and routes/ai.js):
//   1. AI risk detection AUGMENTS the deterministic keyword net in
//      config/crisisResources.js — it never replaces it, and it never gets
//      to suppress a deterministic match. If either says risk, it's risk.
//   2. AI coaching suggestions are suggestions only. They are shown to the
//      listener, never auto-sent, and are replaced with "refer now" guidance
//      the moment a risk flag fires for that conversation.
//   3. AI session summaries are opt-in only (User.aiReflectionsOptIn) and
//      operate on plaintext only in-memory, server-side, for the duration of
//      the call — the summary is what gets stored, not the transcript.
//
// Requires ANTHROPIC_API_KEY in .env. If it's not set, every function here
// degrades to a safe no-op (returns null) rather than throwing — a missing
// API key should never take the app down, especially not the chat path.

require('dotenv').config();

const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = 'claude-sonnet-4-6';

const callClaude = async (system, userContent, maxTokens = 300) => {
  if (!API_KEY) return null;
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: userContent }],
      }),
    });
    if (!response.ok) {
      console.error('Anthropic API error:', response.status, await response.text());
      return null;
    }
    const data = await response.json();
    const text = data.content?.map((b) => b.text || '').join('\n').trim();
    return text || null;
  } catch (err) {
    console.error('AI service call failed:', err.message);
    return null;
  }
};

// Secondary risk layer. Catches things a fixed keyword list misses (e.g.
// "I don't think I'll be around much longer") without ever being the ONLY
// thing standing between a user and the crisis panel.
const aiRiskCheck = async (text) => {
  const result = await callClaude(
    'You are a safety classifier for a peer-support chat app. Respond with '
    + 'exactly one word: RISK if the message suggests the writer may be in '
    + 'danger of suicide, self-harm, or harming someone else — even '
    + 'indirectly or ambiguously. Otherwise respond NONE. No other text.',
    text,
    5
  );
  if (result === null) return { risk: false, source: 'unavailable' };
  return { risk: result.toUpperCase().includes('RISK'), source: 'ai' };
};

// Helps route a venter to a well-matched listener from a free-text
// description, instead of (or alongside) manual topic-chip filtering.
const aiMatchTopics = async (freeText) => {
  const KNOWN_TOPICS = ['work', 'fatherhood', 'relationships', 'anxiety', 'addiction', 'grief', 'identity', 'finances'];
  const result = await callClaude(
    `Extract which of these topics apply to the message: ${KNOWN_TOPICS.join(', ')}. `
    + 'Respond with a comma-separated list using only those exact words, nothing else.',
    freeText,
    40
  );
  if (!result) return [];
  return result.split(',').map((t) => t.trim().toLowerCase()).filter((t) => KNOWN_TOPICS.includes(t));
};

// Suggested reflective-listening prompts for the LISTENER's eyes only —
// coaching support for someone who just got certified, not a script to
// recite. Caller MUST set riskFlagged=true (never call this in place of the
// crisis path) if the conversation has any risk signal; this function
// refuses to produce "keep the conversation going" content in that case.
const aiListenerCoachSuggestions = async (recentVenterMessage, riskFlagged) => {
  if (riskFlagged) {
    return {
      suggestions: [],
      guidance: 'Risk language detected. Do not attempt to manage this yourself — surface the crisis panel and refer out per your training.',
    };
  }
  const result = await callClaude(
    'You coach peer-support listeners using the LEAP framework (Listen, '
    + 'Empathize, Affirm, Partner). Given the venter\'s last message, suggest '
    + '2-3 short reflective-listening responses the listener could send '
    + '(under 20 words each). Return them as a plain numbered list, no '
    + 'preamble. Never suggest advice-giving or diagnosis.',
    recentVenterMessage,
    150
  );
  if (!result) return { suggestions: [], guidance: null };
  const suggestions = result
    .split('\n')
    .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 3);
  return { suggestions, guidance: null };
};

// Opt-in only. Operates on a decrypted transcript held in memory for the
// duration of this call; only the resulting summary is persisted.
const aiSessionSummary = async (transcriptText) => {
  const result = await callClaude(
    'Write a brief, warm, private reflection (3-4 sentences) for someone '
    + 'looking back on a peer-support conversation they just had, based on '
    + 'the transcript below. Second person ("you"). No clinical language, '
    + 'no diagnosis, no advice — just a gentle summary of what they talked '
    + 'through.',
    transcriptText,
    200
  );
  return result;
};

module.exports = { aiRiskCheck, aiMatchTopics, aiListenerCoachSuggestions, aiSessionSummary };
