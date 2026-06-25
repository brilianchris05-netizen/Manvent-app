// Seed content for the listener certification course. Loaded by the seed
// script into TrainingCourse.modules. Kept as plain data so non-engineers
// (e.g. a clinical advisor) can review and edit it directly.

const LISTENER_CERTIFICATION_MODULES = [
  {
    id: 'foundations',
    title: 'Foundations of Peer Support for Men',
    minutes: 45,
    summary: 'What peer support is and is not. You are a trained listener, not a therapist — every module reinforces this line and when to hand off.',
  },
  {
    id: 'active_listening',
    title: 'Active Listening Mastery',
    minutes: 60,
    summary: 'Reflective listening, open questions, sitting with discomfort instead of fixing it.',
  },
  {
    id: 'crisis_recognition',
    title: 'Crisis Recognition & Mandatory Referral',
    minutes: 90,
    summary:
      'How to recognize risk language. The required action is always the same: surface the in-app crisis panel immediately, '
      + 'encourage the person to contact a real crisis line, and end the session without trying to talk someone through a crisis yourself. '
      + 'Listeners are evaluated on correct referral, not on retention — there is no rating or pay penalty for ending a session to refer someone to real help.',
  },
  {
    id: 'privacy_legal',
    title: 'Privacy, Confidentiality & Legal Boundaries',
    minutes: 45,
    summary:
      'Peer support is not covered by clinician-patient privilege. No recording, screenshots, or sharing identifying details. '
      + 'Conversation auto-delete policy. What "not a substitute for therapy" means in practice, not just as a disclaimer.',
  },
  {
    id: 'ethics_roleplay',
    title: 'Platform Ethics & Role-Play Scenarios',
    minutes: 60,
    summary: 'Scenario-based practice including at least one mandatory-referral scenario that must be answered correctly to pass.',
  },
  {
    id: 'self_care',
    title: 'Listener Self-Care & Burnout Prevention',
    minutes: 30,
    summary: 'Vicarious trauma, session limits, when to take a break.',
  },
];

// Recommendation, not yet implemented: before launch, have this curriculum
// reviewed (and ideally co-branded) by an accredited peer-support training
// body rather than running on self-paced video + quiz alone. Listeners
// should also be required to re-pass the crisis_recognition module annually.

module.exports = { LISTENER_CERTIFICATION_MODULES };
