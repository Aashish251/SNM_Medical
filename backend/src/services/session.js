const { createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/jwt');
const { promisePool } = require('../config/database');

const maxSessionAgeSeconds = 12 * 60 * 60;
const credentialVersion = password => createHmac('sha256', config.secret).update('session:').update(password).digest('hex');

exports.issueSession = (user, started = Math.floor(Date.now() / 1000)) => jwt.sign({
  userId: user.reg_id, userType: user.user_type, loginId: user.login_id,
  version: credentialVersion(user.password), started,
}, config.secret, { expiresIn: config.expiresIn, algorithm: 'HS256' });

exports.loadSession = async claims => {
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(claims.started) || claims.started > now || now - claims.started >= maxSessionAgeSeconds || !claims.version) return null;
  const [rows] = await promisePool.execute(
    'SELECT reg_id, user_type, login_id, password FROM registration_tbl WHERE reg_id = ? AND is_deleted = 0 AND is_approved = 1 LIMIT 1',
    [claims.userId]
  );
  const user = rows[0];
  if (!user || user.user_type !== claims.userType || user.login_id !== claims.loginId || credentialVersion(user.password) !== claims.version) return null;
  return user;
};
