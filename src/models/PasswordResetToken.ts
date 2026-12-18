import { Schema, model } from "mongoose";
import type { IPasswordResetToken } from "../interfaces/IPasswordResetToken.interface.ts";

const PasswordResetTokenSchema = new Schema<IPasswordResetToken>({
    tokenHash: {
        type: String,
        required: true,
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
    },
    attempts: {
        type: Number,
        default: 0,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: true,
        expires: 0,
    },
}, { timestamps: true });

export const PasswordResetToken = model<IPasswordResetToken>("PasswordResetToken", PasswordResetTokenSchema);
