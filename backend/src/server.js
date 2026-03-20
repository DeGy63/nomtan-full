// src/server.js — Express entry point
import 'dotenv/config';
import express       from 'express';
import helmet        from 'helmet';
import cors          from 'cors';
import rateLimit     from 'express-rate-limit';
import booksRouter   from './routes/books.js';
import ordersRouter  from './routes/orders.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Security headers ─────────────────────────────────────────────
app.use(helmet());

// ── CORS ─────────────────────────────────────────────────────────
const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    // Dev орчинд бүгдийг зөвшөөр
    if (process.env.NODE_ENV !== 'production') return cb(null, true);
    // Production: whitelist шалга
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: ${origin} зөвшөөрөгдөөгүй`));
  },
  methods: ['GET', 'POST'],
}));

// ── Body parser ──────────────────────────────────────────────────
app.use(express.json({ limit: '64kb' }));

// ── Rate limiting ────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max:      60,        // 60 requests per IP
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Хэт олон хүсэлт. 1 минутын дараа дахин оролдоно уу.' },
});
app.use('/api', limiter);

// ── Routes ───────────────────────────────────────────────────────
app.use('/api/books',  booksRouter);
app.use('/api/orders', ordersRouter);

// ── Health check ─────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── 404 ──────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Олдсонгүй' }));

// ── Global error handler ──────────────────────────────────────────
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (process.env.NODE_ENV !== 'production') console.error(err);
  res.status(status).json({ error: err.message || 'Серверийн алдаа' });
});

// ── Start ────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  НомТан API  →  http://localhost:${PORT}`);
  console.log(`   Supabase    →  ${process.env.SUPABASE_URL}`);
});
