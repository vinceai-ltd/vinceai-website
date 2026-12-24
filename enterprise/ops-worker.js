/**
 * Standalone Private Enterprise Worker (Ops Dashboard + APIs + 3-Trigger Cron)
 * Hosted separately from the public website for strict security isolation.
 */
import {
  authenticateActor,
  hasRole,
  ROLES,
  issueSessionToken,
  getSystemControls,
  resolveApproval,
  setKillSwitch,
  recordAudit
} from './governance.js';
import { runExecutiveCycle } from './agents/coordinator.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

const OPS_HTML = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Vince AI Staging Ops Command Center</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;margin:0;background:#f4f4f5;color:#111;line-height:1.5}
  header{background:#000;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center}
  main{max-width:1120px;margin:24px auto;padding:0 16px;display:grid;gap:16px}
  .card{background:#fff;border:1px solid #e2e2e4;border-radius:10px;padding:16px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  th,td{text-align:left;padding:8px;border-bottom:1px solid #e2e2e4}
  button{padding:8px 14px;border-radius:6px;border:1px solid #000;background:#000;color:#fff;cursor:pointer;font-weight:600}
  button.ghost{background:#fff;color:#000}
  input{padding:8px 10px;border:1px solid #c9c9cc;border-radius:6px;min-width:260px}
</style>
</head>
<body>
<header><strong>Vince AI Ltd &middot; Private CEO Command Center (Staging)</strong><span id="role-badge">Unauthenticated</span></header>
<main>
  <section class="card">
    <h2>Authenticated Session</h2>
    <form id="auth-form">
      <input type="password" id="tok" placeholder="Enter OPS_CEO_TOKEN..." autocomplete="off">
      <button type="submit">Sign In (1h HMAC Session)</button>
      <button type="button" id="run-btn" class="ghost" disabled>Run Executive Cycle</button>
      <button type="button" id="kill-btn" class="ghost" disabled>Toggle Kill Switch</button>
    </form>
    <p id="status">Enter your token to load centralized D1 data.</p>
  </section>
  <section class="grid" id="kpis"></section>
  <section class="card"><h2>Approval Queue</h2><table><thead><tr><th>ID</th><th>Agent</th><th>Summary</th><th>Status</th><th>Action</th></tr></thead><tbody id="appr"></tbody></table></section>
  <section class="card"><h2>Daily Executive Reports</h2><pre id="reports">Authenticate to view.</pre></section>
  <section class="card"><h2>Audit Logs</h2><table><thead><tr><th>Event</th><th>Actor</th><th>Action</th><th>Status</th><th>Tokens</th></tr></thead><tbody id="audits"></tbody></table></section>
</main>
<script>
(function(){
  const S=sessionStorage; let kill=false;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function load(){
    const t=S.getItem('v_ops'); if(!t) return;
    const r=await fetch('/api/enterprise/dashboard',{headers:{Authorization:'Bearer '+t}});
    const d=await r.json();
    if(!d.ok){ $('status').textContent=d.error||'Auth failed'; return; }
    kill=!!d.controls.killSwitch;
    $('role-badge').textContent='Role: '+d.actor.role;
    $('status').textContent='Connected to D1 · Runs today: '+d.controls.runsToday+'/'+d.controls.dailyRunLimit+' · Kill switch: '+(kill?'ON':'OFF');
    $('run-btn').disabled=d.actor.role==='viewer';
    $('kill-btn').disabled=d.actor.role!=='ceo';
    $('kpis').innerHTML=[
      ['Enquiries',d.enquiries.length],['Qualified',d.qualifications.length],
      ['Discovered',d.discovered.length],['Tasks',d.tasks.length],['Dead Letters',d.deadLetters.length]
    ].map(([k,v])=>'<div class="card"><strong>'+k+'</strong><div>'+v+'</div></div>').join('');
    $('appr').innerHTML=d.approvals.map(a=>'<tr><td>'+esc(a.approval_id)+'</td><td>'+esc(a.requested_by)+'</td><td>'+esc(a.summary)+'</td><td>'+esc(a.status)+'</td><td>'+
      (a.status==='pending'&&d.actor.role==='ceo'?'<button data-app="'+esc(a.approval_id)+'">Approve</button>':'-')+'</td></tr>').join('')||'<tr><td colspan="5">None</td></tr>';
    $('reports').textContent=JSON.stringify(d.reports,null,2);
    $('audits').innerHTML=d.audits.map(a=>'<tr><td>'+esc(a.event_id)+'</td><td>'+esc(a.actor)+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.status)+'</td><td>'+esc(a.tokens_used)+'</td></tr>').join('');
  }
  $('auth-form').onsubmit=async e=>{
    e.preventDefault(); const v=$('tok').value.trim(); if(!v) return;
    const r=await fetch('/api/enterprise/auth',{method:'POST',headers:{Authorization:'Bearer '+v}});
    const d=await r.json(); if(d.ok){ S.setItem('v_ops',d.token); $('tok').value=''; load(); } else $('status').textContent=d.error;
  };
  $('run-btn').onclick=async()=>{ await fetch('/api/enterprise/actions',{method:'POST',headers:{Authorization:'Bearer '+S.getItem('v_ops'),'Content-Type':'application/json'},body:JSON.stringify({action:'run_cycle'})}); load(); };
  $('kill-btn').onclick=async()=>{ await fetch('/api/enterprise/actions',{method:'POST',headers:{Authorization:'Bearer '+S.getItem('v_ops'),'Content-Type':'application/json'},body:JSON.stringify({action:'kill_switch',enabled:!kill})}); load(); };
  $('appr').onclick=async e=>{ const b=e.target.closest('[data-app]'); if(!b) return; await fetch('/api/enterprise/actions',{method:'POST',headers:{Authorization:'Bearer '+S.getItem('v_ops'),'Content-Type':'application/json'},body:JSON.stringify({action:'approve',approval_id:b.getAttribute('data-app')})}); load(); };
  load();
})();
</script></body></html>`;

export default {
  async scheduled(event, env, ctx) {
    if (!env.ENQUIRIES_DB) return;
    const isHalfHour = event.cron === '*/30 * * * *';
    ctx.waitUntil(runExecutiveCycle(env.ENQUIRIES_DB, env, { actor: `cron:${event.cron || 'scheduled'}`, includeRollups: !isHalfHour }));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const db = env.ENQUIRIES_DB;

    if (request.method === 'GET' && url.pathname === '/') {
      return new Response(OPS_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store'
        }
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/enterprise/auth') {
      const actor = await authenticateActor(request, env);
      if (!actor.authenticated) return json({ ok: false, error: 'Invalid credentials.' }, 401);
      const session = await issueSessionToken(actor.role, actor.actor, env, 3600);
      if (db) await recordAudit(db, { actor: actor.actor, role: actor.role, action: 'session_issued', target: 'ops_worker', status: 'ok' }).catch(() => {});
      return json({ ok: true, ...session });
    }

    if (request.method === 'GET' && url.pathname === '/api/enterprise/dashboard') {
      const actor = await authenticateActor(request, env);
      if (!hasRole(actor, [ROLES.CEO, ROLES.OPERATOR, ROLES.VIEWER])) return json({ ok: false, error: 'Unauthorized.' }, 401);
      if (!db) return json({ ok: false, error: 'ENQUIRIES_DB missing.' }, 503);

      const controls = await getSystemControls(db);
      const [enquiries, qualifications, tasks, approvals, audits, discovered, deadLetters, reports, revenue] = await Promise.all([
        db.prepare('SELECT lead_id, submitted_at, company_name, service_interest, utm_source, status FROM enquiries ORDER BY id DESC LIMIT 20').all(),
        db.prepare('SELECT lead_id, company_name, fit_score, fit_tier, recommended_stage, recommended_package, qualification_status, crm_synced FROM prospect_qualifications ORDER BY id DESC LIMIT 20').all(),
        db.prepare('SELECT task_id, assigned_agent, task_type, status, attempts, max_attempts, error_message, updated_at FROM agent_tasks ORDER BY id DESC LIMIT 25').all(),
        db.prepare('SELECT approval_id, task_id, requested_by, action_type, target_ref, summary, status, created_at, reviewed_by FROM approval_queue ORDER BY id DESC LIMIT 20').all(),
        db.prepare('SELECT event_id, actor, role, action, target, status, tokens_used, created_at FROM audit_logs ORDER BY id DESC LIMIT 30').all(),
        db.prepare('SELECT prospect_id, company_name, domain, fit_score, fit_tier, outreach_status, follow_up_at FROM discovered_prospects ORDER BY id DESC LIMIT 15').all(),
        db.prepare('SELECT task_id, assigned_agent, task_type, error_message, attempts, moved_at FROM dead_letter_tasks ORDER BY id DESC LIMIT 10').all(),
        db.prepare('SELECT report_date, summary_json, created_at FROM daily_executive_reports ORDER BY id DESC LIMIT 7').all(),
        db.prepare('SELECT status, SUM(amount_gbp) AS total_gbp, COUNT(*) AS count FROM revenue_ledger GROUP BY status').all()
      ]);

      await recordAudit(db, { actor: actor.actor, role: actor.role, action: 'dashboard_viewed', target: 'ops_worker', status: 'ok' });
      return json({
        ok: true,
        actor: { actor: actor.actor, role: actor.role },
        controls,
        enquiries: enquiries.results || [],
        qualifications: qualifications.results || [],
        tasks: tasks.results || [],
        approvals: approvals.results || [],
        audits: audits.results || [],
        discovered: discovered.results || [],
        deadLetters: deadLetters.results || [],
        reports: reports.results || [],
        revenue: revenue.results || []
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/enterprise/actions') {
      const actor = await authenticateActor(request, env);
      if (!actor.authenticated) return json({ ok: false, error: 'Unauthorized.' }, 401);
      if (!db) return json({ ok: false, error: 'ENQUIRIES_DB missing.' }, 503);
      const body = await request.json().catch(() => null);
      const action = body && body.action ? String(body.action) : '';

      if (action === 'run_cycle') {
        if (!hasRole(actor, [ROLES.CEO, ROLES.OPERATOR])) return json({ ok: false, error: 'Forbidden.' }, 403);
        const res = await runExecutiveCycle(db, env, { actor: actor.actor });
        return json(res, res.ok ? 200 : 409);
      }
      if (action === 'approve' || action === 'reject') {
        if (!hasRole(actor, [ROLES.CEO])) return json({ ok: false, error: 'Forbidden.' }, 403);
        const res = await resolveApproval(db, {
          approvalId: String(body.approval_id || ''),
          decision: action === 'approve' ? 'approved' : 'rejected',
          actor: actor.actor,
          note: String(body.note || '')
        });
        return json(res, res.ok ? 200 : 404);
      }
      if (action === 'kill_switch') {
        if (!hasRole(actor, [ROLES.CEO])) return json({ ok: false, error: 'Forbidden.' }, 403);
        const res = await setKillSwitch(db, Boolean(body.enabled), actor.actor);
        return json({ ok: true, ...res });
      }
      return json({ ok: false, error: 'Unsupported action.' }, 400);
    }

    return json({ ok: false, error: 'Not found.' }, 404);
  }
};
