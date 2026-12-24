/**
 * Vince AI Specialist Agents:
 * - research: Automated prospect research & ICP qualification (permitted sources only)
 * - sales: Discovery prep & Stage 1/2/3 routing
 * - proposal: Fixed-scope proposal drafting (always gated by human approval)
 * - marketing: Attribution & content/outreach intelligence
 * - operations: SLA monitoring, task health, and delivery readiness
 */
import { setMemory, enqueueTask, sendAgentMessage } from '../runtime.js';
import { requestApproval, recordAudit } from '../governance.js';

const PACKAGE_CATALOG = {
  'discovery-consultation': { name: 'Free Discovery Consultation', price: '£0', stage: 'Stage 1', timeline: '15 minutes' },
  'workflow-review': { name: 'Workflow & Booking Review', price: '£295', stage: 'Stage 2', timeline: '2 working days after walkthrough & payment' },
  'digital-process-assessment': { name: 'Digital Process Assessment', price: 'From £750', stage: 'Stage 3', timeline: '3 to 4 working days' },
  'small-business-automation': { name: 'Small Business Automation', price: 'From £1,500', stage: 'Stage 3', timeline: '5 to 10 working days' },
  'ai-readiness-audit': { name: 'AI Readiness Audit', price: 'From £3,500', stage: 'Stage 3', timeline: '5 working days' },
  'automation-sprint': { name: 'Automation Sprint', price: 'From £9,000', stage: 'Stage 3', timeline: '2 weeks' },
  'managed-technology-support': { name: 'Managed Technology Support', price: 'From £1,850/month', stage: 'Stage 3', timeline: 'Monthly rolling or quarterly' }
};

function extractDomain(email = '') {
  const parts = String(email).toLowerCase().split('@');
  if (parts.length !== 2) return '';
  const dom = parts[1].trim();
  const freeMail = new Set(['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com']);
  return freeMail.has(dom) ? '' : dom;
}

export function scoreProspect(enquiry) {
  const text = `${enquiry.business_problem || ''} ${enquiry.industry || ''} ${enquiry.service_interest || ''}`.toLowerCase();
  let score = 35;
  const signals = [];

  if (extractDomain(enquiry.business_email)) {
    score += 15;
    signals.push('corporate_domain');
  }
  if (/training|education|conference|consultancy|service|agency|recruitment|legal|accounting/.test(text)) {
    score += 15;
    signals.push('target_service_sector');
  }
  if (/manual|spreadsheet|crm|hubspot|zoho|odoo|microsoft 365|enquir|booking|follow-up|follow up|automate|power bi/.test(text)) {
    score += 20;
    signals.push('clear_operational_pain');
  }
  if (/£9,000|£2,500|sprint|audit|workflow-review|295|1,500|3,500/.test(`${enquiry.budget || ''} ${enquiry.service_interest || ''}`.toLowerCase())) {
    score += 15;
    signals.push('commercial_intent');
  }

  score = Math.min(100, score);
  const fitTier = score >= 75 ? 'high' : score >= 55 ? 'medium' : 'low';

  let recommendedPackage = 'discovery-consultation';
  if (/workflow-review|295|missed|booking|enquir/.test(text)) recommendedPackage = 'workflow-review';
  else if (/sprint|9,000|portal|custom/.test(text)) recommendedPackage = 'automation-sprint';
  else if (/audit|3,500|gdpr|readiness/.test(text)) recommendedPackage = 'ai-readiness-audit';
  else if (/crm|hubspot|zoho|odoo|sap|system/.test(text)) recommendedPackage = 'digital-process-assessment';
  else if (/automate|1,500/.test(text)) recommendedPackage = 'small-business-automation';
  else if (/retainer|support|1,850/.test(text)) recommendedPackage = 'managed-technology-support';

  const pkg = PACKAGE_CATALOG[recommendedPackage] || PACKAGE_CATALOG['discovery-consultation'];
  return { score, fitTier, signals, recommendedPackage, recommendedStage: pkg.stage };
}

