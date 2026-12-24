import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import quizRoutes from './routes/quizzes.js';
import attemptRoutes from './routes/attempts.js';
import adminRoutes from './routes/admin.js';

// Stop early if the secret is missing, because login would not be safe without it
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing. Please set it in the environment variables');
}

const app = express();

// Vercel sits in front of the server, so this is needed to see the real user IP
// (the rate limits use it)
app.set('trust proxy', 1);

// Note the time when a request comes in, before any slow work.
// The quiz timer uses it, so a slow database can never make a student late.
app.use((req, res, next) => {
  req.receivedAt = Date.now();
  next();
});

// Common middleware: security headers, JSON body and cookies
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

// All API routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/admin', adminRoutes);

// Any API path that does not match the routes above
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler: errors with a 4xx status are safe to show, others are only logged
app.use((err, req, res, next) => {
  // Postgres gives these codes when an id in the URL is not a valid number
  if (['22P02', '22003'].includes(err.code)) {
    return res.status(404).json({ error: 'Not found' });
  }

  const status = err.name === 'MulterError' ? 400 : err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong on the server' : err.message,
  });
});

export default app;
