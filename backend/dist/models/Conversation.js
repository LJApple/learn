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
exports.Conversation = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const ConversationSchema = new mongoose_1.Schema({
    userId: {
        type: mongoose_1.Schema.Types.ObjectId,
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
            type: mongoose_1.Schema.Types.ObjectId,
            ref: 'Message'
        }]
}, {
    timestamps: true,
    toJSON: {
        transform: function (doc, ret) {
            delete ret.__v;
            return ret;
        }
    }
});
ConversationSchema.index({ userId: 1, createdAt: -1 });
ConversationSchema.index({ updatedAt: -1 });
ConversationSchema.index({ title: 'text' });
ConversationSchema.virtual('messageCount').get(function () {
    return this.messages ? this.messages.length : 0;
});
ConversationSchema.virtual('lastMessage', {
    ref: 'Message',
    localField: 'messages',
    foreignField: '_id',
    justOne: true,
    options: { sort: { createdAt: -1 } }
});
ConversationSchema.statics.findByUserId = function (userId, options = {}) {
    const { page = 1, limit = 20, sort = '-updatedAt' } = options;
    const skip = (page - 1) * limit;
    return this.find({ userId })
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('lastMessage')
        .lean();
};
ConversationSchema.statics.searchByTitle = function (userId, query, options = {}) {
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
ConversationSchema.methods.addMessage = function (messageId) {
    this.messages.push(messageId);
    this.updatedAt = new Date();
    return this.save();
};
ConversationSchema.methods.removeMessage = function (messageId) {
    this.messages = this.messages.filter((id) => id.toString() !== messageId);
    this.updatedAt = new Date();
    return this.save();
};
ConversationSchema.methods.updateTitle = function (newTitle) {
    this.title = newTitle;
    this.updatedAt = new Date();
    return this.save();
};
ConversationSchema.pre('deleteOne', { document: true, query: false }, async function () {
    const Message = mongoose_1.default.model('Message');
    await Message.deleteMany({ conversationId: this._id });
});
ConversationSchema.pre('deleteMany', async function () {
    const conversations = await this.model.find(this.getQuery());
    const conversationIds = conversations.map(conv => conv._id);
    if (conversationIds.length > 0) {
        const Message = mongoose_1.default.model('Message');
        await Message.deleteMany({ conversationId: { $in: conversationIds } });
    }
});
exports.Conversation = mongoose_1.default.model('Conversation', ConversationSchema);
//# sourceMappingURL=Conversation.js.map