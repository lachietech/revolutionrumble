import { Resend } from 'resend';
import { createTransporter } from './emailService.js';
import { escapeHtml } from './html.js';

let resend;
export function frontendUrl() {
    const raw = process.env.FRONTEND_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');
    const url = new URL(raw);
    if (url.origin !== raw || !['http:', 'https:'].includes(url.protocol) || (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')) {
        throw new Error('FRONTEND_URL must be the canonical frontend origin (HTTPS in production), without a trailing slash');
    }
    return url.origin;
}

export async function sendAccountEmail({ to, subject, text, actionUrl }) {
    const from = process.env.AUTH_FROM_EMAIL || process.env.FROM_EMAIL;
    if (!from) throw new Error('AUTH_FROM_EMAIL or FROM_EMAIL is required for account email');
    let html = escapeHtml(text);
    if (actionUrl) html = html.replace(escapeHtml(actionUrl), `<a href="${escapeHtml(actionUrl)}">Open the secure account page</a>`);
    const message = { from, to, subject, text, html: `<div style="font-family:Arial,sans-serif;line-height:1.7;white-space:pre-wrap">${html}</div>` };
    if (process.env.RESEND_API_KEY) {
        resend ||= new Resend(process.env.RESEND_API_KEY);
        const delivery = await resend.emails.send(message);
        if (delivery.error) throw new Error('Account email delivery failed');
    } else {
        await createTransporter().sendMail(message);
    }
}

// Respond before delivery so provider latency cannot disclose registered emails.
// Issued tokens are persisted; an interrupted delivery can be requested again.
const tasks = new Set();
export function queueAccountTask(task) {
    const pending = Promise.resolve().then(task).catch(() => console.error('Account email task failed. Check mail and database configuration.'));
    tasks.add(pending);
    pending.finally(() => tasks.delete(pending));
}
export async function drainAccountTasks() {
    await Promise.allSettled([...tasks]);
}
