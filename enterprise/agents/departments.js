/**
 * Vince AI Departmental Agents (Strategy, Discovery, Engineering, Finance, HR, Customer Success, Compliance)
 * Explicitly distinguishes `deterministic` rules from `ai_with_deterministic_fallback`.
 */
import { setMemory, sendAgentMessage } from '../runtime.js';
import { requestApproval, recordAudit, recordTokenUsage } from '../governance.js';
import { scoreProspect } from './specialists.js';

export const DEPARTMENT_CATALOG = [
  { id: 'coordinator', department: 'Executive Coordination', executionMode: 'deterministic', owner: 'AI Executive Coordinator' },
  { id: 'strategy', department: 'Business Strategy & Intelligence', executionMode: 'ai_with_deterministic_fallback', owner: 'Strategy Agent' },
  { id: 'discovery', department: 'Autonomous Prospect Discovery', executionMode: 'deterministic', owner: 'Discovery Agent' },
  { id: 'research', department: 'Prospect Research & Qualification', executionMode: 'deterministic', owner: 'Research Agent' },
  { id: 'sales', department: 'Sales & Business Development', executionMode: 'deterministic', owner: 'Sales Agent' },
  { id: 'proposal', department: 'Proposal Preparation', executionMode: 'ai_with_deterministic_fallback', owner: 'Proposal Agent' },
  { id: 'marketing', department: 'Marketing & Branding', executionMode: 'deterministic', owner: 'Marketing Agent' },
  { id: 'engineering', department: 'Engineering & Project Delivery', executionMode: 'deterministic', owner: 'Engineering Agent' },
  { id: 'finance', department: 'Finance & Revenue Monitoring', executionMode: 'deterministic', owner: 'Finance Agent' },
  { id: 'hr', department: 'HR & Workforce Coordination', executionMode: 'deterministic', owner: 'HR Agent' },
  { id: 'customer_success', department: 'Customer Success', executionMode: 'deterministic', owner: 'Customer Success Agent' },
  { id: 'compliance', department: 'Legal, Security & Compliance', executionMode: 'deterministic', owner: 'Compliance Agent' },
  { id: 'operations', department: 'Operations & SLA Health', executionMode: 'deterministic', owner: 'Operations Agent' }
];

export async function runDiscoveryAgent(db, task, env = {}) {
  const payload = JSON.parse(task.payload_json || '{}');
  let candidates = Array.isArray(payload.candidates) ? payload.candidates : [];

  // Optional permitted UK Companies House API lookup if explicitly configured
  if (!candidates.length && env.COMPANIES_HOUSE_API_KEY && payload.searchQuery) {
    try {
      const auth = btoa(`${env.COMPANIES_HOUSE_API_KEY}:`);
      const res = await fetch(
        `https://api.company-information.service.gov.uk/search/companies?q=${encodeURIComponent(payload.searchQuery)}&items_per_page=5`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      if (res.ok) {
        const data = await res.json();
        candidates = (data.items || [])
          .filter((c) => c.company_status === 'active')
          .map((c) => ({
            company_name: c.title,
            domain: `${String(c.company_number || '').toLowerCase()}.companieshouse.uk`,
            sector: 'UK Registered Business',
            source: 'companies_house_public_api',
            problem_signal: 'Active UK company matched permitted sector query'
          }));
      }
    } catch {
      // Fail closed without inventing prospects
    }
  }

  const discovered = [];
  const skippedDuplicates = [];

  for (const c of candidates) {
    const domain = String(c.domain || '').toLowerCase().trim();
    const companyName = String(c.company_name || '').trim();
    if (!domain || !companyName) continue;

    // Duplicate check against enquiries and discovered_prospects
    const existingDisc = await db.prepare('SELECT prospect_id FROM discovered_prospects WHERE domain = ?').bind(domain).first();
    const existingEnq = await db.prepare('SELECT lead_id FROM enquiries WHERE lower(business_email) LIKE ?').bind(`%@${domain}`).first();
    if (existingDisc || existingEnq) {
      skippedDuplicates.push(domain);
      continue;
    }

    const evalRes = scoreProspect({
      business_email: `contact@${domain}`,
      company_name: companyName,
      industry: c.sector || '',
      business_problem: c.problem_signal || '',
      service_interest: c.service_interest || ''
    });

    const prospectId = 'PRS-' + crypto.randomUUID().slice(0, 8).toUpperCase();
    const followUpAt = new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10);

    await db.prepare(
      `INSERT INTO discovered_prospects
        (prospect_id, company_name, domain, sector, source, fit_score, fit_tier, outreach_status, follow_up_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'draft_pending_approval', ?, ?)`
    ).bind(
      prospectId,
      companyName,
      domain,
      String(c.sector || ''),
      String(c.source || 'authorized_directory'),
      evalRes.score,
      evalRes.fitTier,
      followUpAt,
      String(c.problem_signal || '')
    ).run();

    const outreachDraft = [
      `Subject: Practical workflow automation for ${companyName}`,
      `Drafted for CEO approval (never auto-sent).`,
      `Target: ${companyName} (${domain}) — Fit: ${evalRes.fitTier} (${evalRes.score}/100).`,
      `Recommended Entry: ${evalRes.recommendedStage} (${evalRes.recommendedPackage}).`,
      `Follow-up scheduled: ${followUpAt}.`
    ].join('\n');

    const approvalId = await requestApproval(db, {
      taskId: task.task_id,
      requestedBy: 'discovery',
      actionType: 'send_outreach_draft',
      targetRef: prospectId,
      summary: `Outreach draft for ${companyName} (${evalRes.fitTier} fit)`,
      payload: { prospectId, companyName, domain, followUpAt, outreachDraft }
    });

    discovered.push({ prospectId, companyName, domain, fitTier: evalRes.fitTier, approvalId });
  }

  const out = { executionMode: 'deterministic', discoveredCount: discovered.length, skippedDuplicates, discovered };
  await setMemory(db, 'discovery', 'last_run', out, 'discovery');
  await recordAudit(db, { actor: 'discovery', role: 'agent', action: 'prospect_discovery', target: 'discovered_prospects', status: 'ok', detail: out });
  return out;
}

