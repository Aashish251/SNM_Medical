const authenticateToken = require('../middlewares/auth');
const { isAdmin } = require('../middlewares/role');
const express = require('express');
const router = express.Router();
const { registrationUpload: upload } = require('../middlewares/upload');
const registrationController = require('../controllers/registration');

router.get('/dropdown-data',
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Get dropdown master data'
     #swagger.description = 'Retrieve all dropdown master data (states, departments, qualifications) used in registration forms.'
     #swagger.responses[200] = { description: 'Successfully fetched dropdown data' }
     #swagger.responses[500] = { description: 'Internal server error' }
  */
  registrationController.getDropdownData
);

router.get('/cities/:stateId',
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Get cities by state'
     #swagger.description = 'Get list of cities for a given state ID.'
     #swagger.parameters['stateId'] = {
       in: 'path',
       type: 'integer',
       required: true,
       description: 'ID of the state to get cities for',
       example: 1
     }
     #swagger.responses[200] = { description: 'Cities retrieved successfully' }
     #swagger.responses[400] = { description: 'Invalid state ID' }
     #swagger.responses[404] = { description: 'State not found' }
     #swagger.responses[500] = { description: 'Internal server error' }
  */
  registrationController.getCities
);

router.post('/check-email',
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Check email availability'
     #swagger.description = 'Check if an email address is already registered in the system.'
     #swagger.parameters['body'] = {
       in: 'body',
       required: true,
       schema: {
         $email: 'john.doe@example.com'
       }
     }
     #swagger.responses[200] = { description: 'Email check completed' }
     #swagger.responses[400] = { description: 'Invalid email format' }
     #swagger.responses[500] = { description: 'Internal server error' }
  */
  authenticateToken, isAdmin, registrationController.checkEmail
);

router.post('/check-availability', authenticateToken, isAdmin, registrationController.checkAvailability);

const registrationFiles = upload.fields([
  { name: 'profilePic', maxCount: 1 },
  { name: 'certificate', maxCount: 1 },
]);

router.post('/admin/register', authenticateToken, isAdmin, registrationFiles, registrationController.registerUser);

router.post('/register',
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Register new user'
     #swagger.description = 'Create a new user account with profile details. Supports file uploads for profile picture and certificate.'
     #swagger.consumes = ['multipart/form-data']
     #swagger.parameters['title'] = { in: 'formData', type: 'string', required: true, example: 'Dr' }
     #swagger.parameters['fullName'] = { in: 'formData', type: 'string', required: true, example: 'Sample User' }
     #swagger.parameters['mobileNo'] = { in: 'formData', type: 'string', required: true, description: '10-digit mobile number' }
     #swagger.parameters['email'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['password'] = { in: 'formData', type: 'string', required: true, description: '6 to 16 characters' }
     #swagger.parameters['confirmPassword'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['gender'] = { in: 'formData', type: 'string', required: true, enum: ['Male', 'Female', 'Other'] }
     #swagger.parameters['dateOfBirth'] = { in: 'formData', type: 'string', required: true, description: 'YYYY-MM-DD' }
     #swagger.parameters['address'] = { in: 'formData', type: 'string', required: true, description: '5 to 500 characters including at least one letter' }
     #swagger.parameters['stateId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['cityId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['qualificationId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['departmentId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['availableDayId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['shiftTimeId'] = { in: 'formData', type: 'integer', required: true }
     #swagger.parameters['favoriteFood'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['childhoodNickname'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['motherMaidenName'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['hobbies'] = { in: 'formData', type: 'string', required: true }
     #swagger.parameters['experience'] = { in: 'formData', type: 'number', description: '0 to 60 years' }
     #swagger.parameters['profilePic'] = { in: 'formData', type: 'file', description: 'JPG or PNG, up to 2 MB' }
     #swagger.parameters['certificate'] = { in: 'formData', type: 'file', description: 'JPG, PNG or PDF, up to 2 MB' }
     #swagger.responses[201] = { description: 'Registration request received' }
     #swagger.responses[400] = { description: 'Invalid input data' }
     #swagger.responses[500] = { description: 'Internal server error' }
  */
  registrationFiles,
  registrationController.registerUser
);

router.post('/upload-profile',
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Upload profile image'
     #swagger.description = 'Upload a profile image separately. Returns the file path.'
     #swagger.consumes = ['multipart/form-data']
     #swagger.parameters['profileImage'] = { in: 'formData', type: 'file', required: true, description: 'Profile image file' }
     #swagger.responses[200] = { description: 'Profile image uploaded successfully' }
     #swagger.responses[400] = { description: 'No profile image uploaded' }
  */
  authenticateToken, isAdmin, upload.single('profileImage'),
  registrationController.uploadProfileImage
);

router.post('/upload-certificate',
  /* #swagger.tags = ['Registration']
     #swagger.summary = 'Upload certificate document'
     #swagger.description = 'Upload a certificate document separately. Returns the file path.'
     #swagger.consumes = ['multipart/form-data']
     #swagger.parameters['certificate'] = { in: 'formData', type: 'file', required: true, description: 'Certificate file' }
     #swagger.responses[200] = { description: 'Certificate uploaded successfully' }
     #swagger.responses[400] = { description: 'No certificate uploaded' }
  */
  upload.single('certificate'),
  registrationController.uploadCertificate
);

router.use((error, req, res, next) => {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, message: 'Each registration file must be 2 MB or smaller.' });
  }
  next(error);
});

module.exports = router;
