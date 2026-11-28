import { config } from 'dotenv';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import MongoStore from 'connect-mongo';
import { createApp } from './app.js';
import Account from './models/Account.js';
import AuthAttempt from './models/AuthAttempt.js';
import Bowler from './models/Bowler.js';
import { frontendUrl, drainAccountTasks } from './utils/accountEmails.js';
// Backend secrets are read only by the API process, regardless of its working directory.
config({ path: new URL('.env', import.meta.url), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';
const rawSessionSecret = process.env.SECRET_KEY || '';
if (isProduction && rawSessionSecret.length < 32) {
    throw new Error('SECRET_KEY must be at least 32 characters in production');
}
if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
if (isProduction && !process.env.FRONTEND_ORIGINS) throw new Error('FRONTEND_ORIGINS is required in production');
const canonicalFrontend = frontendUrl();
const frontendOrigins = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(value => value.trim()).filter(Boolean);
if (isProduction && !frontendOrigins.includes(canonicalFrontend)) throw new Error('FRONTEND_URL must be included in FRONTEND_ORIGINS');
if (isProduction && !(process.env.AUTH_FROM_EMAIL || process.env.FROM_EMAIL)) throw new Error('An account email sender is required');
if (isProduction && !(process.env.RESEND_API_KEY || process.env.EMAIL_HOST)) throw new Error('Configure Resend or SMTP for account setup and recovery');
const trustProxy = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isSafeInteger(trustProxy) || trustProxy < 0) throw new Error('Invalid TRUST_PROXY_HOPS');
const port = Number(process.env.PORT || 5000);

try {
    await mongoose.connect(process.env.MONGO_URI, {
        maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 10,
        serverSelectionTimeoutMS: 10000
    });
    await Promise.all([Account.init(), AuthAttempt.init(), Bowler.init()]);
    const store = MongoStore.create({
        client: mongoose.connection.getClient(),
        collectionName: 'sessions',
        ttl: 24 * 60 * 60,
        autoRemove: 'native'
    });
    const app = createApp({
        store,
        sessionSecret: rawSessionSecret.length >= 32 ? rawSessionSecret : crypto.randomBytes(32).toString('hex'),
        isProduction,
        trustProxy,
        healthCheck: () => mongoose.connection.readyState === 1,
        frontendOrigins,
        sessionSameSite: process.env.SESSION_SAME_SITE || (isProduction ? 'none' : 'lax')
    });
    const server = app.listen(port, '0.0.0.0', () => console.log(`Server started on port ${port}`))
        .on('error', async () => {
            console.error('Unable to listen on configured port');
            await mongoose.disconnect();
            process.exit(1);
        });
    let stopping = false;
    async function shutdown() {
        if (stopping) return;
        stopping = true;
        const deadline = setTimeout(() => process.exit(1), 15000);
        deadline.unref();
        await new Promise(resolve => server.close(resolve));
        await drainAccountTasks();
        await mongoose.disconnect();
        clearTimeout(deadline);
    }
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
} catch {
    console.error('Unable to start server: check database and server configuration');
    await mongoose.disconnect();
    process.exit(1);
}
