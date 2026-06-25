require('dotenv').config();
const { sequelize } = require('../config/database');
require('../models');
const { TrainingCourse } = require('../models');
const { LISTENER_CERTIFICATION_MODULES } = require('./trainingContent');

const seed = async () => {
  await sequelize.sync();

  const [course] = await TrainingCourse.findOrCreate({
    where: { title: 'Listener Certification' },
    defaults: {
      title: 'Listener Certification',
      description: 'Required course for all listeners before they can accept paid sessions. Pay in full or two interest-free installments — same total either way.',
      priceCents: 4900,
      modules: LISTENER_CERTIFICATION_MODULES,
      passingQuizScore: 80,
    },
  });

  console.log('Seeded training course:', course.title, '-', course.id);
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
