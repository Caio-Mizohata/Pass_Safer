import { Schema, model } from "mongoose";
import argon2, { argon2id } from "argon2";
import { PasswordEntry } from "./PasswordEntry.ts";
import { PasswordResetToken } from "./PasswordResetToken.ts";
import type { IUser } from "../interfaces/IUser.interface.ts";


const UserSchema = new Schema<IUser>({
    username: { 
        type: String, 
        default: null 
    },
    email: { 
        type: String, 
        required: true, 
        unique: true, 
        lowercase: true, 
        trim: true 
    },
    passwordHash: { 
        type: String, 
        required: true, 
        minlength: 8 
    },
    tokenVersion: {
        type: Number,
        default: 0,
    },
}, { timestamps: true });

UserSchema.pre("save", async function () {
    if (!this.isModified("passwordHash")) return;
    
    this.passwordHash = await argon2.hash(this.passwordHash, {
        type: argon2id,
        memoryCost: 2 ** 16, // 64 MB
        timeCost: 3,
        parallelism: 1,
    });
});

UserSchema.pre("deleteOne", { document: true, query: false }, async function () {
    await PasswordEntry.deleteMany({ userId: this._id });
    await PasswordResetToken.deleteMany({ userId: this._id });
});

UserSchema.methods.verifyPassword = async function (password: string): Promise<boolean> {
    return await argon2.verify(this.passwordHash, password);
};

export const User = model<IUser>("User", UserSchema);