export async function runResearchAgent(db, task, env = {}) {
  const payload = JSON.parse(task.payload_json || '{}');
  const leadId = payload.lead_id;
  const enquiry = await db.prepare('SELECT * FROM enquiries WHERE lead_id = ?').bind(leadId).first();
  if (!enquiry) throw new Error(`Enquiry ${leadId} not found.`);

  const domain = extractDomain(enquiry.business_email);
  const evalResult = scoreProspect(enquiry);
  const summary = `Domain: ${domain || 'freemail'}; Fit: ${evalResult.fitTier} (${evalResult.score}/100); Signals: ${evalResult.signals.join(', ') || 'none'}; Recommended: ${evalResult.recommendedPackage}.`;

  await db.prepare(
    `INSERT INTO prospect_qualifications
      (lead_id, company_name, domain, fit_score, fit_tier, recommended_stage, recommended_package, research_summary, qualification_status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'researched', datetime('now'))
     ON CONFLICT(lead_id) DO UPDATE SET
       fit_score = excluded.fit_score,
       fit_tier = excluded.fit_tier,
       recommended_stage = excluded.recommended_stage,
       recommended_package = excluded.recommended_package,
       research_summary = excluded.research_summary,
       qualification_status = 'researched',
       updated_at = datetime('now')`
  ).bind(
    leadId,
    enquiry.company_name,
    domain,
    evalResult.score,
    evalResult.fitTier,
    evalResult.recommendedStage,
    evalResult.recommendedPackage,
    summary
  ).run();

  await setMemory(db, 'prospects', leadId, {
    leadId,
    company: enquiry.company_name,
    domain,
    ...evalResult,
    summary
  }, 'research');

  const salesTaskId = await enqueueTask(db, {
    parentTaskId: task.task_id,
    assignedAgent: 'sales',
    taskType: 'qualify_and_route',
    priority: evalResult.fitTier === 'high' ? 1 : 3,
    payload: { lead_id: leadId }
  });

  await sendAgentMessage(db, {
    fromAgent: 'research',
    toAgent: 'sales',
    taskId: salesTaskId,
    subject: `Prospect researched: ${enquiry.company_name} (${evalResult.fitTier})`,
    body: { leadId, ...evalResult }
  });

  await recordAudit(db, {
    actor: 'research',
    role: 'agent',
    action: 'prospect_researched',
    target: leadId,
    status: 'ok',
    detail: evalResult
  });

  return { leadId, ...evalResult, nextTaskId: salesTaskId };
}

export async function runSalesAgent(db, task) {
  const payload = JSON.parse(task.payload_json || '{}');
  const leadId = payload.lead_id;
  const qual = await db.prepare('SELECT * FROM prospect_qualifications WHERE lead_id = ?').bind(leadId).first();
  if (!qual) throw new Error(`Qualification ${leadId} missing.`);

  await db.prepare(`UPDATE enquiries SET status = 'Qualified' WHERE lead_id = ?`).bind(leadId).run();
  await db.prepare(`UPDATE prospect_qualifications SET qualification_status = 'qualified', updated_at = datetime('now') WHERE lead_id = ?`).bind(leadId).run();

  let proposalTaskId = null;
  if (qual.fit_tier === 'high' || qual.fit_tier === 'medium') {
    proposalTaskId = await enqueueTask(db, {
      parentTaskId: task.task_id,
      assignedAgent: 'proposal',
      taskType: 'draft_scope_proposal',
      priority: 2,
      payload: { lead_id: leadId, package_id: qual.recommended_package }
    });
    await sendAgentMessage(db, {
      fromAgent: 'sales',
      toAgent: 'proposal',
      taskId: proposalTaskId,
      subject: `Draft proposal for ${qual.company_name}`,
      body: { leadId, packageId: qual.recommended_package }
    });
  }

  await recordAudit(db, {
    actor: 'sales',
    role: 'agent',
    action: 'lead_qualified',
    target: leadId,
    status: 'ok',
    detail: { fitTier: qual.fit_tier, proposalTaskId }
  });

  return { leadId, qualified: true, proposalTaskId };
}

