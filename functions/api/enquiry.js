/**
 * Cloudflare Pages Function: POST /api/enquiry
 * Durable server-side lead capture into D1 `enquiries` table (ENQUIRIES_DB).
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json().catch(() => null);
    if (!body || body.botcheck) {
      return json({ ok: false, error: 'Invalid submission.' }, 400);
    }

    const fullName = String(body.full_name || '').trim().slice(0, 100);
    const email = String(body.business_email || '').trim().toLowerCase().slice(0, 150);
    const company = String(body.company_name || '').trim().slice(0, 120);
    const problem = String(body.business_problem || '').trim().slice(0, 1500);

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !company || !problem) {
      return json({ ok: false, error: 'Missing or invalid required fields.' }, 400);
    }

    const leadId = String(body.lead_id || '').trim().slice(0, 32) || ('VIN-' + crypto.randomUUID().slice(0, 8).toUpperCase());
    const submittedAt = new Date().toISOString();

    if (env.ENQUIRIES_DB) {
      await env.ENQUIRIES_DB.prepare(
        `INSERT OR IGNORE INTO enquiries
          (lead_id, submitted_at, full_name, business_email, company_name, phone, industry, service_interest, business_problem, budget, landing_page, referrer, utm_source, utm_medium, utm_campaign, consent_granted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      ).bind(
        leadId,
        submittedAt,
        fullName,
        email,
        company,
        String(body.phone || '').trim().slice(0, 30),
        String(body.industry || '').trim().slice(0, 80),
        String(body.service_interest || '').trim().slice(0, 100),
        problem,
        String(body.budget || '').trim().slice(0, 60),
        String(body.landing_page || '/').trim().slice(0, 120),
        String(body.referrer || '').trim().slice(0, 200),
        String(body.utm_source || '').trim().slice(0, 80),
        String(body.utm_medium || '').trim().slice(0, 80),
        String(body.utm_campaign || '').trim().slice(0, 80)
      ).run();
    }

    return json({ ok: true, lead_id: leadId, stored_at: submittedAt });
  } catch (err) {
    return json({ ok: false, error: 'Unable to store enquiry.' }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
