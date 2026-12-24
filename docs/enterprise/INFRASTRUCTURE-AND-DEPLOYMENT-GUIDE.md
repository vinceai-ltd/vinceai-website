# Infrastructure Setup, Staging/Production & Rollback Guide — Vince AI Ltd

**Scope:** Deploying the public Vince AI website, private enterprise APIs/dashboard, D1 database, and 3-trigger Cron Worker on Cloudflare (`£0/month` Free tier).  
**Safety Rule:** **Never** seed synthetic customer records (`SYNTH-*`) into staging or production D1 databases. Do **not** run deploy or live communication commands without explicit CEO authorisation.

---

## 1. Staging & Production Environments

| Environment | Pages Project / Worker | D1 Database | Purpose |
|---|---|---|---|
| **Staging** | `vinceai-website-staging` + `vinceai-enterprise-cron-staging` | `vinceai-enquiries-staging` | Pre-release QA, RBAC & Cron verification |
| **Production** | `vinceai-website` + `vinceai-enterprise-cron` | `vinceai-enquiries` (`e7c7b61c-cc3c-423e-a42e-23a68d0cbc2a`) | Live public site (`vinceai.co.uk`) & enterprise OS |

---

## 2. Secrets & RBAC Configuration (Never Commit to Git)

Set via Cloudflare Dashboard or `wrangler pages secret put` / `wrangler secret put`:
- `OPS_CEO_TOKEN`: `ceo` role (full dashboard, coordinator run, approval gates, kill switch)
- `OPS_OPERATOR_TOKEN`: `operator` role (dashboard + coordinator run)
- `OPS_VIEWER_TOKEN`: `viewer` role (read-only dashboard)
- `CRM_WEBHOOK_URL` & `CRM_WEBHOOK_TOKEN`: Google Apps Script Web App URL + shared secret
- `COMPANIES_HOUSE_API_KEY`: Optional UK Companies House public API key for `discovery` agent

---

## 3. D1 Provisioning, Migrations & Backup / Recovery

1. **Create staging DB (if not yet created):** `npx wrangler d1 create vinceai-enquiries-staging`
2. **Apply schema & grounded KB seed (production/staging):**
   ```bash
   npx wrangler d1 execute vinceai-enquiries --remote --file=db/schema.sql
   npx wrangler d1 execute vinceai-enquiries --remote --file=db/seed.sql
   ```
3. **Daily / Pre-Release Backup (Free):**
   ```bash
   npx wrangler d1 export vinceai-enquiries --remote --output=backup-vinceai-$(date +%F).sql
   ```
4. **Restore from Backup:** `npx wrangler d1 execute vinceai-enquiries --remote --file=backup-vinceai-YYYY-MM-DD.sql`

---

## 4. Public Allowlist Deployment vs. Private Enterprise Worker

- **Public Website Only:** Build using `node scripts/build-public-allowlist.mjs /tmp/vinceai-public-dist` and deploy `/tmp/vinceai-public-dist` so `docs/`, `drafts/`, `tests/`, `db/`, `enterprise/`, `ops-dashboard.html`, and `.git/` never ship to public hosting.
- **Unattended Cron Worker (`£0/month`):**
  ```bash
  npx wrangler deploy --config enterprise/wrangler.cron.toml
  ```
  Runs 3 Free-tier Cron Triggers (`*/30 * * * *` queue drain, `0 8 * * 1-5` morning discovery/triage, `0 18 * * 1-5` daily executive report & finance/compliance audit) without the CEO's computer switched on.

---

## 5. Rollback Instructions

1. **Pages Rollback:** Cloudflare Dashboard → Pages → Deployments → **Rollback to this deployment**, or `git revert HEAD --no-edit`.
2. **Emergency Agent Halt:** Enable `kill_switch` via `/ops-dashboard.html` or `POST /api/enterprise/actions` (`{"action":"kill_switch","enabled":true}`).
3. **Cron Worker Removal:** `npx wrangler delete --config enterprise/wrangler.cron.toml`.
