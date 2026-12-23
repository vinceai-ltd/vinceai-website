/**
 * Cloudflare Pages Function: POST /api/chat
 * Queries D1 `knowledge_base` (ENQUIRIES_DB) and runs Cloudflare Workers AI
 * (`env.AI`) to provide grounded, accurate UK business answers.
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json().catch(() => null);
    const message = (body && typeof body.message === 'string' ? body.message : '').trim();
    const sessionId = (body && typeof body.sessionId === 'string' ? body.sessionId : '').slice(0, 64) || crypto.randomUUID();

    if (!message || message.length > 600) {
      return json({ ok: false, error: 'Please enter a message between 1 and 600 characters.' }, 400);
    }

    // 1. Retrieve relevant grounded records from D1 database
    const STOP = new Set(['what','when','where','which','with','your','that','this','from','have','does','will','they','them','about','into','there','their','included','include','charge']);
    const tokens = message.toLowerCase().replace(/[^a-z0-9\s£]/g, ' ').split(/\s+/).filter(w => (w.length >= 3 || w === 'ai') && !STOP.has(w)).slice(0, 8);
    let rows = [];
    if (env.ENQUIRIES_DB) {
      const { results } = await env.ENQUIRIES_DB.prepare(
        'SELECT slug, title, keywords, content, url FROM knowledge_base'
      ).all();
      const all = results || [];
      const scored = all.map(r => {
        const kw = r.keywords.toLowerCase();
        const title = r.title.toLowerCase();
        const body = r.content.toLowerCase();
        const score = tokens.reduce((acc, t) => {
          let s = 0;
          if (kw.includes(t)) s += 3;
          if (title.includes(t)) s += 2;
          if (body.includes(t)) s += 1;
          return acc + s;
        }, 0);
        return { ...r, score };
      }).sort((a, b) => b.score - a.score);

      rows = scored.filter(r => r.score > 0).slice(0, 4);
      if (rows.length === 0) rows = all.slice(0, 3);
    }

    const dbContext = rows.map(r => `- ${r.title} (${r.url}): ${r.content}`).join('\n');
    const matchedSlugs = rows.map(r => r.slug).join(',');

    // 2. Run Cloudflare Workers AI grounded on the D1 context
    let reply = '';
    let modelUsed = 'd1-fallback';
    let aiNote = '';

    if (env.AI && typeof env.AI.run === 'function') {
      try {
        const systemPrompt = [
          'You are the Vince AI Ltd website assistant (London, UK, Company No. 17307271).',
          'Use British English. Be concise, practical, and honest (under 110 words).',
          'Only state prices, services, and facts present in the database context below.',
          'Never invent discounts, guaranteed ROI percentages, unverified clients, or VAT charges.',
          'VAT rule: Vince AI Ltd is not currently VAT registered. VAT is not charged.',
          'Always suggest a clear next step (/workflow-review for £295 review, /book-consultation for a free 15-minute call, or hello@vinceai.co.uk).',
          '',
          'DATABASE CONTEXT:',
          dbContext || 'Vince AI Ltd helps UK businesses automate repetitive work, integrate CRM/ERP systems, and build custom software. Contact hello@vinceai.co.uk.'
        ].join('\n');

        const aiRes = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: message }
          ],
          max_tokens: 220,
          temperature: 0.2
        });

        if (aiRes && typeof aiRes.response === 'string' && aiRes.response.trim()) {
          reply = aiRes.response.trim();
          modelUsed = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
        }
      } catch (aiErr) {
        aiNote = aiErr && aiErr.message ? String(aiErr.message).slice(0, 120) : 'ai_error';
      }
    } else {
      aiNote = 'no_ai_binding';
    }

    if (!reply) {
      reply = rows.length
        ? rows.slice(0, 2).map(r => r.content).join(' ') + ' You can request a free 15-minute consultation at /book-consultation or email hello@vinceai.co.uk.'
        : 'Vince AI Ltd helps UK businesses automate repetitive work, connect CRM/ERP systems, and build custom software. Request a free 15-minute consultation at /book-consultation or explore our £295 Workflow Review at /workflow-review.';
    }

    // 3. Log interaction to D1
    if (env.ENQUIRIES_DB) {
      await env.ENQUIRIES_DB.prepare(
        'INSERT INTO chat_messages (session_id, user_message, assistant_reply, matched_slugs, model_used) VALUES (?, ?, ?, ?, ?)'
      ).bind(sessionId, message, reply, matchedSlugs, modelUsed).run().catch(() => {});
    }

    return json({
      ok: true,
      sessionId,
      reply,
      model: modelUsed,
      aiNote: aiNote || undefined,
      sources: rows.map(r => ({ title: r.title, url: r.url }))
    });
  } catch (err) {
    return json({ ok: false, error: 'Unable to process chat request right now.' }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
