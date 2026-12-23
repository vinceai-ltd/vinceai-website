/*!
 * Vince AI Ltd — Real AI Chatbot Widget
 * Connects to Cloudflare Pages Function POST /api/chat (D1 + Workers AI).
 */
(function () {
  'use strict';

  var SESSION_KEY = 'vinceai-chat-session';
  var sessionId = '';
  try {
    sessionId = window.sessionStorage.getItem(SESSION_KEY) || '';
    if (!sessionId && window.crypto && window.crypto.randomUUID) {
      sessionId = window.crypto.randomUUID();
      window.sessionStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch (e) {}

  var root = document.createElement('div');
  root.className = 'vince-chat';
  root.innerHTML =
    '<button type="button" class="vince-chat__fab" aria-expanded="false" aria-controls="vince-chat-panel">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>' +
      '<span>Ask Vince AI</span>' +
    '</button>' +
    '<section class="vince-chat__panel" id="vince-chat-panel" role="dialog" aria-label="Vince AI Assistant" hidden>' +
      '<header class="vince-chat__head">' +
        '<div><strong>Vince AI Assistant</strong><span>Grounded in our services &amp; pricing</span></div>' +
        '<button type="button" class="vince-chat__close" aria-label="Close assistant">&times;</button>' +
      '</header>' +
      '<div class="vince-chat__log" aria-live="polite">' +
        '<div class="vince-chat__msg vince-chat__msg--bot">' +
          '<p>Hello. Ask me about our &pound;295 Workflow Review, automation pricing, CRM integrations, or booking a free 15-minute consultation.</p>' +
        '</div>' +
      '</div>' +
      '<div class="vince-chat__chips" aria-label="Suggested questions">' +
        '<button type="button" class="vince-chat__chip" data-q="What is included in the £295 Workflow Review?">&pound;295 Workflow Review</button>' +
        '<button type="button" class="vince-chat__chip" data-q="What are your packages and VAT status?">Pricing &amp; VAT</button>' +
        '<button type="button" class="vince-chat__chip" data-q="Can you integrate HubSpot, Zoho, or Microsoft 365?">CRM Integration</button>' +
        '<button type="button" class="vince-chat__chip" data-q="How do I book a free 15-minute consultation?">Book Consultation</button>' +
      '</div>' +
      '<form class="vince-chat__form">' +
        '<label class="sr-only" for="vince-chat-input">Ask a question</label>' +
        '<input class="input vince-chat__input" id="vince-chat-input" type="text" maxlength="600" placeholder="Ask about services, pricing, or workflows&hellip;" required>' +
        '<button type="submit" class="btn btn--primary btn--sm">Send</button>' +
      '</form>' +
    '</section>';

  document.body.appendChild(root);

  var fab = root.querySelector('.vince-chat__fab');
  var panel = root.querySelector('.vince-chat__panel');
  var closeBtn = root.querySelector('.vince-chat__close');
  var log = root.querySelector('.vince-chat__log');
  var form = root.querySelector('.vince-chat__form');
  var input = root.querySelector('.vince-chat__input');
  var chips = Array.prototype.slice.call(root.querySelectorAll('.vince-chat__chip'));

  function setOpen(open) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }

  function appendMsg(role, text, sources) {
    var wrap = document.createElement('div');
    wrap.className = 'vince-chat__msg vince-chat__msg--' + role;
    var p = document.createElement('p');
    p.textContent = text;
    wrap.appendChild(p);
    if (sources && sources.length) {
      var links = document.createElement('div');
      links.className = 'vince-chat__sources';
      sources.slice(0, 2).forEach(function (s) {
        var a = document.createElement('a');
        a.href = s.url;
        a.textContent = s.title;
        links.appendChild(a);
      });
      wrap.appendChild(links);
    }
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }

  function sendQuery(text) {
    var q = (text || '').trim();
    if (!q) return;
    appendMsg('user', q);
    input.value = '';
    var pending = appendMsg('bot', 'Thinking\u2026');

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'demo_interaction', { component: 'ai_chatbot' });
    }

    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: q, sessionId: sessionId })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        pending.remove();
        if (data && data.ok && data.reply) {
          appendMsg('bot', data.reply, data.sources || []);
        } else {
          appendMsg('bot', (data && data.error) || 'Please try again or email hello@vinceai.co.uk.');
        }
      })
      .catch(function () {
        pending.remove();
        appendMsg('bot', 'The live AI assistant is available on vinceai.co.uk. You can also request a free 15-minute consultation or email hello@vinceai.co.uk.');
      });
  }

  fab.addEventListener('click', function () {
    setOpen(panel.hidden);
  });
  closeBtn.addEventListener('click', function () {
    setOpen(false);
    fab.focus();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      fab.focus();
    }
  });
  chips.forEach(function (btn) {
    btn.addEventListener('click', function () {
      sendQuery(btn.getAttribute('data-q'));
    });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    sendQuery(input.value);
  });
})();
