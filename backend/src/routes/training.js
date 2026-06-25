const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { TrainingCourse, UserTraining, AnonymousProfile } = require('../models');
const { stripe } = require('../config/stripe');

const router = express.Router();

router.get('/courses', authenticate, async (req, res) => {
  const courses = await TrainingCourse.findAll({ where: { isPublished: true } });
  res.json({ courses });
});

// POST /api/v1/training/enroll/:courseId  { installments: false }
router.post('/enroll/:courseId', authenticate, requireRole('listener'), async (req, res) => {
  const course = await TrainingCourse.findByPk(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const [enrollment] = await UserTraining.findOrCreate({
    where: { userId: req.user.id, courseId: course.id },
    defaults: { userId: req.user.id, courseId: course.id },
  });

  if (enrollment.paid) {
    return res.json({ enrollment, alreadyPaid: true });
  }

  const { installments } = req.body;
  // Fair-pricing note: full price upfront, or two equal installments —
  // never a higher total for splitting, no interest, no hidden fee.
  const amountDue = installments ? Math.round(course.priceCents / 2) : course.priceCents;

  if (!stripe) {
    enrollment.paid = true; // dev convenience when Stripe isn't configured
    await enrollment.save();
    return res.json({ enrollment, priceCents: course.priceCents, note: 'Stripe not configured — marked paid for dev' });
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountDue,
    currency: 'usd',
    customer: req.user.stripeCustomerId || undefined,
    metadata: { courseId: course.id, userId: req.user.id, installmentPlan: String(!!installments) },
  });

  res.json({
    enrollment,
    priceCents: course.priceCents,
    amountDueNowCents: amountDue,
    installmentPlan: !!installments,
    clientSecret: paymentIntent.client_secret,
  });
});

router.get('/progress', authenticate, async (req, res) => {
  const enrollments = await UserTraining.findAll({ where: { userId: req.user.id } });
  res.json({ enrollments });
});

router.post('/complete-module', authenticate, async (req, res) => {
  const { courseId, moduleId, quizScore } = req.body;
  const enrollment = await UserTraining.findOne({ where: { userId: req.user.id, courseId } });
  if (!enrollment) return res.status(404).json({ error: 'Not enrolled' });
  if (!enrollment.paid) return res.status(402).json({ error: 'Course payment required' });

  const course = await TrainingCourse.findByPk(courseId);
  if (quizScore < course.passingQuizScore) {
    return res.status(400).json({ error: `Score below passing threshold of ${course.passingQuizScore}%`, retake: true });
  }

  const completed = new Set(enrollment.completedModuleIds);
  completed.add(moduleId);
  enrollment.completedModuleIds = Array.from(completed);
  enrollment.quizScores = { ...enrollment.quizScores, [moduleId]: quizScore };

  const allModuleIds = (course.modules || []).map((m) => m.id);
  const isComplete = allModuleIds.every((id) => completed.has(id));

  if (isComplete && !enrollment.certifiedAt) {
    enrollment.certifiedAt = new Date();
    enrollment.recertificationDueAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    const profile = await AnonymousProfile.findOne({ where: { userId: req.user.id } });
    if (profile) {
      profile.isCertified = true;
      profile.certifiedAt = new Date();
      await profile.save();
    }
  }

  await enrollment.save();
  res.json({ enrollment, isComplete });
});

module.exports = router;
