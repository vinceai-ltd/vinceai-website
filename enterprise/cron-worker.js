/**
 * Companion Cloudflare Worker for unattended scheduled execution (3 Cron Triggers on Free tier).
 * Runs independently in Cloudflare's cloud without requiring the CEO's computer to remain on.
 */
import { runExecutiveCycle } from './agents/coordinator.js';

export default {
  async scheduled(event, env, ctx) {
    if (!env.ENQUIRIES_DB) return;
    const isHalfHourDrain = event.cron === '*/30 * * * *';
    ctx.waitUntil(
      runExecutiveCycle(env.ENQUIRIES_DB, env, {
        actor: `cron:${event.cron || 'scheduled'}`,
        includeRollups: !isHalfHourDrain
      })
    );
  },

  async fetch() {
    return new Response(JSON.stringify({ ok: true, service: 'vinceai-enterprise-cron' }), {
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
};
