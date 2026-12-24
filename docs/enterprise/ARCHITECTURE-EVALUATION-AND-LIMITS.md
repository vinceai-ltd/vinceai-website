# Architecture Evaluation, Free-Tier Limits & Licensing — Vince AI Ltd

**Objective:** Select the simplest sustainable multi-agent enterprise operating system targeting **£0 additional monthly expenditure**, capable of unattended cloud scheduling without requiring the CEO's computer to remain switched on.

---

## 1. Platform & Framework Evaluation

| Option | License | £0 Unattended Cloud Execution? | Strengths | Why Selected / Rejected for Vince AI |
|---|---|---|---|---|
| **Cloudflare Workers + D1 + Workers AI + Cron Triggers** *(Selected)* | Commercial use permitted on Free tier; open-source runtime code | **Yes** — runs 24/7 on Cloudflare edge without CEO's laptop | Zero server management, native D1 SQLite persistence, built-in Cron Triggers, Workers AI zero-training on standard tiers, shares existing `vinceai-website` repo | **Selected** as the simplest sustainable £0/month architecture |
| **Cloudflare Workflows** | Cloudflare Free/Paid feature | Yes (durable steps) | Built-in step retries & sleep | Not required yet; our D1 `agent_tasks` queue with exponential backoff (`max_attempts = 3`) provides full SQL-inspectable retries on Free tier |
| **Paperclip AI** | MIT License (self-hosted); Paperclip Cloud is invite-only beta | **No** without paid VM/VPS (needs Node + PostgreSQL host) | Rich agent control-plane UI | Rejected for £0 phase: requires hosting a persistent server + Postgres and separate LLM API billing |
| **Google ADK (Agent Development Kit)** | Apache 2.0 | Partial (needs Cloud Run / Vertex AI billing or free-tier quota) | Strong multi-agent SDK in Python/TS | Rejected as primary runtime: adds GCP deployment & billing surface outside existing Cloudflare stack |
| **CrewAI** | MIT (framework); CrewAI AMP Basic Free = 50 executions/mo | **No** (AMP free cap is 50 runs/mo; self-hosted needs Python server) | Fast Python multi-agent prototyping | Rejected: 50/mo cloud cap or requires hosting a persistent Python container |
| **n8n** | Sustainable Use License (SUL, fair-code); Cloud has no permanent free tier (~$20–$24/mo) | **No** on n8n Cloud; self-hosted requires persistent VPS | Visual workflow builder | Rejected: no permanent free cloud tier and SUL restricts multi-tenant client offering |

---

## 2. Verified Cloudflare Free-Tier Limits & Hard Constraints

1. **Cloudflare Workers / Pages Functions:** `100,000` requests/day, `10 ms` CPU time per invocation, `128 MB` RAM, `50` subrequests/invocation. Commercial use is permitted. Exceeding daily limits causes hard failures until `00:00 UTC`.
2. **Cloudflare D1:** Up to `10` databases, `5 GB` storage, `5,000,000` row reads/day, `100,000` row writes/day. Commercial use is permitted; hard limits enforced daily.
3. **Cloudflare Workers AI:** `10,000` Neurons/day shared across models/apps on the account; ~`300 RPM` on supported free text-generation models. Data sent to Workers AI on standard tiers is **not** used to train Cloudflare or third-party foundational models.
4. **Cloudflare Cron Triggers:** Up to `3` Cron Triggers per Worker script on the Free plan (minimum 1-minute interval). Native Cron Triggers do **not** provide automatic retries on failure — mitigated by our D1 `agent_tasks` retry/backoff queue and `operations` health check.
5. **Upgrade Threshold:** Moving to the Cloudflare Workers Paid plan (`$5/month` base) is recommended as soon as sustained production traffic approaches daily free-tier ceilings.
