/*!
 * Vince AI Ltd — main.js
 * Vanilla JS. No dependencies. Progressive enhancement.
 */
(function () {
  'use strict';

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  function track(name, params) {
    if (typeof window.gtag !== 'function') return; // no consent, no events
    window.gtag('event', name, params || {});
  }

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------
   * 1. Sticky header shadow on scroll
   * ------------------------------------------------------------- */
  var header = $('.site-header');
  if (header) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        header.classList.toggle('is-scrolled', window.scrollY > 8);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------------------------------------------------------
   * 2. Mobile navigation & keyboard mega-menu dismissal
   * ------------------------------------------------------------- */
  var toggle = $('.nav-toggle');
  var mobileNav = $('.mobile-nav');

  if (toggle && mobileNav) {
    var setNav = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      mobileNav.classList.toggle('is-open', open);
    };

    toggle.addEventListener('click', function () {
      setNav(toggle.getAttribute('aria-expanded') !== 'true');
    });

    $$('a', mobileNav).forEach(function (link) {
      link.addEventListener('click', function () { setNav(false); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (toggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        toggle.focus();
      } else if (document.activeElement && document.activeElement.closest('.nav__item')) {
        document.activeElement.blur();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 1020) setNav(false);
    });
  }

  /* ---------------------------------------------------------------
   * 3. Scroll reveal (graceful fallback if unsupported)
   * ------------------------------------------------------------- */
  var revealables = $$('.reveal');
  if (revealables.length) {
    if ('IntersectionObserver' in window && !reducedMotion) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      revealables.forEach(function (el) { io.observe(el); });
    } else {
      revealables.forEach(function (el) { el.classList.add('is-visible'); });
    }
  }

  /* ---------------------------------------------------------------
   * 4. Smooth scroll for in-page anchors
   * ------------------------------------------------------------- */
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#' || id.length < 2) return;
      var target = document.getElementById(id.slice(1));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });

  /* ---------------------------------------------------------------
   * 5. Contact & consultation form context from URL parameters
   * ------------------------------------------------------------- */
  var params = new URLSearchParams(window.location.search);
  var serviceSelect = $('#service');
  if (serviceSelect) {
    var requestedService = params.get('service') || params.get('package');
    var serviceLabels = {
      'ai-automation': 'AI & Workflow Automation',
      'custom-software': 'Custom Software Development',
      'systems-integration': 'CRM & ERP Integration',
      'data-analytics': 'Business Intelligence & Analytics',
      'microsoft-365': 'Cloud & Microsoft 365 Solutions',
      'it-consultancy': 'IT Consultancy & Digital Transformation',
      'retainer': 'Managed Technology Support',
      'workflow-review': 'Workflow & Booking Review (£295)',
      'discovery-consultation': 'Free 15-Minute Consultation',
      'digital-process-assessment': 'Digital Process Assessment (From £750)',
      'small-business-automation': 'Small Business Automation (From £1,500)',
      'ai-readiness-audit': 'AI Readiness Audit (From £3,500)',
      'automation-sprint': 'Automation Sprint (From £9,000)',
      'managed-technology-support': 'Managed Technology Support (From £1,850/mo)'
    };
    var requestedLabel = serviceLabels[requestedService];
    if (requestedLabel) {
      var matchingOption = Array.prototype.find.call(
        serviceSelect.options,
        function (option) {
          return option.textContent === requestedLabel || option.value === requestedService;
        }
      );
      if (matchingOption) serviceSelect.value = matchingOption.value;
    }
  }

  /* ---------------------------------------------------------------
   * 5b. Interactive Problem Cards & FAQ Accordions
   * ------------------------------------------------------------- */
  $$('[data-problem-card]').forEach(function (card) {
    var btn = card.querySelector('[data-problem-toggle]');
    var panel = card.querySelector('.problem-card__panel');
    if (!btn || !panel) return;
    var toggleCard = function () {
      var expanded = card.getAttribute('aria-expanded') === 'true';
      card.setAttribute('aria-expanded', String(!expanded));
      btn.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
      if (!expanded) track('demo_interaction', { component: 'problem_card', card_id: card.id || 'unknown' });
    };
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleCard();
    });
    card.addEventListener('click', function (e) {
      if (e.target.closest('a, button')) return;
      toggleCard();
    });
  });

  $$('[data-faq-trigger]').forEach(function (trigger) {
    var panelId = trigger.getAttribute('aria-controls');
    var panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return;
    trigger.addEventListener('click', function () {
      var expanded = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
    });
  });

  /* ---------------------------------------------------------------
   * 6. Thank-you page context for guide, consultation, and review states
   * ------------------------------------------------------------- */
  var tyTitle = $('#thank-you-title');
  if (tyTitle) {
    var tyParams = new URLSearchParams(window.location.search);
    var tyType = tyParams.get('type');
    var tyService = tyParams.get('service');
    var tyEyebrow = $('#thank-you-eyebrow');
    var tyLead = $('#thank-you-lead');
    if (tyType === 'guide') {
      if (tyEyebrow) tyEyebrow.textContent = 'Guide requested';
      tyTitle.textContent = 'Check your inbox shortly.';
      if (tyLead) {
        tyLead.textContent = 'We have received your request for \u201C5 AI pilots that fail\u201D and will send it across shortly. Need a direct answer? Call +44 7366 859926 or email hello@vinceai.co.uk.';
      }
    } else if (tyService === 'workflow-review') {
      if (tyEyebrow) tyEyebrow.textContent = 'Workflow Review requested';
      tyTitle.textContent = 'Thank you. Your \u00A3295 Workflow Review request is logged.';
      if (tyLead) {
        tyLead.textContent = 'A senior engineer will reply within one working day to schedule your walkthrough and send your invoice. Delivery completes within two working days of walkthrough and payment.';
      }
    } else if (tyType === 'consultation') {
      if (tyEyebrow) tyEyebrow.textContent = 'Consultation requested';
      tyTitle.textContent = 'Thank you. Your 15-minute consultation request is logged.';
      if (tyLead) {
        tyLead.textContent = 'A senior engineer will review your workflow note and reply within one working day to confirm your diagnostic call slot.';
      }
    }
  }

  /* ---------------------------------------------------------------
   * 7. Form validation & submission (contact + guide capture)
   * ------------------------------------------------------------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var getErrorBox = function (field) {
    var group = field.closest('.field') || field.parentNode;
    return group ? group.querySelector('.field__error') : null;
  };

  var showError = function (field, message) {
    var box = getErrorBox(field);
    field.setAttribute('aria-invalid', 'true');
    if (box) { box.textContent = message; box.classList.add('is-visible'); }
  };

  var clearError = function (field) {
    var box = getErrorBox(field);
    field.removeAttribute('aria-invalid');
    if (box) { box.textContent = ''; box.classList.remove('is-visible'); }
  };

  var validateField = function (field) {
    if (field.type === 'checkbox') {
      if (field.hasAttribute('required') && !field.checked) {
        showError(field, 'Please confirm before sending.');
        return false;
      }
      clearError(field);
      return true;
    }

    var value = (field.value || '').trim();
    if (field.hasAttribute('required') && !value) {
      showError(field, 'This field is required.');
      return false;
    }
    if (field.type === 'email' && value && !EMAIL.test(value)) {
      showError(field, 'Please enter a valid email address.');
      return false;
    }
    clearError(field);
    return true;
  };

  $$('form[data-validate]').forEach(function (form) {
    var fields = $$('input, textarea, select', form).filter(function (f) {
      return f.type !== 'submit' && f.type !== 'hidden' && f.name !== 'botcheck';
    });

    var isContactForm = Boolean(form.querySelector('#message') || form.querySelector('#problem'));
    var started = false;
    if (isContactForm) {
      form.addEventListener('input', function () {
        if (started) return;
        started = true;
        track('contact_form_start', { page: window.location.pathname });
      }, true);
    }

    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('change', function () { validateField(field); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
    });

    var lastSubmitAt = 0;
    var lastSubmitSig = '';

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var invalidFields = [];
      fields.forEach(function (field) {
        if (!validateField(field)) invalidFields.push(field);
      });
      if (invalidFields.length) {
        if (isContactForm) {
          track('contact_form_error', {
            reason: 'validation',
            field_count: invalidFields.length
          });
        }
        invalidFields[0].focus();
        invalidFields[0].scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        return;
      }

      var now = Date.now();
      var emailField = form.querySelector('[type="email"]');
      var sig = (emailField ? emailField.value.trim().toLowerCase() : '') + '|' + window.location.pathname;
      if (now - lastSubmitAt < 15000 && sig === lastSubmitSig) {
        var globalDupErr = form.querySelector('#form-global-error');
        if (globalDupErr) {
          globalDupErr.textContent = 'Your enquiry was just submitted. Please wait a few seconds before sending again.';
          globalDupErr.classList.add('is-visible');
        }
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      var globalErr = form.querySelector('#form-global-error');
      var origLabel = btn ? btn.innerHTML : '';

      if (btn) { btn.disabled = true; btn.textContent = 'Sending\u2026'; }
      if (globalErr) { globalErr.textContent = ''; globalErr.classList.remove('is-visible'); }

      var formData = new FormData(form);
      var urlParams = new URLSearchParams(window.location.search);
      var attribution = {
        landing_page: window.location.pathname,
        referrer: document.referrer || 'direct',
        utm_source: urlParams.get('utm_source') || '',
        utm_medium: urlParams.get('utm_medium') || '',
        utm_campaign: urlParams.get('utm_campaign') || '',
        submitted_at: new Date().toISOString()
      };
      Object.keys(attribution).forEach(function (k) {
        if (!formData.has(k)) formData.append(k, attribution[k]);
      });

      /* Store local lead log (strictly browser-local, never sent to analytics) */
      try {
        var stored = JSON.parse(window.localStorage.getItem('vinceai_local_leads') || '[]');
        stored.push({
          submitted_at: attribution.submitted_at,
          landing_page: attribution.landing_page,
          utm_source: attribution.utm_source,
          utm_medium: attribution.utm_medium,
          utm_campaign: attribution.utm_campaign,
          service: formData.get('service') || 'General',
          industry: formData.get('industry') || ''
        });
        window.localStorage.setItem('vinceai_local_leads', JSON.stringify(stored.slice(-25)));
      } catch (err) {}

      /* Durable D1 persistence alongside Web3Forms (best-effort, non-blocking) */
      if (isContactForm) {
        try {
          fetch('/api/enquiry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              full_name: formData.get('full-name') || ((formData.get('first-name') || '') + ' ' + (formData.get('last-name') || '')).trim(),
              business_email: formData.get('email') || '',
              company_name: formData.get('company') || 'Not provided',
              phone: formData.get('phone') || '',
              industry: formData.get('industry') || '',
              service_interest: formData.get('service') || '',
              business_problem: formData.get('problem') || formData.get('message') || '',
              budget: formData.get('budget') || '',
              landing_page: attribution.landing_page,
              referrer: attribution.referrer,
              utm_source: attribution.utm_source,
              utm_medium: attribution.utm_medium,
              utm_campaign: attribution.utm_campaign
            })
          }).catch(function () {});
        } catch (err) {}
      }

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData
      })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data.success) {
          lastSubmitAt = Date.now();
          lastSubmitSig = sig;
          if (isContactForm) {
            track('contact_form_success', {
              service: (form.querySelector('#service') || {}).value || 'unspecified'
            });
            if (form.querySelector('#meeting-time')) {
              track('meeting_request', { source: window.location.pathname });
            }
          } else {
            track('guide_signup');
          }
          var redirect = form.querySelector('[name="redirect"]');
          var nextUrl = redirect ? redirect.value : 'thank-you.html';
          if ((window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') && nextUrl.indexOf('https://vinceai.co.uk/') === 0) {
            nextUrl = nextUrl.replace('https://vinceai.co.uk/', '/');
          }
          if (isContactForm && nextUrl.indexOf('?') === -1) {
            var svcVal = (form.querySelector('#service') || {}).value || '';
            var flowType = form.querySelector('#meeting-time') ? 'consultation' : 'enquiry';
            nextUrl += '?type=' + encodeURIComponent(flowType) + (svcVal ? '&service=' + encodeURIComponent(svcVal) : '');
          }
          window.location.href = nextUrl;
        } else {
          throw new Error(data.message || 'Submission failed');
        }
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.innerHTML = origLabel; }
        track('contact_form_error', { reason: 'network_or_provider' });
        var msg = 'Submission could not be completed automatically. Please email hello@vinceai.co.uk or call +44 7366 859926.';
        if (globalErr) {
          globalErr.textContent = msg;
          globalErr.classList.add('is-visible');
        } else {
          var box = getErrorBox(fields[0]);
          if (box) { box.textContent = msg; box.classList.add('is-visible'); }
        }
      });
    });
  });

  /* ---------------------------------------------------------------
   * 8. Current year in footer
   * ------------------------------------------------------------- */
  $$('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------------------------------------------------------------
   * 9. Conversion instrumentation (no PII sent in any event)
   * ------------------------------------------------------------- */
  $$('a[href*="contact.html"], a[href*="book-consultation.html"]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('consultation_cta_click', {
        location: a.closest('header') ? 'header'
          : a.closest('footer') ? 'footer'
          : a.closest('.hero') ? 'hero' : 'body',
        target: a.getAttribute('href')
      });
    });
  });

  $$('a[href^="tel:"]').forEach(function (a) {
    a.addEventListener('click', function () { track('phone_click'); });
  });
  $$('a[href^="mailto:"]').forEach(function (a) {
    a.addEventListener('click', function () { track('email_click'); });
  });
  $$('a[href*="wa.me"], a[href*="whatsapp"]').forEach(function (a) {
    a.addEventListener('click', function () { track('whatsapp_click'); });
  });

  var path = window.location.pathname;
  if (path.indexOf('workflow-review') !== -1) track('workflow_review_view');
  if (path.indexOf('pricing') !== -1) track('pricing_view');
  if (path.indexOf('case-studies') !== -1) track('case_study_view');
  if (path.indexOf('services') !== -1) track('service_view', { page: path });
  if (path.indexOf('industries') !== -1) track('industry_view', { page: path });
})();

