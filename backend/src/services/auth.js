const { randomBytes } = require('node:crypto');
const resetProof = require('./resetProof');
const bcrypt = require('bcryptjs');
const { issueSession } = require('./session');
const { promisePool } = require('../config/database');
const logger = require('../utils/logger');

// Use the same password check for an unknown login identifier.
const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString('hex'), 12);

exports.login = async ({ role, email, mobileNo, password }) => {
  const loginIdentifier = email || mobileNo;

  if (typeof loginIdentifier !== 'string' || !loginIdentifier.trim() || typeof password !== 'string' || !password) {
    logger.warn('Login attempt with missing credentials');
    throw Object.assign(new Error('Please enter your email/mobile number and password.'), { status: 400 });
  }

  const selectedRole = role?.toLowerCase() === 'admin' ? 'admin' : 'ms';
  const loginId = String(loginIdentifier).trim();

  // Call SP (NO role filtering)
  const [spResult] = await promisePool.execute(
    'CALL sp_validate_login(?)',
    [loginId]
  );

  const rows = spResult[0] || [];

  const user = rows[0];
  const passwordMatches = await bcrypt.compare(password, user?.password || dummyPasswordHash);
  if (!user || !passwordMatches ||
      Number(user.is_deleted) !== 0 || Number(user.is_approved) !== 1 || user.user_type !== selectedRole) {
    throw Object.assign(new Error('Invalid login credentials.'), { status: 401 });
  }

  const token = issueSession(user);

  // Ensure profile picture path is properly formatted
  let profileImagePath = null;
  if (user.profile_img_path && user.profile_img_path.trim() !== '') {
    // If path is a remote URL (e.g. Cloudinary), keep it as is
    if (user.profile_img_path.startsWith('http://') || user.profile_img_path.startsWith('https://')) {
      profileImagePath = user.profile_img_path;
    } else {
      // If local path doesn't start with /, add it
      profileImagePath = user.profile_img_path.startsWith('/')
        ? user.profile_img_path
        : '/' + user.profile_img_path;
    }
  } else {
    // If no profile image, return null to use frontend default
    profileImagePath = null;
  }

  logger.logAuth('login_success', user.reg_id, {
    userType: user.user_type,
    role: selectedRole,
  });

  return {
    token,
    user: {
      id: user.reg_id,
      name: user.full_name,
      email: user.email,
      userType: user.user_type,
      role: user.user_type === 'admin' ? 'admin' : 'ms',
      profilePic: profileImagePath
    }
  };
};



/**
 * Step 1: Validate user and security question answers
 */
exports.validateForgotPassword = async ({
  email,
  mobileNo,
  favoriteFood,
  childhoodNickname,
  motherMaidenName,
  hobbies
}) => {
  if (!email || !mobileNo) {
    throw Object.assign(new Error('Email and mobile number are required.'), { status: 400 });
  }

  const [spResult] = await promisePool.execute(
    'CALL sp_checkupdate_forgotpassword(?, ?, ?, ?, ?, ?)',
    [
      email.trim(),
      mobileNo.trim(),
      favoriteFood?.trim() || null,
      childhoodNickname?.trim() || null,
      motherMaidenName?.trim() || null,
      hobbies?.trim() || null
    ]
  );

  const rows = spResult[0] || spResult;
  const result = rows[0];

  const regId = Number(result?.v_reg_id || result?.reg_id);
  if (result?.status !== 'PASS' || !Number.isSafeInteger(regId) || regId <= 0) {
    return { success: false, message: 'Unable to verify recovery details.' };
  }
  return { success: true, message: 'Recovery details verified.', data: { resetToken: resetProof.issue(regId) } };
};

exports.resetPassword = async ({ resetToken, newPassword, confirmPassword }) => {
  if (typeof newPassword !== 'string' || newPassword.length < 6 || Buffer.byteLength(newPassword) > 72 || newPassword !== confirmPassword) {
    throw Object.assign(new Error('Enter matching passwords between 6 characters and 72 bytes.'), { status: 400 });
  }
  const regId = resetProof.consume(resetToken);
  if (!regId) throw Object.assign(new Error('Verify your recovery details again.'), { status: 400 });
  const hash = await bcrypt.hash(newPassword, 12);
  await promisePool.execute('CALL sp_update_password(?, ?, ?)', [regId, hash, 'PASS']);
  const [profile] = await promisePool.execute('CALL sp_get_user_profile(?)', [regId]);
  if (profile?.[0]?.[0]?.password !== hash) throw new Error('Password update could not be confirmed');
  return { success: true, message: 'Password updated successfully. You can now log in.' };
};
