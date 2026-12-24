/**
 * Vince AI CRM Bridge
 * Maps D1 enquiries + prospect_qualifications to the 19-column Google Sheets
 * WebsiteEnquiriesWebhook.gs contract with formula-injection protection.
 */
import { recordAudit } from './governance.js';

export function sanitizeSheetCell(val) {
  const s = String(val == null ? '' : val).trim();
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export function buildCrmRowPayload(enquiry, qualification = {}) {
  return {
    lead_id: sanitizeSheetCell(enquiry.lead_id),
    submitted_at: sanitizeSheetCell(enquiry.submitted_at),
    full_name: sanitizeSheetCell(enquiry.full_name),
    business_email: sanitizeSheetCell(enquiry.business_email),
    company_name: sanitizeSheetCell(enquiry.company_name),
    phone: sanitizeSheetCell(enquiry.phone),
    industry: sanitizeSheetCell(enquiry.industry),
    service_interest: sanitizeSheetCell(enquiry.service_interest || qualification.recommended_package || ''),
    business_problem: sanitizeSheetCell(enquiry.business_problem),
    budget: sanitizeSheetCell(enquiry.budget),
    landing_page: sanitizeSheetCell(enquiry.landing_page),
    referrer: sanitizeSheetCell(enquiry.referrer),
    utm_source: sanitizeSheetCell(enquiry.utm_source),
    utm_medium: sanitizeSheetCell(enquiry.utm_medium),
    utm_campaign: sanitizeSheetCell(enquiry.utm_campaign),
    consent_granted: Number(enquiry.consent_granted || 1),
    fit_tier: sanitizeSheetCell(qualification.fit_tier || 'unscored'),
    fit_score: Number(qualification.fit_score || 0),
    lead_status: sanitizeSheetCell(enquiry.status || 'New Enquiry')
  };
}

export async function syncQualifiedLeadsToCrm(db, env = {}, { dryRun = true } = {}) {
  const { results } = await db.prepare(
    `SELECT e.*, pq.fit_score, pq.fit_tier, pq.recommended_package
     FROM enquiries e
     JOIN prospect_qualifications pq ON pq.lead_id = e.lead_id
     WHERE pq.crm_synced = 0
     LIMIT 25`
  ).all();

  const rows = (results || []).map((r) => buildCrmRowPayload(r, r));
  if (dryRun || !env.CRM_WEBHOOK_URL) {
    return {
      ok: true,
      mode: dryRun ? 'dry_run' : 'skipped_missing_webhook_url',
      pendingCount: rows.length,
      rows
    };
  }

  let synced = 0;
  const failures = [];
  for (const row of rows) {
    try {
      const res = await fetch(env.CRM_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Vince-Token': env.CRM_WEBHOOK_TOKEN || ''
        },
        body: JSON.stringify(row)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await db.prepare(`UPDATE prospect_qualifications SET crm_synced = 1, updated_at = datetime('now') WHERE lead_id = ?`).bind(row.lead_id).run();
      synced += 1;
    } catch (err) {
      failures.push({ leadId: row.lead_id, error: err && err.message ? err.message : 'sync_error' });
    }
  }

  await recordAudit(db, {
    actor: 'crm-sync',
    role: 'system',
    action: 'crm_sync_batch',
    target: 'google_sheets',
    status: failures.length ? 'partial' : 'ok',
    detail: { synced, failures }
  });

  return { ok: failures.length === 0, mode: 'live', synced, failures };
}
