/**
 * Cloudflare Pages Function: POST /api/enterprise/auth
 * Exchanges a bootstrap OPS_*_TOKEN for a short-lived HMAC-SHA256 signed session token (1h TTL).
 */
import { authenticateActor, issueSessionToken, recordAudit } from '../../../enterprise/governance.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  const actor = await authenticateActor(request, env);

  if (!actor.authenticated) {
    return json({ ok: false, error: 'Invalid credentials.' }, 401);
  }

  const session = await issueSessionToken(actor.role, actor.actor, env, 3600);
  if (env.ENQUIRIES_DB) {
    await recordAudit(env.ENQUIRIES_DB, {
      actor: actor.actor,
      role: actor.role,
      action: 'session_issued',
      target: 'ops_dashboard',
      status: 'ok',
      detail: { expiresAt: session.expiresAt }
    }).catch(() => {});
  }

  return json({ ok: true, ...session });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
