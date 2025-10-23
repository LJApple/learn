"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const controllers_1 = require("../controllers");
const auth_1 = require("../middleware/auth");
const validation_1 = require("../middleware/validation");
const rateLimit_1 = require("../middleware/rateLimit");
const router = (0, express_1.Router)();
router.post('/register', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.register), (0, validation_1.validate)(validation_1.validationSchemas.register), controllers_1.authController.register);
router.post('/login', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.auth), (0, validation_1.validate)(validation_1.validationSchemas.login), controllers_1.authController.login);
router.post('/refresh', (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.auth), controllers_1.authController.refreshAccessToken);
router.get('/me', auth_1.authenticate, controllers_1.authController.getCurrentUser);
router.put('/profile', auth_1.authenticate, (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), (0, validation_1.validate)(validation_1.validationSchemas.updateProfile), controllers_1.authController.updateProfile);
router.put('/password', auth_1.authenticate, (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.passwordReset), (0, validation_1.validate)(validation_1.validationSchemas.changePassword), controllers_1.authController.changePassword);
router.post('/logout', auth_1.authenticate, controllers_1.authController.logout);
router.delete('/account', auth_1.authenticate, (0, rateLimit_1.rateLimit)(rateLimit_1.rateLimitConfigs.general), (0, validation_1.validate)(validation_1.validationSchemas.deleteAccount), controllers_1.authController.deleteAccount);
router.get('/stats', auth_1.authenticate, controllers_1.authController.getUserStats);
exports.default = router;
//# sourceMappingURL=authRoutes.js.map