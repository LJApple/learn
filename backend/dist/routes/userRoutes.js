"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const controllers_1 = require("../controllers");
const auth_1 = require("../middleware/auth");
const validation_1 = require("../middleware/validation");
const rateLimit_1 = require("../middleware/rateLimit");
const router = (0, express_1.Router)();
router.use(auth_1.authenticate);
router.get('/activity', controllers_1.userController.getUserActivity);
router.get('/export', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), controllers_1.userController.exportUserData);
router.get('/', validation_1.validatePagination, controllers_1.userController.getUsers);
router.get('/:userId', (0, validation_1.validate)(validation_1.validationSchemas.getUserById), controllers_1.userController.getUserById);
router.put('/:userId', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), (0, validation_1.validate)(validation_1.validationSchemas.updateUser), controllers_1.userController.updateUser);
router.delete('/:userId', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), (0, validation_1.validate)(validation_1.validationSchemas.deleteUser), controllers_1.userController.deleteUser);
router.post('/batch/delete', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), (0, validation_1.validate)(validation_1.validationSchemas.batchDeleteUsers), controllers_1.userController.batchDeleteUsers);
router.get('/admin/stats', controllers_1.userController.getSystemStats);
exports.default = router;
//# sourceMappingURL=userRoutes.js.map