import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema({
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ['bowler', 'admin'], required: true, immutable: true },
    username: { type: String, lowercase: true, trim: true },
    bowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Bowler' },
    passwordHash: { type: String, select: false },
    verifiedAt: Date,
    lastLogin: Date,
    disabled: { type: Boolean, default: false },
    authVersion: { type: Number, default: 0 },
    tokenHash: { type: String, select: false },
    tokenExpires: { type: Date, select: false },
    tokenPurpose: { type: String, enum: ['setup', 'reset'], select: false },
}, { timestamps: true });

accountSchema.index({ email: 1, role: 1 }, { unique: true });
accountSchema.index({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: 'string' } } });
accountSchema.index({ bowler: 1 }, { unique: true, partialFilterExpression: { bowler: { $type: 'objectId' } } });
accountSchema.index({ tokenHash: 1 }, { partialFilterExpression: { tokenHash: { $type: 'string' } } });
accountSchema.set('toJSON', { transform(doc, value) {
    for (const field of ['passwordHash', 'tokenHash', 'tokenExpires', 'tokenPurpose', 'authVersion', '__v']) delete value[field];
    return value;
} });

export default mongoose.model('Account', accountSchema);
