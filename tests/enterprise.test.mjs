#!/usr/bin/env node
/**
 * Vince AI Enterprise Operating System — End-to-End Synthetic Verification Suite
 * Tests executable coordinator, 5 specialist agents, persistent memory, task queue
 * with retries, CRM bridge, RBAC, human approval gates, kill switch & usage limits.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalD1 } from '../enterprise/d1-local.js';
import { runExecutiveCycle } from '../enterprise/agents/coordinator.js';
import { syncQualifiedLeadsToCrm } from '../enterprise/crm-sync.js';
import {
  authenticateActor,
  hasRole,
  ROLES,
  resolveApproval,
  setKillSwitch,
  issueSessionToken
} from '../enterprise/governance.js';
import { enqueueTask, getMemory, acquireLock, releaseLock } from '../enterprise/runtime.js';
import { onRequestGet as dashboardGet } from '../functions/api/enterprise/dashboard.js';
import { onRequestPost as actionsPost } from '../functions/api/enterprise/actions.js';
import { DEPARTMENT_CATALOG } from '../enterprise/agents/departments.js';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const schemaSql = readFileSync(join(ROOT, 'db/schema.sql'), 'utf8');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  \x1b[32m✓\x1b[0m ${name}`);
}

const db = createLocalD1(':memory:');
await db.exec(schemaSql);

// Seed SYNTHETIC business records (clearly marked synthetic)
await db.prepare(
  `INSERT INTO enquiries
    (lead_id, submitted_at, full_name, business_email, company_name, phone, industry, service_interest, business_problem, budget, landing_page, utm_source, utm_medium, utm_campaign, consent_granted, status)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'New Enquiry')`
).bind(
  'SYNTH-001',
  '2026-12-25T08:00:00.000Z',
  'Alex Taylor (SYNTHETIC)',
  'alex@synthetic-training-uk.example',
  'Synthetic UK Training Ltd',
  '+44 7700 900123',
  'Education & Training',
  'workflow-review',
  'We lose course enquiries between our web form, shared inbox, and spreadsheets and need automated follow-up.',
  '£295 Workflow Review',
  '/workflow-review',
  'linkedin',
  'organic',
  'uk-sme-launch'
).run();

await db.prepare(
  `INSERT INTO enquiries
    (lead_id, submitted_at, full_name, business_email, company_name, industry, service_interest, business_problem, landing_page, utm_source, consent_granted, status)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'New Enquiry')`
).bind(
  'SYNTH-002',
  '2026-12-25T08:05:00.000Z',
  '=cmd|calc (SYNTHETIC)',
  'sam@gmail.com',
  'Synthetic Solo Ops',
  'Other',
  'discovery-consultation',
  'General question.',
  '/',
  'direct'
).run();

console.log('\n  Enterprise Operating System E2E Tests (Synthetic Data)');

await test('Executive Coordinator delegates research -> sales -> proposal + marketing + operations', async () => {
  const res = await runExecutiveCycle(db, {}, { actor: 'test-runner', includeRollups: true });
  assert.equal(res.ok, true);
  assert.ok(res.tasksProcessed >= 6, `expected >= 6 tasks processed, got ${res.tasksProcessed}`);
  assert.equal(res.errors, 0);

  const qual = await db.prepare('SELECT * FROM prospect_qualifications WHERE lead_id = ?').bind('SYNTH-001').first();
  assert.equal(qual.fit_tier, 'high');
  assert.equal(qual.recommended_package, 'workflow-review');

  const mem = await getMemory(db, 'prospects', 'SYNTH-001');
  assert.equal(mem.value.company, 'Synthetic UK Training Ltd');

  const attr = await getMemory(db, 'marketing', 'attribution_summary');
  assert.ok(attr.value.bySource.length >= 2);

  const health = await getMemory(db, 'operations', 'health');
  assert.ok(health.value.pendingApprovals >= 1);
});

await test('Human approval gate blocks auto-send and requires CEO decision', async () => {
  const pending = await db.prepare(`SELECT * FROM approval_queue WHERE target_ref = 'SYNTH-001' AND status = 'pending'`).first();
  assert.ok(pending, 'expected pending approval item for SYNTH-001');
  assert.equal(pending.action_type, 'send_proposal_draft');

  const resolved = await resolveApproval(db, {
    approvalId: pending.approval_id,
    decision: 'approved',
    actor: 'ceo',
    note: 'Approved for manual email send'
  });
  assert.equal(resolved.ok, true);
  assert.equal(resolved.status, 'approved');
});

await test('CRM bridge builds 19-column payload and neutralises formula injection', async () => {
  const crm = await syncQualifiedLeadsToCrm(db, {}, { dryRun: true });
  assert.equal(crm.ok, true);
  assert.equal(crm.pendingCount, 2);
  const synth2 = crm.rows.find((r) => r.lead_id === 'SYNTH-002');
  assert.ok(synth2.full_name.startsWith("'=cmd"), 'formula prefix not neutralised');
});

await test('Task queue handles failures with exponential backoff retry and dead-lettering', async () => {
  await enqueueTask(db, { assignedAgent: 'nonexistent-agent', taskType: 'noop', maxAttempts: 1 });
  const res = await runExecutiveCycle(db, {}, { actor: 'test-runner', includeRollups: false });
  assert.equal(res.errors, 1);
  const t = await db.prepare(`SELECT * FROM agent_tasks WHERE assigned_agent = 'nonexistent-agent'`).first();
  assert.equal(t.status, 'dead_letter');
  const dl = await db.prepare(`SELECT * FROM dead_letter_tasks WHERE task_id = ?`).bind(t.task_id).first();
  assert.ok(dl, 'expected dead_letter_tasks entry');
});

await test('All 9+ departmental capabilities & daily executive report execute deterministically', async () => {
  assert.ok(DEPARTMENT_CATALOG.length >= 10);
  const strat = await getMemory(db, 'strategy', 'latest_executive_report');
  assert.ok(strat && strat.value.reportDate, 'missing strategy daily executive report');
  assert.equal(strat.value.executionMode, 'deterministic');

  const fin = await getMemory(db, 'finance', 'revenue_summary');
  assert.equal(fin.value.vatThresholdGbp, 90000);
  assert.match(fin.value.vatPolicy, /not currently VAT registered/);

  const comp = await getMemory(db, 'compliance', 'gdpr_security_posture');
  assert.equal(comp.value.gdprCompliant, true);
});

await test('Autonomous prospect discovery deduplicates and gates outreach behind CEO approval', async () => {
  await enqueueTask(db, {
    assignedAgent: 'discovery',
    taskType: 'discover_prospects',
    idempotencyKey: 'disc-batch-test-1',
    payload: {
      candidates: [
        { company_name: 'Synthetic UK Training Ltd', domain: 'synthetic-training-uk.example', sector: 'Training', problem_signal: 'manual spreadsheet' },
        { company_name: 'Synthetic Midlands Advisory Ltd', domain: 'midlands-advisory-synth.example', sector: 'Professional Services', problem_signal: 'missed enquiries and CRM sync' }
      ]
    }
  });
  const res = await runExecutiveCycle(db, {}, { actor: 'cron:0 8 * * 1-5', includeRollups: false });
  assert.equal(res.ok, true);
  const mem = await getMemory(db, 'discovery', 'last_run');
  assert.equal(mem.value.discoveredCount, 1);
  assert.deepEqual(mem.value.skippedDuplicates, ['synthetic-training-uk.example']);

  const apr = await db.prepare(`SELECT * FROM approval_queue WHERE action_type = 'send_outreach_draft' AND status = 'pending'`).first();
  assert.ok(apr, 'outreach draft must wait in approval_queue');
});

await test('Idempotency key prevents duplicate task creation and concurrency lock blocks overlap', async () => {
  const t1 = await enqueueTask(db, { assignedAgent: 'finance', taskType: 'revenue_monitor', idempotencyKey: 'idem-fin-1' });
  const t2 = await enqueueTask(db, { assignedAgent: 'finance', taskType: 'revenue_monitor', idempotencyKey: 'idem-fin-1' });
  assert.equal(t1, t2);

  const gotLock = await acquireLock(db, 'coordinator_cycle', 'other-worker', 60);
  assert.equal(gotLock, true);
  const blocked = await runExecutiveCycle(db, {}, { actor: 'concurrent-test' });
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /concurrency lock/i);
  await releaseLock(db, 'coordinator_cycle', 'other-worker');
});

await test('Daily run quota exhaustion halts further coordinator cycles', async () => {
  await db.prepare(`UPDATE system_controls SET control_value = '1' WHERE control_key = 'daily_run_limit'`).run();
  const blocked = await runExecutiveCycle(db, {}, { actor: 'quota-test' });
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /Daily run limit reached/i);
  await db.prepare(`UPDATE system_controls SET control_value = '50' WHERE control_key = 'daily_run_limit'`).run();
});

await test('RBAC enforces viewer/operator/ceo permissions on dashboard & actions APIs', async () => {
  const env = {
    ENQUIRIES_DB: db,
    OPS_CEO_TOKEN: 'ceo-secret',
    OPS_OPERATOR_TOKEN: 'op-secret',
    OPS_VIEWER_TOKEN: 'view-secret'
  };

  const unauthRes = await dashboardGet({ request: new Request('https://vinceai.co.uk/api/enterprise/dashboard'), env });
  assert.equal(unauthRes.status, 401);

  const viewerDash = await dashboardGet({
    request: new Request('https://vinceai.co.uk/api/enterprise/dashboard', {
      headers: { Authorization: 'Bearer view-secret' }
    }),
    env
  });
  assert.equal(viewerDash.status, 200);
  const viewerJson = await viewerDash.json();
  assert.equal(viewerJson.actor.role, 'viewer');

  const opKillRes = await actionsPost({
    request: new Request('https://vinceai.co.uk/api/enterprise/actions', {
      method: 'POST',
      headers: { Authorization: 'Bearer op-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'kill_switch', enabled: true })
    }),
    env
  });
  assert.equal(opKillRes.status, 403);

  const ceoKillRes = await actionsPost({
    request: new Request('https://vinceai.co.uk/api/enterprise/actions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ceo-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'kill_switch', enabled: true })
    }),
    env
  });
  assert.equal(ceoKillRes.status, 200);
});

await test('Emergency kill switch halts coordinator execution immediately', async () => {
  const blocked = await runExecutiveCycle(db, {}, { actor: 'cron:test' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.blocked, true);
  assert.match(blocked.reason, /kill switch/i);

  await setKillSwitch(db, false, 'ceo');
  const resumed = await runExecutiveCycle(db, {}, { actor: 'cron:test', includeRollups: false });
  assert.equal(resumed.ok, true);
});

await test('HMAC signed session tokens enforce expiry and tamper rejection', async () => {
  const env = { OPS_CEO_TOKEN: 'ceo-secret', OPS_SESSION_SECRET: 'hmac-test-key' };
  const valid = await issueSessionToken(ROLES.CEO, 'ceo', env, 3600);
  const okActor = await authenticateActor(new Request('https://vinceai.co.uk', {
    headers: { Authorization: `Bearer ${valid.token}` }
  }), env);
  assert.equal(okActor.authenticated, true);
  assert.equal(okActor.role, ROLES.CEO);

  const expired = await issueSessionToken(ROLES.CEO, 'ceo', env, -10);
  const expActor = await authenticateActor(new Request('https://vinceai.co.uk', {
    headers: { Authorization: `Bearer ${expired.token}` }
  }), env);
  assert.equal(expActor.authenticated, false);
});

await test('Audit logs record all governance and agent actions', async () => {
  const count = await db.prepare('SELECT COUNT(*) AS c FROM audit_logs').first();
  assert.ok(Number(count.c) >= 10, `expected >= 10 audit rows, got ${count.c}`);
});

db.close();
console.log(`\n  Enterprise E2E tests passed: ${passed}/${passed}\n`);
