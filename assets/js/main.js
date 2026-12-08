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
      if (window.innerWidth > 820) setNav(false);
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
   * 5. Contact-form context from service CTAs
   * ------------------------------------------------------------- */
  var serviceSelect = $('#service');
  if (serviceSelect) {
    var requestedService = new URLSearchParams(window.location.search).get('service');
    var serviceLabels = {
      'ai-automation': 'AI & Workflow Automation',
      'systems-integration': 'Systems & ERP/CRM Integration',
      'data-analytics': 'Live Business Intelligence & Power BI',
      'retainer': 'Ongoing Retainers & Governance'
    };
    var requestedLabel = serviceLabels[requestedService];
    if (requestedLabel) {
      var matchingOption = Array.prototype.find.call(
        serviceSelect.options,
        function (option) { return option.textContent === requestedLabel; }
      );
      if (matchingOption) serviceSelect.value = matchingOption.value;
    }
  }

  /* ---------------------------------------------------------------
   * 6. Thank-you page context for guide signups
   * ------------------------------------------------------------- */
  var tyTitle = $('#thank-you-title');
  if (tyTitle && new URLSearchParams(window.location.search).get('type') === 'guide') {
    var tyEyebrow = $('#thank-you-eyebrow');
    var tyLead = $('#thank-you-lead');
    if (tyEyebrow) tyEyebrow.textContent = 'Guide requested';
    tyTitle.textContent = 'Check your inbox shortly.';
    if (tyLead) {
      tyLead.textContent = 'We have received your request for \u201C5 AI pilots that fail\u201D and will send it across shortly. Need a direct answer? Call +44 7366 859926 or email hello@vinceai.co.uk.';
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

    var isContactForm = Boolean(form.querySelector('#message'));
    var started = false;
    if (isContactForm) {
      form.addEventListener('input', function () {
        if (started) return;
        started = true;
        track('form_start');
      }, true);
    }

    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('change', function () { validateField(field); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var invalidFields = [];
      fields.forEach(function (field) {
        if (!validateField(field)) invalidFields.push(field);
      });
      if (invalidFields.length) {
        if (isContactForm) {
          track('form_validation_blocked', {
            fields: invalidFields.map(function (f) { return f.id; }).join(',')
          });
        }
        invalidFields[0].focus();
        invalidFields[0].scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      var globalErr = form.querySelector('#form-global-error');
      var origLabel = btn ? btn.innerHTML : '';

      if (btn) { btn.disabled = true; btn.textContent = 'Sending\u2026'; }
      if (globalErr) { globalErr.textContent = ''; globalErr.classList.remove('is-visible'); }

      var formData = new FormData(form);

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData
      })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data.success) {
          if (isContactForm) {
            track('enquiry_submitted', {
              enquiry_type: (document.querySelector('#enquiry-type') || {}).value || 'unknown',
              service: (document.querySelector('#service') || {}).value || 'unspecified'
            });
          } else {
            track('guide_signup');
          }
          var redirect = form.querySelector('[name="redirect"]');
          window.location.href = redirect ? redirect.value : 'thank-you.html';
        } else {
          throw new Error(data.message || 'Submission failed');
        }
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.innerHTML = origLabel; }
        var msg = 'Something went wrong. Please try again or email hello@vinceai.co.uk.';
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
   * 9. Conversion instrumentation — Croll & Yoskovitz, "Lean Analytics"
   *    Pageviews are a vanity metric; enquiry rate is the ratio that matters.
   * ------------------------------------------------------------- */
  $$('a[href*="contact.html"]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('cta_click', {
        location: a.closest('header') ? 'header'
          : a.closest('footer') ? 'footer'
          : a.closest('.hero') ? 'hero' : 'body'
      });
    });
  });

  $$('a[href^="tel:"]').forEach(function (a) {
    a.addEventListener('click', function () { track('phone_click'); });
  });
  $$('a[href^="mailto:"]').forEach(function (a) {
    a.addEventListener('click', function () { track('email_click'); });
  });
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
