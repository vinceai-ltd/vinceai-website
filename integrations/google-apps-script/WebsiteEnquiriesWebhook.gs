/**
 * Vince AI Ltd — Google Sheets CRM Webhook (Server-Side Google Apps Script)
 * Target Spreadsheet ID: 1V8qCu4hAB5dhbtqPJBMKkmxtjOVErATTL7wQ3fsANik
 * Target Tab: Website Enquiries (append-only; never touches Weekly/Accounts/Actions/Receipts/Clients/Tasks)
 *
 * Verified Sheet Layout:
 * - Column A reserved as navigation gutter
 * - Column headers begin on Row 5 (Columns B..T)
 * - Data entry begins on Row 6
 *
 * DEPLOYMENT NOTE: Do NOT deploy live or store secrets in frontend JS.
 * Store WEBHOOK_SECRET in Apps Script Project Properties (ScriptProperties).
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
      sheet.getRange(HEADER_ROW, START_COL, 1, HEADERS.length).setValues([HEADERS]);
      sheet.setFrozenRows(HEADER_ROW);
    }

    const emailNorm = String(payload.business_email).trim().toLowerCase();
    const submittedAt = payload.submitted_at || new Date().toISOString();
    const hourPrefix = submittedAt.slice(0, 13);
    const lastRow = sheet.getLastRow();

    if (lastRow >= FIRST_DATA_ROW) {
      const scanStart = Math.max(FIRST_DATA_ROW, lastRow - 50);
      const numRows = lastRow - scanStart + 1;
      const recent = sheet.getRange(scanStart, START_COL + 1, numRows, 3).getValues();
      const duplicate = recent.some(
        (r) => String(r[0]).slice(0, 13) === hourPrefix && String(r[2]).replace(/^'/, '').toLowerCase() === emailNorm
      );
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
      sanitizeCell('Safrin Fathima (Operations Triage)'),
      sanitizeCell('New Enquiry'),
      sanitizeCell(followUp),
      sanitizeCell('')
    ];

    const targetRow = Math.max(FIRST_DATA_ROW, lastRow + 1);
    sheet.getRange(targetRow, START_COL, 1, row.length).setValues([row]);
    return jsonResponse({ ok: true, lead_id: leadId, row: targetRow });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Server error' });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
