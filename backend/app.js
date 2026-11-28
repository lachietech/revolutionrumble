import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import csurf from 'csurf';
import mainroutes from './routes/mainroutes.js';
import tournamentRoutes from './routes/tournamentRoutes.js';
import registrationRoutes from './routes/registrationRoutes.js';
import bowlerRoutes from './routes/bowlerRoutes.js';
import emailTemplateRoutes from './routes/emailTemplateRoutes.js';
import { cors } from './middleware/cors.js';
import authRoutes from './routes/authRoutes.js';
import { validateAccountSession } from './middleware/accountSession.js';

export function createApp({ store, sessionSecret, isProduction = false, trustProxy = 0, healthCheck = () => true, frontendOrigins = [], sessionSameSite = isProduction ? 'none' : 'lax' }) {
    if (!['none', 'lax', 'strict'].includes(sessionSameSite) || (sessionSameSite === 'none' && !isProduction)) throw new Error('Invalid session SameSite configuration');
    const app = express();
    app.disable('x-powered-by');
    app.set('trust proxy', trustProxy);
    app.locals.sessionCookieOptions = {
        secure: isProduction,
        httpOnly: true,
        sameSite: sessionSameSite,
        path: '/',
    };
    app.use(cors(frontendOrigins));
    // This service exposes API data, never search landing pages.
    app.use((req, res, next) => {
        res.set('X-Robots-Tag', 'noindex, nofollow');
        next();
    });
    app.get('/health', (req, res) => {
        res.set('Cache-Control', 'no-store');
        const ready = healthCheck();
        res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
    });

    // Core middleware
    app.use((req, res, next) => {
        res.set({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Content-Security-Policy': "object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
        });
        if (isProduction) res.set('Strict-Transport-Security', 'max-age=31536000');
        if (req.path.startsWith('/api/') || req.path.startsWith('/admin')) res.set('Cache-Control', 'no-store');
        next();
    });
    app.use(compression());
    app.use('/api/auth', express.json({ limit: '16kb' }));
    app.use(express.json({ limit: '1mb' }));
    app.use(express.urlencoded({ extended: true, limit: '1mb' }));
    app.use(cookieParser());
    app.use(session({
        secret: sessionSecret,
        saveUninitialized: false,
        resave: false,
        store,
        cookie: {
            ...app.locals.sessionCookieOptions,
            maxAge: 24 * 60 * 60 * 1000 // 24 hours
        }
    }));
    app.use(validateAccountSession);

    const csrfProtection = csurf({
        value: (req) => req.headers['x-csrf-token'] || req.body?._csrf
    });
    app.use(csrfProtection);

    app.use(mainroutes);
    app.use('/api/auth', authRoutes);
    // Logout aliases retained for older clients; OTP endpoints are gone.
    app.post(['/api/admin/logout', '/admin/logout', '/api/bowlers/logout'], (req, res, next) => {
        req.url = '/logout';
        return authRoutes(req, res, next);
    });
    app.use('/api', tournamentRoutes);
    app.use('/api', registrationRoutes);
    app.use('/api', bowlerRoutes);
    app.use('/api', emailTemplateRoutes);

    app.use('/api', (req, res) => res.status(404).send({ error: 'API endpoint not found' }));
    app.use((req, res) => res.status(404).json({ error: 'Endpoint not found' }));

    app.use((err, req, res, next) => {
        if (err && err.code === 'EBADCSRFTOKEN') {
            return res.status(403).send({ error: 'Invalid CSRF token' });
        }
        if (err?.type === 'entity.too.large') return res.status(413).send({ error: 'Request body too large' });
        if (err?.type === 'entity.parse.failed') return res.status(400).send({ error: 'Invalid JSON body' });
        if (err?.status === 503) {
            res.set('Retry-After', '5');
            return res.status(503).json({ error: 'Sign-in is busy. Please try again shortly.' });
        }
        if (req.originalUrl.startsWith('/api/auth/')) console.error('Authentication request failed. Check database and server configuration.');
        else console.error(err);
        return res.status(500).send({ error: 'Internal server error' });
    });

    return app;
}
