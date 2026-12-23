# Revenue Readiness Audit — Vince AI Ltd

**Date:** 23 December 2026  
**Objective:** Assess whether `vinceai-website` (`feature/vinceai-revenue-recovery`) can capture enquiries, record leads securely, support follow-ups, attribute sources, convert visitors into discovery calls, and support acquiring the first paying customer within 7 days.

---

## Capability Assessment

| Revenue Requirement | Current State | Evidence | Remaining Blocker |
|---|---|---|---|
| **Understand Vince AI within 5 seconds** | Ready | `index.html` hero (`Better Software. Smarter Operations. More Time to Grow.`) + Connected Operations Flow visual | None |
| **Identify relevant business problem** | Ready | 6 interactive problem cards on `index.html` + 9 dedicated landing pages | None |
| **Credible commercial offers & pricing** | Ready for scoping | `pricing.html` + `config/packages.json` (£0, £295, From £750, From £1,500, From £3,500, From £9,000, From £1,850/mo) | CEO approval of proposed prices & VAT wording |
| **Verified proof of capability** | Ready | `case-studies.html` with GlobalRSD (`globalrsd.co.uk`) verbatim quote & Nawins Education (`nawinseducation.com`) summary | Nawins Education sign-off needed before publishing metrics/screenshots |
| **Capture customer enquiries** | Ready locally | `book-consultation.html` & `contact.html` with validation, honeypot, 15s duplicate guard, attribution | Live Web3Forms delivery test to `hello@vinceai.co.uk` after deploy |
| **Record leads securely & attribute sources** | Ready locally | `WebsiteEnquiriesWebhook.gs` (19-column `Website Enquiries` tab, formula injection protection) + `crm-webhook.test.mjs` (4/4 pass) | Live Apps Script deployment & live Sheet header check |
| **Convert visitors into meetings & paid £295 reviews** | Ready | Primary CTA `Request a Free Consultation` across all 31 pages + interactive `/workflow-review` demo | Production deployment + manual 15-min call scheduling & invoicing |
