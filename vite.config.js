import fs from 'fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { analyzePlantPhoto } from './server/openrouter.mjs';

function readEnvValue(name) {
  try {
    const line = fs.readFileSync('.env', 'utf8')
      .split(/\r?\n/)
      .find((item) => item.startsWith(`${name}=`));
    return line ? line.slice(name.length + 1).trim() : '';
  } catch {
    return '';
  }
}

function visionApi() {
  return {
    name: 'vision-api',
    configureServer(server) {
      server.middlewares.use('/api/vision', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        const chunks = [];
        let size = 0;
        req.on('data', (chunk) => {
          size += chunk.length;
          if (size > 8_000_000) {
            res.statusCode = 413;
            res.end(JSON.stringify({ error: 'Снимок слишком большой' }));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        req.on('end', async () => {
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
            const result = await analyzePlantPhoto(
              body.image,
              readEnvValue('OPENROUTER_API_KEY'),
              readEnvValue('OPENROUTER_MODEL') || undefined,
            );
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (error) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: error.message || 'ИИ не ответил' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [visionApi(), react()],
  server: {
    host: true,
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  }
});
