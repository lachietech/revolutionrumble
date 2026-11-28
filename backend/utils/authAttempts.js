import AuthAttempt from '../models/AuthAttempt.js';
import { hashToken } from './passwords.js';

const windowMs = 15 * 60 * 1000;
export async function takeAuthAttempt(subject, limit) {
    const now = Date.now();
    const key = `${hashToken(subject)}:${Math.floor(now / windowMs)}`;
    const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now + 2 * windowMs) } };
    let entry;
    try { entry = await AuthAttempt.findOneAndUpdate({ key }, update, { upsert: true, new: true }); }
    catch (error) {
        if (error.code !== 11000) throw error;
        entry = await AuthAttempt.findOneAndUpdate({ key }, { $inc: { count: 1 } }, { new: true });
    }
    return { allowed: Boolean(entry && entry.count <= limit), key };
}
