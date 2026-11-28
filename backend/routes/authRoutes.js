import { Router } from 'express';
import Account from '../models/Account.js';
import AuthAttempt from '../models/AuthAttempt.js';
import Bowler from '../models/Bowler.js';
import { sanitizeEmail } from '../middleware/validation.js';
import { loginLimiter, accountEmailLimiter, accountActionLimiter } from '../middleware/ratelimiters.js';
import { hashPassword, verifyPassword, normalizeUsername, validPasswordInput, passwordError, hashToken, validToken } from '../utils/passwords.js';
import { takeAuthAttempt } from '../utils/authAttempts.js';
import { regenerateSession, saveSession, destroySession } from '../utils/session.js';
import { queueAccountTask, sendAccountEmail } from '../utils/accountEmails.js';
import { issueAccountLink } from '../utils/accountLinks.js';
import { auditAuth } from '../utils/authAudit.js';

const router = Router();
const genericEmail = { success: true, message: 'If this address is eligible, an email will arrive with the next steps. Check your inbox and spam folder.' };
const invalidLink = { error: 'This link is invalid, expired, or already used. Request a new link.' };
const tokenUnset = { tokenHash: '', tokenExpires: '', tokenPurpose: '' };
const route = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
const roleOf = value => value === 'admin' || value === 'bowler' ? value : null;
function view(account) {
    return { username: account.username, email: account.email, role: account.role };
}
function notifyPasswordChanged(account) {
    queueAccountTask(() => sendAccountEmail({
        to: account.email,
        subject: 'Your Revolution Rumble password was changed',
        text: `The password for your ${account.role === 'admin' ? 'administrator' : 'Bowler Hub'} account (${account.username}) was changed. All previous sessions were signed out. If you did not do this, request a password reset immediately and contact the tournament operator.`,
    }));
}

router.post('/login', loginLimiter, route(async (req, res) => {
    const role = roleOf(req.body.role);
    const username = normalizeUsername(req.body.username);
    const { password } = req.body;
    if (!role || !username || !validPasswordInput(password)) return res.status(400).json({ error: 'Enter a valid username and password.' });
    const attempt = await takeAuthAttempt(`login:${role}:${username}`, 10);
    if (!attempt.allowed) {
        auditAuth('login_throttled', req);
        res.set('Retry-After', '900');
        return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes or reset your password.' });
    }
    const account = await Account.findOne({ username, role }).select('+passwordHash');
    const matches = await verifyPassword(password, account?.passwordHash);
    if (!matches || !account || account.disabled || !account.verifiedAt || (role === 'bowler' && !account.bowler)) {
        auditAuth('login_rejected', req, account);
        return res.status(401).json({ error: 'The username or password is incorrect.' });
    }
    // A concurrent password reset or disable must win over an in-flight login.
    const current = await Account.findOneAndUpdate({ _id: account._id, passwordHash: account.passwordHash, authVersion: account.authVersion, disabled: false }, { $set: { lastLogin: new Date() } }, { new: true });
    if (!current) return res.status(401).json({ error: 'The username or password is incorrect.' });
    await regenerateSession(req);
    req.session.accountId = account._id.toString();
    req.session.authVersion = account.authVersion;
    req.session.authenticatedAt = Date.now();
    req.session.lastSeen = Date.now();
    req.session.isAdmin = role === 'admin';
    if (role === 'admin') req.session.adminEmail = account.email;
    else {
        req.session.bowlerId = account.bowler.toString();
        req.session.bowlerEmail = account.email;
    }
    req.session.cookie.maxAge = (role === 'admin' ? 8 : 24) * 60 * 60 * 1000;
    const csrfToken = req.csrfToken();
    await saveSession(req);
    await AuthAttempt.deleteOne({ key: attempt.key });
    auditAuth('login_succeeded', req, account);
    return res.json({ success: true, account: view(account), csrfToken });
}));

router.get('/session', (req, res) => res.json(req.account ? { authenticated: true, account: view(req.account) } : { authenticated: false }));

router.post('/logout', accountActionLimiter, route(async (req, res) => {
    await destroySession(req);
    if (req.account) auditAuth('logout', req, req.account);
    res.clearCookie('connect.sid', req.app.locals.sessionCookieOptions);
    res.json({ success: true });
}));

