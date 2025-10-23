"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchMessages = exports.deleteMessage = exports.deleteConversation = exports.updateConversation = exports.sendMessageStream = exports.sendMessage = exports.getConversation = exports.createConversation = exports.getConversations = void 0;
const models_1 = require("../models");
const services_1 = require("../services");
const errorHandler_1 = require("../middleware/errorHandler");
exports.getConversations = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { page = 1, limit = 20, search } = req.query;
    const skip = (page - 1) * limit;
    const query = { userId };
    if (search) {
        query.title = { $regex: search, $options: 'i' };
    }
    const [conversations, total] = await Promise.all([
        models_1.Conversation.find(query)
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('lastMessage'),
        models_1.Conversation.countDocuments(query)
    ]);
    res.json({
        success: true,
        data: {
            conversations,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        }
    });
});
exports.createConversation = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { title, firstMessage } = req.body;
    const conversation = new models_1.Conversation({
        userId,
        title: title || '新对话'
    });
    await conversation.save();
    if (firstMessage) {
        const message = new models_1.Message({
            conversationId: conversation._id,
            role: 'user',
            content: firstMessage
        });
        await message.save();
        conversation.messages.push(message._id);
        await conversation.save();
    }
    res.status(201).json({
        success: true,
        message: '对话创建成功',
        data: {
            conversation
        }
    });
});
exports.getConversation = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const conversation = await models_1.Conversation.findOne({
        _id: conversationId,
        userId
    });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    const skip = (page - 1) * limit;
    const [messages, total] = await Promise.all([
        models_1.Message.find({ conversationId })
            .sort({ createdAt: 1 })
            .skip(skip)
            .limit(limit),
        models_1.Message.countDocuments({ conversationId })
    ]);
    res.json({
        success: true,
        data: {
            conversation,
            messages,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        }
    });
});
exports.sendMessage = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const { content, model } = req.body;
    const conversation = await models_1.Conversation.findOne({
        _id: conversationId,
        userId
    });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    const userMessage = new models_1.Message({
        conversationId,
        role: 'user',
        content
    });
    await userMessage.save();
    conversation.messages.push(userMessage._id);
    await conversation.save();
    const recentMessages = await models_1.Message.find({ conversationId })
        .sort({ createdAt: -1 })
        .limit(20)
        .sort({ createdAt: 1 });
    const aiMessages = recentMessages.map(msg => ({
        role: msg.role,
        content: msg.content
    }));
    try {
        const aiService = (0, services_1.getAIService)();
        const aiResponse = await aiService.sendMessage({
            messages: aiMessages,
            model: model || 'deepseek-chat',
            temperature: 0.7,
            max_tokens: 4000
        });
        const assistantMessage = new models_1.Message({
            conversationId,
            role: 'assistant',
            content: aiResponse.choices[0].message.content,
            metadata: {
                model: aiResponse.model,
                usage: aiResponse.usage,
                finishReason: aiResponse.choices[0].finish_reason
            }
        });
        await assistantMessage.save();
        conversation.messages.push(assistantMessage._id);
        if (conversation.title === '新对话' && conversation.messages.length === 2) {
            const titleContent = content.length > 20 ? content.substring(0, 20) + '...' : content;
            conversation.title = titleContent;
        }
        await conversation.save();
        res.json({
            success: true,
            message: '消息发送成功',
            data: {
                userMessage,
                assistantMessage,
                conversation: {
                    _id: conversation._id,
                    title: conversation.title,
                    updatedAt: conversation.updatedAt
                }
            }
        });
    }
    catch (error) {
        console.error('AI服务调用失败:', error);
        const errorMessage = new models_1.Message({
            conversationId,
            role: 'assistant',
            content: '抱歉，我现在无法回复您的消息。请稍后再试。',
            metadata: {
                error: true,
                errorMessage: error instanceof Error ? error.message : '未知错误'
            }
        });
        await errorMessage.save();
        conversation.messages.push(errorMessage._id);
        await conversation.save();
        throw errorHandler_1.createError.internalServerError('AI服务暂时不可用');
    }
});
exports.sendMessageStream = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const { content, model } = req.body;
    const conversation = await models_1.Conversation.findOne({
        _id: conversationId,
        userId
    });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
    });
    const userMessage = new models_1.Message({
        conversationId,
        role: 'user',
        content
    });
    await userMessage.save();
    conversation.messages.push(userMessage._id);
    await conversation.save();
    res.write(`data: ${JSON.stringify({
        type: 'user_message',
        data: userMessage
    })}\n\n`);
    const recentMessages = await models_1.Message.find({ conversationId })
        .sort({ createdAt: -1 })
        .limit(20)
        .sort({ createdAt: 1 });
    const aiMessages = recentMessages.map(msg => ({
        role: msg.role,
        content: msg.content
    }));
    let assistantContent = '';
    let assistantMessage = null;
    try {
        const aiService = (0, services_1.getAIService)();
        await aiService.sendMessageStream({
            messages: aiMessages,
            model: model || 'deepseek-chat',
            temperature: 0.7,
            max_tokens: 4000
        }, (chunk) => {
            if (chunk.choices && chunk.choices[0] && chunk.choices[0].delta) {
                const delta = chunk.choices[0].delta;
                if (delta.content) {
                    assistantContent += delta.content;
                    res.write(`data: ${JSON.stringify({
                        type: 'content_delta',
                        data: {
                            content: delta.content,
                            fullContent: assistantContent
                        }
                    })}\n\n`);
                }
            }
        }, (error) => {
            console.error('流式AI服务错误:', error);
            res.write(`data: ${JSON.stringify({
                type: 'error',
                data: {
                    message: '抱歉，我现在无法回复您的消息。请稍后再试。'
                }
            })}\n\n`);
            res.end();
        }, async () => {
            try {
                assistantMessage = new models_1.Message({
                    conversationId,
                    role: 'assistant',
                    content: assistantContent,
                    metadata: {
                        model: model || 'deepseek-chat',
                        streaming: true
                    }
                });
                await assistantMessage.save();
                conversation.messages.push(assistantMessage._id);
                if (conversation.title === '新对话' && conversation.messages.length === 2) {
                    const titleContent = content.length > 20 ? content.substring(0, 20) + '...' : content;
                    conversation.title = titleContent;
                }
                await conversation.save();
                res.write(`data: ${JSON.stringify({
                    type: 'message_complete',
                    data: {
                        assistantMessage,
                        conversation: {
                            _id: conversation._id,
                            title: conversation.title,
                            updatedAt: conversation.updatedAt
                        }
                    }
                })}\n\n`);
                res.end();
            }
            catch (error) {
                console.error('保存消息失败:', error);
                res.write(`data: ${JSON.stringify({
                    type: 'error',
                    data: {
                        message: '消息保存失败'
                    }
                })}\n\n`);
                res.end();
            }
        });
    }
    catch (error) {
        console.error('流式消息发送失败:', error);
        res.write(`data: ${JSON.stringify({
            type: 'error',
            data: {
                message: 'AI服务暂时不可用'
            }
        })}\n\n`);
        res.end();
    }
    req.on('close', () => {
        console.log('客户端断开连接');
        res.end();
    });
});
exports.updateConversation = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const { title } = req.body;
    const conversation = await models_1.Conversation.findOneAndUpdate({ _id: conversationId, userId }, { title }, { new: true, runValidators: true });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    res.json({
        success: true,
        message: '对话标题更新成功',
        data: {
            conversation
        }
    });
});
exports.deleteConversation = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId } = req.params;
    const conversation = await models_1.Conversation.findOne({
        _id: conversationId,
        userId
    });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    await models_1.Message.deleteMany({ conversationId });
    await models_1.Conversation.findByIdAndDelete(conversationId);
    res.json({
        success: true,
        message: '对话删除成功'
    });
});
exports.deleteMessage = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { conversationId, messageId } = req.params;
    const conversation = await models_1.Conversation.findOne({
        _id: conversationId,
        userId
    });
    if (!conversation) {
        throw errorHandler_1.createError.notFound('对话不存在');
    }
    const message = await models_1.Message.findOneAndDelete({
        _id: messageId,
        conversationId
    });
    if (!message) {
        throw errorHandler_1.createError.notFound('消息不存在');
    }
    conversation.messages = conversation.messages.filter(msgId => msgId.toString() !== messageId);
    await conversation.save();
    res.json({
        success: true,
        message: '消息删除成功'
    });
});
exports.searchMessages = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const { query: searchQuery, page = 1, limit = 20 } = req.query;
    if (!searchQuery) {
        throw errorHandler_1.createError.badRequest('搜索关键词不能为空');
    }
    const skip = (page - 1) * limit;
    const userConversations = await models_1.Conversation.find({ userId }).distinct('_id');
    const [messages, total] = await Promise.all([
        models_1.Message.find({
            conversationId: { $in: userConversations },
            $text: { $search: searchQuery }
        })
            .populate('conversationId', 'title')
            .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
            .skip(skip)
            .limit(limit),
        models_1.Message.countDocuments({
            conversationId: { $in: userConversations },
            $text: { $search: searchQuery }
        })
    ]);
    res.json({
        success: true,
        data: {
            messages,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            },
            query: searchQuery
        }
    });
});
//# sourceMappingURL=chatController.js.map