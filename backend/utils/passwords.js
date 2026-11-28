import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const dummyHash = `scrypt$131072$8$1$${'00'.repeat(16)}$${'00'.repeat(64)}`;
const common = new Set([
    'password', 'password123', 'password123456789', 'password1234567890',
    '123456789012345', '1234567890123456', '12345678901234567890',
    'qwertyuiopasdfgh', 'qwertyuiopasdfghjkl', 'letmeinletmein',
    'iloveyouiloveyou', 'administrator', 'revolutionrumble',
]);

export const normalizeUsername = value => typeof value === 'string' && value.length <= 64 && /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/.test(value.trim()) ? value.trim().toLowerCase() : null;
export const validPasswordInput = value => typeof value === 'string' && [...value].length <= 128 && value.length > 0;
export function passwordError(value) {
    if (!validPasswordInput(value) || [...value].length < 15) return 'Use a password or passphrase between 15 and 128 characters.';
    const lower = value.toLowerCase().trim();
    const root = lower.replace(/[\s\d\p{P}\p{S}]/gu, '');
    const predictable = /^(.{1,8})\1+$/u.test(lower) ||
        ['0123456789', '1234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop'].some(sequence => sequence.repeat(13).includes(lower)) ||
        ['password', 'admin', 'administrator', 'qwerty', 'letmein', 'welcome', 'iloveyou', 'revolutionrumble'].includes(root);
    if (common.has(lower) || predictable) return 'Choose a less common password or a longer passphrase.';
    return null;
}

// Bound memory use on small Render instances, including queued requests.
let active = 0;
const waiting = [];
async function withSlot(task) {
    if (active < 2) active++;
    else {
        if (waiting.length >= 8) throw Object.assign(new Error('Sign-in is busy. Please try again shortly.'), { status: 503 });
        await new Promise(resolve => waiting.push(resolve));
    }
    try { return await task(); }
    finally {
        const next = waiting.shift();
        if (next) next();
        else active--;
    }
}

export async function hashPassword(password) {
    const error = passwordError(password);
    if (error) throw Object.assign(new Error(error), { status: 400 });
    const salt = randomBytes(16).toString('hex');
    const hash = await withSlot(() => derive(password, salt, 64, options));
    return `scrypt$131072$8$1$${salt}$${hash.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
    if (!validPasswordInput(password)) return false;
    const valid = typeof encoded === 'string' && /^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(encoded);
    const parts = (valid ? encoded : dummyHash).split('$');
    const result = await withSlot(() => derive(password, parts[4], 64, options));
    return timingSafeEqual(result, Buffer.from(parts[5], 'hex')) && valid;
}

export const hashToken = token => createHash('sha256').update(token).digest('hex');
export const validToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
