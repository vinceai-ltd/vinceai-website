# Sales CRM Integration Plan — Vince AI Ltd

**Target Spreadsheet ID:** `1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik`  
**Existing Tabs:** `Weekly`, `Accounts`, `Actions`, `Receipts`, `Clients`, `Tasks`  
**Budget Constraint:** £0 additional monthly infrastructure  
**Audit Note:** Direct read-only inspection via `gdrive` CLI hit Google Drive API `RATE_LIMIT_EXCEEDED` (`project_number:1071006060591`) during this session, so live column headers could not be read automatically. The field mapping below is a proposed schema ready for 5-minute header verification before enabling automation.

---

## 1. Security & Architecture Rules

1. **No browser-side writes:** Frontend JavaScript (`assets/js/main.js`) never writes directly to Google Sheets and never holds Google service-account or OAuth credentials.
2. **Keep spreadsheet private:** The Google Sheet remains restricted to authorised Vince AI team members.
3. **Preserve existing formulas:** Appends must target raw data entry rows/tabs only (`Actions`, `Clients`, `Tasks`), never overwriting formula cells in `Weekly`, `Accounts`, or `Receipts`.
4. **Verified opportunities only:** Automated website submissions enter as `New Enquiry` (unqualified). Prospects are only promoted to qualified opportunities or `Clients` after human confirmation.

---

## 2. Enquiry Workflow

`Website Enquiry (Web3Forms)` → `Client-Side Validation + Honeypot + 15s Duplicate Guard` → `Email Notification to hello@vinceai.co.uk` → `Customer Acknowledgement (Thank-You Page)` → `Human Sales Qualification` → `Google Sheets CRM Entry (Actions / Clients / Tasks)` → `15-Minute Discovery Meeting` → `Written Scope & Proposal` → `Acceptance & Invoice` → `Receipts Tab` → `Delivery & Retention`

---

## 3. Proposed Field Mapping (Website → Google Sheets CRM)

| Website Form Field | Attribution / Meta | Target Sheet Tab | Proposed Column |
|---|---|---|---|
| `full-name` | Contact name | `Clients` / `Actions` | `Contact Name` |
| `email` | Business email | `Clients` / `Actions` | `Email` |
| `company` | Organisation | `Clients` / `Actions` | `Company` |
| `phone` | Optional phone | `Clients` | `Phone` |
| `industry` | Optional sector | `Clients` | `Industry` |
| `service` | Package / service | `Actions` | `Service / Offer` |
| `problem` | Enquiry summary | `Actions` | `Notes / Problem` |
| `meeting-time` | Preferred slot | `Tasks` | `Next Action / Slot` |
| `budget` | Indicative range | `Actions` | `Indicative Value` |
| `landing_page` | URL path | `Actions` | `Landing Page` |
| `utm_source` / `referrer` | Acquisition source | `Actions` | `Source` |
| `utm_medium` / `utm_campaign` | Campaign tracking | `Actions` | `Campaign` |
| `submitted_at` | ISO-8601 timestamp | `Actions` | `Date Created` |
| *(Manual / Post-Sale)* | Payment received | `Receipts` | `Amount / Date / Ref` |
| *(Manual / Weekly Rollup)* | Formula-driven | `Weekly` & `Accounts` | *(Do not overwrite)* |

---

## 4. £0 Implementation Options

### Option A — Immediate Manual Workflow (Zero Config, Active Today)
- Web3Forms delivers each validated submission (including all attribution fields) to `hello@vinceai.co.uk`.
- `assets/js/main.js` also stores non-PII attribution metadata locally in `localStorage` (`vinceai_local_leads`) for browser QA verification.
- The commercial team logs qualified enquiries into `Actions` and `Clients` during daily triage.

### Option B — Free Server-Side Webhook via Google Apps Script (£0/month)
- Deploy a private Google Apps Script Web App bound to Sheet `1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik` (authenticated via shared secret token, appending only to `Actions` using `sheet.appendRow([...])`).
- Connect Web3Forms webhook (or a free Cloudflare Worker proxy) to forward verified submissions server-side with zero credentials in frontend JS.
- **Status:** Blueprint ready; requires CEO / Google Workspace owner approval and deployment.
