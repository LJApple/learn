import mongoose, { Document } from 'mongoose';
import { IConversation } from '../types';
export interface IConversationDocument extends IConversation, Document {
}
export declare const Conversation: mongoose.Model<IConversationDocument, {}, {}, {}, mongoose.Document<unknown, {}, IConversationDocument, {}, {}> & IConversationDocument & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Conversation.d.ts.map