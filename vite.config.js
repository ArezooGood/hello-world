import { defineConfig, loadEnv } from 'vite';
import { sessionHandler } from './server/realtime.js';
import { keyHandler } from './server/keyApi.js';
import { readKey } from './server/keystore.js';

export default defineConfig(({ mode }) => {
  // Load every variable from .env (not just VITE_*). They stay on the server side.
  const env = loadEnv(mode, process.cwd(), '');
  const getEnv = () => ({
    apiKey: readKey().key, // read fresh each call, so keys saved in Settings work immediately
    model: env.OPENAI_REALTIME_MODEL || process.env.OPENAI_REALTIME_MODEL,
  });
  const mount = (server) => {
    server.middlewares.use('/api/session', sessionHandler(getEnv));
    server.middlewares.use('/api/key', keyHandler());
  };
  const api = { name: 'abby-api', configureServer: mount, configurePreviewServer: mount };
  return {
    plugins: [api],
    // The saved key file must not trigger reloads.
    server: { watch: { ignored: ['**/.abby-secrets.json'] } },
    build: { chunkSizeWarningLimit: 900 },
  };
});
