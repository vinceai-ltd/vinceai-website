/**
 * Vince AI Enterprise Runtime Bus
 * Persistent shared memory, idempotent task queue with retries & dead-lettering,
 * concurrency lease locks, and inter-agent messaging.
 */
import { recordAudit } from './governance.js';

export async function setMemory(db, namespace, memKey, value, updatedBy = 'system') {
  await db.prepare(
    `INSERT INTO agent_memory (namespace, mem_key, mem_value_json, updated_by, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(namespace, mem_key) DO UPDATE SET
       mem_value_json = excluded.mem_value_json,
       updated_by = excluded.updated_by,
       updated_at = datetime('now')`
  ).bind(namespace, memKey, JSON.stringify(value), updatedBy).run();
}

export async function getMemory(db, namespace, memKey) {
  const row = await db.prepare(
    'SELECT mem_value_json, updated_by, updated_at FROM agent_memory WHERE namespace = ? AND mem_key = ?'
  ).bind(namespace, memKey).first();
  if (!row) return null;
  try {
    return { value: JSON.parse(row.mem_value_json), updatedBy: row.updated_by, updatedAt: row.updated_at };
  } catch {
    return { value: row.mem_value_json, updatedBy: row.updated_by, updatedAt: row.updated_at };
  }
}

export async function acquireLock(db, lockName, ownerId, ttlSeconds = 120) {
  await db.prepare(`DELETE FROM worker_locks WHERE lock_name = ? AND expires_at <= datetime('now')`).bind(lockName).run();
  const existing = await db.prepare(`SELECT owner_id FROM worker_locks WHERE lock_name = ?`).bind(lockName).first();
  if (existing) return false;
  try {
    await db.prepare(
      `INSERT INTO worker_locks (lock_name, owner_id, expires_at)
       VALUES (?, ?, datetime('now', ?))`
    ).bind(lockName, ownerId, `+${Number(ttlSeconds)} seconds`).run();
    return true;
  } catch {
    return false;
  }
}

export async function releaseLock(db, lockName, ownerId) {
  await db.prepare(`DELETE FROM worker_locks WHERE lock_name = ? AND owner_id = ?`).bind(lockName, ownerId).run();
}

export async function enqueueTask(db, {
  parentTaskId = '',
  idempotencyKey = '',
  assignedAgent,
  taskType,
  priority = 5,
  payload = {},
  maxAttempts = 3
}) {
  if (idempotencyKey) {
    const dup = await db.prepare('SELECT task_id FROM agent_tasks WHERE idempotency_key = ?').bind(idempotencyKey).first();
    if (dup) return dup.task_id;
  }

  const taskId = 'TSK-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  await db.prepare(
    `INSERT INTO agent_tasks (task_id, idempotency_key, parent_task_id, assigned_agent, task_type, status, priority, attempts, max_attempts, payload_json)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, 0, ?, ?)`
  ).bind(
    taskId,
    String(idempotencyKey || ''),
    parentTaskId,
    assignedAgent,
    taskType,
    Number(priority),
    Number(maxAttempts),
    JSON.stringify(payload || {})
  ).run();

  await recordAudit(db, {
    actor: parentTaskId ? 'coordinator' : 'system',
    role: 'agent',
    action: 'task_enqueued',
    target: taskId,
    status: 'pending',
    detail: { assignedAgent, taskType, idempotencyKey }
  });
  return taskId;
}

export async function sendAgentMessage(db, {
  fromAgent,
  toAgent,
  taskId = '',
  subject,
  body = {}
}) {
  const msgId = 'MSG-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  await db.prepare(
    `INSERT INTO agent_messages (msg_id, from_agent, to_agent, task_id, subject, body_json, status)
     VALUES (?, ?, ?, ?, ?, ?, 'sent')`
  ).bind(
    msgId,
    fromAgent,
    toAgent,
    taskId,
    String(subject).slice(0, 160),
    JSON.stringify(body || {})
  ).run();
  return msgId;
}

export async function claimPendingTasks(db, limit = 10) {
  const { results } = await db.prepare(
    `SELECT * FROM agent_tasks
     WHERE status = 'pending' AND next_run_at <= datetime('now')
     ORDER BY priority ASC, id ASC
     LIMIT ?`
  ).bind(limit).all();
  return results || [];
}

export async function markTaskRunning(db, taskId) {
  await db.prepare(
    `UPDATE agent_tasks SET status = 'running', attempts = attempts + 1, updated_at = datetime('now') WHERE task_id = ?`
  ).bind(taskId).run();
}

export async function completeTask(db, taskId, result = {}, status = 'completed') {
  await db.prepare(
    `UPDATE agent_tasks SET status = ?, result_json = ?, error_message = '', updated_at = datetime('now') WHERE task_id = ?`
  ).bind(status, JSON.stringify(result || {}), taskId).run();
}

export async function failOrRetryTask(db, task, errorMessage) {
  const nextAttempt = Number(task.attempts || 0) + 1;
  const maxAttempts = Number(task.max_attempts || 3);
  const err = String(errorMessage || 'Unknown error').slice(0, 400);

  if (nextAttempt < maxAttempts) {
    const backoffMinutes = Math.pow(2, nextAttempt);
    await db.prepare(
      `UPDATE agent_tasks
       SET status = 'pending', error_message = ?, next_run_at = datetime('now', ?), updated_at = datetime('now')
       WHERE task_id = ?`
    ).bind(err, `+${backoffMinutes} minutes`, task.task_id).run();
    return { status: 'retrying', attempts: nextAttempt, backoffMinutes };
  }

  await db.prepare(
    `UPDATE agent_tasks SET status = 'dead_letter', error_message = ?, updated_at = datetime('now') WHERE task_id = ?`
  ).bind(err, task.task_id).run();

  await db.prepare(
    `INSERT OR IGNORE INTO dead_letter_tasks (task_id, assigned_agent, task_type, payload_json, error_message, attempts)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(task.task_id, task.assigned_agent, task.task_type, task.payload_json || '{}', err, nextAttempt).run();

  return { status: 'dead_letter', attempts: nextAttempt };
}
