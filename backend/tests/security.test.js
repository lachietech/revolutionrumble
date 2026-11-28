import { test, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import session from 'express-session';
import nodemailer from 'nodemailer';
import { createApp } from '../app.js';
import Bowler from '../models/Bowler.js';
import Account from '../models/Account.js';
import Tournament from '../models/Tournament.js';
import Registration from '../models/Registration.js';
import TournamentResult from '../models/TournamentResult.js';
import EmailTemplate from '../models/EmailTemplate.js';
import SpotReservation from '../models/SpotReservation.js';
import * as limiters from '../middleware/ratelimiters.js';
import { sanitizeEmail, validateInteger, validateObjectIdArray } from '../middleware/validation.js';
import { sendRegistrationConfirmation } from '../utils/emailService.js';

const store = new session.MemoryStore();
let server, base;
const id = '507f1f77bcf86cd799439011';
const tournamentId = '507f1f77bcf86cd799439012';
const accounts = new Map();
before(async () => {
    process.env.RESEND_API_KEY = 're_test_fixture_only';
    server = createApp({ store, sessionSecret: 'test-only-secret-with-at-least-32-characters' }).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    mock.restoreAll();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
});
beforeEach(() => {
    mock.restoreAll();
    accounts.clear();
    mock.method(Account, 'findById', async accountId => accounts.get(String(accountId)) || null);
    for (const limiter of Object.values(limiters)) limiter.resetKey('127.0.0.1');
});

async function client(auth = {}) {
    if (auth.isAdmin || auth.bowlerId) {
        const accountId = auth.isAdmin ? '507f1f77bcf86cd799439080' : '507f1f77bcf86cd799439081';
        accounts.set(accountId, { _id: accountId, role: auth.isAdmin ? 'admin' : 'bowler', email: auth.bowlerEmail || 'fixture@example.com', bowler: auth.bowlerId, verifiedAt: new Date(), authVersion: 0, disabled: false });
        auth = { ...auth, accountId, authVersion: 0, authenticatedAt: Date.now(), lastSeen: Date.now() };
    }
    const response = await fetch(`${base}/api/csrf-token`);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const { csrfToken } = await response.json();
    const sid = decodeURIComponent(cookie.split('=')[1]).slice(2).split('.')[0];
    const stored = await new Promise((resolve, reject) => store.get(sid, (err, value) => err ? reject(err) : resolve(value)));
    await new Promise((resolve, reject) => store.set(sid, { ...stored, ...auth }, err => err ? reject(err) : resolve()));
    return { cookie, csrfToken, sid };
}
function request(url, user, body, method = 'POST') {
    return fetch(base + url, {
        method, redirect: 'manual',
        headers: { 'Content-Type': 'application/json', Cookie: user.cookie, 'X-CSRF-Token': user.csrfToken },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
}

test('private APIs deny anonymous access', async () => {
    const user = await client();
    for (const url of ['/api/registrations', '/api/email-templates']) {
        const response = await request(url, user, undefined, 'GET');
        assert.equal(response.status, 403, url);
        assert.match(response.headers.get('content-type'), /json/);
        assert.equal(response.headers.get('cache-control'), 'no-store');
    }

});

test('all login endpoints reject requests without a CSRF token', async () => {
    for (const url of ['/api/auth/login', '/api/auth/setup/request', '/api/auth/recovery/request', '/api/auth/setup/complete', '/api/auth/reset/complete', '/api/auth/password']) {
        const response = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        assert.equal(response.status, 403, url);
    }
});

test('email profile lookup denies anonymous and bowler sessions before querying the database', async () => {
    mock.method(Bowler, 'findOne', () => { throw new Error('Lookup must not reach the database'); });
    for (const user of [await client(), await client({ bowlerId: id })]) {
        const response = await request('/api/bowlers/lookup?email=owner%40example.com', user, undefined, 'GET');
        assert.equal(response.status, 403);
        assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    }
});

test('API health is excluded from indexing and is not cacheable', async () => {
    const response = await fetch(base + '/health');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('malformed JSON and oversized requests return client errors', async () => {
    for (const [body, status] of [['{', 400], [JSON.stringify({ text: 'x'.repeat(1024 * 1024) }), 413]]) {
        const response = await fetch(base + '/api/registrations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
        assert.equal(response.status, status);
    }
});

test('strict validation rejects operator objects, malformed email and truncated numbers', () => {
    for (const email of [{ $ne: null }, 'a@b@c.com', 'a\r@b.com', 'a<b>@example.com']) assert.equal(sanitizeEmail(email), null);
    assert.equal(sanitizeEmail(' Person@Example.com '), 'person@example.com');
    assert.equal(sanitizeEmail('a$b@example.com'), 'a$b@example.com');
    for (const value of ['23junk', '2.4', [], {}, true, null, '']) assert.equal(validateInteger(value), null);
    assert.equal(validateInteger('0'), 0);
    assert.deepEqual(validateObjectIdArray([id, id.toUpperCase()]), [id]);
});

test('entries and squad holds require a signed-in bowler account, including for admin users', async () => {
    mock.method(Registration.prototype, 'save', async () => { throw new Error('Must not write'); });
    mock.method(SpotReservation.prototype, 'save', async () => { throw new Error('Must not reserve'); });
    for (const user of [await client(), await client({ isAdmin: true })]) {
        for (const [url, method] of [['/api/registrations', 'POST'], ['/api/reservations', 'POST'], ['/api/reservations/guess', 'GET'], ['/api/reservations/guess', 'DELETE']]) {
            const response = await request(url, user, method === 'GET' ? undefined : {}, method);
            assert.equal(response.status, 403, url);
            assert.deepEqual(await response.json(), { error: 'Authentication required' });
        }
    }
});

test('a bowler cannot register another email and their entry is tied to their verified account', async () => {
    const bowler = new Bowler({ _id: id, email: 'owner@example.com', playerName: 'Original Name', phone: '0400000000' });
    mock.method(Bowler, 'findById', async value => {
        assert.equal(value, id);
        return bowler;
    });
    mock.method(Bowler.prototype, 'save', async function () { return this; });
    mock.method(Tournament, 'findById', async () => ({ _id: tournamentId, status: 'upcoming', squads: [], name: 'Test', startDate: new Date() }));
    mock.method(Registration, 'findOne', async () => null);
    let saved;
    mock.method(Registration.prototype, 'save', async function () { saved = this; return this; });
    mock.method(Registration, 'findById', () => ({ populate: () => ({ populate: async () => ({ _id: id }) }) }));
    mock.method(EmailTemplate, 'findOne', async () => ({ subject: 'Test', htmlBody: '{{bowlerName}}', textBody: '{{bowlerName}}' }));
    mock.method(nodemailer, 'createTransport', () => ({ sendMail: async () => ({ messageId: 'test' }) }));
    const user = await client({ bowlerId: id, bowlerEmail: bowler.email });
    const details = { tournamentId, playerName: 'Updated Name', phone: '0411111111', gender: 'female', assignedSquads: [] };
    const denied = await request('/api/registrations', user, { ...details, email: 'someoneelse@example.com' });
    assert.equal(denied.status, 403);
    assert.equal(saved, undefined);
    assert.equal(bowler.playerName, 'Original Name');
    const response = await request('/api/registrations', user, details);
    assert.equal(response.status, 201);
    assert.equal(saved.email, 'owner@example.com');
    assert.equal(saved.bowler.toString(), id);
    assert.equal(bowler.playerName, 'Updated Name');
    assert.equal(bowler.phone, '0411111111');
});

test('default confirmation email renders fees and escapes user HTML', async () => {
    let sent;
    mock.method(EmailTemplate, 'findOne', async () => null);
    mock.method(EmailTemplate, 'create', async data => data);
    mock.method(nodemailer, 'createTransport', () => ({ sendMail: async data => { sent = data; return { messageId: 'test' }; } }));
    const result = await sendRegistrationConfirmation({ to: 'test@example.com', bowler: { name: '<img src=x onerror=alert(1)>' }, tournament: { name: 'Test', entryFee: 25, startDate: new Date() }, squads: [], registrationId: id });
    assert.equal(result.success, true);
    assert.match(sent.html, /\$25/);
    assert.ok(!sent.html.includes('<img'));
    assert.ok(sent.html.includes('&lt;img'));
});

test('force-sync leaves other bowlers results in the same tournament untouched', async () => {
    const owner = { _id: id, email: 'owner@example.com', playerName: 'Owner' };
    const otherId = '507f1f77bcf86cd799439099';
    const records = [{ registration: id, tournament: tournamentId, bowler: null }, { registration: otherId, tournament: tournamentId, bowler: otherId }];
    function query(value) {
        return { then: resolve => Promise.resolve(value).then(resolve), select() { return this; }, lean() { return this; }, populate() { return this; } };
    }
    mock.method(Bowler, 'findOne', async () => owner);
    mock.method(Bowler, 'findById', async () => owner);
    mock.method(Bowler, 'findByIdAndUpdate', async () => owner);
    mock.method(Registration, 'updateMany', async () => ({ modifiedCount: 1 }));
    mock.method(Registration, 'find', () => query([{ _id: id, tournament: tournamentId, stageScores: [] }]));
    mock.method(TournamentResult, 'find', () => query([]));
    mock.method(TournamentResult, 'updateMany', async (filter, update) => {
        assert.ok(filter.registration?.$in, 'Result relinking must require a matching registration');
        for (const record of records) if (filter.registration.$in.includes(record.registration)) record.bowler = update.$set.bowler;
        return { modifiedCount: 1 };
    });
    const response = await request('/api/bowlers/force-sync', await client({ isAdmin: true }), { email: owner.email });
    assert.equal(response.status, 200);
    assert.equal(records[0].bowler, id);
    assert.equal(records[1].bowler, otherId);
});

test('reservation access requires the owning browser session', async () => {
    const user = await client({ bowlerId: id, reservationId: 'owned-reservation' });
    for (const method of ['GET', 'DELETE']) assert.equal((await request('/api/reservations/not-your-session', user, undefined, method)).status, 403);
});

test('admin sign-out uses CSRF-protected POST and destroys authentication', async () => {
    const user = await client({ isAdmin: true });
    assert.equal((await request('/admin/logout', user, undefined, 'GET')).status, 404);
    assert.equal((await request('/api/auth/logout', user, {})).status, 200);
    assert.equal((await request('/api/registrations', user, undefined, 'GET')).status, 403);
});

test('score writes preserve zeroes, allow clearing, and reject misaligned bonus arrays', async () => {
    const user = await client({ isAdmin: true });
    const registration = { stageScores: [], save: async () => {}, populate: async () => {} };
    mock.method(Registration, 'findById', async () => registration);
    let response = await request(`/api/registrations/${id}`, user, { stageScores: { stageIndex: 0, scores: [0, 200, 210], bonusPins: [0, 30, 0], handicap: 0 } }, 'PUT');
    assert.equal(response.status, 200);
    assert.deepEqual(registration.stageScores[0].scores, [0, 200, 210]);
    response = await request(`/api/registrations/${id}`, user, { stageScores: { stageIndex: 0, scores: [200], bonusPins: [30, 0] } }, 'PUT');
    assert.equal(response.status, 400);
    response = await request(`/api/registrations/${id}`, user, { stageScores: { stageIndex: 0, scores: [], bonusPins: [] } }, 'PUT');
    assert.equal(response.status, 200);
    assert.deepEqual(registration.stageScores[0].scores, []);
});

test('reservations reject full squads before creating a hold', async () => {
    const user = await client({ bowlerId: id });
    const squadId = '507f1f77bcf86cd799439013';
    const tournament = new Tournament({ _id: tournamentId, name: 'Fixture', location: 'Test', startDate: '2099-01-01', squads: [{ _id: squadId, name: 'A', date: '2099-01-01', time: '09:00', capacity: 2, isQualifying: true }] });
    mock.method(Tournament, 'findById', async () => tournament);
    mock.method(Registration, 'countDocuments', async () => 1);
    mock.method(SpotReservation, 'countDocuments', async () => 1);
    const response = await request('/api/reservations', user, { tournamentId, squads: [squadId] });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /full/);
});
