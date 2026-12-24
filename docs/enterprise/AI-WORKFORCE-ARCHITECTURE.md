# AI Workforce Architecture & Governance — Vince AI Ltd

**Company:** Vince AI Ltd (Company No. 17307271)  
**Design Principle:** *Deterministic engineering first; scoped AI with human-in-the-loop gates and hard cost ceilings where language understanding is genuinely required.*

---

## 1. Architecture Tiers (Zero-Hype, Production-Safe)

| Layer | Role | Technology / Pattern | Governance & Safety Control |
|---|---|---|---|
| **Layer 1: Deterministic Intake & Routing** | Capture forms, validate fields, deduplicate, route to CRM/inbox | HTML5 + `assets/js/main.js`, Web3Forms, `/api/enquiry` (Cloudflare Pages Function + D1), `WebsiteEnquiriesWebhook.gs` | Honeypot, 15s duplicate guard, formula-injection escaping, server-side input length/email validation |
| **Layer 2: Grounded Knowledge Assistant (Live)** | Answer visitor questions about Vince AI services, pricing, and VAT accurately | `/api/chat` (`functions/api/chat.js`) + D1 `knowledge_base` (`db/seed.sql`) + Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) | Strict system prompt grounding to D1 rows, `max_tokens: 220`, `temperature: 0.2`, automatic deterministic D1 fallback if AI binding is unavailable, interaction logging to `chat_messages` |
| **Layer 3: Client Automation Agents** | Document parsing, enquiry triage, draft follow-ups, booking classification | Scoped LLM extraction + deterministic APIs (HubSpot, Zoho, Odoo, Microsoft 365, PostgreSQL) | Confidence thresholds route uncertain items to human approval queues; zero model training on client payloads |
| **Layer 4: Performance Intelligence** | Turn operational events into management decisions | SQL ETL pipelines + Power BI dashboards + GA4 (consent-gated) | Canonical KPI definitions, row-level security, zero PII in analytics |

---

## 2. Internal AI-Assisted Delivery Workflow (Human-Supervised)

1. **Triage & Prep Agent Pattern:** Summarises inbound enquiry context and maps it against `config/packages.json` rules — **human engineer** approves and sends the reply.
2. **Documentation & SOP Pattern:** Drafts plain-English handover docs from repo/schema definitions — **human engineer** verifies every endpoint, field name, and exclusion before client delivery.
3. **Evaluation & Regression Gate:** Every client AI workflow ships with a test set of real edge cases (malformed inputs, missing fields, out-of-scope requests) that must pass before prompt or model updates go live.

---

## 3. Hard Guardrails

- **No Autonomous External Comms or Payments:** AI agents never send unreviewed customer emails, modify billing/invoices, or execute payments.
- **No Unbounded Spend:** Every LLM integration enforces `max_tokens`, rate limits, and provider-level monthly spend caps.
- **Auditability:** `/api/chat` logs `session_id`, `matched_slugs`, and `model_used` into D1 `chat_messages` (`db/schema.sql`) for quality review without storing visitor PII.