export async function runFinanceAgent(db) {
  const { results } = await db.prepare('SELECT status, SUM(amount_gbp) AS total, COUNT(*) AS cnt FROM revenue_ledger GROUP BY status').all();
  const byStatus = {};
  for (const r of results || []) byStatus[r.status] = { totalGbp: Number(r.total || 0), count: Number(r.cnt || 0) };

  const collected = (byStatus.collected && byStatus.collected.totalGbp) || 0;
  const invoiced = (byStatus.invoiced && byStatus.invoiced.totalGbp) || 0;
  const pipeline = (byStatus.pipeline && byStatus.pipeline.totalGbp) || 0;
  const rolling12m = collected + invoiced;
  const vatThresholdGbp = 90000;

  const summary = {
    executionMode: 'deterministic',
    checkedAt: new Date().toISOString(),
    pipelineGbp: pipeline,
    invoicedGbp: invoiced,
    collectedGbp: collected,
    rolling12mRecognisedGbp: rolling12m,
    vatThresholdGbp,
    vatThresholdWarning: rolling12m >= vatThresholdGbp * 0.8,
    vatPolicy: 'Vince AI Ltd is not currently VAT registered. VAT is not charged.'
  };
  await setMemory(db, 'finance', 'revenue_summary', summary, 'finance');
  await recordAudit(db, { actor: 'finance', role: 'agent', action: 'revenue_monitor', target: 'revenue_ledger', status: 'ok', detail: summary });
  return summary;
}

export async function runEngineeringAgent(db) {
  const dead = await db.prepare('SELECT COUNT(*) AS c FROM dead_letter_tasks').first();
  const active = await db.prepare(`SELECT COUNT(*) AS c FROM agent_tasks WHERE status IN ('pending','running')`).first();
  const out = {
    executionMode: 'deterministic',
    checkedAt: new Date().toISOString(),
    deadLetterCount: Number((dead && dead.c) || 0),
    activeQueueCount: Number((active && active.c) || 0),
    deliveryReady: Number((dead && dead.c) || 0) === 0
  };
  await setMemory(db, 'engineering', 'delivery_health', out, 'engineering');
  await recordAudit(db, { actor: 'engineering', role: 'agent', action: 'engineering_check', target: 'agent_tasks', status: 'ok', detail: out });
  return out;
}

export async function runHrAgent(db) {
  const openTasks = await db.prepare(`SELECT assigned_agent, COUNT(*) AS c FROM agent_tasks WHERE status IN ('pending','running') GROUP BY assigned_agent`).all();
  const activeHumans = await db.prepare(`SELECT COUNT(*) AS c FROM human_workforce WHERE employment_status = 'active'`).first();
  const openHumanTasks = await db.prepare(`SELECT COUNT(*) AS c FROM human_assignments WHERE status = 'open'`).first();
  const out = {
    executionMode: 'deterministic',
    checkedAt: new Date().toISOString(),
    verifiedActiveHumanStaff: Number((activeHumans && activeHumans.c) || 0),
    openHumanAssignments: Number((openHumanTasks && openHumanTasks.c) || 0),
    agentBacklog: openTasks.results || []
  };
  await setMemory(db, 'hr', 'workforce_coordination', out, 'hr');
  await recordAudit(db, { actor: 'hr', role: 'agent', action: 'workforce_sync', target: 'human_workforce', status: 'ok' });
  return out;
}

