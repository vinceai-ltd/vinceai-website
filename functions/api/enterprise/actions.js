/**
 * Cloudflare Pages Function: POST /api/enterprise/actions
 * RBAC-enforced control plane for running the coordinator, resolving approvals,
 * and toggling the emergency kill switch.
 */
import {
  authenticateActor,
  hasRole,
  ROLES,
  resolveApproval,
  setKillSwitch
} from '../../../enterprise/governance.js';
import { runExecutiveCycle } from '../../../enterprise/agents/coordinator.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  const actor = await authenticateActor(request, env);

  if (!actor.authenticated) {
    return json({ ok: false, error: 'Unauthorized.' }, 401);
  }
  if (!env.ENQUIRIES_DB) {
    return json({ ok: false, error: 'ENQUIRIES_DB binding is not configured.' }, 503);
  }

  const body = await request.json().catch(() => null);
  const action = body && body.action ? String(body.action) : '';
  const db = env.ENQUIRIES_DB;

  if (action === 'run_cycle') {
    if (!hasRole(actor, [ROLES.CEO, ROLES.OPERATOR])) {
      return json({ ok: false, error: 'Forbidden: operator or ceo role required.' }, 403);
    }
    const res = await runExecutiveCycle(db, env, { actor: actor.actor });
    return json(res, res.ok ? 200 : 409);
  }

  if (action === 'approve' || action === 'reject') {
    if (!hasRole(actor, [ROLES.CEO])) {
      return json({ ok: false, error: 'Forbidden: ceo role required for approval gates.' }, 403);
    }
    const res = await resolveApproval(db, {
      approvalId: String(body.approval_id || ''),
      decision: action === 'approve' ? 'approved' : 'rejected',
      actor: actor.actor,
      note: String(body.note || '')
    });
    return json(res, res.ok ? 200 : 404);
  }

  if (action === 'kill_switch') {
    if (!hasRole(actor, [ROLES.CEO])) {
      return json({ ok: false, error: 'Forbidden: ceo role required for emergency stop.' }, 403);
    }
    const res = await setKillSwitch(db, Boolean(body.enabled), actor.actor);
    return json({ ok: true, ...res });
  }

  return json({ ok: false, error: 'Unsupported action.' }, 400);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
