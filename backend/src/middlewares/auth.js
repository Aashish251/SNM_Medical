const jwt = require('jsonwebtoken');
const config = require('../config/jwt');
const { loadSession, issueSession } = require('../services/session');
const logger = require('../utils/logger');

module.exports = async (req, res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return res.status(401).json({ success: false, message: 'Access token required. Please login first.' });
  let claims;
  try {
    claims = jwt.verify(token, config.secret, { algorithms: ['HS256'] });
  } catch (error) {
    return res.status(error.name === 'TokenExpiredError' ? 401 : 403).json({ success: false, message: 'Invalid or expired session.' });
  }
  try {
    const user = await loadSession(claims);
    if (!user) return res.status(401).json({ success: false, message: 'Please sign in again.' });
    req.user = { userId: user.reg_id, userType: user.user_type, loginId: user.login_id };
    res.set('X-Session-Token', issueSession(user, claims.started));
  } catch {
    logger.error('Session verification unavailable');
    return res.status(503).json({ success: false, message: 'Session verification unavailable.' });
  }
  next();
};