router.post('/setup/request', accountEmailLimiter, route(async (req, res) => {
    const email = sanitizeEmail(req.body.email);
    if (!email) return res.status(400).json({ error: 'Enter a valid email address.' });
    const attempt = await takeAuthAttempt(`email:bowler:${email}`, 3);
    if (attempt.allowed) queueAccountTask(async () => {
        let account;
        try {
            account = await Account.findOneAndUpdate({ email, role: 'bowler' }, { $setOnInsert: { email, role: 'bowler' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
        } catch (error) {
            if (error.code !== 11000) throw error;
            account = await Account.findOne({ email, role: 'bowler' });
        }
        if (account && !account.disabled && !account.verifiedAt) await issueAccountLink(account, 'setup');
    });
    res.status(202).json(genericEmail);
}));

router.post('/recovery/request', accountEmailLimiter, route(async (req, res) => {
    const email = sanitizeEmail(req.body.email);
    const role = roleOf(req.body.role);
    if (!email || !role) return res.status(400).json({ error: 'Enter a valid email address and account type.' });
    const attempt = await takeAuthAttempt(`email:${role}:${email}`, 3);
    if (attempt.allowed) queueAccountTask(async () => {
        const account = await Account.findOne({ email, role });
        if (account && !account.disabled) await issueAccountLink(account, account.verifiedAt ? 'reset' : 'setup');
    });
    res.status(202).json(genericEmail);
}));

router.post('/setup/complete', accountActionLimiter, route(async (req, res) => {
    const { token, password } = req.body;
    const username = normalizeUsername(req.body.username);
    if (!username) return res.status(400).json({ error: 'Use a username of 3–32 letters, numbers, dots, underscores or hyphens, starting with a letter or number.' });
    const error = passwordError(password);
    if (error) return res.status(400).json({ error });
    if (!validToken(token)) return res.status(400).json(invalidLink);
    const filter = { tokenHash: hashToken(token), tokenPurpose: 'setup', tokenExpires: { $gt: new Date() }, verifiedAt: { $exists: false }, disabled: false };
    const account = await Account.findOne(filter);
    if (!account) return res.status(400).json(invalidLink);
    const passwordHash = await hashPassword(password);
    let bowler;
    if (account.role === 'bowler') {
        // Only an email-verified token may claim an existing registration profile.
        try {
            bowler = await Bowler.findOneAndUpdate({ email: account.email }, { $setOnInsert: { email: account.email }, $set: { claimedAt: new Date() } }, { upsert: true, new: true, setDefaultsOnInsert: true });
        } catch (error) {
            if (error.code !== 11000) throw error;
            bowler = await Bowler.findOne({ email: account.email });
        }
    }
    let completed;
    try {
        completed = await Account.findOneAndUpdate({ ...filter, tokenExpires: { $gt: new Date() }, _id: account._id, authVersion: account.authVersion }, {
            $set: { username, passwordHash, verifiedAt: new Date(), ...(bowler ? { bowler: bowler._id } : {}) },
            $inc: { authVersion: 1 }, $unset: tokenUnset,
        }, { new: true, runValidators: true });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: 'That username is unavailable. Choose another username.' });
        throw error;
    }
    if (!completed) return res.status(400).json(invalidLink);
    auditAuth('setup_completed', req, completed);
    return res.json({ success: true, account: view(completed) });
}));

router.post('/reset/complete', accountActionLimiter, route(async (req, res) => {
    const { token, password } = req.body;
    const error = passwordError(password);
    if (error) return res.status(400).json({ error });
    if (!validToken(token)) return res.status(400).json(invalidLink);
    const filter = { tokenHash: hashToken(token), tokenPurpose: 'reset', tokenExpires: { $gt: new Date() }, verifiedAt: { $exists: true }, disabled: false };
    if (!await Account.exists(filter)) return res.status(400).json(invalidLink);
    const passwordHash = await hashPassword(password);
    const account = await Account.findOneAndUpdate({ ...filter, tokenExpires: { $gt: new Date() } }, { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: tokenUnset }, { new: true });
    if (!account) return res.status(400).json(invalidLink);
    auditAuth('password_reset', req, account);
    notifyPasswordChanged(account);
    // Recovery proves ownership, but normal password sign-in is still required.
    return res.json({ success: true, account: view(account) });
}));

router.post('/password', accountActionLimiter, route(async (req, res) => {
    if (!req.account) return res.status(401).json({ error: 'Sign in to change your password.' });
    const { currentPassword, password } = req.body;
    const error = passwordError(password);
    if (error) return res.status(400).json({ error });
    if (!validPasswordInput(currentPassword)) return res.status(400).json({ error: 'Enter your current password.' });
    const attempt = await takeAuthAttempt(`change:${req.account._id}`, 5);
    if (!attempt.allowed) return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
    const account = await Account.findById(req.account._id).select('+passwordHash');
    if (!account || !await verifyPassword(currentPassword, account.passwordHash)) return res.status(401).json({ error: 'Your current password is incorrect.' });
    if (password === currentPassword) return res.status(400).json({ error: 'Choose a different password.' });
    const passwordHash = await hashPassword(password);
    const changed = await Account.findOneAndUpdate({ _id: account._id, passwordHash: account.passwordHash, authVersion: req.session.authVersion, disabled: false }, { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: tokenUnset }, { new: true });
    if (!changed) return res.status(409).json({ error: 'Your account changed. Sign in again before retrying.' });
    auditAuth('password_changed', req, changed);
    await destroySession(req);
    res.clearCookie('connect.sid', req.app.locals.sessionCookieOptions);
    notifyPasswordChanged(changed);
    res.json({ success: true });
}));

export default router;
