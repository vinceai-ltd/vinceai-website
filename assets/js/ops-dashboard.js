/*!
 * Vince AI Ltd — Centralized Operations Dashboard
 * Connects to authenticated /api/enterprise/dashboard & /api/enterprise/actions.
 */
(function () {
  'use strict';

  var pkgBody = document.getElementById('ops-packages-body');
  var pkgCount = document.getElementById('ops-pkg-count');
  var vatNote = document.getElementById('ops-vat-note');
  var authForm = document.getElementById('ops-auth-form');
  var tokenInput = document.getElementById('ops-token-input');
  var authStatus = document.getElementById('ops-auth-status');
  var quotaStatus = document.getElementById('ops-quota-status');
  var roleStatus = document.getElementById('ops-role-status');
  var runBtn = document.getElementById('ops-run-btn');
  var killBtn = document.getElementById('ops-kill-btn');
  var approvalsBody = document.getElementById('ops-approvals-body');
  var tasksBody = document.getElementById('ops-tasks-body');
  var leadsBody = document.getElementById('ops-leads-body');

  var currentKillSwitch = false;

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getToken() {
    try { return window.sessionStorage.getItem('vinceai_ops_token') || ''; } catch (e) { return ''; }
  }

  function setToken(t) {
    try { window.sessionStorage.setItem('vinceai_ops_token', t); } catch (e) {}
  }

  function loadPackages() {
    if (!pkgBody) return;
    fetch('config/packages.json')
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        var list = cfg.packages || [];
        if (pkgCount) pkgCount.textContent = list.length + ' packages';
        if (vatNote && cfg.vatNote) vatNote.textContent = cfg.vatNote;
        pkgBody.innerHTML = list.map(function (p) {
          return '<tr>' +
            '<td>Tier ' + esc(p.tier) + '</td>' +
            '<td><strong>' + esc(p.name) + '</strong></td>' +
            '<td>' + esc(p.price) + ' (' + esc(p.billing) + ')</td>' +
            '<td>' + esc(p.timeline) + '</td>' +
            '<td><span class="status-pill status-pill--ok">' + esc(p.approvalStatus) + '</span></td>' +
          '</tr>';
        }).join('');
      })
      .catch(function () {
        pkgBody.innerHTML = '<tr><td colspan="5">Unable to load config/packages.json.</td></tr>';
      });
  }

  function postAction(payload) {
    var token = getToken();
    return fetch('/api/enterprise/actions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }

  function loadCentralizedData() {
    var token = getToken();
    if (!token) return;
    fetch('/api/enterprise/dashboard', {
      headers: { 'Authorization': 'Bearer ' + token }
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data || !res.data.ok) {
          if (authStatus) authStatus.textContent = 'Auth error (' + res.status + '): ' + ((res.data && res.data.error) || 'Endpoint unavailable locally.');
          return;
        }
        var d = res.data;
        currentKillSwitch = Boolean(d.controls && d.controls.killSwitch);
        if (authStatus) authStatus.textContent = 'Connected to centralized D1 as role: ' + d.actor.role;
        if (quotaStatus) quotaStatus.textContent = (currentKillSwitch ? 'HALTED (Kill Switch)' : 'ACTIVE') + ' · ' + d.controls.runsToday + '/' + d.controls.dailyRunLimit + ' runs';
        if (roleStatus) roleStatus.textContent = 'Authenticated role: ' + d.actor.role + ' · Max tokens/run: ' + d.controls.maxTokensPerRun;
        if (runBtn) runBtn.disabled = d.actor.role === 'viewer';
        if (killBtn) killBtn.disabled = d.actor.role !== 'ceo';

        if (approvalsBody) {
          approvalsBody.innerHTML = (d.approvals || []).length
            ? d.approvals.map(function (a) {
                var btns = (a.status === 'pending' && d.actor.role === 'ceo')
                  ? '<button type="button" class="btn btn--primary btn--sm" data-approve="' + esc(a.approval_id) + '">Approve</button> ' +
                    '<button type="button" class="btn btn--ghost btn--sm" data-reject="' + esc(a.approval_id) + '">Reject</button>'
                  : esc(a.reviewed_by || '-');
                return '<tr><td>' + esc(a.approval_id) + '</td><td>' + esc(a.requested_by) + '</td><td>' + esc(a.summary) + '</td><td>' + esc(a.status) + '</td><td>' + btns + '</td></tr>';
              }).join('')
            : '<tr><td colspan="5">No approval items in D1.</td></tr>';
        }

        if (tasksBody) {
          tasksBody.innerHTML = (d.tasks || []).length
            ? d.tasks.map(function (t) {
                return '<tr><td>' + esc(t.task_id) + '</td><td>' + esc(t.assigned_agent) + '</td><td>' + esc(t.task_type) + '</td><td>' + esc(t.status) + '</td><td>' + esc(t.attempts) + '/' + esc(t.max_attempts) + '</td></tr>';
              }).join('')
            : '<tr><td colspan="5">No tasks recorded in D1.</td></tr>';
        }

        if (leadsBody && d.enquiries) {
          leadsBody.innerHTML = d.enquiries.length
            ? d.enquiries.map(function (e) {
                return '<tr><td>' + esc(e.submitted_at) + '</td><td>' + esc(e.company_name) + '</td><td>' + esc(e.service_interest) + '</td><td>' + esc(e.utm_source || 'direct') + '</td><td>' + esc(e.status) + '</td></tr>';
              }).join('')
            : '<tr><td colspan="5">No enquiries stored in D1 yet.</td></tr>';
        }
      })
      .catch(function () {
        if (authStatus) authStatus.textContent = 'Centralized API unreachable (expected when viewing static files without Cloudflare Worker).';
      });
  }

  if (authForm) {
    authForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = tokenInput ? tokenInput.value.trim() : '';
      if (!val) return;
      fetch('/api/enterprise/auth', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + val }
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res && res.ok && res.token) {
            setToken(res.token);
            if (tokenInput) tokenInput.value = '';
            loadCentralizedData();
          } else {
            if (authStatus) authStatus.textContent = 'Authentication failed: ' + ((res && res.error) || 'Invalid token');
          }
        })
        .catch(function () {
          setToken(val);
          loadCentralizedData();
        });
    });
  }

  if (runBtn) {
    runBtn.addEventListener('click', function () {
      postAction({ action: 'run_cycle' }).then(function () { loadCentralizedData(); });
    });
  }

  if (killBtn) {
    killBtn.addEventListener('click', function () {
      postAction({ action: 'kill_switch', enabled: !currentKillSwitch }).then(function () { loadCentralizedData(); });
    });
  }

  if (approvalsBody) {
    approvalsBody.addEventListener('click', function (e) {
      var appBtn = e.target.closest('[data-approve]');
      var rejBtn = e.target.closest('[data-reject]');
      if (appBtn) {
        postAction({ action: 'approve', approval_id: appBtn.getAttribute('data-approve') }).then(loadCentralizedData);
      } else if (rejBtn) {
        postAction({ action: 'reject', approval_id: rejBtn.getAttribute('data-reject') }).then(loadCentralizedData);
      }
    });
  }

  loadPackages();
  if (getToken()) loadCentralizedData();
})();