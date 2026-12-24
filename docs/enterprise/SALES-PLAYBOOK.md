# Sales Playbook — Vince AI Ltd

**Company:** Vince AI Ltd (Company No. 17307271)  
**Target Buyer:** UK SME directors, founders, operations managers, and programme heads (5–250 staff) in service businesses, training providers, education consultancies, and conference/event organisers.  
**Commercial Spine:** Stage 1 (`£0` Free 15-Minute Discovery Call) → Stage 2 (`£295` Workflow & Booking Review) → Stage 3 (Implementation & Recurring Managed Services).

---

## 1. Ideal Customer Profile (ICP) & Qualification

| Criterion | Strong Fit | Poor Fit (Politely Decline / Refer) |
|---|---|---|
| **Geography & Size** | UK-registered SME or service organisation (5–250 staff) | Consumer/individual requests or enterprise RFPs requiring 50-page procurement |
| **Operational Pain** | Missed enquiries, manual spreadsheet re-keying, slow follow-ups, disconnected CRM/M365/booking tools | "We want an AI chatbot just to look modern" with no workflow bottleneck |
| **Decision Authority** | Founder, MD, Operations Director, or budget holder | No access to decision maker or unwilling to share current-state process |
| **Commercial Readiness** | Open to £295 diagnostic review or £1,500+ fixed-scope build | Expecting free custom prototypes or unpaid speculative builds |

---

## 2. Three-Stage Commercial Funnel & Conversion Rules

### Stage 1: Free 15-Minute Discovery Call (£0)
- **SLA:** Reply within **1 working day** of form submission (`book-consultation.html` or `contact.html`).
- **Agenda (15 minutes):**
  1. *Minutes 0–3:* Confirm business context and current stack (CRM, email, spreadsheets, website).
  2. *Minutes 3–10:* Identify the single highest-friction bottleneck (where enquiries are lost, where staff copy-paste manually, or where leadership lacks visibility).
  3. *Minutes 10–13:* Recommend the honest next step:
     - Simple internal fix → tell them plainly, no sale needed.
     - Unclear workflow / multi-channel enquiry leakage → **Stage 2: £295 Workflow & Booking Review**.
     - Clear single-workflow integration → **Stage 3: Small Business Automation (From £1,500)** or **Digital Process Assessment (From £750)**.
  4. *Minutes 13–15:* Confirm next action and send follow-up email within 2 business hours.

### Stage 2: Management-Approved Workflow & Booking Review (£295 Fixed Fee)
- **Positioning:** Low-risk diagnostic before committing to custom software or automation builds.
- **Deliverables:** 1 focused workflow assessment, current-state process map, follow-up & handover gap analysis, practical recommendations, editable tracking template, and 20-minute handover call.
- **Delivery SLA:** **2 working days** after walkthrough completion and invoice payment.
- **Hard Exclusions:** No custom code, no production integrations, no third-party licence costs, no ongoing support, and **no live personal data processing** during the review.

### Stage 3: Implementation & Recurring Managed Services
- **Digital Process Assessment (From £750, 3–4 working days):** Multi-system integration blueprint across 2–4 disconnected tools.
- **Small Business Automation (From £1,500, 5–10 working days):** One production workflow built, tested, documented, with 14-day warranty.
- **AI Readiness Audit (From £3,500, 5 working days):** Data-boundary, Microsoft 365 security, deterministic-vs-AI, and UK GDPR roadmap.
- **Automation Sprint (From £9,000, 2 weeks):** End-to-end production AI workflow, custom portal, or Power BI pipeline with eval suite and 30-day warranty.
- **Managed Technology Support (From £1,850/month):** Proactive webhook/pipeline monitoring, monthly engineering hours, and quarterly UK GDPR/cost reviews.

---

## 3. Objection Handling (Evidence-Led, Zero Hype)

- **"We tried automation/AI before and it broke or wasn't accurate."**
  - *Response:* We never put an LLM where a deterministic API/webhook belongs. Where AI is used (e.g., triage or document extraction), we add confidence thresholds, human approval queues, and regression checks.
- **"We don't want to replace our CRM or Microsoft 365."**
  - *Response:* We connect what you already pay for (HubSpot, Zoho, Odoo, Microsoft 365, Xero) before recommending any new software.
- **"£9,000 is too big a jump right now."**
  - *Response:* Start with the £295 Workflow & Booking Review (2 working days) or a £1,500 Small Business Automation focused on one high-friction workflow.
- **"What about VAT?"**
  - *Response:* Vince AI Ltd is not currently VAT registered; VAT is not charged on current invoices (subject to formal CEO pre-release confirmation).

---

## 4. CRM Pipeline Stages & Follow-Up SLAs

Every enquiry logged in `ENQUIRIES_DB` / Google Sheets `Actions` must move through explicit states:
1. `New Enquiry` (auto-captured via Web3Forms + `/api/enquiry`, reviewed within 1 working day)
2. `Discovery Scheduled` (15-minute slot confirmed)
3. `Qualified — Stage 2 (£295)` or `Qualified — Stage 3`
4. `Proposal / Invoice Sent` (written scope + exclusions issued)
5. `Won — In Delivery` (payment cleared, logged in `Receipts`)
6. `Delivered & Handed Over` (upsell check at Day 14 / Day 30 for Managed Support)
7. `Closed — Not Now / Not a Fit` (respectful close, no spam)
