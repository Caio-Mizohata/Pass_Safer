import type { Document, Types } from 'mongoose';

export interface IPasswordResetToken extends Document {
    tokenHash: string;
    userId: Types.ObjectId;
    attempts: number;
    expiresAt: Date;
}
