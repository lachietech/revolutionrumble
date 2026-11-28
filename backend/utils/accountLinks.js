import { randomBytes } from 'node:crypto';
import Account from '../models/Account.js';
import { hashToken } from './passwords.js';
import { frontendUrl, sendAccountEmail } from './accountEmails.js';

export async function issueAccountLink(account, purpose) {
    const origin = frontendUrl(); // Always use trusted configuration, never Host/Origin headers.
    const token = randomBytes(32).toString('hex');
    const updated = await Account.findOneAndUpdate({
        _id: account._id,
        authVersion: account.authVersion,
        disabled: false,
        verifiedAt: purpose === 'setup' ? { $exists: false } : { $exists: true },
    }, { $set: {
        tokenHash: hashToken(token),
        tokenExpires: new Date(Date.now() + 30 * 60 * 1000),
        tokenPurpose: purpose,
    } }, { new: true });
    if (!updated) return;
    // Fragments do not travel in HTTP requests, access logs, or Referer headers.
    const link = `${origin}/account/${purpose}#token=${token}`;
    const isSetup = purpose === 'setup';
    try {
        await sendAccountEmail({
            to: account.email,
            subject: isSetup ? 'Set up your Revolution Rumble account' : 'Reset your Revolution Rumble password',
            actionUrl: link,
            text: `Revolution Rumble ${account.role === 'admin' ? 'administrator' : 'Bowler Hub'}\n\n${isSetup ? 'Choose your username and password to finish setting up your account.' : `A password reset was requested. Your username is ${account.username}.`}\n\nOpen this link in your browser:\n${link}\n\nThis link expires in 30 minutes and can be used once. Only the latest requested link works. It does not sign you in.\n\nIf you did not request this, ignore this email. Never share this link.`,
        });
    } catch (error) {
        // Do not leave a token active after delivery explicitly fails.
        await Account.updateOne({ _id: account._id, tokenHash: hashToken(token) }, { $unset: { tokenHash: '', tokenExpires: '', tokenPurpose: '' } });
        throw error;
    }
}
