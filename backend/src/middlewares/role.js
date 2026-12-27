// src/middlewares/role.middleware.js
exports.isAdmin = (req, res, next) => {
  const user = req.user;

  if (user?.userType !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.',
    });
  }

  next();
};

exports.isStaff = (req, res, next) => {
  if (['admin', 'ms'].includes(req.user?.userType)) return next();
  return res.status(403).json({ success: false, message: 'Staff access required.' });
};

exports.isSelfOrAdmin = (req, res, next) => {
  if (req.user?.userType === 'admin' || String(req.user?.userId) === req.params.regId) return next();
  return res.status(403).json({ success: false, message: 'Access denied.' });
};
