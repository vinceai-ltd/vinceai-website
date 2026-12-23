/*!
 * Vince AI Ltd — Business Automation Savings Calculator
 * Client-side only, zero PII required, transparent formulas.
 */
(function () {
  'use strict';

  var form = document.getElementById('automation-calculator-form');
  if (!form) return;

  var employeesEl = document.getElementById('calc-employees');
  var hoursEl = document.getElementById('calc-hours');
  var rateEl = document.getElementById('calc-rate');
  var pctEl = document.getElementById('calc-pct');
  var pctOut = document.getElementById('calc-pct-val');

  var outWeeklyCost = document.getElementById('out-weekly-cost');
  var outMonthlyCost = document.getElementById('out-monthly-cost');
  var outAnnualCost = document.getElementById('out-annual-cost');
  var outTimeSaved = document.getElementById('out-time-saved');
  var outCostSaved = document.getElementById('out-cost-saved');

  function fmtGBP(n) {
    return '£' + Math.round(n).toLocaleString('en-GB');
  }

  function calculate(emitEvent) {
    var employees = Math.max(1, Math.min(500, Number(employeesEl.value) || 1));
    var hours = Math.max(0.5, Math.min(60, Number(hoursEl.value) || 0));
    var rate = Math.max(10, Math.min(250, Number(rateEl.value) || 0));
    var pct = Math.max(10, Math.min(90, Number(pctEl.value) || 50));

    if (pctOut) pctOut.textContent = pct + '%';

    var weeklyHours = employees * hours;
    var weeklyCost = weeklyHours * rate;
    var monthlyCost = (weeklyCost * 52) / 12;
    var annualCost = weeklyCost * 52;

    var savedHoursWeek = weeklyHours * (pct / 100);
    var savedHoursYear = savedHoursWeek * 52;
    var savedCostAnnual = annualCost * (pct / 100);
    var savedCostMonthly = monthlyCost * (pct / 100);

    if (outWeeklyCost) outWeeklyCost.textContent = fmtGBP(weeklyCost);
    if (outMonthlyCost) outMonthlyCost.textContent = fmtGBP(monthlyCost);
    if (outAnnualCost) outAnnualCost.textContent = fmtGBP(annualCost);
    if (outTimeSaved) outTimeSaved.textContent = savedHoursWeek.toFixed(1) + ' hrs / week (' + Math.round(savedHoursYear).toLocaleString('en-GB') + ' hrs / year)';
    if (outCostSaved) outCostSaved.textContent = fmtGBP(savedCostAnnual) + ' / year (' + fmtGBP(savedCostMonthly) + ' / month)';

    if (emitEvent && typeof window.gtag === 'function') {
      window.gtag('event', 'calculator_complete', {
        employees_bucket: employees <= 5 ? '1-5' : employees <= 20 ? '6-20' : '21+',
        automation_pct: pct
      });
    }
  }

  [employeesEl, hoursEl, rateEl, pctEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () { calculate(false); });
    el.addEventListener('change', function () { calculate(true); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    calculate(true);
  });

  calculate(false);
})();
