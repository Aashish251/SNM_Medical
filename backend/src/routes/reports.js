const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');
const reportService = require('../services/reportService');
const reportBuilderService = require('../services/reportBuilderService');
const authenticateToken = require('../middlewares/auth');
const { isAdmin, isStaff } = require('../middlewares/role');

router.get('/builder/:type', authenticateToken, isAdmin, async (req, res) => {
  /* #swagger.security = [{ "bearerAuth": [] }] */
  try {
    const data = await reportBuilderService.getReportBuilder(req.params.type);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.put('/builder/:type', authenticateToken, isAdmin, async (req, res) => {
  /* #swagger.security = [{ "bearerAuth": [] }] */
  try {
    const data = await reportBuilderService.saveReportBuilder(req.params.type, req.body);
    res.json({ success: true, message: 'Report saved successfully', data });
  } catch (error) {
    logger.warn('Report builder save failed', { type: req.params.type, error: error.message });
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

// Report metadata (active dates, departments, locations)
router.use(authenticateToken, isStaff);

router.get('/metadata',
  /* #swagger.security = [{ "bearerAuth": [] }] */
  async (req, res) => {
    try {
      const data = await reportService.getReportMetadata();
      res.json({
        success: true,
        message: 'Report metadata retrieved successfully',
        data,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Report metadata error', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve report metadata',
        error: error.message
      });
    }
  }
);

// Daily reports endpoint
router.get('/daily',
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['Reports']
     #swagger.summary = 'Get daily reports'
     #swagger.description = 'Retrieve a single-date department-by-location daily report.'
     #swagger.parameters['date'] = {
       in: 'query',
       type: 'string',
       required: true,
       description: 'Report date in YYYY-MM-DD format'
     }
     #swagger.parameters['title'] = { in: 'query', type: 'string', required: false, description: 'Legacy parameter. All reports use the published current Samagam title.' }
     #swagger.parameters['departments'] = {
       in: 'query',
       type: 'string',
       required: false,
       description: 'Comma-separated department names. If omitted, default DailyReport departments are used.'
     }
     #swagger.parameters['locations'] = {
       in: 'query',
       type: 'string',
       required: false,
       description: 'Comma-separated location names. If omitted, default DailyReport locations are used.'
     }
     #swagger.parameters['includeEmpty'] = { in: 'query', type: 'boolean', required: false, description: 'Set true to include zero-value department rows' }
     #swagger.responses[200] = { description: 'Daily reports retrieved successfully' }
     #swagger.responses[400] = { description: 'Invalid report query' }
     #swagger.responses[500] = { description: 'Daily reports failed' }
  */
  async (req, res) => {
    try {
      const data = await reportService.getDailyReport(req.query);
      res.json({
        success: true,
        message: 'Daily reports retrieved successfully',
        data,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Daily reports error', { error: error.message });
      const status = /date|required/i.test(error.message) ? 400 : 500;
      res.status(status).json({
        success: false,
        message: 'Daily reports failed',
        error: error.message
      });
    }
  }
);

// Registration reports endpoint
router.get('/registration', (req, res, next) => req.query.includeRecords === 'true' ? isAdmin(req, res, next) : next(),
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['Reports']
     #swagger.summary = 'Get registration reports'
     #swagger.description = 'Retrieve location-wise registration counts for up to five report dates.'
     #swagger.parameters['dates'] = {
       in: 'query',
       type: 'string',
       required: false,
       description: 'Comma-separated report dates in YYYY-MM-DD format. Example: 2026-06-01,2026-06-02,2026-06-03'
     }
     #swagger.parameters['date1'] = { in: 'query', type: 'string', required: false, description: 'First report date in YYYY-MM-DD format' }
     #swagger.parameters['date2'] = { in: 'query', type: 'string', required: false, description: 'Second report date in YYYY-MM-DD format' }
     #swagger.parameters['date3'] = { in: 'query', type: 'string', required: false, description: 'Third report date in YYYY-MM-DD format' }
     #swagger.parameters['title'] = { in: 'query', type: 'string', required: false, description: 'Legacy parameter. All reports use the published current Samagam title.' }
     #swagger.parameters['includeEmpty'] = { in: 'query', type: 'boolean', required: false, description: 'Set true to include locations with zero registrations' }
     #swagger.responses[200] = { description: 'Registration reports retrieved successfully' }
     #swagger.responses[400] = { description: 'Invalid report query' }
     #swagger.responses[500] = { description: 'Registration reports failed' }
  */
  async (req, res) => {
    try {
      const data = await reportService.getRegistrationReport(req.query);
      res.json({
        success: true,
        message: 'Registration reports retrieved successfully',
        data,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Registration reports error', { error: error.message });
      const status = /date|required/i.test(error.message) ? 400 : 500;
      res.status(status).json({
        success: false,
        message: 'Registration reports failed',
        error: error.message
      });
    }
  }
);

// Master reports endpoint
router.get('/master',
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['Reports']
     #swagger.summary = 'Get master reports'
     #swagger.description = 'Retrieve date-wise and location-wise OPD/IPD report data.'
     #swagger.parameters['dates'] = {
       in: 'query',
       type: 'string',
       required: false,
       description: 'Comma-separated report dates in YYYY-MM-DD format. If omitted, dates are derived from patient registrations.'
     }
     #swagger.parameters['date1'] = { in: 'query', type: 'string', required: false, description: 'First report date in YYYY-MM-DD format' }
     #swagger.parameters['date2'] = { in: 'query', type: 'string', required: false, description: 'Second report date in YYYY-MM-DD format' }
     #swagger.parameters['date3'] = { in: 'query', type: 'string', required: false, description: 'Third report date in YYYY-MM-DD format' }
     #swagger.parameters['locations'] = {
       in: 'query',
       type: 'string',
       required: false,
       description: 'Comma-separated location names. Example: Dispensary 1,Langar 1'
     }
     #swagger.parameters['title'] = { in: 'query', type: 'string', required: false, description: 'Legacy parameter. All reports use the published current Samagam title.' }
     #swagger.parameters['includeEmpty'] = { in: 'query', type: 'boolean', required: false, description: 'Set true to include zero-value rows/cards' }
     #swagger.responses[200] = { description: 'Master reports retrieved successfully' }
     #swagger.responses[400] = { description: 'Invalid report query' }
     #swagger.responses[500] = { description: 'Master reports failed' }
  */
  async (req, res) => {
    try {
      const data = await reportService.getMasterReport(req.query);
      res.json({
        success: true,
        message: 'Master reports retrieved successfully',
        data,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Master reports error', { error: error.message });
      const status = /date|required/i.test(error.message) ? 400 : 500;
      res.status(status).json({
        success: false,
        message: 'Master reports failed',
        error: error.message
      });
    }
  }
);

module.exports = router;
