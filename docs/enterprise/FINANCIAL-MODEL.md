# Financial Model & Unit Economics — Vince AI Ltd

**Company:** Vince AI Ltd (Company No. 17307271)  
**Currency:** GBP (£)  
**VAT Treatment:** Currently documented across `config/packages.json` and `pricing.html` as: *"Vince AI Ltd is not currently VAT registered. VAT is not charged."* (**Release Gate:** CEO/accountant must confirm UK VAT registration status and monitor the £90,000 rolling 12-month UK VAT registration threshold before production invoicing.)  
**Note on Figures:** Delivery hours and margin percentages below are **internal planning assumptions** for pricing governance, not historical financial actuals.

---

## 1. Approved Commercial Package Economics (Planning Assumptions)

| Stage | Package | Price (GBP) | Billing | Target Delivery Timeline | Assumed Eng. Hours | Effective Hourly Yield (Assumed) | Target Gross Margin (Assumed) |
|---|---|---|---|---|---|---|---|
| Stage 1 | Free Discovery Consultation | £0 | 15 mins | Within 1 working day | 0.5 hrs (incl. prep/notes) | £0 (Acquisition) | N/A (CAC) |
| Stage 2 | Workflow & Booking Review | £295 | Fixed fee | 2 working days | 3.5 hrs | ~£84/hr | ~75%–80% (or 100% credited if scoped) |
| Stage 3 | Digital Process Assessment | From £750 | Fixed scope | 3–4 working days | 8–10 hrs | £75–£94/hr | 70%–75% |
| Stage 3 | Small Business Automation | From £1,500 | Fixed scope | 5–10 working days | 16–20 hrs | £75–£94/hr | 68%–75% |
| Stage 3 | AI Readiness Audit | From £3,500 | Fixed scope | 5 working days | 30–35 hrs | £100–£117/hr | 70%–78% |
| Stage 3 | Automation Sprint | From £9,000 | Fixed scope | 2 weeks | 70–85 hrs | £106–£129/hr | 72%–80% |
| Stage 3 | Managed Technology Support | From £1,850/mo | Monthly rolling / quarterly | Ongoing | 14–16 hrs/mo | £115–£132/hr | 75%–82% |

---

## 2. Infrastructure & Operating Cost Baseline

- **Website, Edge Functions, D1 Database & Workers AI:** **£0 / month** (Cloudflare Pages, D1, and Workers AI free-tier allocations; static assets with zero paid external SaaS dependencies).
- **Lead Capture & Email Routing:** **£0 / month** (Web3Forms free tier + Google Apps Script webhook).
- **Analytics:** **£0 / month** (Google Analytics 4, consent-gated).
- **Third-Party Client Tooling:** Explicitly **excluded** from Vince AI package prices (clients pay their own Microsoft 365, Make, Zapier, HubSpot, or LLM API bills directly, keeping Vince AI gross margins predictable and avoiding pass-through liability).

---

## 3. Illustrative Monthly Revenue Scenarios (Planning Models Only)

| Scenario | Monthly Mix | Gross Revenue | Notes |
|---|---|---|---|
| **Baseline (Early Launch)** | 2× £295 Reviews + 1× £1,500 Small Business Automation | **£2,090 / mo** | Covers solo/lean delivery with £0 infra overhead |
| **Target SME Run-Rate** | 2× £295 Reviews + 1× £3,500 Audit + 1× £1,850 Retainer | **£5,940 / mo** | Balanced mix of diagnostic, build, and recurring |
| **Growth Capacity** | 1× £9,000 Sprint + 2× £1,850 Retainers + 2× £295 Reviews | **£13,290 / mo** | Approaching £90,000 rolling 12-month VAT threshold — requires VAT registration monitoring |

---

## 4. Financial Controls & Invoicing Rules

1. **No Online Card Checkout:** All engagements are scoped in writing and invoiced directly by Vince AI Ltd.
2. **Stage 2 Payment Gate:** £295 Workflow & Booking Review work begins only after walkthrough completion and cleared payment.
3. **Stage 3 Milestone Billing:** Projects ≥ £1,500 require written scope sign-off and milestone/deposit terms (e.g., 50% upfront, 50% on handover) before build start.
4. **LLM Cost Ceilings:** Client AI workflows must include hard token/spend caps in client-owned accounts so Vince AI never absorbs unbounded API bills.
