/**
 * Vince AI Ltd — Google Sheets CRM Webhook (Server-Side Google Apps Script)
 * Target Spreadsheet ID: 1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik
 * Target Tab: Website Enquiries (append-only; never touches Weekly/Accounts/Receipts formulas)
 *
 * DEPLOYMENT NOTE: Do NOT deploy live or store secrets in frontend JS.
 * Store WEBHOOK_SECRET in Apps Script Project Properties (ScriptProperties).
 */

const TAB_NAME = 'Website Enquiries';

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

/**
 * Prevent spreadsheet formula injection (=, +, -, @, tab, CR)
 */
function sanitizeCell(value) {
  const str = String(value == null ? '' : value).trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('WEBHOOK_SECRET');
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (!expectedSecret || payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    if (!payload.full_name || !isValidEmail(payload.business_email) || !payload.company_name || !payload.business_problem) {
      return jsonResponse({ ok: false, error: 'Missing or invalid required fields' });
    }

    if (payload.consent !== true && payload.consent !== 'on' && payload.consent !== 'granted') {
      return jsonResponse({ ok: false, error: 'Consent confirmation required' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(TAB_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(TAB_NAME);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }

    // Duplicate protection: reject same email submitted within the same UTC hour
    const emailNorm = String(payload.business_email).trim().toLowerCase();
    const submittedAt = payload.submitted_at || new Date().toISOString();
    const hourPrefix = submittedAt.slice(0, 13);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const recent = sheet.getRange(Math.max(2, lastRow - 50), 2, Math.min(50, lastRow - 1), 3).getValues();
      const duplicate = recent.some((r) => String(r[0]).slice(0, 13) === hourPrefix && String(r[2]).replace(/^'/, '').toLowerCase() === emailNorm);
      if (duplicate) {
        return jsonResponse({ ok: true, duplicate: true, message: 'Already recorded' });
      }
    }

    const leadId = payload.lead_id || ('VIN-' + Utilities.getUuid().slice(0, 8).toUpperCase());
    const followUp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const row = [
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
      sanitizeCell('Explicit GDPR consent granted at ' + submittedAt),
      sanitizeCell('Unassigned (Triage)'),
      sanitizeCell('New Enquiry'),
      sanitizeCell(followUp),
      sanitizeCell('')
    ];

    sheet.appendRow(row);
    return jsonResponse({ ok: true, lead_id: leadId });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Server error' });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
