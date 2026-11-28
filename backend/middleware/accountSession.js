import Account from '../models/Account.js';
import { regenerateSession } from '../utils/session.js';
import { auditAuth } from '../utils/authAudit.js';

export async function validateAccountSession(req, res, next) {
    try {
        const session = req.session;
        if (!session.accountId) {
            // Old OTP sessions cannot retain privileges after the migration.
            if (session.isAdmin || session.bowlerId) await regenerateSession(req);
            return next();
        }
        const account = await Account.findById(session.accountId);
        const now = Date.now();
        const absolute = account?.role === 'admin' ? 8 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
        const idle = account?.role === 'admin' ? 30 * 60 * 1000 : 2 * 60 * 60 * 1000;
        if (!account || account.disabled || !account.verifiedAt || account.authVersion !== session.authVersion ||
            !session.authenticatedAt || !session.lastSeen || now - session.authenticatedAt > absolute || now - session.lastSeen > idle) {
            auditAuth('session_revoked', req, account);
            await regenerateSession(req);
            return next();
        }
        session.isAdmin = account.role === 'admin';
        session.adminEmail = session.isAdmin ? account.email : undefined;
        session.bowlerId = account.role === 'bowler' ? account.bowler?.toString() : undefined;
        session.bowlerEmail = session.bowlerId ? account.email : undefined;
        session.lastSeen = now;
        req.account = account;
        next();
    } catch (error) { next(error); }
}
