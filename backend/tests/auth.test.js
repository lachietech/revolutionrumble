import { test, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import session from 'express-session';
import nodemailer from 'nodemailer';
import Account from '../models/Account.js';
import AuthAttempt from '../models/AuthAttempt.js';
import Bowler from '../models/Bowler.js';
import { createApp } from '../app.js';
import { hashPassword, verifyPassword, passwordError, normalizeUsername, hashToken } from '../utils/passwords.js';
import { issueAccountLink } from '../utils/accountLinks.js';
import { drainAccountTasks } from '../utils/accountEmails.js';
import * as limiters from '../middleware/ratelimiters.js';

const password = 'A very unique bowling passphrase!';
const replacement = 'Another equally unique passphrase!';
const id = '507f1f77bcf86cd799439011';
const bowlerId = '507f1f77bcf86cd799439012';
let initialHash, server, base, nextId;
const store = new session.MemoryStore();
let accounts, attempts, bowlers, mail, audit;

// Small persistence fixtures let HTTP tests exercise hashing, sessions, CSRF,
// recovery, and races without loading .env, a real database, or a mail provider.
const clone = value => value ? { ...value } : null;
function query(value) { return { then: (resolve, reject) => Promise.resolve(clone(value)).then(resolve, reject), select() { return this; } }; }
function matches(record, filter) {
    return Object.entries(filter).every(([key, value]) => {
        if (value && typeof value === 'object' && !(value instanceof Date)) {
            if ('$exists' in value) return (record[key] !== undefined) === value.$exists;
            if ('$gt' in value) return record[key] > value.$gt;
        }
        return String(record[key]) === String(value);
    });
}
function update(record, changes, inserted = false) {
    const result = { ...record, ...(inserted ? changes.$setOnInsert : {}), ...changes.$set };
    for (const [key, value] of Object.entries(changes.$inc || {})) result[key] = (result[key] || 0) + value;
    for (const key of Object.keys(changes.$unset || {})) delete result[key];
    return result;
}
function writeAccount(filter, changes, options = {}) {
    let account = accounts.find(item => matches(item, filter));
    let inserted = false;
    if (!account && options.upsert) {
        account = { _id: String(++nextId).padStart(24, '0'), authVersion: 0, disabled: false, email: filter.email, role: filter.role };
        inserted = true;
    }
    if (!account) return null;
    const result = update(account, changes, inserted);
    if (accounts.some(item => item._id !== result._id && ((result.username && item.username === result.username) || (item.email === result.email && item.role === result.role)))) {
        throw Object.assign(new Error('Duplicate account'), { code: 11000 });
    }
    if (inserted) accounts.push(result);
    else Object.assign(account, result);
    for (const key of Object.keys(changes.$unset || {})) delete account[key];
    return clone(result);
}

before(async () => {
    initialHash = await hashPassword(password);
    process.env.FRONTEND_URL = 'https://app.example.com';
    process.env.FROM_EMAIL = 'auth@example.com';
    delete process.env.RESEND_API_KEY;
    server = createApp({ store, sessionSecret: 'password-auth-test-secret-at-least-32-characters' }).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    await drainAccountTasks();
    mock.restoreAll();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
});
beforeEach(async () => {
    await drainAccountTasks();
    mock.restoreAll();
    accounts = []; attempts = new Map(); bowlers = []; mail = []; nextId = 100;
    audit = [];
    mock.method(console, 'info', line => audit.push(line));
    for (const limiter of Object.values(limiters)) limiter.resetKey('127.0.0.1');
    mock.method(Account, 'findOne', filter => query(accounts.find(item => matches(item, filter))));
    mock.method(Account, 'findById', value => query(accounts.find(item => item._id === String(value))));
    mock.method(Account, 'exists', async filter => accounts.some(item => matches(item, filter)) ? { _id: id } : null);
    mock.method(Account, 'findOneAndUpdate', async (...args) => writeAccount(...args));
    mock.method(Account, 'updateOne', async (filter, changes) => ({ modifiedCount: writeAccount(filter, changes) ? 1 : 0 }));
    mock.method(AuthAttempt, 'findOneAndUpdate', async ({ key }, changes) => {
        const count = (attempts.get(key) || 0) + changes.$inc.count;
        attempts.set(key, count); return { count };
    });
    mock.method(AuthAttempt, 'deleteOne', async ({ key }) => { attempts.delete(key); });
    mock.method(Bowler, 'findOneAndUpdate', async (filter, changes) => {
        let bowler = bowlers.find(item => item.email === filter.email);
        if (!bowler) { bowler = { _id: bowlerId, playerName: '', email: filter.email }; bowlers.push(bowler); }
        Object.assign(bowler, changes.$set); return clone(bowler);
    });
    mock.method(nodemailer, 'createTransport', () => ({ sendMail: async message => { mail.push(message); return { messageId: 'fixture' }; } }));
});

function active(role = 'bowler') {
    const account = { _id: id, email: 'owner@example.com', username: 'tour.bowler', role, bowler: role === 'bowler' ? bowlerId : undefined, passwordHash: initialHash, verifiedAt: new Date(), authVersion: 0, disabled: false };
    accounts.push(account); return account;
}
async function client() {
    const user = {};
    await request('/api/csrf-token', user, undefined, 'GET');
    return user;
}
async function request(path, user, body, method = 'POST') {
    const response = await fetch(base + path, {
        method,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(user.cookie ? { Cookie: user.cookie } : {}), ...(user.csrfToken ? { 'X-CSRF-Token': user.csrfToken } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const cookie = response.headers.get('set-cookie');
    if (cookie) user.cookie = cookie.split(';')[0];
    const data = await response.json();
    if (data.csrfToken) user.csrfToken = data.csrfToken;
    return { response, data };
}
const login = (user, role = 'bowler', secret = password) => request('/api/auth/login', user, { username: 'TOUR.BOWLER', password: secret, role });
const tokenFromMail = () => mail.at(-1).text.match(/#token=([a-f0-9]{64})/)?.[1];

test('passwords use salted memory-hard hashes, constant-time comparison, and passphrase-friendly validation', async () => {
    const second = await hashPassword(password);
    assert.notEqual(initialHash, second);
    assert.match(second, /^scrypt\$131072\$8\$1\$/);
    assert.equal(await verifyPassword(password, second), true);
    assert.equal(await verifyPassword(replacement, second), false);
    assert.equal(await verifyPassword(password, 'invalid hash'), false);
    assert.equal(passwordError('short'), 'Use a password or passphrase between 15 and 128 characters.');
    assert.ok(passwordError('password123456789'));
    assert.ok(passwordError('passwordpassword'));
    assert.ok(passwordError('aaaaaaaaaaaaaaa'));
    assert.equal(passwordError('A long passphrase with spaces!'), null);
    assert.ok(passwordError('x'.repeat(129)));
    assert.equal(normalizeUsername(' Tour.Bowler '), 'tour.bowler');
    for (const value of [{ $ne: null }, 'bad username', 'a', 'x'.repeat(33)]) assert.equal(normalizeUsername(value), null);
    const serialized = new Account({ email: 'test@example.com', role: 'admin', passwordHash: initialHash, tokenHash: 'secret' }).toJSON();
    assert.equal(serialized.passwordHash, undefined); assert.equal(serialized.tokenHash, undefined);
});

test('bowler and admin login rotate sessions, preserve reservations, and enforce roles', async () => {
    const account = active();
    const user = await client();
    const originalCookie = user.cookie;
    const sid = decodeURIComponent(user.cookie.split('=')[1]).slice(2).split('.')[0];
    const stored = await new Promise(resolve => store.get(sid, (error, value) => resolve(value)));
    await new Promise(resolve => store.set(sid, { ...stored, reservationId: 'owned-reservation' }, resolve));
    assert.equal((await login(user, 'admin')).response.status, 401);
    assert.equal((await login(user, 'bowler', 'incorrect password')).response.status, 401);
    const result = await login(user);
    assert.equal(result.response.status, 200);
    assert.notEqual(user.cookie, originalCookie);
    assert.ok(result.data.csrfToken);
    assert.equal(JSON.stringify(result.data).includes('passwordHash'), false);
    assert.ok(audit.some(line => JSON.parse(line).event === 'auth.login_succeeded'));
    assert.equal(audit.join('').includes(password), false);
    assert.equal(audit.join('').includes('owner@example.com'), false);
    assert.equal((await request('/api/admin/session', user, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/bowlers/session', user, undefined, 'GET')).data.bowlerId, bowlerId);
    const newSid = decodeURIComponent(user.cookie.split('=')[1]).slice(2).split('.')[0];
    const current = await new Promise(resolve => store.get(newSid, (error, value) => resolve(value)));
    assert.equal(current.reservationId, 'owned-reservation');
    account.role = 'admin'; delete account.bowler;
    const admin = await client();
    assert.equal((await login(admin, 'admin')).response.status, 200);
    assert.equal((await request('/api/admin/session', admin, undefined, 'GET')).data.authenticated, true);
});

test('unknown, wrong-password, disabled, and unverified logins use the same generic failure', async () => {
    const user = await client();
    const unknown = await login(user);
    const account = active();
    const wrong = await login(user, 'bowler', replacement);
    account.disabled = true;
    const disabled = await login(user);
    account.disabled = false; delete account.verifiedAt;
    const pending = await login(user);
    for (const result of [unknown, wrong, disabled, pending]) {
        assert.equal(result.response.status, 401);
        assert.deepEqual(result.data, unknown.data);
    }
    assert.equal((await request('/api/auth/login', user, { username: { $ne: null }, password, role: 'admin' })).response.status, 400);
});

test('account-level login throttles persist across browser sessions', async () => {
    active();
    const user = await client();
    await login(user, 'bowler', replacement);
    const key = [...attempts.keys()][0];
    attempts.set(key, 10);
    const secondBrowser = await client();
    const limited = await login(secondBrowser);
    assert.equal(limited.response.status, 429);
    assert.equal(limited.response.headers.get('retry-after'), '900');
});

test('verified setup claims an existing profile without changing it and cannot grant admin rights', async () => {
    bowlers.push({ _id: bowlerId, email: 'owner@example.com', playerName: 'Original Player', phone: '0400000000' });
    const user = await client();
    const requested = await request('/api/auth/setup/request', user, { email: 'owner@example.com', role: 'admin', password });
    assert.equal(requested.response.status, 202);
    await drainAccountTasks();
    const token = tokenFromMail();
    assert.equal(accounts[0].role, 'bowler');
    assert.equal(accounts[0].passwordHash, undefined);
    assert.notEqual(accounts[0].tokenHash, token);
    assert.equal(accounts[0].tokenHash, hashToken(token));
    assert.ok(mail[0].text.includes('https://app.example.com/account/setup#token='));
    const completed = await request('/api/auth/setup/complete', user, { token, username: 'Tour.Bowler', password, role: 'admin' });
    assert.equal(completed.response.status, 200);
    assert.equal(completed.data.account.role, 'bowler');
    assert.equal(accounts[0].bowler, bowlerId);
    assert.equal(bowlers[0].playerName, 'Original Player');
    assert.equal(bowlers[0].phone, '0400000000');
    assert.equal((await request('/api/auth/session', user, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/auth/setup/complete', user, { token, username: 'other.name', password })).response.status, 400);
    assert.equal((await login(user, 'admin')).response.status, 401);
    assert.equal((await login(user)).response.status, 200);
});

test('admin invitations can set credentials but public requests cannot provision admins', async () => {
    const account = { _id: id, email: 'admin@example.com', role: 'admin', disabled: false, authVersion: 0 };
    accounts.push(account);
    await issueAccountLink(account, 'setup');
    const user = await client();
    const result = await request('/api/auth/setup/complete', user, { token: tokenFromMail(), username: 'tour.bowler', password });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.account.role, 'admin');
    assert.equal(bowlers.length, 0);
    assert.equal((await login(user, 'admin')).response.status, 200);
});

test('password recovery is non-enumerating, does not sign in, consumes its token, and revokes all sessions', async () => {
    const account = active();
    const user = await client(); const other = await client();
    await login(user); await login(other);
    const unknown = await request('/api/auth/recovery/request', await client(), { email: 'missing@example.com', role: 'bowler' });
    const known = await request('/api/auth/recovery/request', await client(), { email: account.email, role: 'bowler' });
    assert.equal(known.response.status, 202); assert.deepEqual(known.data, unknown.data);
    await drainAccountTasks();
    const token = tokenFromMail();
    assert.equal((await request('/api/auth/session', user, undefined, 'GET')).data.authenticated, true);
    const anonymous = await client();
    const changed = await request('/api/auth/reset/complete', anonymous, { token, password: replacement });
    assert.equal(changed.response.status, 200);
    assert.equal(changed.data.account.username, 'tour.bowler');
    assert.equal((await request('/api/auth/session', anonymous, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/auth/session', user, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/auth/session', other, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/auth/reset/complete', anonymous, { token, password })).response.status, 400);
    assert.equal((await login(anonymous)).response.status, 401);
    assert.equal((await login(anonymous, 'bowler', replacement)).response.status, 200);
});

test('reset token replay, expiry and concurrent consumption cannot replace credentials twice', async () => {
    const account = active();
    await issueAccountLink(account, 'reset');
    const expired = tokenFromMail();
    account.tokenExpires = new Date(Date.now() - 1);
    const user = await client();
    assert.equal((await request('/api/auth/reset/complete', user, { token: expired, password: replacement })).response.status, 400);
    await issueAccountLink(account, 'reset');
    const token = tokenFromMail();
    assert.equal((await request('/api/auth/reset/complete', user, { token: expired, password: replacement })).response.status, 400);
    const results = await Promise.all([1, 2].map(() => request('/api/auth/reset/complete', user, { token, password: replacement })));
    assert.deepEqual(results.map(item => item.response.status).sort(), [200, 400]);
    assert.equal(account.authVersion, 1);
});

test('password changes require the current password and revoke sessions and outstanding reset links', async () => {
    const account = active();
    const user = await client(); const other = await client();
    await login(user); await login(other);
    await issueAccountLink(account, 'reset');
    assert.equal((await request('/api/auth/password', user, { currentPassword: 'wrong', password: replacement })).response.status, 401);
    assert.equal((await request('/api/auth/password', user, { currentPassword: password, password: replacement })).response.status, 200);
    assert.equal(account.tokenHash, undefined);
    assert.equal((await request('/api/auth/session', other, undefined, 'GET')).data.authenticated, false);
    assert.equal((await request('/api/auth/session', user, undefined, 'GET')).data.authenticated, false);
});

test('disabled accounts, expired sessions, and legacy OTP sessions lose all privileged access', async () => {
    const account = active('admin');
    const user = await client(); await login(user, 'admin');
    account.disabled = true;
    assert.equal((await request('/api/admin/session', user, undefined, 'GET')).data.authenticated, false);
    account.disabled = false;
    await login(user, 'admin');
    let sid = decodeURIComponent(user.cookie.split('=')[1]).slice(2).split('.')[0];
    const stored = await new Promise(resolve => store.get(sid, (error, value) => resolve(value)));
    await new Promise(resolve => store.set(sid, { ...stored, lastSeen: Date.now() - 31 * 60 * 1000 }, resolve));
    assert.equal((await request('/api/admin/session', user, undefined, 'GET')).data.authenticated, false);
    await login(user, 'admin');
    sid = decodeURIComponent(user.cookie.split('=')[1]).slice(2).split('.')[0];
    const activeSession = await new Promise(resolve => store.get(sid, (error, value) => resolve(value)));
    await new Promise(resolve => store.set(sid, { ...activeSession, authenticatedAt: Date.now() - 9 * 60 * 60 * 1000 }, resolve));
    assert.equal((await request('/api/admin/session', user, undefined, 'GET')).data.authenticated, false);
    const old = await client();
    sid = decodeURIComponent(old.cookie.split('=')[1]).slice(2).split('.')[0];
    const anonymous = await new Promise(resolve => store.get(sid, (error, value) => resolve(value)));
    await new Promise(resolve => store.set(sid, { ...anonymous, isAdmin: true, bowlerId }, resolve));
    assert.equal((await request('/api/registrations', old, undefined, 'GET')).response.status, 403);
    assert.equal((await request('/api/bowlers/session', old, undefined, 'GET')).data.authenticated, false);
    await request('/api/csrf-token', old, undefined, 'GET');
    for (const path of ['/api/bowlers/request-otp', '/api/bowlers/verify-otp', '/api/admin/request-otp', '/api/admin/email-options']) {
        assert.equal((await request(path, old)).response.status, 404);
    }
});

test('duplicate usernames leave setup usable, weak passwords and expired setup links are rejected', async () => {
    active('admin');
    const pending = { _id: '507f1f77bcf86cd799439088', email: 'new@example.com', role: 'bowler', disabled: false, authVersion: 0 };
    accounts.push(pending);
    await issueAccountLink(pending, 'setup');
    const token = tokenFromMail();
    const user = await client();
    assert.equal((await request('/api/auth/setup/complete', user, { token, username: 'tour.bowler', password })).response.status, 409);
    assert.equal(pending.verifiedAt, undefined);
    assert.equal(pending.tokenHash, hashToken(token));
    assert.equal((await request('/api/auth/setup/complete', user, { token, username: 'fresh.bowler', password: 'short' })).response.status, 400);
    pending.tokenExpires = new Date(Date.now() - 1);
    assert.equal((await request('/api/auth/setup/complete', user, { token, username: 'fresh.bowler', password })).response.status, 400);
    await issueAccountLink(pending, 'setup');
    assert.equal((await request('/api/auth/setup/complete', user, { token: tokenFromMail(), username: 'fresh.bowler', password })).response.status, 200);
});

test('recovery email failures stay generic and revoke the failed delivery token', async () => {
    const account = active();
    mock.method(console, 'error', () => {});
    mock.method(nodemailer, 'createTransport', () => ({ sendMail: async () => { throw new Error('fixture provider failure'); } }));
    const user = await client();
    const response = await request('/api/auth/recovery/request', user, { email: account.email, role: 'bowler' });
    assert.equal(response.response.status, 202);
    assert.equal(response.data.success, true);
    await drainAccountTasks();
    assert.equal(account.tokenHash, undefined);
    assert.equal(account.passwordHash, initialHash);
});

test('email throttles do not disclose account existence or invalidate credentials', async () => {
    const account = active();
    const user = await client();
    for (let attempt = 0; attempt < 4; attempt++) {
        assert.equal((await request('/api/auth/recovery/request', user, { email: account.email, role: 'bowler' })).response.status, 202);
        await drainAccountTasks();
    }
    assert.equal(mail.length, 3);
    assert.equal(account.passwordHash, initialHash);
});

test('a reset that wins while a password login is verifying prevents session creation', async () => {
    const account = active();
    const user = await client();
    mock.method(Account, 'findOneAndUpdate', async (filter, changes, options) => {
        if (changes.$set?.lastLogin) { account.authVersion++; return null; }
        return writeAccount(filter, changes, options);
    });
    assert.equal((await login(user)).response.status, 401);
    assert.equal((await request('/api/auth/session', user, undefined, 'GET')).data.authenticated, false);
});
