// Express middleware: check bowler authentication
export function requireBowlerAuth(req, res, next) {
    if (req.account?.role === 'bowler' && req.session?.bowlerId && req.session.bowlerId === req.account.bowler?.toString()) {
        return next();
    }
    return res.status(403).send({ error: 'Authentication required' });
}

// Express middleware: check admin session for JSON API routes
export function requireAdminApi(req, res, next) {
    if (req.account?.role === 'admin' && req.session?.isAdmin) {
        return next();
    }
    return res.status(403).send({ error: 'Admin authentication required' });
}
