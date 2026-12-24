/**
 * Vince AI Enterprise Governance Layer
 * - Role-Based Access Control (ceo, operator, viewer)
 * - Emergency Kill Switch & Daily Usage Caps
 * - Human-in-the-Loop Approval Queue
 * - Immutable Audit Logging
 */

export const ROLES = {
  CEO: 'ceo',
  OPERATOR: 'operator',
  VIEWER: 'viewer'
};

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getHmacKey(env) {
  const secret = env.OPS_SESSION_SECRET || env.OPS_CEO_TOKEN || '';
  if (!secret) return null;
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function issueSessionToken(role, actor, env = {}, ttlSeconds = 3600) {
  const key = await getHmacKey(env);
  if (!key) throw new Error('Session secret not configured.');
  const now = Math.floor(Date.now() / 1000);
  const payload = { role, actor, iat: now, exp: now + ttlSeconds };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return {
    token: `v1.${payloadB64}.${toBase64Url(new Uint8Array(sig))}`,
    expiresAt: new Date((now + ttlSeconds) * 1000).toISOString(),
    role,
    actor
  };
}

export async function verifySessionToken(token, env = {}) {
  if (!token || !token.startsWith('v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const key = await getHmacKey(env);
  if (!key) return null;
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    fromBase64Url(parts[2]),
    new TextEncoder().encode(parts[1])
  );
  if (!valid) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1])));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { authenticated: true, role: payload.role, actor: payload.actor, sessionExp: payload.exp };
  } catch {
    return null;
  }
}

export async function authenticateActor(request, env = {}) {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || (request.headers.get('x-ops-token') || '').trim();

  if (!token) {
    return { authenticated: false, role: null, actor: 'anonymous' };
  }

  if (token.startsWith('v1.')) {
    const session = await verifySessionToken(token, env);
    if (session) return session;
    return { authenticated: false, role: null, actor: 'expired-or-invalid-session' };
  }

  if (env.OPS_CEO_TOKEN && token === env.OPS_CEO_TOKEN) {
    return { authenticated: true, role: ROLES.CEO, actor: 'ceo' };
  }
  if (env.OPS_OPERATOR_TOKEN && token === env.OPS_OPERATOR_TOKEN) {
    return { authenticated: true, role: ROLES.OPERATOR, actor: 'operator' };
  }
  if (env.OPS_VIEWER_TOKEN && token === env.OPS_VIEWER_TOKEN) {
    return { authenticated: true, role: ROLES.VIEWER, actor: 'viewer' };
  }

  return { authenticated: false, role: null, actor: 'invalid-token' };
}

export function hasRole(actorInfo, allowedRoles) {
  return Boolean(actorInfo && actorInfo.authenticated && allowedRoles.includes(actorInfo.role));
}

