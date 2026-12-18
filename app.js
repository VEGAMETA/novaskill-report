(function () {
  'use strict';

  var Data = window.NovaSkillData;
  if (!Data) return;

  var SOURCE = Data.SOURCE_DATA;

  // Three strictly independent UI states
  var state = {
    monthId: SOURCE.flow.defaultMonthId,
    cohortId: SOURCE.funnel.defaultCohortId,
    shiftSize: Data.getBaselineShiftSize()
  };

  function setTextByBind(bindKey, text) {
    var nodes = document.querySelectorAll('[data-bind="' + bindKey + '"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text;
    }
  }

  function hydrateStaticAndBaseline() {
    var baseline = Data.getBaselineKpis();
    var funnel = Data.calculateFunnelMetrics(state.cohortId);

    // Header & Footer metadata
    setTextByBind('period-label', SOURCE.meta.periodLabel);
    setTextByBind('footer-period', SOURCE.meta.periodLabel);
    setTextByBind('footer-sources', SOURCE.meta.sources);
    setTextByBind('footer-fictional', SOURCE.meta.fictionalNote);

    // Hero copy & fixed baseline KPIs (never mutated by interactive states)
    setTextByBind('hero-evening-share', SOURCE.response.eveningContactsSharePct + '\u00A0%');
    setTextByBind('hero-evening-window', SOURCE.response.eveningWindow);
    setTextByBind('kpi-warm-growth', baseline.warmGrowthFormatted);
    setTextByBind('kpi-median-touch', baseline.medianFirstTouchFormatted);
    setTextByBind('kpi-baseline-shift', String(baseline.baselineShiftSize));
    setTextByBind('kpi-baseline-headcount', String(baseline.baselineHeadcountWithReserve));

    // Launches (separate from daily averages)
    setTextByBind('launch-avg', SOURCE.flow.launches.avgContactsPerDay + '\u00A0контактов');
    setTextByBind('launch-max', SOURCE.flow.launches.maxContactsPerDay + '\u00A0контактов');
    setTextByBind('launch-max-hot', SOURCE.flow.launches.maxHotPerDay + '\u00A0заявок');
    setTextByBind('launch-peak-days', SOURCE.flow.launches.typicalPeakDays + '\u00A0дня');

    // Response & Contractor
    setTextByBind('resp-evening-share', SOURCE.response.eveningContactsSharePct + '\u00A0%');
    setTextByBind('resp-evening-window', SOURCE.response.eveningWindow);
    setTextByBind('resp-auto-share', SOURCE.response.autoReplyFirstPct + '\u00A0%');
    setTextByBind('resp-median', baseline.medianFirstTouchFormatted);
    setTextByBind('resp-15m', SOURCE.response.cumulativeWithin15MinPct + '\u00A0%');
    setTextByBind('resp-3h', SOURCE.response.cumulativeWithin3WorkHoursPct + '\u00A0%');

    var bar15m = document.getElementById('resp-bar-15m');
    var bar3h = document.getElementById('resp-bar-3h');
    if (bar15m) bar15m.style.width = SOURCE.response.cumulativeWithin15MinPct + '%';
    if (bar3h) bar3h.style.width = SOURCE.response.cumulativeWithin3WorkHoursPct + '%';

    var c = SOURCE.response.contractor;
    setTextByBind('contractor-headcount', c.headcount + '\u00A0чел.');
    setTextByBind('contractor-shift', Data.formatRuNumber(c.avgOnShift, 1) + '\u00A0чел.');
    setTextByBind('contractor-calls', String(c.callAttemptsPerPersonPerDay));
    setTextByBind('contractor-messages', String(c.messagesPerPersonPerDay));
    setTextByBind('contractor-phone', c.phoneMinutesWithRingsPerDay + '\u00A0мин');
    setTextByBind('contractor-activity', Data.formatRuNumber(c.loggedActivityHoursPerDay, 1) + '\u00A0ч');

    // Funnel derived multiplier
    setTextByBind('funnel-multiplier', funnel.paymentMultiplierFormatted + '×');
  }

  function renderFlow() {
    var metrics = Data.calculateFlowMetrics(state.monthId);
    var selected = metrics.selectedMonth;

    // Update switcher buttons
    var buttons = document.querySelectorAll('#month-switcher [data-month]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var active = btn.getAttribute('data-month') === selected.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    // Update visible numbers
    var warmEl = document.getElementById('flow-warm-value');
    var hotEl = document.getElementById('flow-hot-value');
    var ratioEl = document.getElementById('flow-ratio-value');
    var warmMonthEl = document.getElementById('flow-warm-month');
    var hotMonthEl = document.getElementById('flow-hot-month');

    if (warmEl) warmEl.textContent = String(selected.warmPerDay);
    if (hotEl) hotEl.textContent = String(selected.hotPerDay);
    if (ratioEl) ratioEl.textContent = metrics.warmToHotRatioFormatted;
    if (warmMonthEl) warmMonthEl.textContent = selected.prepositional;
    if (hotMonthEl) hotMonthEl.textContent = selected.prepositional;

    // Render SVG paired column chart (common zero 0..200, direct labels without hover, never stacked)
    var container = document.getElementById('flow-chart-container');
    if (!container) return;

    var width = 680;
    var height = 276;
    var padLeft = 40;
    var padRight = 16;
    var padTop = 28;
    var padBottom = 46;
    var plotWidth = width - padLeft - padRight;
    var plotHeight = height - padTop - padBottom;
    var baselineY = padTop + plotHeight;
    var yMax = metrics.yAxisMax; // 200
    var ticks = [0, 50, 100, 150, yMax];

    var svgParts = [];
    svgParts.push(
      '<svg class="flow-chart" viewBox="0 0 ' + width + ' ' + height +
      '" role="img" aria-label="Столбчатый график среднего ежедневного потока по месяцам (общий ноль, шкала 0–' +
      yMax + ', тёплые и горячие раздельно)">'
    );

    // Horizontal gridlines & Y ticks
    for (var t = 0; t < ticks.length; t++) {
      var tickVal = ticks[t];
      var y = baselineY - (tickVal / yMax) * plotHeight;
      var stroke = tickVal === 0 ? '#191B1A' : '#DDD9CE';
      var strokeWidth = tickVal === 0 ? '1.25' : '1';
      svgParts.push(
        '<line x1="' + padLeft + '" y1="' + y.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + y.toFixed(1) +
        '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" />'
      );
      svgParts.push(
        '<text x="' + (padLeft - 10) + '" y="' + (y + 4).toFixed(1) +
        '" text-anchor="end" font-size="12" fill="#595D5A" font-family="Golos Text, sans-serif">' +
        tickVal + '</text>'
      );
    }

    var groupWidth = plotWidth / metrics.monthsWithDerived.length;
    var barWidth = 44;
    var barGap = 10;

    for (var m = 0; m < metrics.monthsWithDerived.length; m++) {
      var item = metrics.monthsWithDerived[m];
      var centerX = padLeft + groupWidth * (m + 0.5);
      var warmX = centerX - barWidth - barGap / 2;
      var hotX = centerX + barGap / 2;

      var warmH = (item.warmPerDay / yMax) * plotHeight;
      var hotH = (item.hotPerDay / yMax) * plotHeight;
      var warmY = baselineY - warmH;
      var hotY = baselineY - hotH;

      var warmFill = item.isSelected ? '#191B1A' : '#C7C3B7';
      var hotFill = item.isSelected ? '#FF5126' : '#E59882';
      var labelWeight = item.isSelected ? '700' : '600';
      var warmLabelColor = item.isSelected ? '#191B1A' : '#595D5A';
      var hotLabelColor = item.isSelected ? '#8F2F16' : '#73534A';
      var monthColor = item.isSelected ? '#191B1A' : '#595D5A';

      svgParts.push('<g class="flow-chart__group" data-chart-month="' + item.id + '">');

      // Transparent hit area for clicking month directly on chart
      svgParts.push(
        '<rect x="' + (padLeft + groupWidth * m + 6).toFixed(1) + '" y="' + padTop +
        '" width="' + (groupWidth - 12).toFixed(1) + '" height="' + (plotHeight + padBottom) +
        '" fill="transparent" />'
      );

      // Warm bar + direct value label
      svgParts.push(
        '<rect x="' + warmX.toFixed(1) + '" y="' + warmY.toFixed(1) +
        '" width="' + barWidth + '" height="' + warmH.toFixed(1) +
        '" fill="' + warmFill + '" />'
      );
      svgParts.push(
        '<text x="' + (warmX + barWidth / 2).toFixed(1) + '" y="' + (warmY - 8).toFixed(1) +
        '" text-anchor="middle" font-size="14" font-weight="' + labelWeight +
        '" fill="' + warmLabelColor + '" font-family="Golos Text, sans-serif">' +
        item.warmPerDay + '</text>'
      );

      // Hot bar + direct value label
      svgParts.push(
        '<rect x="' + hotX.toFixed(1) + '" y="' + hotY.toFixed(1) +
        '" width="' + barWidth + '" height="' + hotH.toFixed(1) +
        '" fill="' + hotFill + '" />'
      );
      svgParts.push(
        '<text x="' + (hotX + barWidth / 2).toFixed(1) + '" y="' + (hotY - 8).toFixed(1) +
        '" text-anchor="middle" font-size="14" font-weight="' + labelWeight +
        '" fill="' + hotLabelColor + '" font-family="Golos Text, sans-serif">' +
        item.hotPerDay + '</text>'
      );

      // Month label + active indicator underline
      svgParts.push(
        '<text x="' + centerX.toFixed(1) + '" y="' + (baselineY + 24).toFixed(1) +
        '" text-anchor="middle" font-size="14" font-weight="' + (item.isSelected ? '700' : '500') +
        '" fill="' + monthColor + '" font-family="Golos Text, sans-serif">' +
        item.label + '</text>'
      );

      if (item.isSelected) {
        svgParts.push(
          '<rect x="' + (centerX - 24).toFixed(1) + '" y="' + (baselineY + 32).toFixed(1) +
          '" width="48" height="2.5" fill="#FF5126" />'
        );
      }

      svgParts.push('</g>');
    }

    svgParts.push('</svg>');
    container.innerHTML = svgParts.join('');
  }

  function renderFunnel() {
    var metrics = Data.calculateFunnelMetrics(state.cohortId);
    var active = metrics.activeCohort;

    var buttons = document.querySelectorAll('#cohort-switcher [data-cohort]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var isActive = btn.getAttribute('data-cohort') === active.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }

    var barsRoot = document.getElementById('funnel-bars');
    if (barsRoot) {
      barsRoot.setAttribute('data-cohort', active.id);
    }

    var captionEl = document.getElementById('funnel-cohort-caption');
    if (captionEl) {
      captionEl.textContent = 'База: 100 · ' + active.label.toLowerCase();
    }

    for (var s = 0; s < metrics.stages.length; s++) {
      var stage = metrics.stages[s];
      var valEl = document.getElementById('funnel-val-' + stage.id);
      var barEl = document.getElementById('funnel-bar-' + stage.id);
      if (valEl) valEl.textContent = stage.value + ' из ' + metrics.baseCount;
      if (barEl) barEl.style.width = stage.pctOfBase + '%';
    }
  }

  function renderStaffing() {
    var calc = Data.calculateStaffing(state.shiftSize);
    var limits = SOURCE.staffing;

    var slider = document.getElementById('staffing-slider');
    var minusBtn = document.getElementById('staffing-minus');
    var plusBtn = document.getElementById('staffing-plus');
    var resetBtn = document.getElementById('staffing-reset');
    var statusEl = document.getElementById('staffing-status');
    var summaryEl = document.getElementById('staffing-summary');

    if (slider) {
      slider.value = String(calc.shiftSize);
      slider.setAttribute('aria-valuenow', String(calc.shiftSize));
      slider.setAttribute('aria-valuetext', calc.shiftSize + ' человек в смене — ' + calc.statusLabel);
    }
    if (minusBtn) minusBtn.disabled = calc.shiftSize <= limits.minShiftSize;
    if (plusBtn) plusBtn.disabled = calc.shiftSize >= limits.maxShiftSize;
    if (resetBtn) {
      resetBtn.disabled = calc.isBaseline;
      resetBtn.textContent = calc.isBaseline ? 'База (' + calc.baselineShiftSize + ')' : 'Сбросить к базе (' + calc.baselineShiftSize + ')';
    }

    if (statusEl) {
      statusEl.textContent = calc.statusLabel;
      statusEl.setAttribute('data-status', calc.statusKey);
    }
    if (summaryEl) {
      summaryEl.textContent = calc.statusSummary;
    }

    // Highlight active tick
    var ticks = document.querySelectorAll('#slider-ticks [data-tick]');
    for (var i = 0; i < ticks.length; i++) {
      var tVal = Number(ticks[i].getAttribute('data-tick'));
      ticks[i].classList.toggle('is-current', tVal === calc.shiftSize);
    }

    // Live scenario KPIs
    var shiftSizeEl = document.getElementById('st-shift-size');
    var shiftFormulaEl = document.getElementById('st-shift-formula');
    var hoursEl = document.getElementById('st-hours-per-person');
    var hoursFormulaEl = document.getElementById('st-hours-formula');
    var capacityEl = document.getElementById('st-capacity');
    var capacityFormulaEl = document.getElementById('st-capacity-formula');
    var balanceLabelEl = document.getElementById('st-balance-label');
    var balanceEl = document.getElementById('st-balance');
    var balanceFormulaEl = document.getElementById('st-balance-formula');

    if (shiftSizeEl) shiftSizeEl.textContent = calc.shiftSize + '\u00A0чел.';
    if (shiftFormulaEl) shiftFormulaEl.textContent = 'n = ' + calc.shiftSize;
    if (hoursEl) hoursEl.textContent = calc.hoursPerManagerFormatted;
    if (hoursFormulaEl) hoursFormulaEl.textContent = calc.dailyUsefulHoursRequired + ' / ' + calc.shiftSize + ' ч в сутки';
    if (capacityEl) capacityEl.textContent = calc.capacityHours + '\u00A0ч';
    if (capacityFormulaEl) capacityFormulaEl.textContent = calc.usefulHoursPerShift + ' × ' + calc.shiftSize + ' полезн. ч';
    if (balanceLabelEl) balanceLabelEl.textContent = calc.balanceLabel;
    if (balanceEl) {
      balanceEl.textContent = calc.balanceHoursFormatted;
      balanceEl.classList.toggle('is-deficit', calc.statusKey === 'deficit');
      balanceEl.classList.toggle('is-reserve', calc.statusKey === 'reserve');
    }
    if (balanceFormulaEl) {
      balanceFormulaEl.textContent = calc.capacityHours + ' \u2212 ' + calc.dailyUsefulHoursRequired + ' ч';
    }

    // Headcount breakdown table
    var weeklyEl = document.getElementById('st-weekly-shifts');
    var hc6El = document.getElementById('st-headcount-6x1');
    var hc5El = document.getElementById('st-headcount-5x2');
    var hcResEl = document.getElementById('st-headcount-reserve');

    if (weeklyEl) {
      weeklyEl.innerHTML =
        calc.weeklyPersonShifts +
        ' <span class="stat-list__formula">(' + calc.shiftSize + ' × 7)</span>';
    }
    if (hc6El) {
      hc6El.innerHTML =
        calc.headcount6x1 + '\u00A0чел.' +
        ' <span class="stat-list__formula">(⌈' + calc.weeklyPersonShifts + ' / 6⌉)</span>';
    }
    if (hc5El) {
      hc5El.innerHTML =
        calc.headcount5x2 + '\u00A0чел.' +
        ' <span class="stat-list__formula">(⌈' + calc.weeklyPersonShifts + ' / 5⌉)</span>';
    }
    if (hcResEl) {
      hcResEl.innerHTML =
        calc.headcountWithReserve + '\u00A0чел.' +
        ' <span class="stat-list__formula">(⌈' + calc.headcount5x2 + ' × 1,2⌉)</span>';
    }
  }

  function bindEvents() {
    // 1. Month switcher (click + arrow-key navigation)
    var monthSwitcher = document.getElementById('month-switcher');
    if (monthSwitcher) {
      monthSwitcher.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-month]');
        if (!btn) return;
        state.monthId = btn.getAttribute('data-month');
        renderFlow();
      });

      monthSwitcher.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var buttons = Array.prototype.slice.call(monthSwitcher.querySelectorAll('[data-month]'));
        var idx = buttons.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = e.key === 'ArrowRight'
          ? (idx + 1) % buttons.length
          : (idx - 1 + buttons.length) % buttons.length;
        state.monthId = buttons[nextIdx].getAttribute('data-month');
        renderFlow();
        buttons[nextIdx].focus();
      });
    }

    // Allow clicking chart month column directly
    var flowChartContainer = document.getElementById('flow-chart-container');
    if (flowChartContainer) {
      flowChartContainer.addEventListener('click', function (e) {
        var group = e.target.closest('[data-chart-month]');
        if (!group) return;
        state.monthId = group.getAttribute('data-chart-month');
        renderFlow();
      });
    }

    // 2. Funnel cohort switcher (click + arrow-key navigation)
    var cohortSwitcher = document.getElementById('cohort-switcher');
    if (cohortSwitcher) {
      cohortSwitcher.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cohort]');
        if (!btn) return;
        state.cohortId = btn.getAttribute('data-cohort');
        renderFunnel();
      });

      cohortSwitcher.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var buttons = Array.prototype.slice.call(cohortSwitcher.querySelectorAll('[data-cohort]'));
        var idx = buttons.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = (idx + 1) % buttons.length;
        state.cohortId = buttons[nextIdx].getAttribute('data-cohort');
        renderFunnel();
        buttons[nextIdx].focus();
      });
    }

    // 3. Staffing slider, stepper buttons, reset button
    var slider = document.getElementById('staffing-slider');
    var minusBtn = document.getElementById('staffing-minus');
    var plusBtn = document.getElementById('staffing-plus');
    var resetBtn = document.getElementById('staffing-reset');

    if (slider) {
      slider.addEventListener('input', function () {
        state.shiftSize = Number(slider.value);
        renderStaffing();
      });
    }

    if (minusBtn) {
      minusBtn.addEventListener('click', function () {
        state.shiftSize = Math.max(SOURCE.staffing.minShiftSize, state.shiftSize - 1);
        renderStaffing();
      });
    }

    if (plusBtn) {
      plusBtn.addEventListener('click', function () {
        state.shiftSize = Math.min(SOURCE.staffing.maxShiftSize, state.shiftSize + 1);
        renderStaffing();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.shiftSize = Data.getBaselineShiftSize();
        renderStaffing();
      });
    }
  }

  function init() {
    hydrateStaticAndBaseline();
    renderFlow();
    renderFunnel();
    renderStaffing();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
