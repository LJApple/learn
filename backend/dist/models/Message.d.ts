import mongoose, { Document } from 'mongoose';
import { IMessage } from '../types';
export interface IMessageDocument extends IMessage, Document {
}
export declare const Message: mongoose.Model<IMessageDocument, {}, {}, {}, mongoose.Document<unknown, {}, IMessageDocument, {}, {}> & IMessageDocument & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Message.d.ts.map