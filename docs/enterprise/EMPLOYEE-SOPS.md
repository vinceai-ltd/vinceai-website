# Employee Standard Operating Procedures (SOPs) — Vince AI Ltd

**Company:** Vince AI Ltd (Company No. 17307271)  
**Scope:** Standard delivery, sales triage, data protection, and support procedures for all engineers, analysts, and commercial staff.

---

## SOP-01: Inbound Enquiry Triage & CRM Logging
- **Trigger:** New email in `hello@vinceai.co.uk` from Web3Forms or new row in D1 `enquiries` (`VIN-XXXXXXXX`).
- **Owner:** Business Development / Duty Senior Engineer.
- **SLA:** Acknowledge within **1 working day**.
- **Steps:**
  1. Verify enquiry is genuine (not spam) and check `service_interest`, `landing_page`, and `utm_source`.
  2. Log or update the record in Google Sheets `Actions` tab (and `Clients` if qualified) without touching formula cells in `Weekly`, `Accounts`, or `Receipts`.
  3. Reply with two concrete 15-minute diagnostic call slots (or, if `workflow-review` was requested, confirm the short walkthrough slot and invoice details).
  4. Update CRM status to `Discovery Scheduled` and log follow-up date in `Tasks`.

## SOP-02: 15-Minute Discovery Call (Stage 1)
- **Owner:** Senior Engineer / Managing Director.
- **Steps:**
  1. Review the submitted `business_problem` and the prospect's public website before the call.
  2. Run the 15-minute diagnostic agenda (context → bottleneck → honest recommendation).
  3. Do not promise unverified ROI percentages or commit to custom build timelines verbally without a written scope.
  4. Send a 5-line written recap within 2 business hours recommending either: (a) a simple internal fix, (b) the £295 Workflow & Booking Review, or (c) a scoped Stage 3 engagement.

## SOP-03: £295 Workflow & Booking Review Delivery (Stage 2)
- **SLA:** **2 working days** after initial walkthrough completion AND cleared £295 payment.
- **Data Rule:** Do **not** ingest or process live customer/student personal data during the review; use redacted or sample exports only.
- **Deliverables Checklist:**
  1. Focused assessment of the agreed single workflow.
  2. Current-state process map (intake → triage → hand-off → follow-up).
  3. Follow-up & handover gap list.
  4. Practical recommendations (specifying deterministic fixes vs AI).
  5. Editable tracking template.
  6. 20-minute handover call + written summary.

## SOP-04: Implementation Sprint & Handover (Stage 3)
- **Owner:** Lead Engineer + Operations & Data Analyst.
- **Steps:**
  1. Obtain signed written scope (with explicit exclusions and non-VAT/VAT wording confirmed) and deposit before build.
  2. Build in client-owned accounts/tenants wherever possible; never hardcode secrets in client-side code.
  3. Run edge-case tests, error-alerting checks, and (for AI workflows) confidence-threshold & cost-cap checks.
  4. Deliver plain-English SOPs, architecture diagram, team training session, and start the 14-day or 30-day warranty window.

## SOP-05: Incident & Connector Failure Response
- **Applies to:** Managed Technology Support clients and internal lead-capture pipelines.
- **Steps:**
  1. On webhook/pipeline alert, inspect dead-letter queue or D1/Apps Script logs within agreed SLA.
  2. Pause automated retries if an external API is returning `4xx` schema errors to prevent duplicate actions.
  3. Notify client point of contact with root cause, temporary workaround, and fix ETA.
  4. Add a regression test before closing the incident.

## SOP-06: UK GDPR & AI Prompt Hygiene
- **Mandatory Rules:**
  1. Never paste client PII, credentials, or confidential financials into consumer/free AI interfaces that train on inputs.
  2. Configure all production LLM providers with zero-data-retention / zero-training API settings.
  3. Store only necessary business contact fields in `ENQUIRIES_DB` / Google Sheets, and honour deletion/access requests under `privacy-policy.html` promptly.