export async function recordAudit(db, {
  actor = 'system',
  role = 'system',
  action,
  target = '',
  status = 'ok',
  tokensUsed = 0,
  detail = {}
}) {
  if (!db) return null;
  const eventId = 'AUD-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  await db.prepare(
    `INSERT INTO audit_logs (event_id, actor, role, action, target, status, tokens_used, detail_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    eventId,
    String(actor).slice(0, 64),
    String(role).slice(0, 32),
    String(action).slice(0, 80),
    String(target).slice(0, 120),
    String(status).slice(0, 32),
    Number(tokensUsed || 0),
    JSON.stringify(detail || {})
  ).run();
  return eventId;
}

export async function getSystemControls(db) {
  const { results } = await db.prepare('SELECT control_key, control_value, updated_by, updated_at FROM system_controls').all();
  const map = {};
  for (const row of results || []) map[row.control_key] = row.control_value;
  return {
    killSwitch: map.kill_switch === '1',
    dailyRunLimit: Number(map.daily_run_limit || 50),
    maxTokensPerRun: Number(map.max_tokens_per_run || 1500),
    maxTokensPerDay: Number(map.max_tokens_per_day || 20000),
    tokensToday: Number(map.tokens_today || 0),
    runsToday: Number(map.runs_today || 0),
    runsDate: map.runs_date || '1970-01-01'
  };
}

export async function recordTokenUsage(db, tokens = 0) {
  if (!tokens || tokens <= 0) return;
  const controls = await getSystemControls(db);
  const today = new Date().toISOString().slice(0, 10);
  const currentTokens = controls.runsDate === today ? controls.tokensToday : 0;
  await db.prepare(
    `INSERT INTO system_controls (control_key, control_value, updated_by, updated_at)
     VALUES ('tokens_today', ?, 'system', datetime('now'))
     ON CONFLICT(control_key) DO UPDATE SET control_value = excluded.control_value, updated_at = datetime('now')`
  ).bind(String(currentTokens + Number(tokens))).run();
}

export async function checkAndConsumeRunQuota(db, actor = 'system') {
  const controls = await getSystemControls(db);
  if (controls.killSwitch) {
    await recordAudit(db, { actor, role: 'system', action: 'run_blocked', target: 'kill_switch', status: 'blocked' });
    return { allowed: false, reason: 'Emergency kill switch is active.' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const currentRuns = controls.runsDate === today ? controls.runsToday : 0;

  if (currentRuns >= controls.dailyRunLimit) {
    await recordAudit(db, {
      actor,
      role: 'system',
      action: 'run_blocked',
      target: 'daily_run_limit',
      status: 'blocked',
      detail: { currentRuns, dailyRunLimit: controls.dailyRunLimit }
    });
    return { allowed: false, reason: `Daily run limit reached (${controls.dailyRunLimit}).` };
  }

  await db.prepare(
    `INSERT INTO system_controls (control_key, control_value, updated_by, updated_at)
     VALUES ('runs_date', ?, ?, datetime('now'))
     ON CONFLICT(control_key) DO UPDATE SET control_value = excluded.control_value, updated_by = excluded.updated_by, updated_at = datetime('now')`
  ).bind(today, actor).run();

  await db.prepare(
    `INSERT INTO system_controls (control_key, control_value, updated_by, updated_at)
     VALUES ('runs_today', ?, ?, datetime('now'))
     ON CONFLICT(control_key) DO UPDATE SET control_value = excluded.control_value, updated_by = excluded.updated_by, updated_at = datetime('now')`
  ).bind(String(currentRuns + 1), actor).run();

  return { allowed: true, maxTokensPerRun: controls.maxTokensPerRun, runsToday: currentRuns + 1 };
}

export async function setKillSwitch(db, enabled, actor = 'ceo') {
  const val = enabled ? '1' : '0';
  await db.prepare(
    `INSERT INTO system_controls (control_key, control_value, updated_by, updated_at)
     VALUES ('kill_switch', ?, ?, datetime('now'))
     ON CONFLICT(control_key) DO UPDATE SET control_value = excluded.control_value, updated_by = excluded.updated_by, updated_at = datetime('now')`
  ).bind(val, actor).run();

  await recordAudit(db, {
    actor,
    role: 'ceo',
    action: enabled ? 'kill_switch_enabled' : 'kill_switch_disabled',
    target: 'system_controls',
    status: 'ok'
  });
  return { killSwitch: enabled };
}

export async function requestApproval(db, {
  taskId = '',
  requestedBy,
  actionType,
  targetRef,
  summary,
  payload = {}
}) {
  const approvalId = 'APR-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  await db.prepare(
    `INSERT INTO approval_queue (approval_id, task_id, requested_by, action_type, target_ref, summary, payload_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
  ).bind(
    approvalId,
    taskId,
    String(requestedBy).slice(0, 64),
    String(actionType).slice(0, 64),
    String(targetRef).slice(0, 120),
    String(summary).slice(0, 500),
    JSON.stringify(payload || {})
  ).run();

  await recordAudit(db, {
    actor: requestedBy,
    role: 'agent',
    action: 'approval_requested',
    target: approvalId,
    status: 'pending',
    detail: { actionType, targetRef }
  });
  return approvalId;
}

export async function resolveApproval(db, { approvalId, decision, actor = 'ceo', note = '' }) {
  if (!['approved', 'rejected'].includes(decision)) {
    throw new Error('Decision must be approved or rejected.');
  }
  const existing = await db.prepare('SELECT * FROM approval_queue WHERE approval_id = ?').bind(approvalId).first();
  if (!existing) return { ok: false, error: 'Approval item not found.' };

  await db.prepare(
    `UPDATE approval_queue
     SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = datetime('now')
     WHERE approval_id = ?`
  ).bind(decision, actor, String(note || '').slice(0, 500), approvalId).run();

  await recordAudit(db, {
    actor,
    role: 'ceo',
    action: `approval_${decision}`,
    target: approvalId,
    status: 'ok',
    detail: { actionType: existing.action_type, targetRef: existing.target_ref, note }
  });
  return { ok: true, approvalId, status: decision };
}
