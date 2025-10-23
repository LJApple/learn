import mongoose, { Schema, Document } from 'mongoose';
import { IConversation } from '../types';

export interface IConversationDocument extends Omit<IConversation, '_id'>, Document {}

const ConversationSchema = new Schema<IConversationDocument>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, '用户ID是必需的'],
    index: true
  },
  title: {
    type: String,
    required: [true, '对话标题是必需的'],
    trim: true,
    maxlength: [200, '对话标题不能超过200个字符'],
    default: '新对话'
  },
  messages: [{
    type: Schema.Types.ObjectId,
    ref: 'Message'
  }]
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete (ret as any).__v;
      return ret;
    }
  }
});

// 创建索引
ConversationSchema.index({ userId: 1, createdAt: -1 });
ConversationSchema.index({ updatedAt: -1 });
ConversationSchema.index({ title: 'text' }); // 文本搜索索引

// 虚拟字段：消息数量
ConversationSchema.virtual('messageCount').get(function(this: IConversationDocument) {
  return this.messages ? this.messages.length : 0;
});

// 虚拟字段：最后一条消息
ConversationSchema.virtual('lastMessage', {
  ref: 'Message',
  localField: 'messages',
  foreignField: '_id',
  justOne: true,
  options: { sort: { createdAt: -1 } }
});

// 静态方法：根据用户ID获取对话列表
ConversationSchema.statics.findByUserId = function(userId: string, options: {
  page?: number;
  limit?: number;
  sort?: string;
} = {}) {
  const { page = 1, limit = 20, sort = '-updatedAt' } = options;
  const skip = (page - 1) * limit;

  return this.find({ userId })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .populate('lastMessage')
    .lean();
};

// 静态方法：搜索对话
ConversationSchema.statics.searchByTitle = function(userId: string, query: string, options: {
  page?: number;
  limit?: number;
} = {}) {
  const { page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  return this.find({
    userId,
    $text: { $search: query }
  })
    .sort({ score: { $meta: 'textScore' }, updatedAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('lastMessage')
    .lean();
};

// 实例方法：添加消息到对话
ConversationSchema.methods.addMessage = function(messageId: string) {
  this.messages.push(messageId);
  this.updatedAt = new Date();
  return this.save();
};

// 实例方法：移除消息
ConversationSchema.methods.removeMessage = function(messageId: string) {
  this.messages = this.messages.filter((id: any) => id.toString() !== messageId);
  this.updatedAt = new Date();
  return this.save();
};

// 实例方法：更新标题
ConversationSchema.methods.updateTitle = function(newTitle: string) {
  this.title = newTitle;
  this.updatedAt = new Date();
  return this.save();
};

// 删除对话时同时删除相关消息
ConversationSchema.pre('deleteOne', { document: true, query: false }, async function() {
  const Message = mongoose.model('Message');
  await Message.deleteMany({ conversationId: this._id });
});

ConversationSchema.pre('deleteMany', async function() {
  const conversations = await this.model.find(this.getQuery());
  const conversationIds = conversations.map(conv => conv._id);
  
  if (conversationIds.length > 0) {
    const Message = mongoose.model('Message');
    await Message.deleteMany({ conversationId: { $in: conversationIds } });
  }
});

export const Conversation = mongoose.model<IConversationDocument>('Conversation', ConversationSchema);