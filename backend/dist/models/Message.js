"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.Message = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const MessageSchema = new mongoose_1.Schema({
    conversationId: {
        type: mongoose_1.Schema.Types.ObjectId,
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
        transform: function (doc, ret) {
            delete ret.__v;
            return ret;
        }
    }
});
MessageSchema.index({ conversationId: 1, createdAt: 1 });
MessageSchema.index({ role: 1 });
MessageSchema.index({ createdAt: -1 });
MessageSchema.index({ 'metadata.model': 1 });
MessageSchema.index({ content: 'text' });
MessageSchema.statics.findByConversationId = function (conversationId, options = {}) {
    const { page = 1, limit = 50, sort = 'createdAt' } = options;
    const skip = (page - 1) * limit;
    return this.find({ conversationId })
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean();
};
MessageSchema.statics.searchContent = function (conversationId, query, options = {}) {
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
MessageSchema.statics.getLastMessage = function (conversationId) {
    return this.findOne({ conversationId })
        .sort({ createdAt: -1 })
        .lean();
};
MessageSchema.statics.countUserMessages = function (conversationIds) {
    return this.aggregate([
        {
            $match: {
                conversationId: { $in: conversationIds.map(id => new mongoose_1.default.Types.ObjectId(id)) }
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
MessageSchema.statics.getMessageStats = function (conversationId) {
    return this.aggregate([
        {
            $match: { conversationId: new mongoose_1.default.Types.ObjectId(conversationId) }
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
MessageSchema.methods.updateContent = function (newContent) {
    this.content = newContent;
    this.updatedAt = new Date();
    return this.save();
};
MessageSchema.methods.updateMetadata = function (metadata) {
    this.metadata = { ...this.metadata, ...metadata };
    this.updatedAt = new Date();
    return this.save();
};
MessageSchema.post('save', async function () {
    try {
        const Conversation = mongoose_1.default.model('Conversation');
        await Conversation.findByIdAndUpdate(this.conversationId, { updatedAt: new Date() });
    }
    catch (error) {
        console.error('更新对话时间失败:', error);
    }
});
MessageSchema.post('deleteOne', { document: true, query: false }, async function () {
    try {
        const Conversation = mongoose_1.default.model('Conversation');
        await Conversation.findByIdAndUpdate(this.conversationId, {
            $pull: { messages: this._id },
            updatedAt: new Date()
        });
    }
    catch (error) {
        console.error('从对话中移除消息失败:', error);
    }
});
exports.Message = mongoose_1.default.model('Message', MessageSchema);
//# sourceMappingURL=Message.js.map