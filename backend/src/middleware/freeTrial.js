const TRIAL_DAYS = 7;
const TRIAL_MAX_SESSIONS_PER_DAY = 3;

const isWithinTrial = (user) => user.trialEndsAt && new Date(user.trialEndsAt) > new Date();

// Resets the daily session counter if the date has rolled over, then checks
// the cap. This guards a free resource against abuse — it never touches the
// crisis pathway, which has no cap and no trial gate at all.
const checkFreeTrial = async (req, res, next) => {
  const user = req.user;
  const today = new Date().toISOString().slice(0, 10);

  if (user.trialLastResetDate !== today) {
    user.trialSessionsToday = 0;
    user.trialLastResetDate = today;
    await user.save();
  }

  req.trial = {
    active: isWithinTrial(user),
    sessionsRemainingToday: Math.max(0, TRIAL_MAX_SESSIONS_PER_DAY - user.trialSessionsToday),
  };

  next();
};

module.exports = { checkFreeTrial, TRIAL_DAYS, TRIAL_MAX_SESSIONS_PER_DAY, isWithinTrial };
