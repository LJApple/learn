import { Request, Response } from 'express';
import { Conversation, Message } from '../models';
import { getAIService } from '../services';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { AuthenticatedRequest, IAIMessage, IPaginationQuery } from '../types';

// 获取用户的对话列表
export const getConversations = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { page = 1, limit = 20, search } = req.query as IPaginationQuery & { search?: string };

  const skip = (page - 1) * limit;

  // 构建查询条件
  const query: any = { userId };
  if (search) {
    query.title = { $regex: search, $options: 'i' };
  }

  // 获取对话列表
  const [conversations, total] = await Promise.all([
    Conversation.find(query)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('lastMessage'),
    Conversation.countDocuments(query)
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

// 创建新对话
export const createConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { title, firstMessage } = req.body;

  // 创建对话
  const conversation = new Conversation({
    userId,
    title: title || '新对话'
  });

  await conversation.save();

  // 如果提供了首条消息，则创建消息
  if (firstMessage) {
    const message = new Message({
      conversationId: conversation._id,
      role: 'user',
      content: firstMessage
    });

    await message.save();
    
    // 更新对话的消息列表
    conversation.messages.push(message._id as any);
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

// 获取对话详情和消息列表
export const getConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId } = req.params;
  const { page = 1, limit = 50 } = req.query as IPaginationQuery;

  // 验证对话是否属于当前用户
  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId
  });

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  const skip = (page - 1) * limit;

  // 获取消息列表
  const [messages, total] = await Promise.all([
    Message.find({ conversationId })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit),
    Message.countDocuments({ conversationId })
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

// 发送消息
export const sendMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId } = req.params;
  const { content, model } = req.body;

  // 验证对话是否属于当前用户
  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId
  });

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  // 创建用户消息
  const userMessage = new Message({
    conversationId,
    role: 'user',
    content
  });

  await userMessage.save();

  // 更新对话的消息列表
  conversation.messages.push(userMessage._id as any);
  await conversation.save();

  // 获取对话历史（最近20条消息）
  const recentMessages = await Message.find({ conversationId })
    .sort({ createdAt: -1 })
    .limit(20)
    .sort({ createdAt: 1 });

  // 构建AI请求的消息格式
  const aiMessages: IAIMessage[] = recentMessages.map(msg => ({
    role: msg.role as 'user' | 'assistant',
    content: msg.content
  }));

  try {
    // 调用AI服务
    const aiService = getAIService();
    const aiResponse = await aiService.sendMessage({
      messages: aiMessages,
      model: model || 'deepseek-chat',
      temperature: 0.7,
      max_tokens: 4000
    });

    // 创建AI回复消息
    const assistantMessage = new Message({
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

    // 更新对话的消息列表
    conversation.messages.push(assistantMessage._id as any);
    
    // 如果对话标题是默认的，根据首条消息生成标题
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

  } catch (error) {
    console.error('AI服务调用失败:', error);
    
    // 创建错误消息
    const errorMessage = new Message({
      conversationId,
      role: 'assistant',
      content: '抱歉，我现在无法回复您的消息。请稍后再试。',
      metadata: {
        error: true,
        errorMessage: error instanceof Error ? error.message : '未知错误'
      }
    });

    await errorMessage.save();
    conversation.messages.push(errorMessage._id as any);
    await conversation.save();

    throw createError.internal('AI服务暂时不可用');
  }
});

