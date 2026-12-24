/**
 * Cloudflare Pages Function: GET /api/enterprise/dashboard
 * Authenticated centralized telemetry from D1 ENQUIRIES_DB.
 * Roles permitted: ceo, operator, viewer.
 */
import { authenticateActor, hasRole, ROLES, getSystemControls, recordAudit } from '../../../enterprise/governance.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const actor = await authenticateActor(request, env);

  if (!hasRole(actor, [ROLES.CEO, ROLES.OPERATOR, ROLES.VIEWER])) {
    return json({ ok: false, error: 'Unauthorized. Provide a valid Bearer token.' }, 401);
  }
  if (!env.ENQUIRIES_DB) {
    return json({ ok: false, error: 'ENQUIRIES_DB binding is not configured.' }, 503);
  }

  try {
    const db = env.ENQUIRIES_DB;
    const controls = await getSystemControls(db);
    const [enquiries, qualifications, tasks, approvals, audits, memory, discovered, deadLetters, reports, revenue] = await Promise.all([
      db.prepare('SELECT lead_id, submitted_at, company_name, service_interest, utm_source, status FROM enquiries ORDER BY id DESC LIMIT 20').all(),
      db.prepare('SELECT lead_id, company_name, fit_score, fit_tier, recommended_stage, recommended_package, qualification_status, crm_synced FROM prospect_qualifications ORDER BY id DESC LIMIT 20').all(),
      db.prepare('SELECT task_id, assigned_agent, task_type, status, attempts, max_attempts, error_message, updated_at FROM agent_tasks ORDER BY id DESC LIMIT 25').all(),
      db.prepare('SELECT approval_id, task_id, requested_by, action_type, target_ref, summary, status, created_at, reviewed_by FROM approval_queue ORDER BY id DESC LIMIT 20').all(),
      db.prepare('SELECT event_id, actor, role, action, target, status, tokens_used, created_at FROM audit_logs ORDER BY id DESC LIMIT 30').all(),
      db.prepare('SELECT namespace, mem_key, mem_value_json, updated_by, updated_at FROM agent_memory ORDER BY updated_at DESC LIMIT 15').all(),
      db.prepare('SELECT prospect_id, company_name, domain, fit_score, fit_tier, outreach_status, follow_up_at FROM discovered_prospects ORDER BY id DESC LIMIT 15').all(),
      db.prepare('SELECT task_id, assigned_agent, task_type, error_message, attempts, moved_at FROM dead_letter_tasks ORDER BY id DESC LIMIT 10').all(),
      db.prepare('SELECT report_date, summary_json, created_at FROM daily_executive_reports ORDER BY id DESC LIMIT 7').all(),
      db.prepare('SELECT status, SUM(amount_gbp) AS total_gbp, COUNT(*) AS count FROM revenue_ledger GROUP BY status').all()
    ]);

    await recordAudit(db, { actor: actor.actor, role: actor.role, action: 'dashboard_viewed', target: 'enterprise_dashboard', status: 'ok' });

    return json({
      ok: true,
      actor: { actor: actor.actor, role: actor.role },
      controls,
      enquiries: enquiries.results || [],
      qualifications: qualifications.results || [],
      tasks: tasks.results || [],
      approvals: approvals.results || [],
      audits: audits.results || [],
      memory: memory.results || [],
      discovered: discovered.results || [],
      deadLetters: deadLetters.results || [],
      reports: reports.results || [],
      revenue: revenue.results || []
    });
  } catch (err) {
    return json({ ok: false, error: 'Failed to query enterprise dashboard.' }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
