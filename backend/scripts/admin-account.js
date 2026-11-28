import { config } from 'dotenv';
import mongoose from 'mongoose';
import Account from '../models/Account.js';
import { sanitizeEmail } from '../middleware/validation.js';
import { issueAccountLink } from '../utils/accountLinks.js';
import { frontendUrl } from '../utils/accountEmails.js';

config({ path: new URL('../.env', import.meta.url), quiet: true });
const args = process.argv.slice(2);
const action = args[0];
const email = sanitizeEmail(args[1]);
if (!['invite', 'disable'].includes(action) || !email || args.length !== 2) {
    console.error('Usage: npm run admin -- invite|disable admin@example.com');
    process.exit(1);
}
try {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
    frontendUrl();
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    await Account.init();
    if (action === 'invite') {
        const account = await Account.findOneAndUpdate({ email, role: 'admin' }, { $setOnInsert: { email, role: 'admin' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
        if (account.disabled) throw new Error('This admin is disabled. Provision a different account or review the disabled record securely.');
        if (account.verifiedAt) throw new Error('This admin is already active. Use password recovery from the admin login page.');
        await issueAccountLink(account, 'setup');
        console.log('Admin setup email sent. The recipient chooses their own username and password.');
    } else {
        const account = await Account.findOneAndUpdate({ email, role: 'admin' }, { $set: { disabled: true }, $inc: { authVersion: 1 }, $unset: { tokenHash: '', tokenExpires: '', tokenPurpose: '' } }, { new: true });
        if (!account) throw new Error('No matching admin account exists.');
        console.log('Admin disabled. Existing sessions and recovery links are revoked.');
    }
} catch (error) {
    // Never print provider errors or token-bearing email content.
    console.error(['MONGO_URI is required', 'This admin is already active. Use password recovery from the admin login page.', 'No matching admin account exists.', 'This admin is disabled. Provision a different account or review the disabled record securely.'].includes(error.message) ? error.message : 'Admin operation failed. Check database, frontend URL, and email configuration.');
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
