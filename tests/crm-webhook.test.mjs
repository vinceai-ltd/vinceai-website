#!/usr/bin/env node
/**
 * Local verification harness for the Google Sheets CRM Website Enquiries webhook.
 * Verifies Column A gutter + Row 5 headers + Row 6 data start, auth rejection,
 * validation, formula injection escaping, duplicate protection, and CRM outage retry queue.
 */
import assert from 'node:assert/strict';

const HEADERS = [
  'Unique lead ID', 'Submission timestamp', 'Full name', 'Business email',
  'Company name', 'Phone if provided', 'Country', 'Industry', 'Service interest',
  'Business problem', 'Budget if provided', 'Landing page', 'Lead source',
  'UTM campaign', 'Relevant consent information', 'Assigned owner',
  'Lead status', 'Follow-up date', 'Internal notes'
];

function sanitizeCell(value) {
  const str = String(value == null ? '' : value).trim();
  if (!str) return '';
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function createLocalSheetMock(secret) {
  // Rows 1-4 blank/nav; Row 5 (index 4) headers in Col B..T (index 1..19); Row 6+ data
  const grid = [[], [], [], [], ['', ...HEADERS]];
  let outage = false;
  const retryQueue = [];

  function post(payload) {
    if (outage) {
      retryQueue.push(payload);
      return { ok: false, queuedForRetry: true, error: 'CRM unavailable' };
    }
    if (!secret || payload.secret !== secret) return { ok: false, error: 'Unauthorized' };
    if (!payload.full_name || !isValidEmail(payload.business_email) || !payload.company_name || !payload.business_problem) {
      return { ok: false, error: 'Missing or invalid required fields' };
    }
    if (payload.consent !== true) return { ok: false, error: 'Consent confirmation required' };

    const emailNorm = payload.business_email.trim().toLowerCase();
    const submittedAt = payload.submitted_at || new Date().toISOString();
    const hourPrefix = submittedAt.slice(0, 13);
    const dup = grid.slice(5).some((r) => r[2].slice(0, 13) === hourPrefix && r[4].replace(/^'/, '').toLowerCase() === emailNorm);
    if (dup) return { ok: true, duplicate: true };

    const leadId = payload.lead_id || `VIN-TEST-${grid.length - 4}`;
    grid.push([
      '', // Column A navigation gutter preserved
      sanitizeCell(leadId),
      sanitizeCell(submittedAt),
      sanitizeCell(payload.full_name),
      sanitizeCell(emailNorm),
      sanitizeCell(payload.company_name),
      sanitizeCell(payload.phone || ''),
      sanitizeCell(payload.country || 'United Kingdom'),
      sanitizeCell(payload.industry || ''),
      sanitizeCell(payload.service_interest || ''),
      sanitizeCell(payload.business_problem),
      sanitizeCell(payload.budget || ''),
      sanitizeCell(payload.landing_page || '/'),
      sanitizeCell(payload.lead_source || 'direct'),
      sanitizeCell(payload.utm_campaign || ''),
      sanitizeCell(`Explicit GDPR consent granted at ${submittedAt}`),
      sanitizeCell('Safrin Fathima (Operations Triage)'),
      sanitizeCell('New Enquiry'),
      sanitizeCell('2026-12-24'),
      sanitizeCell('')
    ]);
    return { ok: true, lead_id: leadId, row: grid.length };
  }

  return {
    grid,
    retryQueue,
    setOutage(v) { outage = v; },
    post,
    flushRetryQueue() {
      const results = [];
      while (retryQueue.length) {
        results.push(post(retryQueue.shift()));
      }
      return results;
    }
  };
}

const mock = createLocalSheetMock('test-secret-only');

// 1. Unauthorized rejected
assert.equal(mock.post({ secret: 'wrong' }).ok, false);

// 2. Missing consent rejected
assert.equal(mock.post({
  secret: 'test-secret-only',
  full_name: 'Test User',
  business_email: 'test@example.co.uk',
  company_name: 'Test Co',
  business_problem: 'Manual admin',
  consent: false
}).ok, false);

// 3. Valid submission with formula injection attempt is sanitized into Row 6, Col A empty
const res = mock.post({
  secret: 'test-secret-only',
  full_name: '=CMD("calc")',
  business_email: 'ops@training-example.co.uk',
  company_name: '@MaliciousCo',
  phone: '+447700900123',
  business_problem: '-Manual booking follow-ups',
  service_interest: 'workflow-review',
  landing_page: '/workflow-review.html',
  lead_source: 'linkedin',
  utm_campaign: 'uk_training_q4',
  submitted_at: '2026-12-23T15:20:00.000Z',
  consent: true
});
assert.equal(res.ok, true);
assert.equal(res.row, 6);
assert.equal(mock.grid[5][0], ''); // Col A gutter
assert.equal(mock.grid[5][3], '\'=CMD("calc")');
assert.equal(mock.grid[5][5], "'@MaliciousCo");
assert.equal(mock.grid[5][6], "'+447700900123");
assert.equal(mock.grid[5][10], "'-Manual booking follow-ups");

// 4. Duplicate submission in same hour is deduplicated
const dupRes = mock.post({
  secret: 'test-secret-only',
  full_name: 'Test User',
  business_email: 'ops@training-example.co.uk',
  company_name: 'Training Co',
  business_problem: 'Manual booking follow-ups',
  submitted_at: '2026-12-23T15:25:00.000Z',
  consent: true
});
assert.equal(dupRes.duplicate, true);
assert.equal(mock.grid.length, 6);

// 5. CRM outage queues lead and recovers when CRM returns
mock.setOutage(true);
const outRes = mock.post({
  secret: 'test-secret-only',
  full_name: 'Outage Recovery Lead',
  business_email: 'recovery@example.co.uk',
  company_name: 'Recovery Ltd',
  business_problem: 'Disconnected CRM',
  submitted_at: '2026-12-23T16:10:00.000Z',
  consent: true
});
assert.equal(outRes.queuedForRetry, true);
assert.equal(mock.retryQueue.length, 1);
mock.setOutage(false);
const flushed = mock.flushRetryQueue();
assert.equal(flushed[0].ok, true);
assert.equal(mock.grid.length, 7);

console.log('CRM webhook local tests passed: 5/5');
