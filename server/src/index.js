import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import quizRoutes from './routes/quizzes.js';
import attemptRoutes from './routes/attempts.js';

// Stop early if the secret is missing, because login would not be safe without it
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Please set it in server/.env');
  process.exit(1);
}

const app = express();

// Common middleware: security headers, JSON body and cookies
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

// All API routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/attempts', attemptRoutes);

// Any API path that does not match the routes above
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler: errors with a 4xx status are safe to show, others are only logged
app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'MulterError' ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status === 500 ? 'Something went wrong on the server' : err.message,
  });
});

const port = process.env.PORT || 5000;
app.listen(port, (err) => {
  // For example, when the port is already used by another app
  if (err) {
    console.error('Server could not start:', err.message);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${port}`);
});