export async function runProposalAgent(db, task, env = {}) {
  const payload = JSON.parse(task.payload_json || '{}');
  const leadId = payload.lead_id;
  const enquiry = await db.prepare('SELECT * FROM enquiries WHERE lead_id = ?').bind(leadId).first();
  const qual = await db.prepare('SELECT * FROM prospect_qualifications WHERE lead_id = ?').bind(leadId).first();
  if (!enquiry || !qual) throw new Error(`Lead ${leadId} missing for proposal.`);

  const pkg = PACKAGE_CATALOG[qual.recommended_package] || PACKAGE_CATALOG['workflow-review'];
  let draftText = [
    `Proposal Draft for ${enquiry.company_name} (${enquiry.full_name})`,
    `Recommended Offer: ${pkg.name} (${pkg.stage}) — ${pkg.price} (${pkg.timeline})`,
    `Problem Summary: ${enquiry.business_problem}`,
    `VAT Note: Vince AI Ltd is not currently VAT registered. VAT is not charged.`,
    `Next Step: Human CEO review required before emailing client or issuing invoice.`
  ].join('\n');

  let tokensUsed = 0;
  if (env.AI && typeof env.AI.run === 'function') {
    try {
      const aiRes = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          { role: 'system', content: 'Draft a concise 90-word UK B2B scope summary in British English. State exact package price, timeline, and that Vince AI Ltd is not currently VAT registered (VAT is not charged). Do not invent metrics.' },
          { role: 'user', content: draftText }
        ],
        max_tokens: 180,
        temperature: 0.2
      });
      if (aiRes && typeof aiRes.response === 'string' && aiRes.response.trim()) {
        draftText = aiRes.response.trim();
        tokensUsed = 180;
      }
    } catch {
      // Deterministic fallback already populated
    }
  }

  const approvalId = await requestApproval(db, {
    taskId: task.task_id,
    requestedBy: 'proposal',
    actionType: 'send_proposal_draft',
    targetRef: leadId,
    summary: `${pkg.name} (${pkg.price}) draft for ${enquiry.company_name}`,
    payload: { leadId, email: enquiry.business_email, packageId: qual.recommended_package, draftText }
  });

  await db.prepare(`UPDATE enquiries SET status = 'Proposal Pending Approval' WHERE lead_id = ?`).bind(leadId).run();
  await recordAudit(db, {
    actor: 'proposal',
    role: 'agent',
    action: 'proposal_drafted_for_approval',
    target: approvalId,
    status: 'awaiting_approval',
    tokensUsed
  });

  return { leadId, approvalId, status: 'awaiting_approval' };
}

export async function runMarketingAgent(db, task) {
  const { results: bySource } = await db.prepare(
    `SELECT COALESCE(NULLIF(utm_source, ''), 'direct') AS source, COUNT(*) AS count
     FROM enquiries GROUP BY source ORDER BY count DESC`
  ).all();
  const { results: byService } = await db.prepare(
    `SELECT COALESCE(NULLIF(service_interest, ''), 'unspecified') AS service, COUNT(*) AS count
     FROM enquiries GROUP BY service ORDER BY count DESC`
  ).all();

  const summary = { generatedAt: new Date().toISOString(), bySource: bySource || [], byService: byService || [] };
  await setMemory(db, 'marketing', 'attribution_summary', summary, 'marketing');
  await recordAudit(db, { actor: 'marketing', role: 'agent', action: 'attribution_rollup', target: 'enquiries', status: 'ok' });
  return summary;
}

export async function runOperationsAgent(db, task) {
  const pendingApprovals = await db.prepare(`SELECT COUNT(*) AS c FROM approval_queue WHERE status = 'pending'`).first();
  const failedTasks = await db.prepare(`SELECT COUNT(*) AS c FROM agent_tasks WHERE status = 'failed'`).first();
  const openLeads = await db.prepare(`SELECT COUNT(*) AS c FROM enquiries WHERE status = 'New Enquiry'`).first();

  const health = {
    checkedAt: new Date().toISOString(),
    pendingApprovals: Number((pendingApprovals && pendingApprovals.c) || 0),
    failedTasks: Number((failedTasks && failedTasks.c) || 0),
    openNewEnquiries: Number((openLeads && openLeads.c) || 0)
  };
  await setMemory(db, 'operations', 'health', health, 'operations');
  await recordAudit(db, { actor: 'operations', role: 'agent', action: 'health_check', target: 'system', status: 'ok', detail: health });
  return health;
}
