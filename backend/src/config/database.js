const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config();

let sequelize;

if ((process.env.DB_DIALECT || 'sqlite') === 'postgres') {
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 5432,
      dialect: 'postgres',
      logging: false,
    }
  );
} else {
  // Dev default — zero setup, no external service required.
  const storage = path.resolve(__dirname, '../../', process.env.DB_STORAGE || './data/dev.sqlite');
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage,
    logging: false,
  });
}

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log(`Database connected (${sequelize.getDialect()}).`);
  } catch (err) {
    console.error('Unable to connect to the database:', err.message);
    throw err;
  }
};

module.exports = { sequelize, testConnection };
