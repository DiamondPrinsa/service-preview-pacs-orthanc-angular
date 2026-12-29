# Service Preview PACS Orthanc Angular

Angular 22 frontend for the Rust PACS API. Local settings live in `.env`; copy the safe template before starting:

```powershell
Copy-Item .env.example .env
npm install
npm start
```

Open `http://localhost:4200/studies`. `npm start` loads `.env`, writes the public API setting into the Angular environment module, and starts the CLI dev server on the configured host and port. Angular CLI does not read `.env` on its own, so use the npm scripts below rather than invoking `ng serve` or `ng build` directly.

## Configuration

| Key | Used by | Meaning |
| --- | --- | --- |
| `ANGULAR_HOST` | Local development | Host for `npm start` (default `localhost`). |
| `ANGULAR_PORT` | Local development | Port for `npm start` (default `4200`). |
| `API_BASE_URL` | Browser bundle | Rust API origin, for example `http://127.0.0.1:8080`. This is public client configuration and is embedded at build time. Do not put credentials, tokens, or secrets in it. |
| `SSR_HOST` | SSR runtime | Bind address for the standalone Node SSR server (default `127.0.0.1`). Server-only; never bundled. |
| `SSR_PORT` | SSR runtime | Port for the standalone Node SSR server (default `4000`). Server-only; never bundled. `PORT` is used as a deployment fallback if `SSR_PORT` is unset. |
| `SSR_ALLOWED_HOSTS` | SSR runtime | Comma-separated incoming host and port allowlist for Angular SSR (default is the configured bind host and `localhost` on the SSR port). Server-only; never bundled. |

`API_BASE_URL` is read from `.env` by both `npm start` and `npm run build`. Set it to the Rust service origin, not a route path. For production, configure this value at build time because the browser needs the address. `SSR_HOST` and `SSR_PORT` are read when the standalone SSR process starts. Production deployments can inject those values through the process environment instead of using a `.env` file.

## Build and run

```powershell
npm run build
npm run serve:ssr:service-preview-pacs-orthanc-angular
```

The production SSR process listens on `SSR_HOST:SSR_PORT`. `npm run watch` runs an Angular development build in watch mode. `.env` is ignored by Git; `.env.example` contains only safe local defaults.

### Docker Compose

Build the images separately. From the Rust project folder:

```powershell
docker build -t service-pacs-orthanc-rust:1.0 .
```

Set `API_BASE_URL` in this Angular project's `.env` to the Rust API URL reachable by the browser, then build Angular from this project folder:

```powershell
docker build -t service-preview-pacs-orthanc-angular:1.0 .
```

The Angular Docker build reads `.env` through the existing npm build script. That file is included in the build stage, so keep it limited to public frontend settings such as `API_BASE_URL`, `FRONTEND_ORIGIN`, and `SSR_ALLOWED_HOSTS`; do not put credentials there. The Compose file only starts the two prebuilt images. It reads Rust settings from `../service-pacs-orthanc-rust/.env`:

```powershell
docker compose up
```

Angular is available at `http://localhost:4000/studies`, and the Rust API is published at `http://localhost:8080`. Compose overrides the Rust CORS origin to `http://localhost:4000` by default. Set `FRONTEND_ORIGIN` in the Angular `.env` if you use another browser origin. If the host name changes, also set `SSR_ALLOWED_HOSTS` to the incoming host and port. Compose does not build images; rebuild Angular when its baked-in `API_BASE_URL` changes.

The `/studies` route uses request-time SSR. Its study data request starts in the browser after hydration, so SSR does not fetch the Angular dev server or call the Rust API. Angular SSR reports `AbortError` when the incoming page request is canceled before rendering finishes, such as when a browser disconnects or navigates away mid-response; normal direct loads and refreshes complete without that error.

## Rust API

The frontend calls `${API_BASE_URL}/api/v1/studies` with the supported study search filters. See the Rust service's `docs/openapi.yaml` for the API contract. The Rust service must be running separately and allow the configured frontend origin through its CORS settings.

To run the local frontend against the Rust service, set `API_BASE_URL=http://127.0.0.1:8080` in the Angular `.env`. On the Rust service, set `ALLOWED_CORS_ORIGINS=http://localhost:4200` for the default Angular dev origin. CORS origins must match the browser origin exactly, including host and port; use `http://127.0.0.1:4200` instead if Angular is opened on that host. The Rust service also needs valid server-side `ORTHANC_DICOMWEB_BASE_URL`, `ORTHANC_USERNAME`, and `ORTHANC_PASSWORD` values for PACS requests. Keep those credentials in Rust service configuration, never in Angular `.env`.

Users sign in through the Angular login page. Rust verifies the shared local account and stores an eight-hour session in an `HttpOnly` cookie; Angular sends that cookie with PACS requests and never embeds the account password or a reusable token in its browser bundle. Configure the local account only in the Rust service environment. The shared account grants every signed-in user read access to all studies and cannot provide per-user audit attribution.

## Tests

```powershell
npm test
```