/*!
 * Cookie consent — Google Analytics is loaded ONLY after explicit opt-in.
 * Nothing is set before a choice is made. Choice is stored in localStorage.
 */
(function () {
  'use strict';

  var KEY = 'vinceai-consent';
  var GA_ID = 'G-FGQB55TYJV';   // Google Analytics 4 Measurement ID

  var banner  = document.querySelector('.cookie-banner');
  var accept  = document.querySelector('[data-consent="accept"]');
  var reject  = document.querySelector('[data-consent="reject"]');
  var manage  = document.querySelectorAll('[data-consent="manage"]');

  function read() {
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function write(v) {
    try { window.localStorage.setItem(KEY, v); } catch (e) {}
  }

  function loadAnalytics() {
    if (!GA_ID || window.__vinceGaLoaded) return;
    window.__vinceGaLoaded = true;

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });
  }

  function show() { if (banner) banner.classList.add('is-open'); }
  function hide() { if (banner) banner.classList.remove('is-open'); }

  if (accept) {
    accept.addEventListener('click', function () {
      write('granted'); hide(); loadAnalytics();
      window.setTimeout(function () {
        if (typeof window.gtag === 'function') window.gtag('event', 'consent_granted');
      }, 400);
    });
  }
  if (reject) {
    reject.addEventListener('click', function () { write('denied'); hide(); });
  }
  Array.prototype.forEach.call(manage, function (btn) {
    btn.addEventListener('click', function (e) { e.preventDefault(); show(); });
  });

  var choice = read();
  if (choice === 'granted') loadAnalytics();
  else if (choice !== 'denied') window.setTimeout(show, 900);
})();