// 流式发送消息
export const sendMessageStream = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId } = req.params;
  const { content, model } = req.body;

  // 验证对话是否属于当前用户
  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId
  });

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  // 设置SSE响应头
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });

  // 创建用户消息
  const userMessage = new Message({
    conversationId,
    role: 'user',
    content
  });

  await userMessage.save();

  // 更新对话的消息列表
  conversation.messages.push(userMessage._id as any);
  await conversation.save();

  // 发送用户消息事件
  res.write(`data: ${JSON.stringify({
    type: 'user_message',
    data: userMessage
  })}\n\n`);

  // 获取对话历史
  const recentMessages = await Message.find({ conversationId })
    .sort({ createdAt: -1 })
    .limit(20)
    .sort({ createdAt: 1 });

  const aiMessages: IAIMessage[] = recentMessages.map(msg => ({
    role: msg.role as 'user' | 'assistant',
    content: msg.content
  }));

  let assistantContent = '';
  let assistantMessage: any = null;

  try {
    const aiService = getAIService();

    // 调用流式AI服务
    await aiService.sendMessageStream(
      {
        messages: aiMessages,
        model: model || 'deepseek-chat',
        temperature: 0.7,
        max_tokens: 4000
      },
      // onChunk
      (chunk) => {
        if (chunk.choices && chunk.choices[0] && chunk.choices[0].delta) {
          const delta = chunk.choices[0].delta;
          if (delta.content) {
            assistantContent += delta.content;
            
            // 发送流式内容
            res.write(`data: ${JSON.stringify({
              type: 'content_delta',
              data: {
                content: delta.content,
                fullContent: assistantContent
              }
            })}\n\n`);
          }
        }
      },
      // onError
      (error) => {
        console.error('流式AI服务错误:', error);
        res.write(`data: ${JSON.stringify({
          type: 'error',
          data: {
            message: '抱歉，我现在无法回复您的消息。请稍后再试。'
          }
        })}\n\n`);
        res.end();
      },
      // onComplete
      async () => {
        try {
          // 创建AI回复消息
          assistantMessage = new Message({
            conversationId,
            role: 'assistant',
            content: assistantContent,
            metadata: {
              model: model || 'deepseek-chat',
              streaming: true
            }
          });

          await assistantMessage.save();

          // 更新对话
          conversation.messages.push(assistantMessage._id as any);
          
          if (conversation.title === '新对话' && conversation.messages.length === 2) {
            const titleContent = content.length > 20 ? content.substring(0, 20) + '...' : content;
            conversation.title = titleContent;
          }
          
          await conversation.save();

          // 发送完成事件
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
        } catch (error) {
          console.error('保存消息失败:', error);
          res.write(`data: ${JSON.stringify({
            type: 'error',
            data: {
              message: '消息保存失败'
            }
          })}\n\n`);
          res.end();
        }
      }
    );

  } catch (error) {
    console.error('流式消息发送失败:', error);
    res.write(`data: ${JSON.stringify({
      type: 'error',
      data: {
        message: 'AI服务暂时不可用'
      }
    })}\n\n`);
    res.end();
  }

  // 处理客户端断开连接
  req.on('close', () => {
    console.log('客户端断开连接');
    res.end();
  });
});

// 更新对话标题
export const updateConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId } = req.params;
  const { title } = req.body;

  const conversation = await Conversation.findOneAndUpdate(
    { _id: conversationId, userId },
    { title },
    { new: true, runValidators: true }
  );

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  res.json({
    success: true,
    message: '对话标题更新成功',
    data: {
      conversation
    }
  });
});

// 删除对话
export const deleteConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId } = req.params;

  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId
  });

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  // 删除对话相关的所有消息
  await Message.deleteMany({ conversationId });

  // 删除对话
  await Conversation.findByIdAndDelete(conversationId);

  res.json({
    success: true,
    message: '对话删除成功'
  });
});

// 删除消息
export const deleteMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { conversationId, messageId } = req.params;

  // 验证对话是否属于当前用户
  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId
  });

  if (!conversation) {
    throw createError.notFound('对话不存在');
  }

  // 查找并删除消息
  const message = await Message.findOneAndDelete({
    _id: messageId,
    conversationId
  });

  if (!message) {
    throw createError.notFound('消息不存在');
  }

  // 从对话的消息列表中移除
  conversation.messages = conversation.messages.filter(
    msgId => msgId.toString() !== messageId
  );
  await conversation.save();

  res.json({
    success: true,
    message: '消息删除成功'
  });
});

// 搜索消息
export const searchMessages = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { query: searchQuery, page = 1, limit = 20 } = req.query as IPaginationQuery & { query?: string };

  if (!searchQuery) {
    throw createError.badRequest('搜索关键词不能为空');
  }

  const skip = (page - 1) * limit;

  // 获取用户的所有对话ID
  const userConversations = await Conversation.find({ userId }).distinct('_id');

  // 搜索消息
  const [messages, total] = await Promise.all([
    Message.find({
      conversationId: { $in: userConversations },
      $text: { $search: searchQuery }
    })
      .populate('conversationId', 'title')
      .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Message.countDocuments({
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