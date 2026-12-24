/**
 * Vince AI Executive Coordinator Agent
 * - Enforces kill switch & daily quota before any run
 * - Scans new enquiries and delegates to specialist agents
 * - Processes pending/retryable tasks with audit logging
 */
import { checkAndConsumeRunQuota, recordAudit } from '../governance.js';
import {
  enqueueTask,
  claimPendingTasks,
  markTaskRunning,
  completeTask,
  failOrRetryTask,
  setMemory,
  acquireLock,
  releaseLock
} from '../runtime.js';
import {
  runResearchAgent,
  runSalesAgent,
  runProposalAgent,
  runMarketingAgent,
  runOperationsAgent
} from './specialists.js';
import {
  runDiscoveryAgent,
  runFinanceAgent,
  runEngineeringAgent,
  runHrAgent,
  runCustomerSuccessAgent,
  runComplianceAgent,
  runStrategyAgent
} from './departments.js';

const DISPATCH = {
  research: runResearchAgent,
  sales: runSalesAgent,
  proposal: runProposalAgent,
  marketing: runMarketingAgent,
  operations: runOperationsAgent,
  discovery: runDiscoveryAgent,
  finance: runFinanceAgent,
  engineering: runEngineeringAgent,
  hr: runHrAgent,
  customer_success: runCustomerSuccessAgent,
  compliance: runComplianceAgent,
  strategy: runStrategyAgent
};

export async function runExecutiveCycle(db, env = {}, {
  actor = 'coordinator',
  includeRollups = true,
  maxTasks = 25
} = {}) {
  const quota = await checkAndConsumeRunQuota(db, actor);
  if (!quota.allowed) {
    return { ok: false, blocked: true, reason: quota.reason };
  }

  const cycleId = 'CYC-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  const locked = await acquireLock(db, 'coordinator_cycle', cycleId, 120);
  if (!locked) {
    await recordAudit(db, { actor, role: 'agent', action: 'cycle_skipped_locked', target: 'coordinator_cycle', status: 'skipped' });
    return { ok: false, blocked: true, reason: 'Another coordinator cycle holds the concurrency lock.' };
  }

  const dispatched = [];
  const errors = [];

  try {
    // 1. Discover any new enquiries without a qualification record
    const { results: newLeads } = await db.prepare(
      `SELECT e.lead_id FROM enquiries e
       LEFT JOIN prospect_qualifications pq ON pq.lead_id = e.lead_id
       WHERE pq.lead_id IS NULL
       LIMIT 10`
    ).all();

    for (const lead of newLeads || []) {
      await enqueueTask(db, {
        parentTaskId: cycleId,
        idempotencyKey: `research:${lead.lead_id}`,
        assignedAgent: 'research',
        taskType: 'research_prospect',
        priority: 1,
        payload: { lead_id: lead.lead_id }
      });
    }

    // 2. Drain lead-processing task queue (up to maxTasks across chained delegations)
    let processed = 0;
    const drain = async () => {
      while (processed < maxTasks) {
        const batch = await claimPendingTasks(db, Math.min(5, maxTasks - processed));
        if (!batch.length) break;

        for (const task of batch) {
          processed += 1;
          await markTaskRunning(db, task.task_id);
          const handler = DISPATCH[task.assigned_agent];
          if (!handler) {
            const retryInfo = await failOrRetryTask(db, task, `No handler for agent ${task.assigned_agent}`);
            errors.push({ taskId: task.task_id, ...retryInfo });
            continue;
          }

          try {
            const result = await handler(db, task, env);
            await completeTask(db, task.task_id, result);
            dispatched.push({ taskId: task.task_id, agent: task.assigned_agent, result });
          } catch (err) {
            const retryInfo = await failOrRetryTask(db, task, err && err.message ? err.message : String(err));
            errors.push({ taskId: task.task_id, agent: task.assigned_agent, ...retryInfo });
          }
        }
      }
    };

    await drain();

    // 3. Run departmental rollups after lead delegation settles
    if (includeRollups && processed < maxTasks) {
      for (const [agent, taskType, prio] of [
        ['marketing', 'attribution_rollup', 6],
        ['finance', 'revenue_monitor', 6],
        ['engineering', 'delivery_health', 7],
        ['hr', 'workforce_sync', 7],
        ['customer_success', 'retention_check', 7],
        ['compliance', 'gdpr_security_audit', 8],
        ['operations', 'health_check', 8],
        ['strategy', 'daily_executive_report', 9]
      ]) {
        await enqueueTask(db, { parentTaskId: cycleId, assignedAgent: agent, taskType, priority: prio });
      }
      await drain();
    }

    const summary = {
      ok: true,
      cycleId,
      runsToday: quota.runsToday,
      tasksProcessed: processed,
      completed: dispatched.length,
      errors: errors.length,
      dispatched,
      errorDetails: errors
    };

    await setMemory(db, 'coordinator', 'last_cycle', {
      cycleId,
      ranAt: new Date().toISOString(),
      tasksProcessed: processed,
      completed: dispatched.length,
      errors: errors.length
    }, 'coordinator');

    await recordAudit(db, {
      actor,
      role: 'agent',
      action: 'executive_cycle_completed',
      target: cycleId,
      status: errors.length ? 'partial' : 'ok',
      detail: { tasksProcessed: processed, completed: dispatched.length, errors: errors.length }
    });

    return summary;
  } finally {
    await releaseLock(db, 'coordinator_cycle', cycleId);
  }
}
