// Starts the server on your own computer. On Vercel, api/index.js is used instead.
import app from './app.js';

const port = process.env.PORT || 5000;
app.listen(port, (err) => {
  // For example, when the port is already used by another app
  if (err) {
    console.error('Server could not start:', err.message);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${port}`);
});
