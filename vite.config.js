import { defineConfig, loadEnv } from 'vite';
import { sessionHandler } from './server/realtime.js';

export default defineConfig(({ mode }) => {
  // Load every variable from .env (not just VITE_*). They stay on the server side.
  const env = loadEnv(mode, process.cwd(), '');
  const getEnv = () => ({
    apiKey: env.OPENAI_API_KEY || process.env.OPENAI_API_KEY,
    model: env.OPENAI_REALTIME_MODEL || process.env.OPENAI_REALTIME_MODEL,
  });
  const api = {
    name: 'realtime-session-api',
    configureServer(server) {
      server.middlewares.use('/api/session', sessionHandler(getEnv));
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/session', sessionHandler(getEnv));
    },
  };
  return { plugins: [api], build: { chunkSizeWarningLimit: 900 } };
});
