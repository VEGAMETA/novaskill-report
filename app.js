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

  var lastFlowChartWidth = 0;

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
    setTextByBind('footer-note', SOURCE.meta.footerNote);

    // Hero copy & fixed baseline KPIs (never mutated by interactive states)
    setTextByBind('hero-evening-share', SOURCE.response.eveningContactsSharePct + '\u00A0%');
    setTextByBind('kpi-warm-growth', baseline.warmGrowthFormatted);
    setTextByBind('kpi-median-touch', baseline.medianFirstTouchFormatted);
    setTextByBind('kpi-baseline-shift', String(baseline.baselineShiftSize));
    setTextByBind('kpi-baseline-headcount', String(baseline.baselineHeadcountWithReserve));

    // Launches (separate from daily averages)
    setTextByBind('launch-avg', SOURCE.flow.launches.avgContactsPerDay + '\u00A0контактов');
    setTextByBind('launch-max', SOURCE.flow.launches.maxContactsPerDay + '\u00A0контактов');
    setTextByBind('launch-max-hot', SOURCE.flow.launches.maxHotPerDay + '\u00A0заявок');

    // Response & Contractor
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

  function renderFlow(options) {
    var opts = options || {};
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

    // Render SVG paired column chart (scale 0..200, direct labels without hover, never stacked)
    // Dynamic viewBox tracks container CSS width so text stays 13-15 px across all viewports
    var container = document.getElementById('flow-chart-container');
    if (!container) return;

    var prevActive = document.activeElement;
    var preserveChartFocusMonth = opts.focusChartMonth || (
      prevActive &&
      container.contains(prevActive) &&
      prevActive.getAttribute
        ? prevActive.getAttribute('data-chart-month')
        : null
    );

    var rawWidth = container.getBoundingClientRect().width || container.clientWidth || 0;
    var width = rawWidth > 0 ? Math.max(260, Math.round(rawWidth)) : 560;
    lastFlowChartWidth = width;

    var isCompact = width < 440;
    var height = Math.round(Math.max(232, Math.min(296, 200 + width * 0.12)));
    var tickFontSize = 13;
    var valueFontSize = isCompact ? 14 : 15;
    var monthFontSize = isCompact ? 14 : 15;
    var tickGap = isCompact ? 8 : 10;
    var padLeft = isCompact ? 42 : 46;
    var padRight = isCompact ? 14 : 18;
    var padTop = isCompact ? 28 : 30;
    var padBottom = isCompact ? 44 : 46;
    var plotWidth = width - padLeft - padRight;
    var plotHeight = height - padTop - padBottom;
    var baselineY = padTop + plotHeight;
    var yMax = metrics.yAxisMax; // 200
    var ticks = [0, 50, 100, 150, yMax];

    var svgParts = [];
    svgParts.push(
      '<svg class="flow-chart" viewBox="0 0 ' + width + ' ' + height +
      '" role="group" aria-label="Столбчатый график среднего ежедневного потока по месяцам (шкала 0–' +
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
        '<text x="' + (padLeft - tickGap) + '" y="' + (y + 4.5).toFixed(1) +
        '" text-anchor="end" font-size="' + tickFontSize + '" fill="#595D5A" font-family="Golos Text, sans-serif">' +
        tickVal + '</text>'
      );
    }

    var groupWidth = plotWidth / metrics.monthsWithDerived.length;
    var barGap = Math.max(7, Math.min(12, Math.round(groupWidth * 0.08)));
    var barWidth = Math.max(26, Math.min(54, Math.round(groupWidth * 0.28)));
    var hitInset = Math.max(4, Math.min(8, Math.round(groupWidth * 0.05)));
    var underlineWidth = Math.max(38, Math.min(52, Math.round(barWidth * 1.15)));
    var monthLabelOffsetY = isCompact ? 24 : 26;
    var underlineOffsetY = isCompact ? 33 : 35;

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

      var groupTabIndex = item.isSelected ? '0' : '-1';
      var groupAriaLabel =
        item.label + ': ' + item.warmPerDay + ' тёплых и ' + item.hotPerDay + ' горячих в день';
      svgParts.push(
        '<g class="flow-chart__group" data-chart-month="' + item.id +
        '" role="button" tabindex="' + groupTabIndex +
        '" aria-pressed="' + (item.isSelected ? 'true' : 'false') +
        '" aria-label="' + groupAriaLabel + '">'
      );

      // Transparent hit area for clicking month directly on chart
      svgParts.push(
        '<rect x="' + (padLeft + groupWidth * m + hitInset).toFixed(1) + '" y="' + padTop +
        '" width="' + (groupWidth - hitInset * 2).toFixed(1) + '" height="' + (plotHeight + padBottom) +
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
        '" text-anchor="middle" font-size="' + valueFontSize + '" font-weight="' + labelWeight +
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
        '" text-anchor="middle" font-size="' + valueFontSize + '" font-weight="' + labelWeight +
        '" fill="' + hotLabelColor + '" font-family="Golos Text, sans-serif">' +
        item.hotPerDay + '</text>'
      );

      // Month label + active indicator underline
      svgParts.push(
        '<text x="' + centerX.toFixed(1) + '" y="' + (baselineY + monthLabelOffsetY).toFixed(1) +
        '" text-anchor="middle" font-size="' + monthFontSize + '" font-weight="' + (item.isSelected ? '700' : '500') +
        '" fill="' + monthColor + '" font-family="Golos Text, sans-serif">' +
        item.label + '</text>'
      );

      if (item.isSelected) {
        svgParts.push(
          '<rect x="' + (centerX - underlineWidth / 2).toFixed(1) + '" y="' + (baselineY + underlineOffsetY).toFixed(1) +
          '" width="' + underlineWidth + '" height="2.5" fill="#FF5126" />'
        );
      }

      svgParts.push('</g>');
    }

    svgParts.push('</svg>');
    container.innerHTML = svgParts.join('');

    if (preserveChartFocusMonth) {
      var focusTarget = container.querySelector('[data-chart-month="' + preserveChartFocusMonth + '"]');
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }
    }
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
    var sliderWrap = document.getElementById('slider-wrap');
    var selectedValueEl = document.getElementById('staffing-selected-value');
    var minusBtn = document.getElementById('staffing-minus');
    var plusBtn = document.getElementById('staffing-plus');
    var resetBtn = document.getElementById('staffing-reset');
    var statusEl = document.getElementById('staffing-status');
    var summaryEl = document.getElementById('staffing-summary');

    var progress = (calc.shiftSize - limits.minShiftSize) / (limits.maxShiftSize - limits.minShiftSize);
    if (sliderWrap) {
      sliderWrap.style.setProperty('--slider-progress', progress.toFixed(6));
    }
    if (selectedValueEl) {
      selectedValueEl.textContent = String(calc.shiftSize);
    }

    if (slider) {
      slider.value = String(calc.shiftSize);
      slider.setAttribute('aria-valuenow', String(calc.shiftSize));
      slider.setAttribute('aria-valuetext', calc.shiftSize + ' менеджеров в смене — ' + calc.statusLabel);
    }
    var shouldMoveFocusToSlider =
      (minusBtn && document.activeElement === minusBtn && calc.shiftSize <= limits.minShiftSize) ||
      (plusBtn && document.activeElement === plusBtn && calc.shiftSize >= limits.maxShiftSize) ||
      (resetBtn && document.activeElement === resetBtn && calc.isBaseline);

    if (minusBtn) minusBtn.disabled = calc.shiftSize <= limits.minShiftSize;
    if (plusBtn) plusBtn.disabled = calc.shiftSize >= limits.maxShiftSize;
    if (resetBtn) {
      resetBtn.disabled = calc.isBaseline;
      resetBtn.textContent = calc.isBaseline ? 'База (' + calc.baselineShiftSize + ')' : 'Сбросить к\u00A0' + calc.baselineShiftSize;
    }

    if (shouldMoveFocusToSlider && slider && typeof slider.focus === 'function') {
      slider.focus({ preventScroll: true });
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
    if (shiftFormulaEl) shiftFormulaEl.textContent = calc.isBaseline ? 'базовый расчёт' : 'выбранный состав';
    if (hoursEl) hoursEl.textContent = calc.hoursPerManagerHM;
    if (hoursFormulaEl) {
      hoursFormulaEl.textContent =
        calc.hoursPerManagerFormatted + ' · ' + calc.dailyUsefulHoursRequired + ' / ' + calc.shiftSize;
    }
    if (capacityEl) capacityEl.textContent = calc.capacityHours + '\u00A0ч';
    if (capacityFormulaEl) {
      capacityFormulaEl.textContent = calc.usefulHoursPerShift + ' × ' + calc.shiftSize + '\u00A0ч за\u00A0смену';
    }
    if (balanceLabelEl) balanceLabelEl.textContent = calc.balanceLabel;
    if (balanceEl) {
      balanceEl.textContent = calc.balanceHoursFormatted;
      balanceEl.classList.toggle('is-deficit', calc.statusKey === 'deficit');
      balanceEl.classList.toggle('is-reserve', calc.statusKey === 'reserve');
    }
    if (balanceFormulaEl) {
      balanceFormulaEl.textContent = calc.capacityHours + ' \u2212 ' + calc.dailyUsefulHoursRequired + '\u00A0ч';
    }

    // Capacity hours chart (0..84 with 48h need marker)
    var capChart = document.getElementById('capacity-chart');
    var capResult = document.getElementById('capacity-chart-result');
    var capBar = document.getElementById('capacity-bar');
    var capCovered = document.getElementById('cap-seg-covered');
    var capDeficit = document.getElementById('cap-seg-deficit');
    var capReserve = document.getElementById('cap-seg-reserve');
    var capTarget = document.getElementById('cap-target-marker');

    if (capChart) capChart.setAttribute('data-status', calc.statusKey);
    if (capResult) capResult.textContent = calc.capacityBarResult;
    if (capBar) {
      capBar.setAttribute(
        'aria-label',
        'Часов за смену: ' + calc.capacityBarResult + ' по шкале 0–' + calc.maxCapacityHours
      );
    }
    if (capCovered) capCovered.style.width = calc.capacityBarCoveredPct.toFixed(4) + '%';
    if (capDeficit) {
      capDeficit.style.left = calc.capacityBarCoveredPct.toFixed(4) + '%';
      capDeficit.style.width = calc.capacityBarDeficitPct.toFixed(4) + '%';
    }
    if (capReserve) {
      capReserve.style.left = calc.capacityBarTargetPct.toFixed(4) + '%';
      capReserve.style.width = calc.capacityBarReservePct.toFixed(4) + '%';
    }
    if (capTarget) {
      capTarget.style.left = calc.capacityBarTargetPct.toFixed(4) + '%';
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

    // Allow clicking & keyboard navigation on chart month columns; keep SVG viewBox synced with container width
    var flowChartContainer = document.getElementById('flow-chart-container');
    if (flowChartContainer) {
      flowChartContainer.addEventListener('click', function (e) {
        var group = e.target.closest('[data-chart-month]');
        if (!group) return;
        state.monthId = group.getAttribute('data-chart-month');
        renderFlow({ focusChartMonth: state.monthId });
      });

      flowChartContainer.addEventListener('keydown', function (e) {
        var group = e.target.closest('[data-chart-month]');
        if (!group) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          state.monthId = group.getAttribute('data-chart-month');
          renderFlow({ focusChartMonth: state.monthId });
          return;
        }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var groups = Array.prototype.slice.call(flowChartContainer.querySelectorAll('[data-chart-month]'));
        var idx = groups.indexOf(group);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = e.key === 'ArrowRight'
          ? (idx + 1) % groups.length
          : (idx - 1 + groups.length) % groups.length;
        state.monthId = groups[nextIdx].getAttribute('data-chart-month');
        renderFlow({ focusChartMonth: state.monthId });
      });

      var handleFlowResize = function () {
        var rawW = flowChartContainer.getBoundingClientRect().width || flowChartContainer.clientWidth || 0;
        if (rawW <= 0) return;
        var nextW = Math.max(260, Math.round(rawW));
        if (nextW !== lastFlowChartWidth) {
          renderFlow();
        }
      };

      if (typeof window.ResizeObserver === 'function') {
        var flowResizeObserver = new window.ResizeObserver(handleFlowResize);
        flowResizeObserver.observe(flowChartContainer);
      } else {
        window.addEventListener('resize', handleFlowResize);
      }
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
