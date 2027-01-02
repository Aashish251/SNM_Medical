// src/controllers/auth.controller.js
const authService = require('../services/auth');
const { sendResponse } = require('../utils/response');
const logger = require('../utils/logger');

exports.login = async (req, res) => {
  try {
    const result = await authService.login(req.body);
    sendResponse(res, 200, true, 'Login successful', result);
  } catch (error) {
    logger.warn('Login request failed', { status: error.status || 500 });
    sendResponse(res, error.status || 500, false, error.status ? error.message : 'Unable to complete login.');
  }
};


/**
 * Step 1: Forgot password validation
 */
exports.validateForgotPassword = async (req, res) => {
  try {
    const result = await authService.validateForgotPassword(req.body);
    sendResponse(res, 200, result.success, result.message, result.data);
  } catch (error) {
    logger.warn('Recovery verification failed');
    sendResponse(res, error.status || 500, false, error.status ? error.message : 'Unable to verify recovery details.');
  }
};

/**
 * Step 2: Reset Password
 */
exports.resetPassword = async (req, res) => {
  try {
    const result = await authService.resetPassword(req.body);
    logger.info('Password reset completed');
    sendResponse(res, 200, result.success, result.message, result.data || null);
  } catch (error) {
    logger.warn('Password reset failed');
    sendResponse(res, error.status || 500, false, error.status ? error.message : 'Unable to complete password reset.');
  }
};

