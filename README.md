# SRI EDITING STUDIO

**Turning Moments Into Visual Stories.**

A full-stack photo and video editing studio platform built with React, TypeScript, Tailwind CSS, Three.js, Express, Firebase Authentication, Cloud Firestore, and Progressive Web App (PWA) installability.

---

## Core Architecture

- **Frontend**: React 19, Vite, Tailwind CSS v4, Three.js (`HeroThreeScene`, `Admin3DAnalyticsScene`), Recharts (`AdminAnalyticsView`), `vite-plugin-pwa`.
- **Backend (`server.ts`)**: Express server with Vite dev middleware on port `3000`, Firebase Admin token verification (`verifyIdToken`), strict CORS allowlist, CSP/HSTS/sandbox headers, atomic magic-byte file upload validation, per-user storage quota enforcement, short-lived HMAC-signed private media URLs, rate limiting, Cloudflare Turnstile replay-protected verification (`/api/v1/verify-turnstile`), and optional Gemini brief scoping (`/api/v1/ai/suggest`).
- **Database & Security**: Cloud Firestore governed by `/firebase-blueprint.json` and `/firestore.rules`.
- **Privacy & Legal**: Dedicated `/privacy` (data retention & deletion policy) and `/terms` pages.

---

## Environment Variables

Copy `.env.example` to `.env` for local or production deployment and configure:

- `ADMIN_EMAILS` — Comma-separated authorized studio administrator emails (`g03608160@gmail.com,srxxeee.editz@gmail.com`), verified server-side via Firebase ID token and matched in Firestore security rules.
- `CORS_ALLOWED_ORIGINS` — Allowed browser origins for cross-origin API calls (e.g., `https://sridhar2008.github.io`).
- `VITE_API_BASE_URL` — Optional backend origin when frontend is deployed statically (e.g., GitHub Pages calling a Cloud Run Express backend).
- `MEDIA_SIGNING_SECRET` — Random 32+ byte secret for HMAC-signed private media links in production.
- `MAX_USER_STORAGE_MB` — Per-account upload quota in MB (default `250`).
- `GEMINI_API_KEY` — Optional server-side key for the AI brief assistant on the project request page.
- `TURNSTILE_SECRET_KEY` / `REQUIRE_TURNSTILE` / `VITE_TURNSTILE_SITE_KEY` — Optional Cloudflare Turnstile bot-protection keys for public signup and contact forms.
- `APP_URL` — Public application origin URL.

---

## Firebase Authentication Setup

Google Sign-In is enabled out of the box. To also allow Email/Password registration, verification emails, and password resets:

1. Open the **Firebase Console** for project `avian-iridium-54cnq`.
2. Navigate to **Authentication → Sign-in method**.
3. Enable **Email/Password**.
4. Review `/firestore.rules` before sharing broadly and ensure the designated admin emails match your administrator accounts.

---

## File Upload & Storage Rules

- Customer uploads are validated atomically by magic bytes (`JPG`, `PNG`, `WEBP`, `MP4`, `MOV`, `WEBM`, `PDF`), capped at **35 MB per file** (up to 6 files per batch, 250 MB default per-account quota), and stored outside public static roots under `./uploads/<uid>/<scope>/`.
- Private media retrieval requires either an `Authorization: Bearer` Firebase ID token or a short-lived (5-minute) HMAC-signed URL minted via `POST /api/v1/media/sign` for the owning customer or studio administrator, served with `Content-Security-Policy: sandbox` and `Cache-Control: private, no-store`.
- Removing attachments from drafts deletes the file from backend storage via `DELETE /api/v1/uploads/:ownerUid/:scope/:filename`.
- For raw footage larger than 35 MB, customers can attach `https://` Google Drive, Dropbox, or cloud transfer links directly in the project request form.

---

## Progressive Web App (PWA)

- Configured via `vite-plugin-pwa` with a standalone manifest, custom icons generated from the official SRI EDITING STUDIO logo, offline status indicator, vendor bundle splitting, and install prompt (`PWAInstallButton`).
- All `/api/` endpoints strictly use `NetworkOnly` caching so authentication tokens and private files are never cached by the service worker.

---

## Deployment

### Full-Stack Host (Cloud Run / Node.js)

1. Configure production environment variables from `.env.example` (including `MEDIA_SIGNING_SECRET`, `ADMIN_EMAILS`, `CORS_ALLOWED_ORIGINS`, and `NODE_ENV=production`).
2. Run `npm install && npm run lint && npm test && npm run build`.
3. Start with `npm run start` (serves `dist/` and `/api/v1/*` on port `3000` or `PORT`).

### GitHub Pages Frontend

1. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Optionally set repository variables `VITE_API_BASE_URL` (pointing to your Cloud Run Express backend) and `VITE_TURNSTILE_SITE_KEY`.
3. Push to `main` (or trigger **Deploy to GitHub Pages**).
4. Add `sridhar2008.github.io` under **Firebase Console → Authentication → Settings → Authorized domains**.

---

## Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start Express + Vite dev server on port 3000
npm run lint       # Run TypeScript typechecking
npm test           # Run automated backend, frontend, and rules tests
npm run build      # Build production Vite bundle into dist/
npm run start      # Serve production build via Express on port 3000
```
