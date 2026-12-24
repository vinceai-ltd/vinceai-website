# Security, Privacy & UK GDPR Audit — Vince AI Ltd

**Scope:** `vinceai-website` static frontend, Cloudflare Pages `_headers`, Apache `.htaccess`, Cloudflare Pages Functions (`/api/enquiry`, `/api/chat`), `WebsiteEnquiriesWebhook.gs`, and browser consent/storage logic.  
**Audit Date:** 24 December 2026

---

## 1. Security Controls Verified in Repository

| Control Area | Implementation Evidence | Verification Status |
|---|---|---|
| **HTTP Security Headers (`_headers` & `.htaccess`)** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains` | **Verified** in `_headers` |
| **Content Security Policy (CSP)** | Restricts `default-src 'self'`, `object`/`frame-ancestors 'self'`, `base-uri 'self'`, `connect-src` limited to `'self'`, `https://api.web3forms.com`, and GA4; `form-action` limited to `'self'` and `https://api.web3forms.com`; zero inline `style=""` attributes | **Verified** (`tests/run.mjs` enforces zero inline `style=""`) |
| **Form & API Input Validation** | `functions/api/enquiry.js` validates required fields, email regex, string length caps (`100`/`150`/`120`/`1500`), and rejects `botcheck`; `functions/api/chat.js` enforces 1–600 char message bounds and parameterised D1 queries (`?` bindings) | **Verified** in code inspection |
| **Google Sheets Formula Injection & Auth** | `WebsiteEnquiriesWebhook.gs` checks shared secret token, validates consent, deduplicates submissions, and neutralises leading `=`, `+`, `-`, `@` characters | **Verified** (`node tests/crm-webhook.test.mjs`: 5/5 passed) |
| **No Browser-Side Secrets** | `assets/js/main.js` contains only the public Web3Forms `access_key` (intended for client-side form routing) and zero Google OAuth/service-account or D1 credentials | **Verified** |
| **Cookie Consent & PII Hygiene** | `assets/js/main.js` loads GA4 (`G-FGQB55TYJV`) **only** when `vinceai-consent === 'granted'`; `vinceai_local_leads` stores only non-PII metadata (`submitted_at`, `landing_page`, `utm_*`, `service`, `industry`) | **Verified** (`tests/run.mjs` Privacy and consent suite) |
| **AI Data Boundaries** | `/api/chat` uses Cloudflare Workers AI with a grounded D1 `knowledge_base` prompt and zero visitor PII; `/workflow-review` uses strictly fictional sample data (`A01–A03`) | **Verified** |

---

## 2. Residual Risks & Pre-Release Security Actions

1. **CSP `'unsafe-inline'` in `script-src`:** `_headers` currently permits `'unsafe-inline'` for `script-src` due to the small inline `<script>document.documentElement.classList.add('js');</script>` and JSON-LD blocks. Moving `document.documentElement.classList.add('js')` to a tiny external script or hash is a low-priority hardening improvement.
2. **Rate Limiting on `/api/chat` and `/api/enquiry`:** Edge functions rely on Cloudflare platform defaults and input bounds; if abuse occurs post-launch, enable Cloudflare WAF rate-limiting rules on `/api/*`.
3. **Live Secrets & Access Control:** Confirm `WEBHOOK_TOKEN` is set in Google Apps Script Properties (never committed to git) before enabling `WebsiteEnquiriesWebhook.gs`.
