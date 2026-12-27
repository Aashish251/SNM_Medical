const userService = require('../services/userService');
const searchService = require('../services/searchService');
const { sendResponse } = require('../utils/response');
const logger = require('../utils/logger');
const { uploadFileToLocal } = require('../utils/filePathHelper');

exports.addUserRole = async (req, res) => {
  try {
    const {
      regId,
      isPresent,
      passEntry,
      isDeleted,
      isAdmin,
      remark,
      sewaLocation,
      samagamHeldIn,
      onDuty
    } = req.body;

    if (!regId) {
      return sendResponse(res, 400, false, 'Registration ID is required.');
    }

    // Split regId by comma to handle multiple user IDs
    const regIds = regId.toString().split(',').map(id => id.trim()).filter(id => id);

    if (regIds.length === 0) {
      return sendResponse(res, 400, false, 'No valid Registration IDs provided.');
    }

    // For multiple users, use updateSelectedUsers which properly handles null values
    if (regIds.length > 1) {
      const userUpdates = regIds.map(id => ({
        reg_id: id,
        is_present: isPresent !== null && isPresent !== undefined ? isPresent : undefined,
        pass_entry: passEntry !== null && passEntry !== undefined ? passEntry : undefined,
        is_deleted: isDeleted !== null && isDeleted !== undefined ? isDeleted : undefined,
        is_admin: isAdmin !== null && isAdmin !== undefined ? isAdmin : undefined,
        remark: remark || undefined,
        sewa_location_id: sewaLocation || undefined,
        samagam_held_in: samagamHeldIn || undefined,
        onduty: onDuty || undefined
      }));

      await searchService.updateSelectedUsers(userUpdates);
      return sendResponse(res, 200, true, `User roles updated successfully for ${regIds.length} record(s)`);
    }

    // For single user, use the original stored procedure
    const data = await userService.addUserRole({
      regId: regIds[0],
      isPresent,
      passEntry,
      isDeleted,
      isAdmin,
      remark,
      sewaLocation,
      samagamHeldIn,
      onduty: onDuty
    });

    sendResponse(res, 200, true, data.message, data);
  } catch (error) {
    logger.error('Approve/update user role failed', { error: error.message, regId: req.body?.regId });
    sendResponse(res, error.status || 500, false, error.status ? error.message : 'Failed to update user role');
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const { regId } = req.params;

    const user = await userService.getUserProfile(regId);

    user.profileImage ||= null;
    user.certificate ||= null;

    return res.status(200).json({
      success: true,
      data: user
    });

  } catch (error) {
    const status = /not found/i.test(error.message) ? 404 : /invalid user id/i.test(error.message) ? 400 : 500;
    logger.warn('Profile read failed', { status });
    return res.status(status).json({
      success: false,
      message: status === 500 ? "Failed to fetch user profile" : error.message,
    });
  }
};


exports.updateUserProfile = async (req, res) => {
  try {
    const { regId } = req.params;

    // Important: Only include file data if files were actually uploaded
    // This prevents overwriting existing paths with undefined/null values
    const profileData = {
      ...req.body,
    };

    delete profileData.profileImage;
    delete profileData.certificate;

    // Upload files to local storage if they exist
    try {
      if (req.files?.profilePic?.[0]) {
        profileData.profileImage = await uploadFileToLocal(req.files.profilePic[0], 'profile', regId);
      }

      if (req.files?.certificate?.[0]) {
        profileData.certificate = await uploadFileToLocal(req.files.certificate[0], 'certificates', regId);
      }
    } catch (uploadError) {
      logger.error('File upload failed', { error: uploadError.message });
      return sendResponse(res, 400, false, `File upload failed: ${uploadError.message}`);
    }

    const result = await userService.updateUserProfile(regId, profileData);
    sendResponse(res, 200, true, 'Profile updated successfully', result);
  } catch (error) {
    logger.error('Update profile failed', { regId: req.params?.regId, error: error.message });
    let status = 500;
    if (/not found/i.test(error.message)) {
      status = 404;
    } else if (
      /must contain|already registered|experience|birthdate|invalid/i.test(error.message)
    ) {
      status = 400;
    }
    sendResponse(res, status, false, status === 500 ? 'Failed to update profile' : error.message);
  }
};