# Cryptid Archives — Free Serverless Backend (Cloudflare Workers)

GitHub Pages serves static files only and cannot run Express/Node.js. This optional Cloudflare Worker gives **The Archivist** AI research assistant and the **Admin Link Monitor** a **$0/month** production backend on Cloudflare's free tier (100,000 requests/day, no credit card required).

## One-Time Setup (Free)

1. Sign up for a free Cloudflare account at <https://dash.cloudflare.com/sign-up> (no billing plan required).
2. Install Wrangler locally (or run via `npx`):
   ```bash
   cd cloudflare-worker
   npx wrangler login
   ```
3. Store your **free-tier** Gemini API key (created in Google AI Studio on a non-billed project) as an encrypted Worker secret:
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```
4. *(Recommended)* Create a free KV namespace so daily usage caps persist across all edge locations:
   ```bash
   npx wrangler kv namespace create RATE_KV
   ```
   Copy the returned `id` into `wrangler.toml` under `[[kv_namespaces]]`.
5. Deploy the Worker:
   ```bash
   npx wrangler deploy
   ```
   Copy the deployed URL (e.g. `https://cryptid-archives-api.<your-subdomain>.workers.dev`).
6. In your GitHub repository → **Settings → Secrets and variables → Actions → Variables**, add:
   - Name: `VITE_API_BASE_URL`
   - Value: `https://cryptid-archives-api.<your-subdomain>.workers.dev`
7. Re-run the GitHub Actions **Deploy Cryptid Archives to GitHub Pages** workflow (or push a commit to `main`).

## Safeguards Built In

- **Key Isolation**: `GEMINI_API_KEY` stays strictly inside Cloudflare Worker secrets; it is never bundled into frontend code or committed to GitHub.
- **Zero Automatic Charges**: Enforce a free-tier Google AI Studio API key (no billing account linked). Both global and per-user daily caps pause AI calls with a friendly availability message when reached.
- **Strict CORS**: Only `https://jonlovin25-design.github.io` is allowed by default.
- **Verified Admin Endpoints**: `/api/archivist/limit` and `/api/check-source` verify the caller's Firebase ID token against Google's public JWKS keys and require the verified admin email.
- **Safe Link Verification**: Blocks private, loopback, link-local, and metadata hosts and re-validates every redirect hop manually (max 3 redirects).
