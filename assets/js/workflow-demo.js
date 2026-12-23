/*!
 * Vince AI Ltd — Interactive Workflow & Booking Triage Demo
 * Uses strictly fictional sample records (Booking A01-A05) to demonstrate
 * how missed follow-ups and incomplete bookings are surfaced.
 */
(function () {
  'use strict';

  var root = document.getElementById('workflow-demo-root');
  if (!root) return;

  var INITIAL_ROWS = [
    {
      id: 'Booking A01',
      workflow: 'Course Registration',
      status: 'Awaiting confirmation',
      tone: 'warn',
      owner: 'Operations',
      action: 'Confirm before expiry',
      done: false
    },
    {
      id: 'Booking A02',
      workflow: 'Corporate Seat Booking',
      status: 'Awaiting payment',
      tone: 'alert',
      owner: 'Accounts',
      action: 'Follow up with customer',
      done: false
    },
    {
      id: 'Booking A03',
      workflow: 'Workshop Enrolment',
      status: 'Confirmed',
      tone: 'ok',
      owner: 'Administration',
      action: 'Send joining instructions',
      done: true
    },
    {
      id: 'Booking A04',
      workflow: 'Consultation Request',
      status: 'Follow-up overdue',
      tone: 'alert',
      owner: 'Sales Desk',
      action: 'Send 15-minute slot options',
      done: false
    },
    {
      id: 'Booking A05',
      workflow: 'Delegate Registration',
      status: 'Joining instructions pending',
      tone: 'warn',
      owner: 'Administration',
      action: 'Send joining instructions',
      done: false
    }
  ];

  var rows = INITIAL_ROWS.map(function (r) { return Object.assign({}, r); });
  var activeFilter = 'all';

  var tbody = root.querySelector('[data-demo-tbody]');
  var summary = root.querySelector('[data-demo-summary]');
  var filterBtns = Array.prototype.slice.call(root.querySelectorAll('[data-demo-filter]'));
  var resetBtn = root.querySelector('[data-demo-reset]');

  function render() {
    if (!tbody) return;
    var visible = rows.filter(function (r) {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'attention') return !r.done;
      return r.status.toLowerCase().indexOf(activeFilter) !== -1;
    });

    tbody.innerHTML = '';
    visible.forEach(function (row) {
      var tr = document.createElement('tr');
      var pillClass = row.done ? 'status-pill status-pill--ok' : 'status-pill status-pill--' + row.tone;
      var statusLabel = row.done && row.status !== 'Confirmed' ? 'Actioned (Sample)' : row.status;

      tr.innerHTML =
        '<td><strong>' + row.id + '</strong><br><small>' + row.workflow + '</small></td>' +
        '<td><span class="' + pillClass + '">' + statusLabel + '</span></td>' +
        '<td>' + row.owner + '</td>' +
        '<td>' + (row.done ? 'Completed in demo' : row.action) + '</td>' +
        '<td><button type="button" class="btn btn--sm ' + (row.done ? 'btn--ghost' : 'btn--primary') + '" data-row-id="' + row.id + '">' +
        (row.done ? 'Undo' : 'Mark actioned') + '</button></td>';

      tbody.appendChild(tr);
    });

    var pendingCount = rows.filter(function (r) { return !r.done; }).length;
    if (summary) {
      summary.textContent = 'Sample data only: ' + pendingCount + ' of ' + rows.length + ' sample records currently require follow-up.';
    }
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeFilter = btn.getAttribute('data-demo-filter') || 'all';
      filterBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      render();
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'demo_interaction', { action: 'filter', filter: activeFilter });
      }
    });
  });

  if (tbody) {
    tbody.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-row-id]');
      if (!btn) return;
      var id = btn.getAttribute('data-row-id');
      var target = rows.find(function (r) { return r.id === id; });
      if (!target) return;
      target.done = !target.done;
      render();
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'demo_interaction', { action: 'toggle_record', record: id });
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      rows = INITIAL_ROWS.map(function (r) { return Object.assign({}, r); });
      activeFilter = 'all';
      filterBtns.forEach(function (b) {
        var isAll = b.getAttribute('data-demo-filter') === 'all';
        b.classList.toggle('is-active', isAll);
        b.setAttribute('aria-pressed', String(isAll));
      });
      render();
    });
  }

  render();
})();
