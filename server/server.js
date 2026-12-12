// Labelled server for local use (npm start / npm run demo) and the Windows app.
// On Netlify the same app runs in netlify/functions/api.js instead.
if (process.argv.includes('--demo')) process.env.DEMO = '1';
const { app } = require('./app');
const { hasKey, modelName } = require('./lib/claude');
const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  if (typeof process.send === 'function') process.send({ ready: true, port: Number(PORT), live: hasKey() });
  console.log(`\n  Labelled is running: http://localhost:${PORT}`);
  console.log(hasKey() ? `  Live mode with ${modelName()} + web search\n` : '  DEMO mode (no ANTHROPIC_API_KEY or GEMINI_API_KEY): sample results\n');
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && process.env.LABELLED_APP) { console.error('port in use'); process.exit(2); }
  if (e.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is already in use. An older Labelled server is probably still running.`);
    console.error('  Close that window (or press Ctrl+C in it), then run this command again.\n');
    process.exit(1);
  }
  throw e;
});
