const mysql = require('mysql2');
require('dotenv').config();
const logger = require('../utils/logger');

// Validate required database config
if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
  console.error('FATAL: DB_HOST, DB_USER and DB_PASSWORD must be set in .env');
  process.exit(1);
}

const isLoopback = ['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST);
if (process.env.NODE_ENV === 'production' && process.env.DB_USER.toLowerCase() === 'root') {
  throw new Error('Configure a dedicated application database account');
}
const ssl = !isLoopback || process.env.DB_TLS === 'true' ? {
  rejectUnauthorized: true,
  verifyIdentity: true,
  ...(process.env.DB_CA_FILE ? { ca: require('node:fs').readFileSync(process.env.DB_CA_FILE) } : {}),
} : undefined;

// Create connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,

  // Azure MySQL TLS connection
  ssl: {
    rejectUnauthorized: true,
    verifyIdentity: true,
  },

  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_SIZE) || 10,
  queueLimit: 0,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 30000,
});

const promisePool = pool.promise();

const testConnection = async () => {
  let connection;
  try {
    connection = await promisePool.getConnection();
    logger.info('MySQL Database connected successfully', {
      database: process.env.DB_NAME || 'snm_dispensary',
    });

    // Test a simple query
    await connection.execute('SELECT 1 as test');
    logger.info('Database query test successful');

    return true;
  } catch (error) {
    logger.error('Database connection failed', {
      error: error.message,
      code: error.code,
      errno: error.errno,
      sqlState: error.sqlState,
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT, 10) || 3306,
      database: process.env.DB_NAME || 'snm_dispensary',
    });
    return false;
  } finally {
    connection?.release();
  }
};

// Handle pool events
pool.on('connection', () => {
  logger.debug('New database connection established');
});

pool.on('error', (err) => {
  logger.error('Database pool error', { error: err.message, code: err.code });
});

module.exports = {
  pool,
  promisePool,
  testConnection,
};
