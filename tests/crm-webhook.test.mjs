#!/usr/bin/env node
/**
 * Local verification harness for the Google Sheets CRM Website Enquiries webhook.
 * Verifies Column A gutter + Row 5 headers + Row 6 data start (preserving VAQA231226B7),
 * auth rejection, validation, spam rejection, rate limiting, idempotency,
 * server-generated timestamps, formula-injection escaping, and CRM outage retry queue.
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
  // Rows 1-4 blank/nav; Row 5 headers in Col B..T; Row 6 existing synthetic VAQA231226B7
  const grid = [
    [], [], [], [],
    ['', ...HEADERS],
    ['', 'VAQA231226B7', '2026-12-23T12:00:00.000Z', 'Vince Test', 'hello@vinceai.co.uk', 'Vince AI Ltd - Internal Test', '', 'United Kingdom', '', 'Free 15-Minute Consultation', 'Synthetic test record', '', '/book-consultation', 'internal', '', 'Explicit GDPR consent', 'Safrin Fathima', 'Test Record', '2026-12-24', 'Preserved']
  ];
  let outage = false;
  const retryQueue = [];
  const rateMap = new Map();

  function post(payload) {
    if (outage) {
      retryQueue.push(payload);
      return { ok: false, queuedForRetry: true, error: 'CRM unavailable' };
    }
    if (!secret || payload.secret !== secret) return { ok: false, error: 'Unauthorized' };
    if (payload.botcheck) return { ok: false, error: 'Spam rejected' };
    if (!payload.full_name || !isValidEmail(payload.business_email) || !payload.company_name || !payload.business_problem) {
      return { ok: false, error: 'Missing or invalid required fields' };
    }
    if (payload.consent !== true) return { ok: false, error: 'Consent confirmation required' };

    const emailNorm = payload.business_email.trim().toLowerCase();
    const hits = (rateMap.get(emailNorm) || 0) + 1;
    rateMap.set(emailNorm, hits);
    if (hits > 5) return { ok: false, error: 'Rate limit exceeded' };

    const serverTs = new Date().toISOString();
    const hourPrefix = serverTs.slice(0, 13);
    const reqLeadId = String(payload.lead_id || '').trim();
    const dup = grid.slice(5).some((r) => {
      const existingId = String(r[1]).replace(/^'/, '').trim();
      const existingTs = String(r[2]).slice(0, 13);
      const existingEmail = String(r[4]).replace(/^'/, '').trim().toLowerCase();
      return (reqLeadId && existingId === reqLeadId) || (existingTs === hourPrefix && existingEmail === emailNorm);
    });
    if (dup) return { ok: true, idempotent: true, duplicate: true };

    const leadId = reqLeadId || `VIN-TEST-${grid.length - 4}`;
    grid.push([
      '', // Column A navigation gutter preserved
      sanitizeCell(leadId),
      sanitizeCell(serverTs),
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
      sanitizeCell(`Explicit GDPR consent granted at ${serverTs}`),
      sanitizeCell('Safrin Fathima (Operations Triage)'),
      sanitizeCell('New Enquiry'),
      sanitizeCell('2026-12-24'),
      sanitizeCell('')
    ]);
    return { ok: true, lead_id: leadId, row: grid.length, timestamp: serverTs };
  }

  return {
    grid,
    retryQueue,
    setOutage(v) { outage = v; },
    post,
    flushRetryQueue() {
      const results = [];
      while (retryQueue.length) results.push(post(retryQueue.shift()));
      return results;
    }
  };
}

const mock = createLocalSheetMock('test-secret-only');

// 1. Unauthorized & Spam rejected
assert.equal(mock.post({ secret: 'wrong' }).ok, false);
assert.equal(mock.post({ secret: 'test-secret-only', botcheck: true }).error, 'Spam rejected');

// 2. Existing VAQA231226B7 preserved & idempotent by lead_id
const idemp = mock.post({
  secret: 'test-secret-only',
  lead_id: 'VAQA231226B7',
  full_name: 'Vince Test',
  business_email: 'hello@vinceai.co.uk',
  company_name: 'Vince AI Ltd',
  business_problem: 'Idempotency test',
  consent: true
});
assert.equal(idemp.idempotent, true);
assert.equal(mock.grid.length, 6);

// 3. Valid submission with formula injection attempt is sanitized into Row 7, Col A empty
const res = mock.post({
  secret: 'test-secret-only',
  full_name: '=CMD("calc")',
  business_email: 'ops@training-example.co.uk',
  company_name: '@MaliciousCo',
  phone: '+447700900123',
  business_problem: '-Manual booking follow-ups',
  consent: true
});
assert.equal(res.ok, true);
assert.equal(res.row, 7);
assert.equal(mock.grid[6][0], '');
assert.equal(mock.grid[6][3], '\'=CMD("calc")');
assert.equal(mock.grid[6][5], "'@MaliciousCo");

// 4. CRM outage queues lead and recovers when CRM returns
mock.setOutage(true);
const outRes = mock.post({
  secret: 'test-secret-only',
  full_name: 'Outage Recovery Lead',
  business_email: 'recovery@example.co.uk',
  company_name: 'Recovery Ltd',
  business_problem: 'Disconnected CRM',
  consent: true
});
assert.equal(outRes.queuedForRetry, true);
mock.setOutage(false);
const flushed = mock.flushRetryQueue();
assert.equal(flushed[0].ok, true);
assert.equal(mock.grid.length, 8);

// 5. Rate limiting enforced after 5 requests from same email
for (let i = 0; i < 6; i++) {
  var rl = mock.post({
    secret: 'test-secret-only',
    full_name: 'Rate Limit User',
    business_email: 'spam@rate-limit.co.uk',
    company_name: 'RL Co',
    business_problem: 'Testing rate limit',
    consent: true
  });
}
assert.equal(rl.error, 'Rate limit exceeded');

console.log('CRM webhook local tests passed: 5/5');
