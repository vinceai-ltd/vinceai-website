# Conversion Analytics & Revenue Measurement Plan — Vince AI Ltd

**Analytics Platform:** Google Analytics 4 (`G-FGQB55TYJV`)  
**Consent Control:** Strictly opt-in via cookie banner (`localStorage` key `vinceai-consent === 'granted'`). Zero tracking scripts load before explicit consent.  
**PII Rule:** No names, emails, phone numbers, company names, or free-text form contents are ever sent in analytics events.

---

## 1. Configured Conversion Events (`assets/js/main.js` & `assets/js/workflow-demo.js`)

| Event Name | Trigger | Parameters (Non-PII Only) |
|---|---|---|
| `consultation_cta_click` | Click on `contact.html` or `book-consultation.html` CTAs | `location` (`header`/`hero`/`body`/`footer`), `target` |
| `workflow_review_view` | Page load on `/workflow-review` | — |
| `pricing_view` | Page load on `/pricing` | — |
| `case_study_view` | Page load on `/case-studies` | — |
| `demo_interaction` | Problem card toggle or `/workflow-review` demo filter/action | `component` / `action` / `filter` |
| `contact_form_start` | First input in consultation or contact form | `page` |
| `contact_form_success` | Successful Web3Forms submission | `service` |
| `contact_form_error` | Validation block or network/provider failure | `reason`, `field_count` |
| `email_click` | Click on `mailto:` link | — |
| `phone_click` | Click on `tel:` link | — |
| `whatsapp_click` | Click on `wa.me` / WhatsApp link (when added) | — |
| `meeting_request` | Consultation form submission with meeting slot | `source` |

---

## 2. Keeping Funnel Stages Distinct

Management must never conflate clicks with pipeline or revenue:

1. **Website Visitors:** GA4 `activeUsers` / `sessions` (note: reflects consenting visitors only).
2. **Enquiry Conversion Rate:** `contact_form_success / sessions` (tracked weekly by landing page and `utm_source`).
3. **Qualified Leads:** Enquiries logged in Google Sheets `Actions` tab that match Vince AI's target ICP and budget.
4. **Discovery Meetings:** Completed 15-minute diagnostic calls logged in `Tasks` / `Actions`.
5. **Proposals Sent:** Written scopes issued for £295 Workflow Reviews, Audits, or Sprints.
6. **Signed Contracts:** Counter-signed proposals / SOWs.
7. **Cash Collected:** Cleared payments recorded in the `Receipts` tab.
8. **Customer Acquisition Cost (CAC):** `(Total Marketing Spend + Sales Time Allocation) / New Paying Customers`.
9. **Revenue by Acquisition Source:** Sum of `Receipts` grouped by the `Source` (`utm_source` / `referrer`) recorded on initial enquiry.
