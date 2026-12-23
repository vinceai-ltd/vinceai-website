# CRM Integration Test Report

**Target Google Sheet:** `1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik`  
**Existing Tabs:** `Weekly`, `Accounts`, `Actions`, `Receipts`, `Clients`, `Tasks`  
**Proposed New Tab:** `Website Enquiries` (19 columns)  
**Deliverables:**
- Server-side webhook: `integrations/google-apps-script/WebsiteEnquiriesWebhook.gs`
- Local test harness: `tests/crm-webhook.test.mjs`
- Local sample CSV copy: `docs/sample-website-enquiries-tab.csv`

---

## Local Test Results (`node tests/crm-webhook.test.mjs`)

| Test Case | Expected Behaviour | Observed Result |
|---|---|---|
| **1. Unauthorized request** | Reject when `secret !== WEBHOOK_SECRET` | **PASS** (`ok: false, error: 'Unauthorized'`) |
| **2. Missing GDPR consent** | Reject when `consent !== true` | **PASS** (`ok: false`) |
| **3. Formula injection prevention** | Prefix `=`, `+`, `-`, `@` with `'` (`'=CMD("calc")`, `'@MaliciousCo`, `'+447700900123`, `'-Manual...`) | **PASS** (all 4 payloads escaped cleanly) |
| **4. Duplicate submission protection** | Deduplicate same email within same UTC hour without creating a second row | **PASS** (`duplicate: true`, row count unchanged) |

**Live Status:** Not deployed to Google Sheets (`RATE_LIMIT_EXCEEDED` prevented read-only `gdrive` header check, and live CRM modifications are prohibited without approval).
