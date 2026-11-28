// Structured security events deliberately omit usernames, email, passwords,
// cookies, session IDs, and token-bearing URLs.
export function auditAuth(event, req, account) {
    console.info(JSON.stringify({
        event: `auth.${event}`,
        at: new Date().toISOString(),
        ip: req.ip,
        ...(account ? { accountId: account._id.toString(), role: account.role } : {}),
    }));
}
