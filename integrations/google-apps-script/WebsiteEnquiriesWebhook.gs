/**
 * Vince AI Ltd — Google Sheets CRM Webhook (Server-Side Google Apps Script)
 * Isolated Test Copy: 1EglGtOBHC2tjWM46dQ4pm-88Zfgzrfa72g0GWCW0sb4 (Tab: Website Enquiries, Sheet ID: 2312267)
 * Production CRM (keep unchanged during testing): 1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik
 *
 * Confirmed Sheet Layout:
 * - Column A reserved as navigation gutter
 * - Column headers begin on Row 5 (Columns B..T)
 * - Data entry begins on Row 6 (preserving existing synthetic record VAQA231226B7)
 *
 * DEPLOYMENT NOTE: Store WEBHOOK_SECRET in Apps Script Project Properties (ScriptProperties).
 * Never expose secrets in browser JavaScript or public release files.
 */

const TAB_NAME = 'Website Enquiries';
const HEADER_ROW = 5;
const FIRST_DATA_ROW = 6;
const START_COL = 2; // Column B (Column A is navigation gutter)

const HEADERS = [
  'Unique lead ID',
  'Submission timestamp',
  'Full name',
  'Business email',
  'Company name',
  'Phone if provided',
  'Country',
  'Industry',
  'Service interest',
  'Business problem',
  'Budget if provided',
  'Landing page',
  'Lead source',
  'UTM campaign',
  'Relevant consent information',
  'Assigned owner',
  'Lead status',
  'Follow-up date',
  'Internal notes'
];

function sanitizeCell(value) {
  const str = String(value == null ? '' : value).trim();
  if (!str) return '';
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function checkRateLimit(emailNorm) {
  const cache = CacheService.getScriptCache();
  const key = 'rl_' + Utilities.base64Encode(emailNorm).slice(0, 24);
  const count = Number(cache.get(key) || '0');
  if (count >= 5) return false;
  cache.put(key, String(count + 1), 60);
  return true;
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('WEBHOOK_SECRET');
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (!expectedSecret || payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    if (payload.botcheck) {
      return jsonResponse({ ok: false, error: 'Spam rejected' });
    }

    if (!payload.full_name || !isValidEmail(payload.business_email) || !payload.company_name || !payload.business_problem) {
      return jsonResponse({ ok: false, error: 'Missing or invalid required fields' });
    }

    if (payload.consent !== true && payload.consent !== 'on' && payload.consent !== 'granted') {
      return jsonResponse({ ok: false, error: 'Consent confirmation required' });
    }

    const emailNorm = String(payload.business_email).trim().toLowerCase();
    if (!checkRateLimit(emailNorm)) {
      return jsonResponse({ ok: false, error: 'Rate limit exceeded' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(TAB_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(TAB_NAME);
      sheet.getRange(HEADER_ROW, START_COL, 1, HEADERS.length).setValues([HEADERS]);
      sheet.setFrozenRows(HEADER_ROW);
    }

    // Server-generated timestamp & unique reference
    const serverTs = new Date().toISOString();
    const hourPrefix = serverTs.slice(0, 13);
    const reqLeadId = String(payload.lead_id || '').trim();
    const lastRow = sheet.getLastRow();

    if (lastRow >= FIRST_DATA_ROW) {
      const scanStart = Math.max(FIRST_DATA_ROW, lastRow - 100);
      const numRows = lastRow - scanStart + 1;
      const recent = sheet.getRange(scanStart, START_COL, numRows, 4).getValues();
      const duplicate = recent.some((r) => {
        const existingId = String(r[0]).replace(/^'/, '').trim();
        const existingTs = String(r[1]).slice(0, 13);
        const existingEmail = String(r[3]).replace(/^'/, '').trim().toLowerCase();
        return (reqLeadId && existingId === reqLeadId) || (existingTs === hourPrefix && existingEmail === emailNorm);
      });
      if (duplicate) {
        return jsonResponse({ ok: true, idempotent: true, duplicate: true, message: 'Already recorded' });
      }
    }

    const leadId = reqLeadId || ('VIN-' + Utilities.getUuid().slice(0, 8).toUpperCase());
    const followUp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const row = [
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
      sanitizeCell('Explicit GDPR consent granted at ' + serverTs),
      sanitizeCell('Safrin Fathima (Operations Triage)'),
      sanitizeCell('New Enquiry'),
      sanitizeCell(followUp),
      sanitizeCell('')
    ];

    const targetRow = Math.max(FIRST_DATA_ROW, lastRow + 1);
    sheet.getRange(targetRow, START_COL, 1, row.length).setValues([row]);
    return jsonResponse({ ok: true, lead_id: leadId, row: targetRow, timestamp: serverTs });
  } catch (err) {
    // Log error type without exposing personal data
    Logger.log('WebsiteEnquiriesWebhook error: ' + (err && err.name ? err.name : 'UnknownError'));
    return jsonResponse({ ok: false, error: 'Server error' });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
