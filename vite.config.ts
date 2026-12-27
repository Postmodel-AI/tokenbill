// Optional local inspection of the fictional output produced by scripts/qa.
// Serve a single known fixture. Keep Vite transformations out of the offline HTML.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { UserConfig } from 'vite';

export default {
  plugins: [
    {
      name: 'tokenbill-offline-fixture',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url !== '/' || request.method !== 'GET') return next();
          const fixture = join(server.config.root, 'node_modules/.tokenbill-qa/estimate.html');
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          response.setHeader('Cache-Control', 'no-store');
          try {
            response.end(readFileSync(fixture));
          } catch {
            response.statusCode = 404;
            response.end('Run the synthetic export check first.');
          }
        });
      },
    },
  ],
} satisfies UserConfig;
