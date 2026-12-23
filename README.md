# Pennywise web app (growth-frontend)

TypeScript, Vite, Tailwind 4 and Chart.js. Talks to the API in the `growth-backend` repository.

## Run it locally

Needs Node 22 or newer, and the backend running on http://localhost:8000.

```bash
npm ci
npm run dev        # http://localhost:5173, forwards /api to the backend
```

## Check a change

```bash
npm run lint
npm test                                      # unit tests
npx playwright install chromium               # once
npm run test:e2e                              # builds, then tests in a browser with a fake API
```

CI runs the same. The browser tests include WCAG 2.1 AA checks and fail on any
Content-Security-Policy violation.

## Layout

| Path | Job |
|---|---|
| `src/main.ts` | Start-up, session, routing |
| `src/views/` | One file per page |
| `src/components/` | Page frame, dialogs, forms, chart |
| `src/api/` | The only code that knows the API |
| `src/lib/` | HTML escaping, formatting, notifications |
| `documentation.html` | How the app was built, with diagrams from `public/diagrams/` |

Build markup with the `html` tag in `src/lib/html.ts`: it escapes every inserted value.
Inline scripts and `style="..."` attributes are blocked by the Content-Security-Policy.

## When the API changes

`src/api/schema.d.ts` is generated. Copy the new `openapi.json` from `growth-backend`, then run
`npm run gen:api`. TypeScript then points at every place that no longer fits.

## Deploy (Vercel)

Set `VITE_API_BASE_URL` to the backend address, ending in `/api/v1`. It is read at build time and also
decides which server the Content-Security-Policy lets the page contact, so redeploy after changing it.
The backend's `CORS_ORIGINS` must contain this site's address.

Deploy the backend first: this version uses API routes that backend 1.0 does not have.