export async function runCustomerSuccessAgent(db) {
  const delivered = await db.prepare(`SELECT COUNT(*) AS c FROM enquiries WHERE status IN ('Delivered & Handed Over','Won — In Delivery')`).first();
  const out = {
    executionMode: 'deterministic',
    checkedAt: new Date().toISOString(),
    activeDeliveryAccounts: Number((delivered && delivered.c) || 0),
    warrantyPolicy: '14-day (Small Business Automation) / 30-day (Automation Sprint)'
  };
  await setMemory(db, 'customer_success', 'retention_status', out, 'customer_success');
  await recordAudit(db, { actor: 'customer_success', role: 'agent', action: 'cs_check', target: 'enquiries', status: 'ok' });
  return out;
}

export async function runComplianceAgent(db) {
  const unconsented = await db.prepare('SELECT COUNT(*) AS c FROM enquiries WHERE consent_granted != 1').first();
  const pendingApprovals = await db.prepare(`SELECT COUNT(*) AS c FROM approval_queue WHERE status = 'pending'`).first();
  const out = {
    executionMode: 'deterministic',
    checkedAt: new Date().toISOString(),
    unconsentedEnquiries: Number((unconsented && unconsented.c) || 0),
    pendingApprovals: Number((pendingApprovals && pendingApprovals.c) || 0),
    gdprCompliant: Number((unconsented && unconsented.c) || 0) === 0
  };
  await setMemory(db, 'compliance', 'gdpr_security_posture', out, 'compliance');
  await recordAudit(db, { actor: 'compliance', role: 'agent', action: 'compliance_audit', target: 'enquiries', status: out.gdprCompliant ? 'ok' : 'alert', detail: out });
  return out;
}

export async function runStrategyAgent(db, task, env = {}) {
  const enquiriesCount = await db.prepare('SELECT COUNT(*) AS c FROM enquiries').first();
  const qualsCount = await db.prepare('SELECT COUNT(*) AS c FROM prospect_qualifications').first();
  const discCount = await db.prepare('SELECT COUNT(*) AS c FROM discovered_prospects').first();
  const approvalsPending = await db.prepare(`SELECT COUNT(*) AS c FROM approval_queue WHERE status = 'pending'`).first();

  const reportDate = new Date().toISOString().slice(0, 10);
  const baseSummary = {
    reportDate,
    executionMode: 'deterministic',
    totalEnquiries: Number((enquiriesCount && enquiriesCount.c) || 0),
    qualifiedProspects: Number((qualsCount && qualsCount.c) || 0),
    discoveredProspects: Number((discCount && discCount.c) || 0),
    pendingCeoApprovals: Number((approvalsPending && approvalsPending.c) || 0),
    narrative: 'Deterministic executive brief generated from live D1 operational tables.'
  };

  let tokensUsed = 0;
  if (env.AI && typeof env.AI.run === 'function') {
    try {
      const aiRes = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          { role: 'system', content: 'Summarise these operational numbers in 2 concise UK English sentences for the CEO. Do not invent any metrics.' },
          { role: 'user', content: JSON.stringify(baseSummary) }
        ],
        max_tokens: 120,
        temperature: 0.2
      });
      if (aiRes && typeof aiRes.response === 'string' && aiRes.response.trim()) {
        baseSummary.narrative = aiRes.response.trim();
        baseSummary.executionMode = 'ai_with_deterministic_fallback';
        tokensUsed = 120;
        await recordTokenUsage(db, tokensUsed);
      }
    } catch {
      // Keep deterministic narrative
    }
  }

  await db.prepare(
    `INSERT INTO daily_executive_reports (report_date, summary_json)
     VALUES (?, ?)
     ON CONFLICT(report_date) DO UPDATE SET summary_json = excluded.summary_json, created_at = datetime('now')`
  ).bind(reportDate, JSON.stringify(baseSummary)).run();

  await setMemory(db, 'strategy', 'latest_executive_report', baseSummary, 'strategy');
  await sendAgentMessage(db, {
    fromAgent: 'strategy',
    toAgent: 'coordinator',
    taskId: task.task_id,
    subject: `Daily executive report ready (${reportDate})`,
    body: baseSummary
  });
  await recordAudit(db, { actor: 'strategy', role: 'agent', action: 'daily_executive_report', target: reportDate, status: 'ok', tokensUsed });
  return baseSummary;
}
