const authenticateToken = require('../middlewares/auth');
const { isStaff, isAdmin } = require('../middlewares/role');
const express = require("express");
const dutyChartController = require("../controllers/dutyChartController");

const router = express.Router();
router.use(authenticateToken, isStaff);

router.get("/departments",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'List duty departments'
     #swagger.description = 'Fetch department options directly via sp_department_master stored procedure.'
     #swagger.parameters['search'] = { in: 'query', type: 'string', required: false, example: 'Cardio' }
     #swagger.responses[200] = { description: 'Departments fetched successfully' }
     #swagger.responses[500] = { description: 'Failed to fetch departments' }
  */
  dutyChartController.getDutyDepartments
);

router.get("/staff",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'List registered staff for duty assignment'
     #swagger.description = 'Fetch staff names from registration_tbl for duty chart assignment with optional department filter.'
     #swagger.parameters['search'] = { in: 'query', type: 'string', required: false, example: 'Pratik' }
     #swagger.parameters['department'] = { in: 'query', type: 'string', required: false, example: 'Dispansary' }
     #swagger.responses[200] = { description: 'Staff fetched successfully' }
     #swagger.responses[500] = { description: 'Failed to fetch staff' }
  */
  dutyChartController.getDutyStaff
);

router.get("/charts",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'List duty charts'
     #swagger.description = 'List duty chart summaries, optionally filtered by department and year.'
     #swagger.parameters['department'] = { in: 'query', type: 'string', required: false, example: 'NURSES' }
     #swagger.parameters['year'] = { in: 'query', type: 'integer', required: false, example: 2026 }
     #swagger.responses[200] = { description: 'Duty charts fetched successfully' }
     #swagger.responses[500] = { description: 'Failed to fetch duty charts' }
  */
  dutyChartController.listCharts
);

// New: List all duty entries (flattened with chart context)
router.get("/entries",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'List all duty entries'
     #swagger.description = 'List all duty entries flattened with chart context, optionally filtered by department and year.'
     #swagger.parameters['department'] = { in: 'query', type: 'string', required: false, example: 'NURSES' }
     #swagger.parameters['year'] = { in: 'query', type: 'integer', required: false, example: 2026 }
     #swagger.responses[200] = { description: 'Duty entries fetched successfully' }
     #swagger.responses[500] = { description: 'Failed to fetch duty entries' }
  */
  dutyChartController.listEntries
);

router.get("/charts/by-key/:department/:year",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Get duty chart by department and year'
     #swagger.description = 'Retrieve the duty chart entries for an HTML dropdown key such as NURSES_2026.'
     #swagger.parameters['department'] = { in: 'path', type: 'string', required: true, example: 'NURSES' }
     #swagger.parameters['year'] = { in: 'path', type: 'integer', required: true, example: 2026 }
     #swagger.responses[200] = { description: 'Duty chart fetched successfully' }
     #swagger.responses[404] = { description: 'Duty chart not found' }
     #swagger.responses[500] = { description: 'Failed to fetch duty chart' }
  */
  dutyChartController.getChartByDepartmentYear
);

router.get("/charts/:chartId",
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Get duty chart by ID'
     #swagger.description = 'Retrieve one duty chart with all entries.'
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.responses[200] = { description: 'Duty chart fetched successfully' }
     #swagger.responses[404] = { description: 'Duty chart not found' }
     #swagger.responses[500] = { description: 'Failed to fetch duty chart' }
  */
  dutyChartController.getChartById
);

// New: Create a chart without entries
router.post("/charts", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Create duty chart'
     #swagger.description = 'Create an empty chart using the current Samagam published in Website Content.'
     #swagger.parameters['body'] = {
       in: 'body',
       required: true,
       schema: {
         $department: 'NURSES',
         $date: '2026-01-01'
       }
     }
     #swagger.responses[201] = { description: 'Duty chart created successfully' }
     #swagger.responses[409] = { description: 'No current Samagam is published' }
     #swagger.responses[400] = { description: 'Invalid duty chart data' }
     #swagger.responses[500] = { description: 'Failed to create duty chart' }
  */
  dutyChartController.createChart
);

