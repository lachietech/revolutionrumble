import mongoose from 'mongoose';

// Persistent account/email throttles are shared by all API instances.
const schema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model('AuthAttempt', schema);
