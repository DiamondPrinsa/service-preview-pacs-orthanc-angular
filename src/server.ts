import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');
const serverHost = process.env['SSR_HOST'] || '127.0.0.1';
const serverPort = Number(process.env['SSR_PORT'] || process.env['PORT'] || 4000);
const allowedHosts = (
  process.env['SSR_ALLOWED_HOSTS'] || `${serverHost}:${serverPort},localhost:${serverPort}`
)
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

const app = express();
const angularApp = new AngularNodeAppEngine({
  allowedHosts,
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * SSR_HOST and SSR_PORT are server-only settings. PORT remains supported by
 * common deployment platforms when SSR_PORT is not set.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  app.listen(serverPort, serverHost, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://${serverHost}:${serverPort}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