// New: Update a chart's details
router.put("/charts/:chartId", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Update duty chart'
     #swagger.description = 'Update department and date. The chart keeps its saved Samagam title.'
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.parameters['body'] = {
       in: 'body',
       required: true,
       schema: {
         $department: 'NURSES',
         $date: '2026-01-01'
       }
     }
     #swagger.responses[200] = { description: 'Duty chart updated successfully' }
     #swagger.responses[409] = { description: 'Moving this chart would assign staff to conflicting Seva Locations' }
     #swagger.responses[400] = { description: 'Invalid duty chart data' }
     #swagger.responses[404] = { description: 'Duty chart not found' }
     #swagger.responses[500] = { description: 'Failed to update duty chart' }
  */
  dutyChartController.updateChart
);

// New: Delete a chart and all its entries
router.delete("/charts/:chartId", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Delete duty chart'
     #swagger.description = 'Delete a duty chart and all its entries.'
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.responses[200] = { description: 'Duty chart deleted successfully' }
     #swagger.responses[404] = { description: 'Duty chart not found' }
     #swagger.responses[500] = { description: 'Failed to delete duty chart' }
  */
  dutyChartController.deleteChart
);

router.get("/charts/:chartId/export", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Export duty chart'
     #swagger.description = 'Export one duty chart as CSV.'
     #swagger.produces = ['text/csv']
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.responses[200] = { description: 'CSV file generated successfully' }
     #swagger.responses[404] = { description: 'Duty chart not found' }
     #swagger.responses[500] = { description: 'Failed to export duty chart' }
  */
  dutyChartController.exportChart
);

router.post("/entries", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Create duty chart entry'
     #swagger.description = 'Append an entry for the current published Samagam, creating a chart if needed.'
     #swagger.parameters['body'] = {
       in: 'body',
       required: true,
       schema: {
         $department: 'NURSES',
         $date: '2026-01-01',
         $name: 'Asha Sharma',
         $contact: '9876543210',
         $sewaLocationId: 1,
         $shift: 'Morning (8.00 AM to 4.00 PM)'
       }
     }
     #swagger.responses[201] = { description: 'Duty chart entry saved successfully' }
     #swagger.responses[409] = { description: 'No current Samagam is published or the staff member has a duty at another location for this date and shift' }
     #swagger.responses[400] = { description: 'Invalid duty chart data' }
     #swagger.responses[500] = { description: 'Failed to save duty chart entry' }
  */
  dutyChartController.createEntry
);

router.put("/charts/:chartId/entries/:entryId", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Update duty chart entry'
     #swagger.description = 'Update staff, Seva Location, shift and status for a duty chart entry.'
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.parameters['entryId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.parameters['body'] = {
       in: 'body',
       required: true,
       schema: {
         $name: 'Asha Sharma',
         $contact: '9876543210',
         $sewaLocationId: 1,
         $shift: 'Evening (4.00 PM to 10.00 PM)',
         $status: 'assigned'
       }
     }
     #swagger.responses[200] = { description: 'Duty chart entry updated successfully' }
     #swagger.responses[409] = { description: 'The staff member has a duty at another location for this date and shift' }
     #swagger.responses[400] = { description: 'Invalid duty chart data' }
     #swagger.responses[404] = { description: 'Duty chart or entry not found' }
     #swagger.responses[500] = { description: 'Failed to update duty chart entry' }
  */
  dutyChartController.updateEntry
);

router.delete("/charts/:chartId/entries/:entryId", isAdmin,
  /* #swagger.security = [{ "bearerAuth": [] }] */
  /* #swagger.tags = ['DutyChart']
     #swagger.summary = 'Delete duty chart entry'
     #swagger.description = 'Delete one entry from a duty chart.'
     #swagger.produces = ['application/json']
     #swagger.parameters['chartId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.parameters['entryId'] = { in: 'path', type: 'integer', required: true, example: 1 }
     #swagger.responses[200] = { description: 'Duty chart entry deleted successfully' }
     #swagger.responses[404] = { description: 'Duty chart or entry not found' }
     #swagger.responses[500] = { description: 'Failed to delete duty chart entry' }
  */
  dutyChartController.deleteEntry
);

module.exports = router;
