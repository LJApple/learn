import mongoose, { Schema, Document } from 'mongoose';
import { IMessage } from '../types';

export interface IMessageDocument extends Omit<IMessage, '_id'>, Document {}

const MessageSchema = new Schema<IMessageDocument>({
  conversationId: {
    type: Schema.Types.ObjectId,
    ref: 'Conversation',
    required: [true, '对话ID是必需的'],
    index: true
  },
  role: {
    type: String,
    required: [true, '消息角色是必需的'],
    enum: {
      values: ['user', 'assistant'],
      message: '消息角色必须是 user 或 assistant'
    }
  },
  content: {
    type: String,
    required: [true, '消息内容是必需的'],
    trim: true,
    maxlength: [50000, '消息内容不能超过50000个字符']
  },
  metadata: {
    model: {
      type: String,
      default: 'deepseek-chat'
    },
    tokens: {
      type: Number,
      min: [0, 'token数量不能为负数']
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }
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
MessageSchema.index({ conversationId: 1, createdAt: 1 });
MessageSchema.index({ role: 1 });
MessageSchema.index({ createdAt: -1 });
MessageSchema.index({ 'metadata.model': 1 });

// 文本搜索索引
MessageSchema.index({ content: 'text' });

// 静态方法：根据对话ID获取消息列表
MessageSchema.statics.findByConversationId = function(conversationId: string, options: {
  page?: number;
  limit?: number;
  sort?: string;
} = {}) {
  const { page = 1, limit = 50, sort = 'createdAt' } = options;
  const skip = (page - 1) * limit;

  return this.find({ conversationId })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
};

// 静态方法：搜索消息内容
MessageSchema.statics.searchContent = function(conversationId: string, query: string, options: {
  page?: number;
  limit?: number;
} = {}) {
  const { page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  return this.find({
    conversationId,
    $text: { $search: query }
  })
    .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
};

// 静态方法：获取对话的最后一条消息
MessageSchema.statics.getLastMessage = function(conversationId: string) {
  return this.findOne({ conversationId })
    .sort({ createdAt: -1 })
    .lean();
};

// 静态方法：统计用户的消息数量
MessageSchema.statics.countUserMessages = function(conversationIds: string[]) {
  return this.aggregate([
    {
      $match: {
        conversationId: { $in: conversationIds.map(id => new mongoose.Types.ObjectId(id)) }
      }
    },
    {
      $group: {
        _id: '$role',
        count: { $sum: 1 },
        totalTokens: { $sum: '$metadata.tokens' }
      }
    }
  ]);
};

// 静态方法：获取消息统计信息
MessageSchema.statics.getMessageStats = function(conversationId: string) {
  return this.aggregate([
    {
      $match: { conversationId: new mongoose.Types.ObjectId(conversationId) }
    },
    {
      $group: {
        _id: '$role',
        count: { $sum: 1 },
        totalTokens: { $sum: '$metadata.tokens' },
        avgTokens: { $avg: '$metadata.tokens' }
      }
    }
  ]);
};

// 实例方法：更新消息内容
MessageSchema.methods.updateContent = function(newContent: string) {
  this.content = newContent;
  this.updatedAt = new Date();
  return this.save();
};

// 实例方法：添加或更新元数据
MessageSchema.methods.updateMetadata = function(metadata: Partial<IMessage['metadata']>) {
  this.metadata = { ...this.metadata, ...metadata };
  this.updatedAt = new Date();
  return this.save();
};

// 中间件：保存消息后更新对话的updatedAt时间
MessageSchema.post('save', async function(this: IMessageDocument) {
  try {
    const Conversation = mongoose.model('Conversation');
    await Conversation.findByIdAndUpdate(
      this.conversationId,
      { updatedAt: new Date() }
    );
  } catch (error) {
    console.error('更新对话时间失败:', error);
  }
});

// 中间件：删除消息后从对话中移除引用
MessageSchema.post('deleteOne', { document: true, query: false }, async function(this: IMessageDocument) {
  try {
    const Conversation = mongoose.model('Conversation');
    await Conversation.findByIdAndUpdate(
      this.conversationId,
      { 
        $pull: { messages: this._id },
        updatedAt: new Date()
      }
    );
  } catch (error) {
    console.error('从对话中移除消息失败:', error);
  }
});

export const Message = mongoose.model<IMessageDocument>('Message', MessageSchema);