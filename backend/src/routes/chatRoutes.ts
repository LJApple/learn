import { Router } from 'express';
import { chatController } from '../controllers';
import { authenticate } from '../middleware/auth';
import { validate, validationSchemas, validatePagination } from '../middleware/validation';
import { rateLimit, rateLimitConfigs } from '../middleware/rateLimit';

const router = Router();

// 所有聊天路由都需要认证
router.use(authenticate);

// 获取用户的对话列表
router.get(
  '/conversations',
  validatePagination,
  chatController.getConversations
);

// 创建新对话
router.post(
  '/conversations',
  rateLimitConfigs.chat,
  validate(validationSchemas.createConversation),
  chatController.createConversation
);

// 获取对话详情和消息列表
router.get(
  '/conversations/:conversationId',
  validate(validationSchemas.getConversation),
  validatePagination,
  chatController.getConversation
);

// 更新对话标题
router.put(
  '/conversations/:conversationId',
  rateLimitConfigs.general,
  validate(validationSchemas.updateConversation),
  chatController.updateConversation
);

// 删除对话
router.delete(
  '/conversations/:conversationId',
  rateLimitConfigs.general,
  validate(validationSchemas.deleteConversation),
  chatController.deleteConversation
);

// 发送消息
router.post(
  '/conversations/:conversationId/messages',
  rateLimitConfigs.chat,
  validate(validationSchemas.sendMessage),
  chatController.sendMessage
);

// 发送流式消息
router.post(
  '/conversations/:conversationId/messages/stream',
  rateLimitConfigs.chat,
  validate(validationSchemas.sendMessage),
  chatController.sendMessageStream
);

// 删除消息
router.delete(
  '/conversations/:conversationId/messages/:messageId',
  rateLimitConfigs.general,
  validate(validationSchemas.deleteMessage),
  chatController.deleteMessage
);

// 搜索消息
router.get(
  '/search/messages',
  validatePagination,
  validate(validationSchemas.searchMessages),
  chatController.searchMessages
);

export default router;